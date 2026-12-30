"""Faz 5/6 AI karar ajanı öneri ve açıklanabilir yeniden planlama HTTP API uç noktaları."""

import sqlite3

from fastapi import APIRouter, HTTPException, Request, status

from app.agent import ChargingDecisionAgent, InsufficientCandidatesError
from app.api.hub import LiveSimulationHub
from app.api.sessions import session_hub, session_store
from app.core.audit import AuditLogStore
from app.core.rate_limit import SlidingWindowRateLimiter
from app.schemas.agent import AgentRecommendRequest, AgentRecommendResponse
from app.schemas.replan import AgentReplanRequest, AgentReplanResponse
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


def _enforce_agent_rate_limit(request: Request) -> None:
    limiter: SlidingWindowRateLimiter = request.app.state.rate_limiter
    client_ip = request.client.host if request.client else "unknown"
    if not limiter.allow(f"agent:{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Dakika başına ajan öneri sınırına ulaşıldı.",
        )


@agent_router.post("/recommend", response_model=AgentRecommendResponse)
async def recommend_charging_station(
    payload: AgentRecommendRequest,
    request: Request,
) -> AgentRecommendResponse:
    """Hız sınırlamalı, çok kriterli puanlama ve güvenli LLM/fallback şarj önerisi üretir."""
    _enforce_agent_rate_limit(request)
    hub: LiveSimulationHub = session_hub(request)
    agent: ChargingDecisionAgent = request.app.state.decision_agent
    snapshot = hub.snapshot_message()
    vehicle = _find_vehicle(snapshot.vehicles, payload.vehicle_id)
    try:
        result = await agent.recommend(payload, vehicle=vehicle, stations=snapshot.stations)
    except InsufficientCandidatesError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    store: AuditLogStore = session_store(request)
    try:
        store.record_recommendation(response=result, tick=hub.tick, seed=hub.seed)
    except sqlite3.Error:
        return result
    return result


@agent_router.post("/replan", response_model=AgentReplanResponse)
async def replan_charging_route(
    payload: AgentReplanRequest,
    request: Request,
) -> AgentReplanResponse:
    """Anomali veya strateji değişiminde eski-yeni karşılaştırmalı yeniden planlama üretir."""
    _enforce_agent_rate_limit(request)
    hub: LiveSimulationHub = session_hub(request)
    agent: ChargingDecisionAgent = request.app.state.decision_agent
    snapshot = hub.snapshot_message()
    vehicle = _find_vehicle(snapshot.vehicles, payload.vehicle_id)
    try:
        result = await agent.replan(payload, vehicle=vehicle, stations=snapshot.stations)
    except InsufficientCandidatesError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    store: AuditLogStore = session_store(request)
    try:
        store.record_replan(response=result, tick=hub.tick, seed=hub.seed)
    except sqlite3.Error:
        return result
    return result
