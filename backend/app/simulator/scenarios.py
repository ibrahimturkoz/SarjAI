"""API'den bağımsız saf senaryo tetikleme fonksiyonları (Faz 1)."""

from app.schemas.common import OperationalStatus, ScenarioType
from app.schemas.scenario import Scenario
from app.schemas.station import Station
from app.schemas.vehicle import Vehicle
from app.simulator.stations import derive_station_status


def trigger_critical_battery(
    vehicles: list[Vehicle],
    target_vehicle_id: str | None = None,
    drop_to_soc: float = 12.0,
) -> list[Vehicle]:
    """Hedef aracın (veya ilk aracın) batarya seviyesini kritik düzeye düşürür."""
    if not vehicles:
        msg = "Vehicle list cannot be empty"
        raise ValueError(msg)
    if not (0.0 <= drop_to_soc <= 100.0):
        msg = "drop_to_soc must be within [0.0, 100.0]"
        raise ValueError(msg)

    resolved_id = target_vehicle_id or vehicles[0].id
    matched = False
    updated: list[Vehicle] = []
    for vehicle in vehicles:
        if vehicle.id == resolved_id:
            matched = True
            new_speed = 0.0 if drop_to_soc == 0.0 else vehicle.speed_kmh
            updated.append(
                vehicle.model_copy(
                    update={"battery_soc": round(drop_to_soc, 4), "speed_kmh": new_speed}
                )
            )
        else:
            updated.append(vehicle)

    if not matched:
        msg = f"Vehicle '{resolved_id}' not found"
        raise ValueError(msg)
    return updated


def trigger_station_fault(
    stations: list[Station],
    target_station_id: str | None = None,
) -> list[Station]:
    """Hedef istasyonu (veya ilk istasyonu) tüm soketleriyle arızalı duruma geçirir."""
    if not stations:
        msg = "Station list cannot be empty"
        raise ValueError(msg)

    resolved_id = target_station_id or stations[0].id
    matched = False
    updated: list[Station] = []
    for station in stations:
        if station.id == resolved_id:
            matched = True
            faulted_connectors = [
                conn.model_copy(update={"status": OperationalStatus.FAULTED})
                for conn in station.connectors
            ]
            updated.append(
                station.model_copy(
                    update={
                        "status": OperationalStatus.FAULTED,
                        "connectors": faulted_connectors,
                        "queue_count": 0,
                    }
                )
            )
        else:
            updated.append(station)

    if not matched:
        msg = f"Station '{resolved_id}' not found"
        raise ValueError(msg)
    return updated


def _restore_station(station: Station) -> Station:
    restored = [
        conn.model_copy(
            update={
                "status": (
                    OperationalStatus.AVAILABLE
                    if conn.status == OperationalStatus.FAULTED
                    else conn.status
                )
            }
        )
        for conn in station.connectors
    ]
    return station.model_copy(
        update={"connectors": restored, "status": derive_station_status(restored)}
    )


def trigger_normal_scenario(
    vehicles: list[Vehicle],
    stations: list[Station],
    target_vehicle_id: str | None = None,
    target_station_id: str | None = None,
) -> tuple[list[Vehicle], list[Station]]:
    """Arızalı soketleri ve kritik bataryalı hedef aracı normal çalışma durumuna döndürür."""
    next_vehicles: list[Vehicle] = []
    for vehicle in vehicles:
        should_restore = target_vehicle_id is None or vehicle.id == target_vehicle_id
        if should_restore and vehicle.battery_soc < 25.0:
            next_vehicles.append(
                vehicle.model_copy(
                    update={
                        "battery_soc": 70.0,
                        "speed_kmh": max(vehicle.speed_kmh, 85.0),
                    }
                )
            )
        else:
            next_vehicles.append(vehicle)

    next_stations: list[Station] = []
    for station in stations:
        should_restore = target_station_id is None or station.id == target_station_id
        next_stations.append(_restore_station(station) if should_restore else station)

    return next_vehicles, next_stations


def apply_scenario(
    vehicles: list[Vehicle],
    stations: list[Station],
    scenario: Scenario,
) -> tuple[list[Vehicle], list[Station]]:
    """Verilen Scenario şemasına göre ilgili senaryo dönüşümünü uygular."""
    if scenario.scenario_type == ScenarioType.CRITICAL_BATTERY:
        target_soc = (
            scenario.battery_drop_to_soc
            if scenario.battery_drop_to_soc is not None
            else 12.0
        )
        return (
            trigger_critical_battery(vehicles, scenario.target_vehicle_id, target_soc),
            list(stations),
        )
    if scenario.scenario_type == ScenarioType.STATION_FAULT:
        return (
            list(vehicles),
            trigger_station_fault(stations, scenario.target_station_id),
        )
    return trigger_normal_scenario(
        vehicles,
        stations,
        target_vehicle_id=scenario.target_vehicle_id,
        target_station_id=scenario.target_station_id,
    )
