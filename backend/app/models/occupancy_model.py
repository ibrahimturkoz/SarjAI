"""Saatlik/hafta sonu koridor yoğunluğu + kuyruk regresyonlu doluluk tahmini."""

import math

from app.models.cache import TtlCache
from app.schemas.models import LoadLabel, OccupancyEstimate, OccupancyRequest

HOURLY_CORRIDOR_PROFILE: tuple[float, ...] = (
    0.16,
    0.13,
    0.11,
    0.11,
    0.14,
    0.20,
    0.30,
    0.42,
    0.52,
    0.58,
    0.60,
    0.62,
    0.64,
    0.63,
    0.65,
    0.70,
    0.75,
    0.78,
    0.76,
    0.71,
    0.60,
    0.48,
    0.34,
    0.23,
)

OccupancyCacheKey = tuple[str, int, bool, float, int, int, int, int]


def historical_corridor_baseline(hour_of_day: int, is_weekend: bool) -> float:
    """Saat dilimi ve hafta sonu etkisine göre baz koridor doluluk oranını hesaplar."""
    base = HOURLY_CORRIDOR_PROFILE[hour_of_day]
    weekend_boost = 0.12 if (is_weekend and 9 <= hour_of_day <= 21) else 0.03 * is_weekend
    return round(min(0.95, base + weekend_boost), 3)


def _classify_load(occupancy: float, active_connectors: int) -> LoadLabel:
    if active_connectors <= 0:
        return "unavailable"
    if occupancy < 0.45:
        return "low"
    if occupancy < 0.75:
        return "moderate"
    return "high"


def _estimate_wait_minutes(
    predicted_occupancy: float,
    current_queue: int,
    active_connectors: int,
    eta_minutes: float,
) -> float:
    if active_connectors <= 0:
        return 60.0
    avg_session_min = 22.0
    drained = eta_minutes * (active_connectors / avg_session_min) * 0.55
    residual_queue = max(0.0, float(current_queue) - drained)
    congestion_spill = max(0.0, (predicted_occupancy - 0.72) * 28.0)
    wait = (residual_queue * avg_session_min / active_connectors) + congestion_spill
    return round(min(180.0, max(0.0, wait)), 2)


def _compute_occupancy_estimate(
    req: OccupancyRequest,
    baseline: float,
    active: int,
) -> OccupancyEstimate:
    if active <= 0:
        return OccupancyEstimate(
            station_id=req.station_id,
            predicted_occupancy=1.0,
            historical_baseline=baseline,
            estimated_wait_minutes=60.0,
            load_label="unavailable",
            confidence=0.95,
        )
    live_ratio = min(
        1.0,
        (req.occupied_connectors + 0.35 * req.current_queue) / float(active),
    )
    live_weight = math.exp(-req.eta_minutes / 45.0)
    predicted = round(
        max(0.0, min(1.0, live_weight * live_ratio + (1.0 - live_weight) * baseline)),
        3,
    )
    wait_min = _estimate_wait_minutes(predicted, req.current_queue, active, req.eta_minutes)
    conf = round(max(0.62, min(0.94, 0.93 - 0.0008 * req.eta_minutes)), 3)
    return OccupancyEstimate(
        station_id=req.station_id,
        predicted_occupancy=predicted,
        historical_baseline=baseline,
        estimated_wait_minutes=wait_min,
        load_label=_classify_load(predicted, active),
        confidence=conf,
    )


class OccupancyEstimator:
    """TTL önbellekli istasyon varış anı doluluk ve bekleme süresi tahmincisi."""

    def __init__(self, ttl_seconds: float = 30.0) -> None:
        self._cache: TtlCache[OccupancyCacheKey, OccupancyEstimate] = TtlCache(
            ttl_seconds=ttl_seconds
        )

    def predict_from_fields(
        self,
        *,
        station_id: str,
        hour_of_day: int,
        is_weekend: bool,
        eta_minutes: float,
        total_connectors: int,
        occupied_connectors: int,
        faulted_connectors: int,
        current_queue: int,
    ) -> OccupancyEstimate:
        """Pydantic model tahsisi olmadan sıcak döngüler (DP) için önbellekli tahmin döner."""
        key: OccupancyCacheKey = (
            station_id,
            hour_of_day,
            is_weekend,
            round(eta_minutes, 1),
            total_connectors,
            occupied_connectors,
            faulted_connectors,
            current_queue,
        )
        cached = self._cache.get(key)
        if cached is not None:
            return cached
        return self.predict(
            OccupancyRequest(
                station_id=station_id,
                hour_of_day=hour_of_day,
                is_weekend=is_weekend,
                eta_minutes=eta_minutes,
                total_connectors=total_connectors,
                occupied_connectors=occupied_connectors,
                faulted_connectors=faulted_connectors,
                current_queue=current_queue,
            )
        )

    def predict(self, req: OccupancyRequest) -> OccupancyEstimate:
        """Anlık telemetri ile saatlik baz profili ETA üzerinden regresyonla birleştirir."""
        key: OccupancyCacheKey = (
            req.station_id,
            req.hour_of_day,
            req.is_weekend,
            round(req.eta_minutes, 1),
            req.total_connectors,
            req.occupied_connectors,
            req.faulted_connectors,
            req.current_queue,
        )
        cached = self._cache.get(key)
        if cached is not None:
            return cached

        arrival_hour = int((req.hour_of_day + (req.eta_minutes / 60.0)) % 24)
        baseline = historical_corridor_baseline(arrival_hour, req.is_weekend)
        active = req.total_connectors - req.faulted_connectors
        result = _compute_occupancy_estimate(req, baseline, active)
        self._cache.set(key, result)
        return result
