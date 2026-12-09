"""Hız, eğim (v1) ve hava/sıcaklık/rezerv (v2) faktörlü dinamik menzil modeli."""

from app.models.cache import TtlCache
from app.schemas.models import RangeEstimate, RangeRequest, WeatherCondition

WEATHER_MULTIPLIERS: dict[WeatherCondition, float] = {
    "clear": 1.00,
    "rain": 1.07,
    "headwind": 1.09,
    "snow": 1.18,
}

RangeCacheKey = tuple[
    float,
    float,
    float,
    float,
    float,
    WeatherCondition,
    float | None,
    float,
]


def _make_range_key(req: RangeRequest) -> RangeCacheKey:
    dist = (
        round(req.distance_to_target_km, 2)
        if req.distance_to_target_km is not None
        else None
    )
    return (
        round(req.battery_soc, 2),
        round(req.battery_capacity_kwh, 2),
        round(req.speed_kmh, 1),
        round(req.slope_pct, 2),
        round(req.ambient_temp_c, 1),
        req.weather_condition,
        dist,
        round(req.reserve_soc_pct, 2),
    )


def _v1_consumption_kwh_per_km(speed_kmh: float, slope_pct: float) -> float:
    base = 0.158
    aero_drag = 0.000013 * max(0.0, speed_kmh - 75.0) ** 2
    slope_term = 0.019 * slope_pct if slope_pct >= 0.0 else 0.011 * slope_pct
    return max(0.045, min(0.72, base + aero_drag + slope_term))


def _v2_consumption_kwh_per_km(
    v1_rate: float,
    ambient_temp_c: float,
    weather: WeatherCondition,
) -> float:
    if ambient_temp_c < 18.0:
        thermal_add = 0.0032 * (18.0 - ambient_temp_c)
    elif ambient_temp_c > 24.0:
        thermal_add = 0.0018 * (ambient_temp_c - 24.0)
    else:
        thermal_add = 0.0
    adjusted = (v1_rate + thermal_add) * WEATHER_MULTIPLIERS[weather]
    return max(0.05, min(0.85, adjusted))


def _estimate_confidence(req: RangeRequest) -> float:
    score = 0.94
    if abs(req.slope_pct) > 6.0:
        score -= 0.07
    if req.speed_kmh > 130.0:
        score -= 0.05
    if req.ambient_temp_c < 0.0 or req.ambient_temp_c > 36.0:
        score -= 0.06
    if req.weather_condition == "snow":
        score -= 0.10
    elif req.weather_condition in ("rain", "headwind"):
        score -= 0.04
    return round(max(0.60, min(0.96, score)), 3)


def _evaluate_target(
    req: RangeRequest,
    safe_range: float,
    v2_rate: float,
) -> tuple[bool | None, float | None]:
    if req.distance_to_target_km is None:
        return None, None
    needed_kwh = req.distance_to_target_km * v2_rate
    can_reach = req.distance_to_target_km <= safe_range
    rem_soc = req.battery_soc - (needed_kwh / req.battery_capacity_kwh) * 100.0
    return can_reach, round(max(0.0, min(100.0, rem_soc)), 2)


class RangeEstimator:
    """TTL önbellekli dinamik elektrikli araç menzil tahmincisi."""

    def __init__(self, ttl_seconds: float = 30.0) -> None:
        self._cache: TtlCache[RangeCacheKey, RangeEstimate] = TtlCache(
            ttl_seconds=ttl_seconds
        )

    def predict(self, req: RangeRequest) -> RangeEstimate:
        """Verilen araç ve yol koşulları için v1/v2 menzil ve güven skoru üretir."""
        key = _make_range_key(req)
        cached = self._cache.get(key)
        if cached is not None:
            return cached

        total_kwh = req.battery_capacity_kwh * (req.battery_soc / 100.0)
        usable_soc = max(0.0, req.battery_soc - req.reserve_soc_pct)
        usable_kwh = req.battery_capacity_kwh * (usable_soc / 100.0)

        v1_rate = _v1_consumption_kwh_per_km(req.speed_kmh, req.slope_pct)
        v2_rate = _v2_consumption_kwh_per_km(
            v1_rate,
            req.ambient_temp_c,
            req.weather_condition,
        )
        safe_range = round(usable_kwh / v2_rate, 2)
        can_reach, arrival_soc = _evaluate_target(req, safe_range, v2_rate)

        result = RangeEstimate(
            v1_range_km=round(total_kwh / v1_rate, 2),
            v2_range_km=round(total_kwh / v2_rate, 2),
            safe_usable_range_km=safe_range,
            consumption_kwh_per_km=round(v2_rate, 4),
            can_reach_target=can_reach,
            arrival_soc_estimate=arrival_soc,
            confidence=_estimate_confidence(req),
        )
        self._cache.set(key, result)
        return result
