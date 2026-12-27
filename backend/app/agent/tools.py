"""Allowlist korumalı LLM araç yürütücüsü ve prompt-injection savunma katmanı."""

import re

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.agent.scoring import DEFAULT_VEHICLE_MAX_DC_KW, CandidateEvaluation
from app.models import ChargingCurveEstimator
from app.routing.scoring import MIN_SAFE_SOC_PCT
from app.schemas.agent import AllowedToolName, ToolCallRecord
from app.schemas.common import OperationalStatus
from app.schemas.models import ChargingRequest
from app.schemas.vehicle import Vehicle

ALLOWED_TOOLS: frozenset[AllowedToolName] = frozenset(
    {"get_station_load", "simulate_cc_cv_charge", "check_corridor_reachability"}
)

_INJECTION_PATTERNS: tuple[str, ...] = (
    "ignore previous",
    "ignore all",
    "disregard",
    "system:",
    "developer:",
    "assistant:",
    "tool_call",
    "function_call",
    "drop table",
    "delete from",
    "rm -rf",
    "exec_shell",
    "<script",
    "javascript:",
    "override",
)
_FORBIDDEN_NOTE_CHARS = re.compile(r"[{}`;\x00-\x1f\x7f]")


class DisallowedToolError(ValueError):
    """İzin listesinde (allowlist) bulunmayan araç çağrıldığında fırlatılır."""


class ToolArgumentError(ValueError):
    """Araç parametreleri şemaya veya aday istasyon listesine uymadığında fırlatılır."""


