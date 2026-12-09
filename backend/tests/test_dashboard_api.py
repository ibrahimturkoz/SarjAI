"""Faz 2 WebSocket origin/şema/delta ve DEMO_MODE senaryo tetikleme testleri."""

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.core.config import Settings
from app.main import create_app


def test_get_initial_state_returns_full_snapshot() -> None:
    client = TestClient(create_app(Settings(demo_mode=True, sim_seed=42)))
    response = client.get("/api/state")
    assert response.status_code == 200
    payload = response.json()
    assert payload["type"] == "snapshot"
    assert payload["demo_mode"] is True
    assert len(payload["stations"]) == 50
    assert len(payload["vehicles"]) == 5


def test_scenario_trigger_demo_mode_rate_limit_and_delta() -> None:
    prod_client = TestClient(create_app(Settings(demo_mode=False)))
    forbidden = prod_client.post(
        "/api/scenarios/trigger",
        json={"id": "sc-1", "scenario_type": "station_fault", "target_station_id": "st-1"},
    )
    assert forbidden.status_code == 403

    limited_client = TestClient(
        create_app(Settings(demo_mode=True, rate_limit_per_min=2))
    )
    ok_1 = limited_client.post(
        "/api/scenarios/trigger",
        json={
            "id": "sc-1",
            "scenario_type": "critical_battery",
            "target_vehicle_id": "veh-1",
            "battery_drop_to_soc": 11.0,
        },
    )
    assert ok_1.status_code == 200
    delta_1 = ok_1.json()
    assert delta_1["type"] == "delta"
    assert len(delta_1["vehicles"]) == 1
    assert delta_1["vehicles"][0]["id"] == "veh-1"
    assert delta_1["vehicles"][0]["battery_soc"] == 11.0
    assert delta_1["stations"] == []

    not_found = limited_client.post(
        "/api/scenarios/trigger",
        json={"id": "sc-404", "scenario_type": "station_fault", "target_station_id": "st-999"},
    )
    assert not_found.status_code == 404

    throttled = limited_client.post(
        "/api/scenarios/trigger",
        json={"id": "sc-3", "scenario_type": "normal"},
    )
    assert throttled.status_code == 429


def test_websocket_origin_allowlist_delta_and_schema_validation() -> None:
    settings = Settings(demo_mode=True, allowed_origins="http://localhost:5173")
    client = TestClient(create_app(settings))

    with (
        pytest.raises(WebSocketDisconnect) as bad_origin,
        client.websocket_connect(
            "/ws/live",
            headers={"origin": "https://attacker.example"},
        ),
    ):
        pass
    assert bad_origin.value.code == 1008

    with (
        pytest.raises(WebSocketDisconnect) as missing_origin,
        client.websocket_connect("/ws/live"),
    ):
        pass
    assert missing_origin.value.code == 1008

    with client.websocket_connect(
        "/ws/live",
        headers={"origin": "http://localhost:5173"},
    ) as ws:
        initial = ws.receive_json()
        assert initial["type"] == "snapshot"
        assert len(initial["stations"]) == 50

        ws.send_json({"action": "ping"})
        pong = ws.receive_json()
        assert pong == {"type": "delta", "tick": 0, "vehicles": [], "stations": []}

        ws.send_json({"action": "step"})
        step_delta = ws.receive_json()
        assert step_delta["type"] == "delta"
        assert step_delta["tick"] == 1
        assert len(step_delta["vehicles"]) <= 5
        assert len(step_delta["stations"]) < 50

        ws.send_json({"action": "invalid_command", "extra": "blocked"})
        err_msg = ws.receive_json()
        assert err_msg["type"] == "error"
        with pytest.raises(WebSocketDisconnect) as schema_close:
            ws.receive_json()
        assert schema_close.value.code == 1008
