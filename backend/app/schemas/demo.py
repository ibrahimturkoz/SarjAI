"""Faz 9 tek-tık rehberli demo senaryosu (Guided Demo) istek ve yanıt şemaları."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.agent import AgentRecommendResponse
from app.schemas.audit import AuditEventRecord
from app.schemas.replan import AgentReplanResponse
from app.schemas.routing import RoutingStrategy
from app.schemas.telemetry import VehicleTelemetryProfile
from app.schemas.ws import WsSnapshotMessage

GuidedDemoPresetId = Literal[
    "normal_cruise",
    "bolu_critical_battery",
    "target_station_fault_replan",
]


class GuidedDemoPresetInfo(BaseModel):
    """Jüri ve son kullanıcı sunumu için tek-tık rehberli demo senaryo özeti."""

    model_config = ConfigDict(extra="forbid")

    preset_id: GuidedDemoPresetId
    step_number: int = Field(..., ge=1, le=3)
    title: str = Field(..., min_length=4, max_length=90)
    subtitle: str = Field(..., min_length=8, max_length=160)
    default_vehicle_id: str = Field(..., min_length=1, max_length=64)
    strategy: RoutingStrategy
    highlights: list[str] = Field(..., min_length=2, max_length=4)


class GuidedDemoRunRequest(BaseModel):
    """Tek-tık rehberli demo senaryosu çalıştırma isteği."""

    model_config = ConfigDict(extra="forbid")

    preset_id: GuidedDemoPresetId
    seed: int = Field(default=42, ge=0, le=2_147_483_647)


class GuidedDemoStepTrace(BaseModel):
    """Rehberli demo çalıştırması sırasında tamamlanan alt sistem adımı."""

    model_config = ConfigDict(extra="forbid")

    step_index: int = Field(..., ge=1, le=8)
    layer: str = Field(..., min_length=2, max_length=48)
    description: str = Field(..., min_length=6, max_length=220)


class GuidedDemoRunResponse(BaseModel):
    """Uçtan uca rehberli demo senaryosu birleşik çıktısı."""

    model_config = ConfigDict(extra="forbid")

    preset_id: GuidedDemoPresetId
    title: str = Field(..., min_length=4, max_length=90)
    narrative: str = Field(..., min_length=12, max_length=320)
    active_vehicle_id: str = Field(..., min_length=1, max_length=64)
    strategy: RoutingStrategy
    elapsed_ms: float = Field(..., ge=0.0, le=30000.0)
    steps_executed: list[GuidedDemoStepTrace] = Field(..., min_length=3, max_length=8)
    snapshot: WsSnapshotMessage
    initial_recommendation: AgentRecommendResponse
    replan_result: AgentReplanResponse | None = None
    telemetry_profile: VehicleTelemetryProfile
    recent_audit_events: list[AuditEventRecord] = Field(default_factory=list, max_length=20)
