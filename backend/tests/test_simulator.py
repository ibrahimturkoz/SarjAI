"""Faz 1 simülatör tekrarlanabilirlik, fizik, senaryo ve performans testleri."""

import sys
import time

import pytest

from app.routing.corridor import CORRIDOR_SEGMENTS, project_to_corridor
from app.schemas import (
    Connector,
    ConnectorType,
    OperationalStatus,
    Scenario,
    ScenarioType,
    Station,
    Vehicle,
)
from app.simulator import (
    SimulationEngine,
    SimulationRng,
    build_stations,
    build_vehicles,
    consumption_kwh_per_km,
    derive_station_status,
    haversine_km,
    step_connector,
    step_station,
    step_vehicle,
    trigger_critical_battery,
    trigger_station_fault,
)


def test_same_seed_produces_identical_snapshots() -> None:
    engine_a = SimulationEngine(seed=42, station_count=50, vehicle_count=5)
    engine_b = SimulationEngine(seed=42, station_count=50, vehicle_count=5)
    engine_c = SimulationEngine(seed=99, station_count=50, vehicle_count=5)

    for _ in range(20):
        snap_a = engine_a.step(dt_seconds=60.0)
        snap_b = engine_b.step(dt_seconds=60.0)
    snap_c = engine_c.step(dt_seconds=60.0)

    assert snap_a.model_dump() == snap_b.model_dump()
    assert snap_a.tick == 20
    assert engine_a.tick == 20
    assert snap_a.vehicles != snap_c.vehicles

    reset_snap = engine_a.reset(seed=42)
    assert reset_snap.tick == 0
    assert SimulationRng(42).seed == 42


def test_vehicle_movement_and_battery_physics() -> None:
    rng = SimulationRng(7)
    base_vehicle = Vehicle(
        id="veh-test",
        name="Test EV",
        lat=40.99,
        lon=29.05,
        battery_soc=60.0,
        battery_capacity_kwh=80.0,
        speed_kmh=100.0,
        slope_pct=0.0,
        ambient_temp_c=20.0,
        destination_lat=39.92,
        destination_lon=32.85,
    )
    initial_dist = haversine_km(
        base_vehicle.lat,
        base_vehicle.lon,
        base_vehicle.destination_lat,
        base_vehicle.destination_lon,
    )
    moved = step_vehicle(base_vehicle, rng, dt_seconds=300.0)
    after_dist = haversine_km(
        moved.lat,
        moved.lon,
        moved.destination_lat,
        moved.destination_lon,
    )
    assert after_dist < initial_dist
    assert moved.battery_soc < base_vehicle.battery_soc

    flat_rate = consumption_kwh_per_km(90.0, slope_pct=0.0, ambient_temp_c=20.0)
    harsh_rate = consumption_kwh_per_km(130.0, slope_pct=5.0, ambient_temp_c=-5.0)
    assert harsh_rate > flat_rate

    depleted = base_vehicle.model_copy(update={"battery_soc": 0.0})
    stopped = step_vehicle(depleted, rng, dt_seconds=60.0)
    assert stopped.speed_kmh == 0.0
    assert stopped.lat == depleted.lat

    arrived = base_vehicle.model_copy(
        update={"lat": 39.92, "lon": 32.85, "speed_kmh": 75.0}
    )
    at_dest = step_vehicle(arrived, rng, dt_seconds=60.0)
    assert at_dest.speed_kmh == 0.0

    with pytest.raises(ValueError, match="dt_seconds"):
        step_vehicle(base_vehicle, rng, dt_seconds=0.0)


def test_station_status_derivation_and_transitions() -> None:
    c_avail = Connector(
        id="c1",
        connector_type=ConnectorType.CCS2,
        max_power_kw=180.0,
        status=OperationalStatus.AVAILABLE,
    )
    c_occ = c_avail.model_copy(update={"id": "c2", "status": OperationalStatus.OCCUPIED})
    c_fault = c_avail.model_copy(update={"id": "c3", "status": OperationalStatus.FAULTED})

    assert derive_station_status([c_avail, c_occ]) == OperationalStatus.AVAILABLE
    assert derive_station_status([c_occ, c_fault]) == OperationalStatus.OCCUPIED
    assert derive_station_status([c_fault]) == OperationalStatus.FAULTED

    rng = SimulationRng(123)
    recovered = step_connector(c_fault, rng, fault_prob=0.0, recovery_prob=1.0)
    assert recovered.status == OperationalStatus.AVAILABLE

    forced_fault = step_connector(c_avail, rng, fault_prob=1.0, recovery_prob=0.0)
    assert forced_fault.status == OperationalStatus.FAULTED

    station = Station(
        id="st-1",
        name="Test İstasyon",
        lat=40.8,
        lon=30.0,
        status=OperationalStatus.OCCUPIED,
        connectors=[c_occ],
        queue_count=3,
        price_per_kwh=8.5,
    )
    stepped = step_station(station, rng, fault_prob=1.0, recovery_prob=0.0)
    assert stepped.status == OperationalStatus.FAULTED
    assert stepped.queue_count == 0


