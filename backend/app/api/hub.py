"""Canlı simülasyon durumu ve WebSocket bağlantı yöneticisi."""

from fastapi import WebSocket

from app.api.delta import compute_delta, to_snapshot_message
from app.core.config import Settings
from app.schemas.scenario import Scenario
from app.schemas.ws import WsDeltaMessage, WsSnapshotMessage
from app.simulator.engine import SimulationEngine


class LiveSimulationHub:
    """Simülatör durumunu yönetir ve bağlı WebSocket istemcilerine delta yayar."""

    def __init__(self, settings: Settings) -> None:
        self._demo_mode = settings.demo_mode
        self._engine = SimulationEngine(seed=settings.sim_seed)
        self._clients: set[WebSocket] = set()

    @property
    def tick(self) -> int:
        """Aktif simülasyon adım sayısını döndürür."""
        return self._engine.tick

    def connect(self, websocket: WebSocket) -> None:
        """Yeni doğrulanmış WebSocket istemcisini kaydeder."""
        self._clients.add(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        """Bağlantısı kapanan WebSocket istemcisini kayıttan çıkarır."""
        self._clients.discard(websocket)

    def snapshot_message(self) -> WsSnapshotMessage:
        """Mevcut simülasyon durumunu tam snapshot şemasıyla döndürür."""
        return to_snapshot_message(self._engine.snapshot(), demo_mode=self._demo_mode)

    def step_and_diff(self, dt_seconds: float = 15.0) -> WsDeltaMessage:
        """Simülasyonu bir adım ilerletir ve yalnızca değişen kayıtları döndürür."""
        before = self._engine.snapshot()
        after = self._engine.step(dt_seconds=dt_seconds)
        return compute_delta(before, after)

    def trigger_and_diff(self, scenario: Scenario) -> WsDeltaMessage:
        """Senaryoyu uygular ve oluşan farkı (delta) hesaplar."""
        before = self._engine.snapshot()
        after = self._engine.trigger_scenario(scenario)
        return compute_delta(before, after)

    async def broadcast_delta(self, delta: WsDeltaMessage) -> None:
        """Delta mesajını tüm aktif WebSocket istemcilerine gönderir."""
        if not self._clients:
            return
        payload = delta.model_dump(mode="json")
        stale: list[WebSocket] = []
        for client in list(self._clients):
            try:
                await client.send_json(payload)
            except RuntimeError:
                stale.append(client)
        for client in stale:
            self._clients.discard(client)
