"""Tohumlu (seeded) ve tekrarlanabilir araç + istasyon simülasyon motoru."""

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.scenario import Scenario
from app.schemas.station import Station
from app.schemas.vehicle import Vehicle
from app.simulator.physics import step_vehicle
from app.simulator.presets import build_stations, build_vehicles
from app.simulator.rng import SimulationRng
from app.simulator.scenarios import apply_scenario
from app.simulator.stations import step_station


class SimulationSnapshot(BaseModel):
    """Belirli bir simülasyon adımındaki (tick) tam sistem durumu."""

    model_config = ConfigDict(extra="forbid")

    tick: int = Field(..., ge=0)
    seed: int = Field(..., ge=0)
    vehicles: list[Vehicle]
    stations: list[Station]


class SimulationEngine:
    """Deterministik elektrikli araç ve şarj ağı simülasyon yöneticisi."""

    def __init__(
        self,
        seed: int = 42,
        station_count: int = 50,
        vehicle_count: int = 5,
    ) -> None:
        self._station_count = station_count
        self._vehicle_count = vehicle_count
        self._seed = seed
        self._rng = SimulationRng(seed)
        self._tick = 0
        self._stations: list[Station] = []
        self._vehicles: list[Vehicle] = []
        self.reset(seed)

    @property
    def tick(self) -> int:
        """Mevcut simülasyon adım sayısını döndürür."""
        return self._tick

    @property
    def seed(self) -> int:
        """Aktif simülasyon tohum (seed) değerini döndürür."""
        return self._seed

    def reset(self, seed: int | None = None) -> SimulationSnapshot:
        """Simülasyonu verilen (veya mevcut) tohumla başlangıç durumuna sıfırlar."""
        if seed is not None:
            self._seed = seed
        self._rng = SimulationRng(self._seed)
        self._tick = 0
        self._stations = build_stations(self._rng, count=self._station_count)
        self._vehicles = build_vehicles(self._rng, count=self._vehicle_count)
        return self.snapshot()

    def step(self, dt_seconds: float = 60.0) -> SimulationSnapshot:
        """Tüm araçları ve istasyonları bir zaman dilimi ilerletir."""
        self._vehicles = [
            step_vehicle(vehicle, self._rng, dt_seconds=dt_seconds)
            for vehicle in self._vehicles
        ]
        self._stations = [step_station(station, self._rng) for station in self._stations]
        self._tick += 1
        return self.snapshot()

    def trigger_scenario(self, scenario: Scenario) -> SimulationSnapshot:
        """Simülasyon durumu üzerinde API bağımsız senaryo tetikler."""
        self._vehicles, self._stations = apply_scenario(
            self._vehicles,
            self._stations,
            scenario,
        )
        return self.snapshot()

    def step_changes(self, dt_seconds: float) -> tuple[list[Vehicle], list[Station]]:
        """Bir adım ilerletir; tam kopya almadan yalnızca değişen kayıtları döndürür."""
        old_vehicles, old_stations = self._vehicles, self._stations
        self._vehicles = [step_vehicle(v, self._rng, dt_seconds=dt_seconds) for v in old_vehicles]
        self._stations = [step_station(s, self._rng) for s in old_stations]
        self._tick += 1
        return (
            [new for old, new in zip(old_vehicles, self._vehicles, strict=True) if old != new],
            [new for old, new in zip(old_stations, self._stations, strict=True) if old != new],
        )

    def is_finished(self) -> bool:
        """Tüm araçlar hedefe ulaştıysa veya bataryaları bittiyse True döndürür."""
        return all(v.speed_kmh <= 0.0 for v in self._vehicles)

    def snapshot(self) -> SimulationSnapshot:
        """Mevcut durumun kopyalanmış anlık görüntüsünü döndürür."""
        return SimulationSnapshot(
            tick=self._tick,
            seed=self._seed,
            vehicles=[v.model_copy() for v in self._vehicles],
            stations=[
                s.model_copy(update={"connectors": [c.model_copy() for c in s.connectors]})
                for s in self._stations
            ],
        )
