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

    await _apply_ws_command(command, websocket, hub)
    return True


@ws_router.websocket("/ws/live")
async def live_simulation_ws(websocket: WebSocket) -> None:
    """İlk bağlantıda snapshot, sonraki adımlarda hız senkronlu delta akışı sunar."""
    settings: Settings = websocket.app.state.settings
    if not _is_allowed_origin(websocket, settings):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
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
