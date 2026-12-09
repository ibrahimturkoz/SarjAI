"""WebSocket anlık görüntü (snapshot), fark (delta) ve komut şemaları."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.station import Station
from app.schemas.vehicle import Vehicle


class WsClientCommand(BaseModel):
    """İstemciden WebSocket üzerinden kabul edilen doğrulanmış komut şeması."""

    model_config = ConfigDict(extra="forbid")

    action: Literal["ping", "step"]


class WsSnapshotMessage(BaseModel):
    """İlk bağlantıda gönderilen tam simülasyon durumu mesajı."""

    model_config = ConfigDict(extra="forbid")

    type: Literal["snapshot"] = "snapshot"
    tick: int = Field(..., ge=0)
    demo_mode: bool
    vehicles: list[Vehicle]
    stations: list[Station]


class WsDeltaMessage(BaseModel):
    """Yalnızca son adımdan beri değişen araç ve istasyonları taşıyan delta mesajı."""

    model_config = ConfigDict(extra="forbid")

    type: Literal["delta"] = "delta"
    tick: int = Field(..., ge=0)
    vehicles: list[Vehicle]
    stations: list[Station]


class WsErrorMessage(BaseModel):
    """Şema ihlali veya geçersiz istemci mesajı hata bildirimi."""

    model_config = ConfigDict(extra="forbid")

    type: Literal["error"] = "error"
    detail: str = Field(..., min_length=1, max_length=200)
