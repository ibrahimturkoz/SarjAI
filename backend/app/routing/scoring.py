"""Çok kriterli koridor rotalama için enerji tablosu, hızlı CC-CV hesabı ve puanlama."""

from dataclasses import dataclass

from app.models import RangeEstimator, cc_cv_power_factor
from app.routing.corridor import CorridorSegment
from app.schemas.models import RangeRequest, WeatherCondition
from app.schemas.routing import RoutingStrategy

MIN_SAFE_SOC_PCT = 5.0
DETOUR_SPEED_KMH = 60.0

STRATEGY_EXIT_GRID: dict[RoutingStrategy, tuple[float, ...]] = {
    "fastest": (65.0, 80.0, 90.0),
    "economical": (65.0, 80.0, 90.0),
    "safe": (80.0, 88.0, 94.0),
}

STRATEGY_DEST_RESERVE: dict[RoutingStrategy, float] = {
    "fastest": 5.6,
    "economical": 5.6,
    "safe": 24.0,
}

STRATEGY_CHARGE_WEIGHTS: dict[RoutingStrategy, tuple[float, float]] = {
    "fastest": (1.0, 0.0001),
    "economical": (0.001, 1.0),
    "safe": (0.18, 0.0),
}


def _build_cc_cv_prefix() -> tuple[float, ...]:
    prefix: list[float] = [0.0]
    total = 0.0
    for step in range(200):
        mid_soc = (step + 0.5) * 0.5
        factor = cc_cv_power_factor(mid_soc)
        total += (0.5 / 100.0) * 60.0 / factor
        prefix.append(total)
    return tuple(prefix)


CC_CV_PREFIX: tuple[float, ...] = _build_cc_cv_prefix()


def thermal_derating_factor(ambient_temp_c: float) -> float:
    """Ortam sıcaklığına göre DC şarj tavan gücü düzeltme katsayısını döndürür."""
    if ambient_temp_c < 15.0:
        return max(0.62, 1.0 - 0.011 * (15.0 - ambient_temp_c))
    if ambient_temp_c > 35.0:
        return max(0.78, 1.0 - 0.009 * (ambient_temp_c - 35.0))
    return 1.0


def interp_cc_cv_prefix(soc_pct: float) -> float:
    """Verilen SoC yüzdesi için ön-hesaplı CC-CV birim şarj integral değerini döndürür."""
    clamped = 0.0 if soc_pct < 0.0 else (100.0 if soc_pct > 100.0 else soc_pct)
    pos = clamped * 2.0
    idx = int(pos)
    if idx >= 199:
        return CC_CV_PREFIX[199] + (pos - 199.0) * (CC_CV_PREFIX[200] - CC_CV_PREFIX[199])
    return CC_CV_PREFIX[idx] + (pos - idx) * (CC_CV_PREFIX[idx + 1] - CC_CV_PREFIX[idx])


@dataclass(frozen=True)
class CorridorEnergyTable:
    """Koridor segmentleri üzerinde hızlı enerji ve sürüş süresi sorgu tablosu."""

    segments: tuple[CorridorSegment, ...]
    rates_kwh_per_km: tuple[float, ...]
    speeds_kmh: tuple[float, ...]
    detour_kwh_per_km: float
    mean_confidence: float

    def slice_metrics(self, km_a: float, km_b: float) -> tuple[float, float]:
        """İki rota kilometresi arasındaki toplam enerji (kWh) ve sürüş dakikasını döndürür."""
        if km_b <= km_a:
            return 0.0, 0.0
        energy_kwh = 0.0
        drive_min = 0.0
        for idx, seg in enumerate(self.segments):
            if seg.end_km <= km_a or seg.start_km >= km_b:
                continue
            overlap = min(seg.end_km, km_b) - max(seg.start_km, km_a)
            if overlap > 0.0:
                energy_kwh += overlap * self.rates_kwh_per_km[idx]
                drive_min += (overlap / self.speeds_kmh[idx]) * 60.0
        return energy_kwh, drive_min


def _predict_rate(
    range_estimator: RangeEstimator,
    capacity_kwh: float,
    speed_kmh: float,
    slope_pct: float,
    ambient_temp_c: float,
    weather: WeatherCondition,
) -> tuple[float, float]:
    est = range_estimator.predict(
        RangeRequest(
            battery_soc=80.0, battery_capacity_kwh=capacity_kwh, speed_kmh=speed_kmh,
            slope_pct=slope_pct, ambient_temp_c=ambient_temp_c, weather_condition=weather,
        )
    )
    return est.consumption_kwh_per_km, est.confidence


def build_energy_table(
    segments: tuple[CorridorSegment, ...],
    range_estimator: RangeEstimator,
    capacity_kwh: float,
    cruise_speed_kmh: float,
    ambient_temp_c: float,
    weather: WeatherCondition,
) -> CorridorEnergyTable:
    """Faz 3 menzil modelini kullanarak tüm koridor segmentleri için tüketim tablosu üretir."""
    rates: list[float] = []
    speeds: list[float] = []
    confidences: list[float] = []
    for seg in segments:
        eff_speed = min(cruise_speed_kmh, seg.ref_speed_kmh)
        rate, conf = _predict_rate(
            range_estimator, capacity_kwh, eff_speed, seg.slope_pct, ambient_temp_c, weather
        )
        rates.append(rate)
        speeds.append(eff_speed)
        confidences.append(conf)
    det_rate, _ = _predict_rate(
        range_estimator, capacity_kwh, DETOUR_SPEED_KMH, 0.5, ambient_temp_c, weather
    )
    mean_conf = sum(confidences) / max(1, len(confidences))
    return CorridorEnergyTable(
        segments=segments, rates_kwh_per_km=tuple(rates), speeds_kmh=tuple(speeds),
        detour_kwh_per_km=det_rate, mean_confidence=round(mean_conf, 3),
    )


def score_final_edge(
    strategy: RoutingStrategy,
    drive_min: float,
    dest_arrival_soc: float,
) -> float:
    """Son duraktan (veya başlangıçtan) varış noktasına doğrudan geçişi puanlar."""
    if strategy == "fastest":
        return drive_min
    if strategy == "economical":
        return 0.0
    buf_risk = (24.0 - dest_arrival_soc) ** 2 * 1.8 if dest_arrival_soc < 24.0 else 0.0
    return buf_risk + 0.18 * drive_min
