"""Origin allowlist ve mesaj şeması doğrulamalı canlı WebSocket akışı."""

import asyncio
import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status
from pydantic import ValidationError

from app.api.hub import LiveSimulationHub
from app.core.config import Settings
from app.schemas.ws import WsClientCommand, WsDeltaMessage, WsErrorMessage

ws_router = APIRouter(tags=["websocket"])


def _is_allowed_origin(websocket: WebSocket, settings: Settings) -> bool:
    origin = websocket.headers.get("origin")
    return origin is not None and origin in settings.allowed_origins_list


async def _handle_client_text(
    raw_text: str,
    websocket: WebSocket,
    hub: LiveSimulationHub,
) -> bool:
    try:
        parsed = json.loads(raw_text)
        command = WsClientCommand.model_validate(parsed)
    except (json.JSONDecodeError, ValidationError):
        err = WsErrorMessage(detail="Geçersiz WebSocket komut şeması.")
        await websocket.send_json(err.model_dump(mode="json"))
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return False

    if command.action == "step":
        delta = hub.step_and_diff(dt_seconds=15.0)
        await hub.broadcast_delta(delta)
    else:
        pong = WsDeltaMessage(tick=hub.tick, vehicles=[], stations=[])
        await websocket.send_json(pong.model_dump(mode="json"))
    return True


@ws_router.websocket("/ws/live")
async def live_simulation_ws(websocket: WebSocket) -> None:
    """İlk bağlantıda snapshot, sonraki adımlarda ≤1 sn gecikmeli delta akışı sunar."""
    settings: Settings = websocket.app.state.settings
    if not _is_allowed_origin(websocket, settings):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    hub: LiveSimulationHub = websocket.app.state.hub
    await websocket.accept()
    hub.connect(websocket)
    try:
        await websocket.send_json(hub.snapshot_message().model_dump(mode="json"))
        while True:
            try:
                raw_text = await asyncio.wait_for(websocket.receive_text(), timeout=1.0)
            except asyncio.TimeoutError:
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
