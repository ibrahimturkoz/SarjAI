"""Faz 3 tahmin modelleri HTTP API uç noktaları."""

from fastapi import APIRouter, HTTPException, Request, status

from app.core.rate_limit import SlidingWindowRateLimiter
from app.models import ChargingCurveEstimator, OccupancyEstimator, RangeEstimator
from app.schemas.models import (
    ChargingEstimate,
    ChargingRequest,
    OccupancyEstimate,
    OccupancyRequest,
    RangeEstimate,
    RangeRequest,
)

models_router = APIRouter(prefix="/api/models", tags=["models"])


def _enforce_models_rate_limit(request: Request) -> None:
    limiter: SlidingWindowRateLimiter = request.app.state.rate_limiter
    client_ip = request.client.host if request.client else "unknown"
    if not limiter.allow(f"models:{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Dakika başına model tahmin sınırına ulaşıldı.",
        )


@models_router.post("/range", response_model=RangeEstimate)
async def predict_range(payload: RangeRequest, request: Request) -> RangeEstimate:
    """Dinamik menzil (v1 hız/eğim + v2 hava/rezerv) tahminini döndürür."""
    _enforce_models_rate_limit(request)
    estimator: RangeEstimator = request.app.state.range_estimator
    return estimator.predict(payload)


@models_router.post("/charging", response_model=ChargingEstimate)
async def predict_charging(
    payload: ChargingRequest,
    request: Request,
) -> ChargingEstimate:
    """CC-CV DC şarj eğrisi (%80 tapering dahil) süre ve maliyet tahminini döndürür."""
    _enforce_models_rate_limit(request)
    estimator: ChargingCurveEstimator = request.app.state.charging_estimator
    return estimator.predict(payload)


@models_router.post("/occupancy", response_model=OccupancyEstimate)
async def predict_occupancy(
    payload: OccupancyRequest,
    request: Request,
) -> OccupancyEstimate:
    """Saatlik baz yoğunluk ve anlık kuyruk regresyonlu doluluk tahminini döndürür."""
    _enforce_models_rate_limit(request)
    estimator: OccupancyEstimator = request.app.state.occupancy_estimator
    return estimator.predict(payload)
