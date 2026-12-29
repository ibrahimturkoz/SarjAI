"""İstanbul–Ankara koridorunda tohumlu varsayılan araç ve istasyon üreticileri."""

from app.schemas.common import ConnectorType, OperationalStatus
from app.schemas.station import Connector, Station
from app.schemas.vehicle import Vehicle
from app.simulator.corridor_geo import (
    TOTAL_CORRIDOR_KM,
    nearest_hub_name,
    point_at_km,
    project_to_path,
)
from app.simulator.rng import SimulationRng
from app.simulator.stations import derive_station_status

POWER_TIERS_KW: tuple[float, ...] = (60.0, 120.0, 180.0, 300.0)


# Marmara kıyısı ve Sapanca Gölü boyunca istasyonlar yalnız kara tarafına kaydırılır.
_COAST_END_KM = 94.0
_LAKE_END_KM = 135.0


def _station_offset(km: float, raw_km: float) -> float:
    if km < _COAST_END_KM:
        return abs(raw_km) * 0.5
    if km < _LAKE_END_KM:
        return -abs(raw_km) * 0.5
    return raw_km


def _build_connectors(station_idx: int, rng: SimulationRng) -> list[Connector]:
    connector_count = rng.randint(2, 4)
    connectors: list[Connector] = []
    for c_idx in range(1, connector_count + 1):
        c_type = ConnectorType.CCS2 if c_idx % 3 != 0 else ConnectorType.TYPE2
        power = (
            22.0
            if c_type == ConnectorType.TYPE2
            else POWER_TIERS_KW[rng.randint(0, len(POWER_TIERS_KW) - 1)]
        )
        status_roll = rng.next_float()
        if status_roll < 0.04:
            status = OperationalStatus.FAULTED
        elif status_roll < 0.35:
            status = OperationalStatus.OCCUPIED
        else:
            status = OperationalStatus.AVAILABLE
        connectors.append(
            Connector(
                id=f"st-{station_idx}-c-{c_idx}",
                connector_type=c_type,
                max_power_kw=power,
                status=status,
            )
        )
    return connectors


def build_stations(rng: SimulationRng, count: int = 50) -> list[Station]:
    """Koridor boyunca deterministik şarj istasyonu ağı oluşturur."""
    if count < 1:
        msg = "Station count must be at least 1"
        raise ValueError(msg)

    stations: list[Station] = []
    for idx in range(1, count + 1):
        progress = (idx - 1) / max(1, count - 1)
        base_km = progress * TOTAL_CORRIDOR_KM + rng.uniform(-3.0, 3.0)
        km = max(0.0, min(TOTAL_CORRIDOR_KM, base_km))
        lat, lon = point_at_km(km, _station_offset(km, rng.uniform(-2.5, 2.5)))
        hub = nearest_hub_name(project_to_path(lat, lon).km)
        connectors = _build_connectors(idx, rng)
        status = derive_station_status(connectors)
        queue = rng.randint(1, 3) if status == OperationalStatus.OCCUPIED else 0
        price = round(rng.uniform(7.2, 10.5), 2)
        stations.append(
            Station(
                id=f"st-{idx}",
                name=f"{hub} Şarj #{idx}",
                lat=lat,
                lon=lon,
                status=status,
                connectors=connectors,
                queue_count=queue,
                price_per_kwh=price,
            )
        )
    return stations


def build_vehicles(rng: SimulationRng, count: int = 5) -> list[Vehicle]:
    """Koridor üzerinde hareket eden deterministik elektrikli araç filosu oluşturur."""
    if count < 1:
        msg = "Vehicle count must be at least 1"
        raise ValueError(msg)

    vehicles: list[Vehicle] = []
    for idx in range(1, count + 1):
        progress = (idx - 1) / max(1, count)
        # İki çekiliş, eski üretimle aynı rastgele diziyi (SoC, hız, sıcaklık) korur.
        jitter_km = rng.uniform(-1.5, 1.5) + rng.uniform(-1.5, 1.5)
        lat, lon = point_at_km(6.0 + 230.0 * progress + jitter_km)
        vehicles.append(
            Vehicle(
                id=f"veh-{idx}",
                name=f"Araç #{idx}",
                lat=lat,
                lon=lon,
                battery_soc=round(rng.uniform(35.0, 88.0), 2),
                battery_capacity_kwh=88.5 if idx % 2 == 1 else 75.0,
                speed_kmh=round(rng.uniform(85.0, 115.0), 2),
                slope_pct=round(rng.uniform(-2.0, 4.5), 2),
                ambient_temp_c=round(rng.uniform(8.0, 24.0), 1),
                destination_lat=39.9208,
                destination_lon=32.8541,
            )
        )
    return vehicles
