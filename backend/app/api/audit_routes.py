"""Faz 8 karar denetim günlüğü sorgulama (/api/audit/events) ve rapor dışa aktarma uçları."""

import sqlite3
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request, status
from fastapi.responses import JSONResponse, PlainTextResponse, Response

from app.api.hub import LiveSimulationHub
from app.api.sessions import session_hub, session_store
from app.core.audit import AuditLogStore
from app.core.audit_report import build_trip_audit_report, render_trip_report_markdown
from app.core.rate_limit import SlidingWindowRateLimiter
from app.schemas.audit import (
    AuditCategory,
    AuditEventListResponse,
    AuditExportFormat,
)

audit_router = APIRouter(prefix="/api/audit", tags=["audit"])

_SAFE_ID_PATTERN = r"^[A-Za-z0-9_-]{1,64}$"


def _enforce_audit_export_limit(request: Request) -> None:
    limiter: SlidingWindowRateLimiter = request.app.state.rate_limiter
    client_ip = request.client.host if request.client else "unknown"
    if not limiter.allow(f"audit-export:{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Dakika başına rapor dışa aktarma sınırına ulaşıldı.",
        )


@audit_router.get("/events", response_model=AuditEventListResponse)
async def get_audit_events(
    request: Request,
    vehicle_id: Annotated[str | None, Query(pattern=_SAFE_ID_PATTERN)] = None,
    category: AuditCategory | None = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> AuditEventListResponse:
    """Kaydedilen anomali ve ajan kararlarını zaman damgalı olarak sorgular."""
    store: AuditLogStore = session_store(request)
    hub: LiveSimulationHub = session_hub(request)
    try:
        events, total = store.list_events(
            vehicle_id=vehicle_id,
            category=category,
            limit=limit,
        )
    except sqlite3.Error:
        events, total = [], 0
    return AuditEventListResponse(
        total=total,
        seed=hub.seed,
        tick=hub.tick,
        events=events,
    )


@audit_router.get("/export")
async def export_trip_audit_report(
    request: Request,
    format: AuditExportFormat = "json",
    vehicle_id: Annotated[str | None, Query(pattern=_SAFE_ID_PATTERN)] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
) -> Response:
    """Sefer analiz raporunu doğrulanmış JSON veya Markdown (.md) olarak dışa aktarır."""
    _enforce_audit_export_limit(request)
    store: AuditLogStore = session_store(request)
    hub: LiveSimulationHub = session_hub(request)
    try:
        events, _ = store.list_events(vehicle_id=vehicle_id, limit=limit)
    except sqlite3.Error:
        events = []
    report = build_trip_audit_report(
        events=events,
        seed=hub.seed,
        active_tick=hub.tick,
        vehicle_filter=vehicle_id,
    )
    suffix = f"-{vehicle_id}" if vehicle_id else ""
    base_name = f"sarjai-sefer-raporu-seed{hub.seed}{suffix}"
    if format == "md":
        markdown = render_trip_report_markdown(report)
        return PlainTextResponse(
            content=markdown,
            media_type="text/markdown; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="{base_name}.md"',
            },
        )
    return JSONResponse(
        content=report.model_dump(mode="json"),
        headers={
            "Content-Disposition": f'attachment; filename="{base_name}.json"',
        },
    )
