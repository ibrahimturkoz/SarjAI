"""Simülasyon adımları arasındaki farkı (delta) hesaplayan yardımcılar."""

from app.schemas.ws import WsDeltaMessage, WsSnapshotMessage
from app.simulator.engine import SimulationSnapshot


def to_snapshot_message(
    snapshot: SimulationSnapshot,
    demo_mode: bool,
) -> WsSnapshotMessage:
    """Tam simülasyon durumunu WebSocket snapshot mesajına dönüştürür."""
    return WsSnapshotMessage(
        tick=snapshot.tick,
        demo_mode=demo_mode,
        vehicles=snapshot.vehicles,
        stations=snapshot.stations,
    )


def compute_delta(
    previous: SimulationSnapshot,
    current: SimulationSnapshot,
) -> WsDeltaMessage:
    """İki snapshot arasında yalnızca değişen araç ve istasyonları çıkarır."""
    prev_vehicles = {item.id: item for item in previous.vehicles}
    prev_stations = {item.id: item for item in previous.stations}

    changed_vehicles = [
        vehicle
        for vehicle in current.vehicles
        if prev_vehicles.get(vehicle.id) != vehicle
    ]
    changed_stations = [
        station
        for station in current.stations
        if prev_stations.get(station.id) != station
    ]
    return WsDeltaMessage(
        tick=current.tick,
        vehicles=changed_vehicles,
        stations=changed_stations,
    )
