"""Faz 7 simülasyon akış kontrolü (1x/2x/5x/Duraklat/Adım/Seed) ve telemetri profili testleri."""

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_simulation_control_pause_speed_step_and_seed_reset() -> None:
    client = TestClient(create_app(Settings(demo_mode=True, sim_seed=42)))

    init_ctrl = client.get("/api/simulation/control")
    assert init_ctrl.status_code == 200
    assert init_ctrl.json() == {
        "paused": False,
        "speed_multiplier": 1,
        "tick": 0,
        "seed": 42,
    }

    paused = client.post("/api/simulation/control", json={"action": "pause"})
    assert paused.status_code == 200
    assert paused.json()["control"]["paused"] is True

    speed_5x = client.post(
        "/api/simulation/control",
        json={"action": "set_speed", "speed_multiplier": 5},
    )
    assert speed_5x.status_code == 200
    assert speed_5x.json()["control"]["speed_multiplier"] == 5

    step_res = client.post("/api/simulation/control", json={"action": "step"})
    assert step_res.status_code == 200
    step_body = step_res.json()
    assert step_body["control"]["tick"] == 1
    assert step_body["delta"]["type"] == "delta"
    assert step_body["delta"]["tick"] == 1

    resumed = client.post("/api/simulation/control", json={"action": "resume"})
    assert resumed.status_code == 200
    assert resumed.json()["control"]["paused"] is False

    reset_res = client.post(
        "/api/simulation/control",
        json={"action": "reset", "seed": 99},
    )
    assert reset_res.status_code == 200
    reset_body = reset_res.json()
    assert reset_body["control"]["tick"] == 0
    assert reset_body["control"]["seed"] == 99
    assert reset_body["snapshot"]["type"] == "snapshot"
    assert len(reset_body["snapshot"]["vehicles"]) == 5


def test_simulation_control_validation_demo_guard_and_rate_limit() -> None:
    prod_client = TestClient(create_app(Settings(demo_mode=False)))
    forbidden = prod_client.post("/api/simulation/control", json={"action": "pause"})
    assert forbidden.status_code == 403

    demo_client = TestClient(
        create_app(Settings(demo_mode=True, rate_limit_per_min=2))
    )
    missing_speed = demo_client.post(
        "/api/simulation/control",
        json={"action": "set_speed"},
    )
    assert missing_speed.status_code == 422

    invalid_speed = demo_client.post(
        "/api/simulation/control",
        json={"action": "set_speed", "speed_multiplier": 3},
    )
    assert invalid_speed.status_code == 422

    assert demo_client.post("/api/simulation/control", json={"action": "pause"}).status_code == 200
    assert demo_client.post("/api/simulation/control", json={"action": "resume"}).status_code == 200
    throttled = demo_client.post("/api/simulation/control", json={"action": "pause"})
    assert throttled.status_code == 429


def test_websocket_pause_resume_and_speed_commands_sync_with_hub() -> None:
    settings = Settings(demo_mode=True, allowed_origins="http://localhost:5173")
    app = create_app(settings)
    client = TestClient(app)

    with client.websocket_connect(
        "/ws/live",
        headers={"origin": "http://localhost:5173"},
    ) as ws:
        initial = ws.receive_json()
        assert initial["type"] == "snapshot"

        ws.send_json({"action": "pause"})
        ack_pause = ws.receive_json()
        assert ack_pause == {"type": "delta", "tick": 0, "vehicles": [], "stations": []}
        assert client.get("/api/simulation/control").json()["paused"] is True

        ws.send_json({"action": "set_speed", "speed_multiplier": 2})
        ack_speed = ws.receive_json()
        assert ack_speed["tick"] == 0
        assert client.get("/api/simulation/control").json()["speed_multiplier"] == 2

        ws.send_json({"action": "resume"})
        ws.receive_json()
        assert client.get("/api/simulation/control").json()["paused"] is False


def test_vehicle_telemetry_profile_returns_cc_cv_taper_and_corridor_elevation() -> None:
    client = TestClient(create_app(Settings(demo_mode=True, sim_seed=42)))

    unknown = client.get("/api/telemetry/profile/veh-missing")
    assert unknown.status_code == 404

    client.post(
        "/api/scenarios/trigger",
        json={
            "id": "sc-low-soc",
            "scenario_type": "critical_battery",
            "target_vehicle_id": "veh-1",
            "battery_drop_to_soc": 18.0,
        },
    )

    res = client.get("/api/telemetry/profile/veh-1?strategy=fastest&target_soc=95")
    assert res.status_code == 200
    body = res.json()
    assert body["vehicle_id"] == "veh-1"
    assert body["taper_knee_soc_pct"] == 80.0
    assert body["charging"]["taper_minutes_above_80"] > 0.0

    pts = body["charging"]["curve_points"]
    knee = min(pts, key=lambda p: abs(p["soc_pct"] - 80.0))
    tail = pts[-1]
    assert tail["power_kw"] < knee["power_kw"]

    corridor = body["corridor_points"]
    assert len(corridor) >= 4
    assert body["peak_elevation_m"] > 300.0
    stops = [pt for pt in corridor if pt["is_charging_stop"]]
    assert len(stops) >= 1
    assert stops[0]["soc_pct"] > stops[0]["soc_jump_from_pct"]
