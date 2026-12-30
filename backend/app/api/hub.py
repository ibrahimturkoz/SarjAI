"""Canlı simülasyon durumu, akış hızı kontrolü ve WebSocket bağlantı yöneticisi."""

import asyncio

from fastapi import WebSocket, WebSocketDisconnect

from app.api.delta import compute_delta, to_snapshot_message
from app.core.config import Settings
from app.schemas.scenario import Scenario
from app.schemas.telemetry import SimulationControlState, SimulationSpeed
from app.schemas.ws import WsDeltaMessage, WsSnapshotMessage
from app.simulator.engine import SimulationEngine


class LiveSimulationHub:
    """Simülatör durumunu, hız/duraklatma kontrolünü ve WS yayınını yönetir."""

    MAX_WS_CLIENTS: int = 32
    RESTART_DELAY_TICKS: int = 10
    TICK_SECONDS: float = 1.0

    def __init__(self, settings: Settings) -> None:
        self._demo_mode = settings.demo_mode
        self.managed = settings.public_mode
        self._engine = SimulationEngine(seed=settings.sim_seed)
        self._clients: set[WebSocket] = set()
        self._paused: bool = False
        self._speed_multiplier: SimulationSpeed = 1
        self._ticker: asyncio.Task[None] | None = None
        self._finished_ticks = 0

    @property
    def client_count(self) -> int:
        """Aktif bağlı WebSocket istemci sayısını döndürür."""
        return len(self._clients)

    @property
    def tick(self) -> int:
        """Aktif simülasyon adım sayısını döndürür."""
        return self._engine.tick

    @property
    def seed(self) -> int:
        """Aktif simülasyon tohum değerini döndürür."""
        return self._engine.seed

    @property
    def paused(self) -> bool:
        """Simülasyon akışının duraklatılıp duraklatılmadığını döndürür."""
        return self._paused

    @property
    def speed_multiplier(self) -> SimulationSpeed:
        """Aktif simülasyon hız çarpanını (1x / 2x / 5x) döndürür."""
        return self._speed_multiplier

    def control_state(self) -> SimulationControlState:
        """Mevcut simülasyon akış kontrol durumunu yapılandırılmış şemayla döndürür."""
        return SimulationControlState(
            paused=self._paused,
            speed_multiplier=self._speed_multiplier,
            tick=self._engine.tick,
            seed=self._engine.seed,
        )

    def set_paused(self, paused: bool) -> SimulationControlState:
        """Simülasyon akışını duraklatır veya devam ettirir."""
        self._paused = paused
        return self.control_state()

    def set_speed(self, speed_multiplier: SimulationSpeed) -> SimulationControlState:
        """Simülasyon akış hızını (1x, 2x veya 5x) günceller."""
        self._speed_multiplier = speed_multiplier
        return self.control_state()

    def ws_tick_timeout(self) -> float:
        """WebSocket döngüsü için aktif hıza göre bekleme süresini (sn) hesaplar."""
        if self._paused:
            return 0.5
        return round(1.0 / float(self._speed_multiplier), 3)

    def connect(self, websocket: WebSocket) -> None:
        """Yeni doğrulanmış WebSocket istemcisini kaydeder."""
        self._clients.add(websocket)
        if self.managed and (self._ticker is None or self._ticker.done()):
            self._ticker = asyncio.create_task(self._run_ticker())

    def disconnect(self, websocket: WebSocket) -> None:
        """Bağlantısı kapanan WebSocket istemcisini kayıttan çıkarır."""
        self._clients.discard(websocket)
        if not self._clients and self._ticker is not None:
            self._ticker.cancel()
            self._ticker = None

    async def _run_ticker(self) -> None:
        # İstemci sayısından bağımsız tek saat; hız, adım süresi ölçeklenerek uygulanır.
        while self._clients:
            await asyncio.sleep(self.TICK_SECONDS)
            if not self._paused:
                await self.advance()

    async def advance(self) -> None:
        """Yönetilen akışta bir adım yayınlar; yolculuk bittiyse simülasyonu yeniden başlatır."""
        if self._engine.is_finished():
            self._finished_ticks += 1
            if self._finished_ticks >= self.RESTART_DELAY_TICKS:
                payload = self.reset_and_snapshot().model_dump(mode="json")
                await self._broadcast_payload({**payload, "auto_restarted": True})
                return
        else:
            self._finished_ticks = 0
        vehicles, stations = self._engine.step_changes(10.0 * self._speed_multiplier)
        await self.broadcast_delta(
            WsDeltaMessage(tick=self._engine.tick, vehicles=vehicles, stations=stations)
        )

    def snapshot_message(self) -> WsSnapshotMessage:
        """Mevcut simülasyon durumunu tam snapshot şemasıyla döndürür."""
        return to_snapshot_message(self._engine.snapshot(), demo_mode=self._demo_mode)

    def reset_and_snapshot(self, seed: int | None = None) -> WsSnapshotMessage:
        """Simülasyonu verilen tohumla sıfırlar ve yeni tam snapshot mesajını döndürür."""
        self._engine.reset(seed=seed)
        self._finished_ticks = 0
        return self.snapshot_message()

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

    async def _broadcast_payload(self, payload: dict[str, object]) -> None:
        if not self._clients:
            return
        stale: list[WebSocket] = []
        for client in list(self._clients):
            try:
                await client.send_json(payload)
            except (RuntimeError, WebSocketDisconnect, OSError):
                stale.append(client)
        for client in stale:
            self._clients.discard(client)

    async def broadcast_delta(self, delta: WsDeltaMessage) -> None:
        """Delta mesajını tüm aktif WebSocket istemcilerine gönderir."""
        await self._broadcast_payload(delta.model_dump(mode="json"))

    async def broadcast_snapshot(self, snapshot: WsSnapshotMessage) -> None:
        """Tam sıfırlama sonrasında yeni snapshot mesajını tüm istemcilere gönderir."""
        await self._broadcast_payload(snapshot.model_dump(mode="json"))
