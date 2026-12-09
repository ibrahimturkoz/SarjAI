"""İstasyon soket doluluk, kuyruk ve arıza geçiş simülasyonu."""

from app.schemas.common import OperationalStatus
from app.schemas.station import Connector, Station
from app.simulator.rng import SimulationRng


def derive_station_status(connectors: list[Connector]) -> OperationalStatus:
    """Soket durumlarından istasyonun genel operasyonel durumunu türetir."""
    if all(conn.status == OperationalStatus.FAULTED for conn in connectors):
        return OperationalStatus.FAULTED
    if any(conn.status == OperationalStatus.AVAILABLE for conn in connectors):
        return OperationalStatus.AVAILABLE
    return OperationalStatus.OCCUPIED


def step_connector(
    connector: Connector,
    rng: SimulationRng,
    fault_prob: float = 0.005,
    recovery_prob: float = 0.05,
) -> Connector:
    """Tekil şarj soketinin bir sonraki adımdaki durumunu belirler."""
    roll = rng.next_float()
    if connector.status == OperationalStatus.FAULTED:
        next_status = (
            OperationalStatus.AVAILABLE
            if roll < recovery_prob
            else OperationalStatus.FAULTED
        )
    elif roll < fault_prob:
        next_status = OperationalStatus.FAULTED
    elif connector.status == OperationalStatus.AVAILABLE:
        next_status = (
            OperationalStatus.OCCUPIED
            if rng.next_float() < 0.18
            else OperationalStatus.AVAILABLE
        )
    else:
        next_status = (
            OperationalStatus.AVAILABLE
            if rng.next_float() < 0.22
            else OperationalStatus.OCCUPIED
        )
    return connector.model_copy(update={"status": next_status})


def _next_queue_count(
    current_queue: int,
    status: OperationalStatus,
    rng: SimulationRng,
) -> int:
    if status == OperationalStatus.FAULTED:
        return 0
    if status == OperationalStatus.OCCUPIED:
        delta = rng.randint(0, 2) - rng.randint(0, 1)
        return min(100, max(0, current_queue + delta))
    return max(0, current_queue - rng.randint(1, 2))


def step_station(
    station: Station,
    rng: SimulationRng,
    fault_prob: float = 0.005,
    recovery_prob: float = 0.05,
) -> Station:
    """İstasyonun soketlerini, genel durumunu ve bekleme kuyruğunu günceller."""
    updated_connectors = [
        step_connector(conn, rng, fault_prob=fault_prob, recovery_prob=recovery_prob)
        for conn in station.connectors
    ]
    new_status = derive_station_status(updated_connectors)
    new_queue = _next_queue_count(station.queue_count, new_status, rng)
    return station.model_copy(
        update={
            "connectors": updated_connectors,
            "status": new_status,
            "queue_count": new_queue,
        }
    )
