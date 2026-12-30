"""Faz 4 çok kriterli koridor rotalama HTTP API uç noktası."""

from fastapi import APIRouter, HTTPException, Request, status

from app.api.hub import LiveSimulationHub
from app.api.sessions import session_hub
from app.core.rate_limit import SlidingWindowRateLimiter
from app.routing import CorridorRoutePlanner
from app.schemas.routing import RoutePlanRequest, RoutePlanResponse
from app.schemas.vehicle import Vehicle

routing_router = APIRouter(prefix="/api/routing", tags=["routing"])


def _find_vehicle(vehicles: list[Vehicle], vehicle_id: str) -> Vehicle:
    for item in vehicles:
        if item.id == vehicle_id:
            return item
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Araç bulunamadı: {vehicle_id}",
    )


@routing_router.post("/plan", response_model=RoutePlanResponse)
async def plan_corridor_route(
    payload: RoutePlanRequest,
    request: Request,
) -> RoutePlanResponse:
    """Seçilen stratejiye (fastest/economical/safe) göre koridor şarj ve rota planı üretir."""
    limiter: SlidingWindowRateLimiter = request.app.state.rate_limiter
    client_ip = request.client.host if request.client else "unknown"
    if not limiter.allow(f"routing:{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Dakika başına rota planlama sınırına ulaşıldı.",
        )
    hub: LiveSimulationHub = session_hub(request)
    planner: CorridorRoutePlanner = request.app.state.route_planner
    snapshot = hub.snapshot_message()
    matched = (
        _find_vehicle(snapshot.vehicles, payload.vehicle_id)
        if payload.vehicle_id is not None
        else None
    )
    return planner.plan(payload, stations=snapshot.stations, vehicle=matched)
