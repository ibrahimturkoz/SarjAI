"""Faz 5 AI karar ajanı çoklu istasyon öneri HTTP API uç noktası."""

from fastapi import APIRouter, HTTPException, Request, status

from app.agent import ChargingDecisionAgent, InsufficientCandidatesError
from app.api.hub import LiveSimulationHub
from app.core.rate_limit import SlidingWindowRateLimiter
from app.schemas.agent import AgentRecommendRequest, AgentRecommendResponse
from app.schemas.vehicle import Vehicle

agent_router = APIRouter(prefix="/api/agent", tags=["agent"])


def _find_vehicle(vehicles: list[Vehicle], vehicle_id: str) -> Vehicle:
    for item in vehicles:
        if item.id == vehicle_id:
            return item
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Araç bulunamadı: {vehicle_id}",
    )


@agent_router.post("/recommend", response_model=AgentRecommendResponse)
async def recommend_charging_station(
    payload: AgentRecommendRequest,
    request: Request,
) -> AgentRecommendResponse:
    """Hız sınırlamalı, çok kriterli puanlama ve güvenli LLM/fallback şarj önerisi üretir."""
    limiter: SlidingWindowRateLimiter = request.app.state.rate_limiter
    client_ip = request.client.host if request.client else "unknown"
    if not limiter.allow(f"agent:{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Dakika başına ajan öneri sınırına ulaşıldı.",
        )

    hub: LiveSimulationHub = request.app.state.hub
    agent: ChargingDecisionAgent = request.app.state.decision_agent
    snapshot = hub.snapshot_message()
    vehicle = _find_vehicle(snapshot.vehicles, payload.vehicle_id)
    try:
        return await agent.recommend(payload, vehicle=vehicle, stations=snapshot.stations)
    except InsufficientCandidatesError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