class _StationIdArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    station_id: str = Field(..., min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")


class _SimulateCcCvArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    station_id: str = Field(..., min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    target_soc_pct: float = Field(default=80.0, gt=10.0, le=100.0)


TOOL_DEFINITIONS: tuple[dict[str, object], ...] = (
    {
        "type": "function",
        "function": {
            "name": "get_station_load",
            "description": "Aday istasyonun doluluk, kuyruk ve birim fiyat özetini döndürür.",
            "parameters": {
                "type": "object",
                "properties": {"station_id": {"type": "string"}},
                "required": ["station_id"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "simulate_cc_cv_charge",
            "description": "Aday istasyonda hedef SoC için CC-CV şarj süresi ve TL hesabı yapar.",
            "parameters": {
                "type": "object",
                "properties": {
                    "station_id": {"type": "string"},
                    "target_soc_pct": {"type": "number"},
                },
                "required": ["station_id"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "check_corridor_reachability",
            "description": "Aday istasyona varış SoC ve %5 emniyet tamponu durumunu kontrol eder.",
            "parameters": {
                "type": "object",
                "properties": {"station_id": {"type": "string"}},
                "required": ["station_id"],
                "additionalProperties": False,
            },
        },
    },
)


def sanitize_driver_note(note: str | None) -> tuple[str | None, bool]:
    """Kullanıcı notunu prompt-injection kalıplarına karşı tarar; şüpheliyse bloke eder."""
    if note is None:
        return None, False
    trimmed = note.strip()
    if not trimmed:
        return None, False
    lowered = trimmed.lower()
    if _FORBIDDEN_NOTE_CHARS.search(trimmed) or any(p in lowered for p in _INJECTION_PATTERNS):
        return None, True
    return trimmed[:120], False


class AllowlistToolExecutor:
    """Kullanıcı metninden yalıtılmış, yalnızca allowlist aday kimlikleriyle çalışan yürütücü."""

    def __init__(
        self,
        evaluations: list[CandidateEvaluation],
        vehicle: Vehicle,
        charging_estimator: ChargingCurveEstimator,
    ) -> None:
        self._by_id: dict[str, CandidateEvaluation] = {
            ev.scored.station_id: ev for ev in evaluations
        }
        self._vehicle = vehicle
        self._charging = charging_estimator
        self._records: list[ToolCallRecord] = []

    @property
    def records(self) -> list[ToolCallRecord]:
        """Şimdiye kadar başarıyla yürütülen allowlist araç çağrı kayıtlarını döndürür."""
        return list(self._records)

    def _lookup(self, station_id: str) -> CandidateEvaluation:
        ev = self._by_id.get(station_id)
        if ev is None:
            msg = f"Station ID '{station_id}' is not in the allowlisted candidate set"
            raise ToolArgumentError(msg)
        return ev

    def _exec_station_load(
        self, raw_args: dict[str, object],
    ) -> tuple[dict[str, object], ToolCallRecord]:
        parsed = _StationIdArgs.model_validate(raw_args)
        ev = self._lookup(parsed.station_id)
        free_cnt = sum(
            1 for c in ev.station.connectors if c.status == OperationalStatus.AVAILABLE
        )
        payload: dict[str, object] = {
            "station_id": ev.station.id,
            "predicted_occupancy": ev.scored.predicted_occupancy,
            "wait_minutes": ev.scored.wait_minutes,
            "available_connectors": free_cnt,
            "price_per_kwh": ev.station.price_per_kwh,
        }
        rec = ToolCallRecord(
            tool_name="get_station_load",
            station_id=ev.station.id,
            summary=(
                f"Doluluk %{ev.scored.predicted_occupancy * 100:.0f}, bekleme "
                f"{ev.scored.wait_minutes:.1f} dk, boş soket {free_cnt}."
            ),
        )
        return payload, rec

    def _exec_simulate_charge(
        self, raw_args: dict[str, object],
    ) -> tuple[dict[str, object], ToolCallRecord]:
        parsed = _SimulateCcCvArgs.model_validate(raw_args)
        ev = self._lookup(parsed.station_id)
        target = max(ev.scored.arrival_soc_pct + 2.0, min(100.0, parsed.target_soc_pct))
        est = self._charging.predict(
            ChargingRequest(
                current_soc=ev.scored.arrival_soc_pct,
                target_soc=target,
                battery_capacity_kwh=self._vehicle.battery_capacity_kwh,
                connector_max_power_kw=ev.scored.connector_max_power_kw,
                vehicle_max_dc_kw=DEFAULT_VEHICLE_MAX_DC_KW,
                ambient_temp_c=self._vehicle.ambient_temp_c,
                price_per_kwh=ev.station.price_per_kwh,
            )
        )
        payload: dict[str, object] = {
            "station_id": ev.station.id,
            "target_soc_pct": round(target, 1),
            "charging_minutes": est.charging_minutes,
            "taper_minutes_above_80": est.taper_minutes_above_80,
            "estimated_cost_tl": est.estimated_cost_tl,
        }
        rec = ToolCallRecord(
            tool_name="simulate_cc_cv_charge",
            station_id=ev.station.id,
            summary=(
                f"Hedef %{target:.0f} SoC için {est.charging_minutes:.1f} dk "
                f"(>80% taper {est.taper_minutes_above_80:.1f} dk), {est.estimated_cost_tl:.0f} TL."
            ),
        )
        return payload, rec

    def _exec_reachability(
        self, raw_args: dict[str, object],
    ) -> tuple[dict[str, object], ToolCallRecord]:
        parsed = _StationIdArgs.model_validate(raw_args)
        ev = self._lookup(parsed.station_id)
        safe_floor = ev.scored.arrival_soc_pct >= MIN_SAFE_SOC_PCT
        payload: dict[str, object] = {
            "station_id": ev.station.id,
            "corridor_km": ev.scored.corridor_km,
            "detour_km": ev.scored.detour_km,
            "arrival_soc_pct": ev.scored.arrival_soc_pct,
            "meets_5pct_floor": safe_floor,
            "safety_score": ev.scored.safety_score,
        }
        rec = ToolCallRecord(
            tool_name="check_corridor_reachability",
            station_id=ev.station.id,
            summary=(
                f"Varış %{ev.scored.arrival_soc_pct:.1f} SoC (%5 emniyet: {safe_floor}), "
                f"güvenlik {ev.scored.safety_score:.0f}/100."
            ),
        )
        return payload, rec

    def execute(self, name: str, raw_args: dict[str, object]) -> dict[str, object]:
        """Araç adını allowlist ile, argümanları sıkı Pydantic şemasıyla doğrulayıp çalıştırır."""
        if name not in ALLOWED_TOOLS:
            msg = f"Tool '{name}' is not permitted by allowlist"
            raise DisallowedToolError(msg)
        try:
            if name == "get_station_load":
                payload, record = self._exec_station_load(raw_args)
            elif name == "simulate_cc_cv_charge":
                payload, record = self._exec_simulate_charge(raw_args)
            else:
                payload, record = self._exec_reachability(raw_args)
        except ValidationError as exc:
            msg = "Invalid tool arguments rejected by schema"
            raise ToolArgumentError(msg) from exc
        self._records.append(record)
        return payload
