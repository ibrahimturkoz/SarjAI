"""Koridor, istasyon ve araç konumlarının gerçek coğrafyayla uyum testleri."""

import pytest

from app.routing import CorridorRoutePlanner
from app.schemas.routing import RoutePlanRequest
from app.simulator import SimulationEngine, SimulationRng, haversine_km, step_vehicle
from app.simulator.corridor_geo import (
    CORRIDOR_PATH,
    CORRIDOR_WAYPOINTS,
    TOTAL_CORRIDOR_KM,
    point_at_km,
    project_to_path,
)
from app.simulator.presets import build_stations, build_vehicles

# Gerçek ilçe/bölge merkezleri.
REAL_CENTERS: dict[str, tuple[float, float]] = {
    "Kadıköy": (40.990, 29.030),
    "Ataşehir": (40.990, 29.125),
    "Kartal": (40.890, 29.190),
    "Gebze": (40.800, 29.430),
    "İzmit": (40.765, 29.940),
    "Sapanca": (40.690, 30.270),
    "Hendek": (40.800, 30.750),
    "Düzce": (40.840, 31.160),
    "Kaynaşlı": (40.775, 31.320),
    "Bolu Dağı": (40.740, 31.450),
    "Gerede": (40.800, 32.200),
    "Kızılcahamam": (40.470, 32.650),
    "Kazan": (40.230, 32.680),
    "Etimesgut": (39.950, 32.670),
    "Çankaya": (39.920, 32.855),
}


def test_corridor_hubs_are_near_real_locations() -> None:
    assert [wp[0] for wp in CORRIDOR_WAYPOINTS] == list(REAL_CENTERS)
    for name, _, lat, lon, _, _ in CORRIDOR_WAYPOINTS:
        assert haversine_km(lat, lon, *REAL_CENTERS[name]) < 8.0, name

    kms = [pt.km for pt in CORRIDOR_PATH]
    assert kms == sorted(set(kms))
    assert kms[-1] == TOTAL_CORRIDOR_KM
    assert len(CORRIDOR_PATH) + 12 <= 64  # 10 durak + başlangıç + varış


@pytest.mark.parametrize("seed", [1, 42, 99])
def test_stations_stay_beside_road_near_their_hub(seed: int) -> None:
    for station in build_stations(SimulationRng(seed)):
        hub = station.name.split(" Şarj #")[0]
        assert project_to_path(station.lat, station.lon).offset_km < 3.0
        assert haversine_km(station.lat, station.lon, *REAL_CENTERS[hub]) < 45.0


def test_vehicles_follow_road_until_destination() -> None:
    engine = SimulationEngine(seed=42)
    snap = engine.snapshot()
    for _ in range(20):
        snap = engine.step(dt_seconds=600.0)
        for vehicle in snap.vehicles:
            assert project_to_path(vehicle.lat, vehicle.lon).offset_km < 0.1

    rng = SimulationRng(3)
    lat, lon = point_at_km(440.0)
    near_end = build_vehicles(rng, count=1)[0].model_copy(
        update={"lat": lat, "lon": lon, "battery_soc": 80.0}
    )
    arrived = step_vehicle(near_end, rng, dt_seconds=900.0)
    assert (arrived.lat, arrived.lon) == (near_end.destination_lat, near_end.destination_lon)
    assert arrived.speed_kmh == 0.0


def test_vehicle_off_corridor_moves_directly() -> None:
    rng = SimulationRng(3)
    vehicle = build_vehicles(rng, count=1)[0].model_copy(
        update={"lat": 39.0, "lon": 28.0, "destination_lat": 39.0, "destination_lon": 29.0}
    )
    moved = step_vehicle(vehicle, rng, dt_seconds=300.0)
    assert moved.lat == 39.0
    assert moved.lon > 28.0


@pytest.mark.parametrize("reverse", [False, True])
def test_route_waypoints_follow_road_in_both_directions(reverse: bool) -> None:
    ends = [(41.0, 29.05), (39.9208, 32.8541)]
    (o_lat, o_lon), (d_lat, d_lon) = ends[::-1] if reverse else ends
    plan = CorridorRoutePlanner().plan(
        RoutePlanRequest(
            origin_lat=o_lat,
            origin_lon=o_lon,
            destination_lat=d_lat,
            destination_lon=d_lon,
            battery_soc=60.0,
        ),
        build_stations(SimulationRng(42)),
    )
    kms = [project_to_path(wp.lat, wp.lon).km for wp in plan.waypoints]
    assert kms == sorted(kms, reverse=reverse)
    assert any(wp.label == "Gerede" for wp in plan.waypoints)
