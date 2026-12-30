"""HTTP API uç noktaları: sağlık, anlık durum ve DEMO_MODE senaryo tetikleme."""

import sqlite3

from fastapi import APIRouter, HTTPException, Request, status

from app.api.hub import LiveSimulationHub
from app.api.sessions import session_hub, session_store
from app.core.audit import AuditLogStore
from app.core.config import Settings
from app.core.rate_limit import SlidingWindowRateLimiter
from app.schemas.common import HealthResponse
from app.schemas.scenario import Scenario
from app.schemas.ws import WsDeltaMessage, WsSnapshotMessage

api_router = APIRouter(prefix="/api", tags=["system"])


@api_router.get("/health", response_model=HealthResponse)
async def get_health(request: Request) -> HealthResponse:
    """Servis çalışma durumunu ve aktif faz bilgisini döndürür."""
    settings: Settings = request.app.state.settings
    return HealthResponse(
        status="ok",
        phase="9-hardening-demo",
        demo_mode=settings.demo_mode,
    )


@api_router.get("/state", response_model=WsSnapshotMessage)
async def get_initial_state(request: Request) -> WsSnapshotMessage:
    """Dashboard ilk yüklemesi için anlık simülasyon durumunu döndürür."""
    hub: LiveSimulationHub = session_hub(request)
    return hub.snapshot_message()


@api_router.post("/scenarios/trigger", response_model=WsDeltaMessage)
async def trigger_scenario_endpoint(
    scenario: Scenario,
    request: Request,
) -> WsDeltaMessage:
    """DEMO_MODE aktifken hız sınırlamalı olarak senaryo tetikler ve delta yayar."""
    settings: Settings = request.app.state.settings
    if not settings.demo_mode:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Senaryo tetikleme yalnızca DEMO_MODE=true iken aktiftir.",
        )

    limiter: SlidingWindowRateLimiter = request.app.state.rate_limiter
    client_ip = request.client.host if request.client else "unknown"
    if not limiter.allow(client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Dakika başına senaryo tetikleme sınırına ulaşıldı.",
        )

    hub: LiveSimulationHub = session_hub(request)
    try:
        delta = hub.trigger_and_diff(scenario)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc

    store: AuditLogStore = session_store(request)
    try:
        store.record_scenario(scenario=scenario, tick=hub.tick, seed=hub.seed)
    except sqlite3.Error:
        delta = delta
    await hub.broadcast_delta(delta)
    return delta
