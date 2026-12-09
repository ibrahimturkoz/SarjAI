"""%80 sonrası üstel güç düşüşlü (tapering) gerçekçi DC CC-CV şarj eğrisi modeli."""

import math

from app.models.cache import TtlCache
from app.schemas.models import (
    ChargingCurvePoint,
    ChargingEstimate,
    ChargingRequest,
)

ChargingCacheKey = tuple[float, float, float, float, float, float, float]


def cc_cv_power_factor(soc_pct: float) -> float:
    """Batarya SoC yüzdesine karşılık gelen normalize CC-CV şarj güç katsayısını döndürür."""
    if soc_pct < 15.0:
        return 0.72 + 0.28 * (soc_pct / 15.0)
    if soc_pct <= 55.0:
        return 1.00
    if soc_pct <= 80.0:
        return 1.00 - 0.22 * ((soc_pct - 55.0) / 25.0)
    taper = 0.78 * math.exp(-2.05 * ((soc_pct - 80.0) / 20.0))
    return max(0.11, taper)


def _thermal_derating(ambient_temp_c: float) -> float:
    if ambient_temp_c < 15.0:
        return max(0.62, 1.0 - 0.011 * (15.0 - ambient_temp_c))
    if ambient_temp_c > 35.0:
        return max(0.78, 1.0 - 0.009 * (ambient_temp_c - 35.0))
    return 1.0


def _charging_confidence(req: ChargingRequest) -> float:
    score = 0.93
    if req.ambient_temp_c < 0.0 or req.ambient_temp_c > 38.0:
        score -= 0.08
    if req.target_soc > 90.0:
        score -= 0.05
    return round(max(0.68, min(0.95, score)), 3)


def _sample_point(soc: float, ceiling_kw: float, elapsed_min: float) -> ChargingCurvePoint:
    kw = round(max(3.5, ceiling_kw * cc_cv_power_factor(soc)), 2)
    return ChargingCurvePoint(
        soc_pct=round(soc, 2),
        power_kw=kw,
        elapsed_minutes=round(elapsed_min, 2),
    )


def _integrate_curve(
    req: ChargingRequest,
    ceiling_kw: float,
) -> tuple[float, float, float, list[ChargingCurvePoint]]:
    cursor = req.current_soc
    elapsed_min = 0.0
    taper_min = 0.0
    points = [_sample_point(cursor, ceiling_kw, 0.0)]
    peak_kw = points[0].power_kw
    next_sample = math.floor(cursor / 5.0) * 5.0 + 5.0

    while cursor < req.target_soc - 1e-9:
        nxt = min(req.target_soc, cursor + 0.5)
        mid = (cursor + nxt) / 2.0
        slice_kw = max(3.5, ceiling_kw * cc_cv_power_factor(mid))
        peak_kw = max(peak_kw, slice_kw)
        dt_min = (req.battery_capacity_kwh * ((nxt - cursor) / 100.0) / slice_kw) * 60.0
        elapsed_min += dt_min
        if mid > 80.0:
            taper_min += dt_min
        if nxt >= next_sample or (cursor < 80.0 <= nxt) or nxt >= req.target_soc:
            points.append(_sample_point(nxt, ceiling_kw, elapsed_min))
            while next_sample <= nxt:
                next_sample += 5.0
        cursor = nxt

    return elapsed_min, taper_min, peak_kw, points


class ChargingCurveEstimator:
    """TTL önbellekli fiziksel DC CC-CV şarj süresi ve maliyet tahmincisi."""

    def __init__(self, ttl_seconds: float = 30.0) -> None:
        self._cache: TtlCache[ChargingCacheKey, ChargingEstimate] = TtlCache(
            ttl_seconds=ttl_seconds
        )

    def predict(self, req: ChargingRequest) -> ChargingEstimate:
        """Mevcut ve hedef SoC arasında CC-CV eğrisini integre ederek süre/maliyet hesaplar."""
        key: ChargingCacheKey = (
            round(req.current_soc, 2),
            round(req.target_soc, 2),
            round(req.battery_capacity_kwh, 2),
            round(req.connector_max_power_kw, 1),
            round(req.vehicle_max_dc_kw, 1),
            round(req.ambient_temp_c, 1),
            round(req.price_per_kwh, 2),
        )
        cached = self._cache.get(key)
        if cached is not None:
            return cached

        ceiling_kw = min(req.connector_max_power_kw, req.vehicle_max_dc_kw) * (
            _thermal_derating(req.ambient_temp_c)
        )
        total_min, taper_min, peak_kw, points = _integrate_curve(req, ceiling_kw)
        added_kwh = req.battery_capacity_kwh * ((req.target_soc - req.current_soc) / 100.0)
        avg_kw = added_kwh / (total_min / 60.0) if total_min > 0.0 else ceiling_kw
        rec_exit = (
            80.0 if (req.current_soc < 78.0 and req.target_soc > 82.0) else req.target_soc
        )

        result = ChargingEstimate(
            energy_added_kwh=round(added_kwh, 2),
            charging_minutes=round(total_min, 2),
            average_power_kw=round(avg_kw, 2),
            peak_power_kw=round(peak_kw, 2),
            taper_minutes_above_80=round(taper_min, 2),
            recommended_exit_soc=round(rec_exit, 1),
            estimated_cost_tl=round(added_kwh * req.price_per_kwh, 2),
            curve_points=points,
            confidence=_charging_confidence(req),
        )
        self._cache.set(key, result)
        return result
