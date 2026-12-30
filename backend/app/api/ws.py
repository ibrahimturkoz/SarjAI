"""Origin allowlist ve mesaj şeması doğrulamalı canlı WebSocket akışı."""

import asyncio
import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status
from pydantic import ValidationError

from app.api.hub import LiveSimulationHub
from app.api.sessions import MAX_WS_PER_SESSION, SESSION_COOKIE, SessionManager, VisitorSession
from app.core.config import Settings
from app.schemas.ws import WsClientCommand, WsDeltaMessage, WsErrorMessage

ws_router = APIRouter(tags=["websocket"])


def _is_allowed_origin(websocket: WebSocket, settings: Settings) -> bool:
    origin = websocket.headers.get("origin")
    return origin is not None and origin in settings.allowed_origins_list


async def _apply_ws_command(
    command: WsClientCommand,
    websocket: WebSocket,
    hub: LiveSimulationHub,
) -> None:
    if command.action == "step":
        delta = hub.step_and_diff(dt_seconds=15.0)
        await hub.broadcast_delta(delta)
        return
    if command.action == "pause":
        hub.set_paused(True)
    elif command.action == "resume":
        hub.set_paused(False)
    elif command.action == "set_speed" and command.speed_multiplier is not None:
        hub.set_speed(command.speed_multiplier)
    ack = WsDeltaMessage(tick=hub.tick, vehicles=[], stations=[])
    await websocket.send_json(ack.model_dump(mode="json"))


async def _reject(websocket: WebSocket, detail: str) -> bool:
    await websocket.send_json(WsErrorMessage(detail=detail).model_dump(mode="json"))
    await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
    return False


async def _handle_client_text(
    raw_text: str,
    websocket: WebSocket,
    hub: LiveSimulationHub,
) -> bool:
    try:
        parsed = json.loads(raw_text)
        command = WsClientCommand.model_validate(parsed)
    except (json.JSONDecodeError, ValidationError):
        return await _reject(websocket, "Geçersiz WebSocket komut şeması.")

    if hub.managed and command.action != "ping":
        return await _reject(websocket, "Simülasyon komutları yalnızca HTTP API ile kabul edilir.")
    await _apply_ws_command(command, websocket, hub)
    return True


def _find_session(websocket: WebSocket, manager: SessionManager) -> VisitorSession | None:
    token = websocket.cookies.get(SESSION_COOKIE, "")
    if not manager.is_valid(token) or manager.client_count >= LiveSimulationHub.MAX_WS_CLIENTS:
        return None
    ip = websocket.client.host if websocket.client else "unknown"
    session = manager.resolve(token, ip)
    if session is None or session.hub.client_count >= MAX_WS_PER_SESSION:
        return None
    return session


async def _serve_managed(websocket: WebSocket, manager: SessionManager) -> None:
    session = _find_session(websocket, manager)
    if session is None:
        await websocket.close(code=status.WS_1013_TRY_AGAIN_LATER)
        return
    hub = session.hub
    await websocket.accept()
    hub.connect(websocket)
    try:
        await websocket.send_json(hub.snapshot_message().model_dump(mode="json"))
        while await _handle_client_text(await websocket.receive_text(), websocket, hub):
            pass
    except (WebSocketDisconnect, RuntimeError):
        pass
    finally:
        hub.disconnect(websocket)
        manager.touch(session)


@ws_router.websocket("/ws/live")
async def live_simulation_ws(websocket: WebSocket) -> None:
    """İlk bağlantıda snapshot, sonraki adımlarda hız senkronlu delta akışı sunar."""
    settings: Settings = websocket.app.state.settings
    if not _is_allowed_origin(websocket, settings):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    manager: SessionManager | None = websocket.app.state.sessions
    if manager is not None:
        await _serve_managed(websocket, manager)
        return

    hub: LiveSimulationHub = websocket.app.state.hub
    if hub.client_count >= hub.MAX_WS_CLIENTS:
        await websocket.close(code=status.WS_1013_TRY_AGAIN_LATER)
        return
    await websocket.accept()
    hub.connect(websocket)
    try:
        await websocket.send_json(hub.snapshot_message().model_dump(mode="json"))
        while True:
            try:
                raw_text = await asyncio.wait_for(
                    websocket.receive_text(),
                    timeout=hub.ws_tick_timeout(),
                )
            except asyncio.TimeoutError:
                if not hub.paused:
                    delta = hub.step_and_diff(dt_seconds=10.0)
                    await hub.broadcast_delta(delta)
                continue

            keep_open = await _handle_client_text(raw_text, websocket, hub)
            if not keep_open:
                break
    except WebSocketDisconnect:
        pass
    finally:
        hub.disconnect(websocket)