def test_scenario_triggers_and_error_handling() -> None:
    engine = SimulationEngine(seed=42, station_count=10, vehicle_count=3)

    crit_snap = engine.trigger_scenario(
        Scenario(
            id="sc-crit",
            scenario_type=ScenarioType.CRITICAL_BATTERY,
            target_vehicle_id="veh-2",
            battery_drop_to_soc=11.5,
        )
    )
    veh_2 = next(v for v in crit_snap.vehicles if v.id == "veh-2")
    assert veh_2.battery_soc == 11.5

    fault_snap = engine.trigger_scenario(
        Scenario(
            id="sc-fault",
            scenario_type=ScenarioType.STATION_FAULT,
            target_station_id="st-3",
        )
    )
    st_3 = next(s for s in fault_snap.stations if s.id == "st-3")
    assert st_3.status == OperationalStatus.FAULTED
    assert all(c.status == OperationalStatus.FAULTED for c in st_3.connectors)

    normal_snap = engine.trigger_scenario(
        Scenario(id="sc-norm", scenario_type=ScenarioType.NORMAL)
    )
    restored_veh_2 = next(v for v in normal_snap.vehicles if v.id == "veh-2")
    restored_st_3 = next(s for s in normal_snap.stations if s.id == "st-3")
    assert restored_veh_2.battery_soc == 70.0
    assert restored_st_3.status == OperationalStatus.AVAILABLE

    with pytest.raises(ValueError, match="not found"):
        trigger_critical_battery(crit_snap.vehicles, target_vehicle_id="veh-999")
    with pytest.raises(ValueError, match="not found"):
        trigger_station_fault(fault_snap.stations, target_station_id="st-999")
    with pytest.raises(ValueError, match="empty"):
        trigger_critical_battery([])
    with pytest.raises(ValueError, match="empty"):
        trigger_station_fault([])
    with pytest.raises(ValueError, match="drop_to_soc"):
        trigger_critical_battery(crit_snap.vehicles, drop_to_soc=150.0)
    with pytest.raises(ValueError, match="at least 1"):
        build_stations(SimulationRng(1), count=0)
    with pytest.raises(ValueError, match="at least 1"):
        build_vehicles(SimulationRng(1), count=0)


@pytest.mark.parametrize("seed", [1, 7, 42, 99])
def test_station_names_match_corridor_location(seed: int) -> None:
    stations = build_stations(SimulationRng(seed), count=50)

    for station in stations:
        hub = station.name.split(" Şarj #")[0]
        km = project_to_corridor(station.lat, station.lon).corridor_km
        nearby_hubs = {
            name
            for seg in CORRIDOR_SEGMENTS
            if seg.start_km <= km <= seg.end_km
            for name in seg.name.split(" – ")
        }
        assert hub in nearby_hubs, f"{station.name} at {km} km"


def test_50_stations_5_vehicles_cpu_budget() -> None:
    engine = SimulationEngine(seed=42, station_count=50, vehicle_count=5)
    ticks = 60
    active_trace = sys.gettrace()
    if active_trace is not None:
        sys.settrace(None)
    try:
        cpu_start = time.process_time()
        for _ in range(ticks):
            engine.step(dt_seconds=60.0)
        cpu_elapsed = time.process_time() - cpu_start
    finally:
        if active_trace is not None:
            sys.settrace(active_trace)

    # 1 sn gerçek zamanlı tick döngüsünde 60 adım = 60 sn duvar zamanı;
    # <%10 CPU bütçesi = 6.0 sn altı; motor tipik olarak <0.2 sn içinde tamamlar.
    cpu_ratio_for_1hz_loop = cpu_elapsed / float(ticks)
    assert cpu_ratio_for_1hz_loop < 0.10
