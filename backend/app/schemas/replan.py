"""Faz 6 açıklanabilir yeniden planlama (explain & replan) Pydantic v2 şemaları."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.agent import (
    AgentEventType,
    ReasoningStep,
    ScoredStation,
    ToolCallRecord,
)
from app.schemas.common import OperationalStatus
from app.schemas.models import WeatherCondition
from app.schemas.recommendation import Recommendation
from app.schemas.routing import RoutePlanResponse, RouteWaypoint, RoutingStrategy

ReplanTriggerReason = Literal[
    "station_fault",
    "high_congestion",
    "critical_battery",
    "battery_deviation",
    "eta_delay",
    "strategy_change",
    "manual_request",
]


class PreviousPlanSnapshot(BaseModel):
    """Yeniden planlama öncesi aktif şarj durağı ve rota özeti."""

    model_config = ConfigDict(extra="forbid")

    station_id: str = Field(..., min_length=1, max_length=64)
    station_name: str = Field(..., min_length=1, max_length=120)
    strategy: RoutingStrategy = "fastest"
    total_minutes: float = Field(..., gt=0.0, le=4320.0)
    estimated_cost_tl: float = Field(..., ge=0.0, le=30000.0)
    arrival_soc_pct: float = Field(..., ge=0.0, le=100.0)
    safety_score: float = Field(default=75.0, ge=0.0, le=100.0)
    expected_vehicle_soc_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    waypoints: list[RouteWaypoint] = Field(default_factory=list, max_length=64)


class ReplanTrigger(BaseModel):
    """Önceki planın neden güncellendiğini açıklayan eşik/anomali değerlendirmesi."""

    model_config = ConfigDict(extra="forbid")

    needs_replan: bool
    primary_reason: ReplanTriggerReason
    triggered_reasons: list[ReplanTriggerReason] = Field(..., min_length=1, max_length=7)
    previous_station_id: str | None = Field(default=None, max_length=64)
    previous_station_status: OperationalStatus | None = None
    battery_drop_pct: float = Field(default=0.0, ge=-100.0, le=100.0)
    eta_delay_minutes: float = Field(default=0.0, ge=-720.0, le=1440.0)
    explanation: str = Field(..., min_length=10, max_length=280)


class ReplanComparison(BaseModel):
    """Eski plan ile yeni önerilen plan arasındaki nicel ve metinsel karşılaştırma."""

    model_config = ConfigDict(extra="forbid")

    previous_station_id: str = Field(..., min_length=1, max_length=64)
    previous_station_name: str = Field(..., min_length=1, max_length=120)
    new_station_id: str = Field(..., min_length=1, max_length=64)
    new_station_name: str = Field(..., min_length=1, max_length=120)
    station_changed: bool
    previous_strategy: RoutingStrategy
    new_strategy: RoutingStrategy
    previous_total_minutes: float = Field(..., gt=0.0, le=4320.0)
    new_total_minutes: float = Field(..., gt=0.0, le=4320.0)
    time_delta_minutes: float = Field(..., ge=-4320.0, le=4320.0)
    previous_cost_tl: float = Field(..., ge=0.0, le=30000.0)
    new_cost_tl: float = Field(..., ge=0.0, le=30000.0)
    cost_delta_tl: float = Field(..., ge=-30000.0, le=30000.0)
    previous_arrival_soc_pct: float = Field(..., ge=0.0, le=100.0)
    new_arrival_soc_pct: float = Field(..., ge=0.0, le=100.0)
    safety_delta_pts: float = Field(..., ge=-100.0, le=100.0)
    summary: str = Field(..., min_length=10, max_length=280)


class AgentReplanRequest(BaseModel):
    """Canlı anomali veya strateji değişimi anında açıklanabilir yeniden planlama isteği."""

    model_config = ConfigDict(extra="forbid")

    vehicle_id: str = Field(..., min_length=1, max_length=64)
    strategy: RoutingStrategy = "fastest"
    event_type: AgentEventType = "manual_replan"
    previous_plan: PreviousPlanSnapshot | None = None
    weather_condition: WeatherCondition = "clear"
    hour_of_day: int = Field(default=14, ge=0, le=23)
    is_weekend: bool = False
    max_alternatives: int = Field(default=5, ge=3, le=10)
    excluded_station_ids: list[str] = Field(default_factory=list, max_length=20)
    driver_note: str | None = Field(default=None, max_length=240)
    force_replan: bool = True


class AgentReplanResponse(BaseModel):
    """Tetikleyici gerekçesi, eski-yeni karşılaştırması ve XAI adımlarıyla replan yanıtı."""

    model_config = ConfigDict(extra="forbid")

    replan_performed: bool
    trigger: ReplanTrigger
    comparison: ReplanComparison | None = None
    previous_waypoints: list[RouteWaypoint] = Field(default_factory=list, max_length=64)
    strategy: RoutingStrategy
    event_type: AgentEventType
    recommendation: Recommendation
    scored_candidates: list[ScoredStation] = Field(..., min_length=3, max_length=10)
    reasoning_steps: list[ReasoningStep] = Field(..., min_length=4, max_length=12)
    tool_calls: list[ToolCallRecord] = Field(default_factory=list, max_length=6)
    context_tokens_used: int = Field(default=0, ge=0, le=2000)
    prompt_injection_blocked: bool = False
    route_plan: RoutePlanResponse | None = None

    @model_validator(mode="after")
    def validate_winner_in_candidates(self) -> "AgentReplanResponse":
        """Yeni önerilen istasyonun puanlanan adaylar listesinde bulunduğunu doğrular."""
        scored_ids = {row.station_id for row in self.scored_candidates}
        if self.recommendation.recommended_station_id not in scored_ids:
            msg = "recommended_station_id must exist in scored_candidates"
            raise ValueError(msg)
        return self
