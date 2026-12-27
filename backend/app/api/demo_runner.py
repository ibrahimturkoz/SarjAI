"""Faz 9 tek-tık 3 rehberli demo senaryosu tanımları ve uçtan uca yürütme motoru."""

import sqlite3
import time

from app.agent import ChargingDecisionAgent
from app.api.hub import LiveSimulationHub
from app.api.telemetry_routes import build_vehicle_telemetry_profile
from app.core.audit import AuditLogStore
from app.models import ChargingCurveEstimator
from app.routing import CorridorRoutePlanner
from app.schemas.agent import AgentEventType, AgentRecommendRequest, AgentRecommendResponse
from app.schemas.audit import AuditEventRecord
from app.schemas.common import ScenarioType
from app.schemas.demo import (
    GuidedDemoPresetId,
    GuidedDemoPresetInfo,
    GuidedDemoRunRequest,
    GuidedDemoRunResponse,
    GuidedDemoStepTrace,
)
from app.schemas.replan import AgentReplanRequest, AgentReplanResponse, PreviousPlanSnapshot
from app.schemas.routing import RoutePlanRequest, RoutingStrategy
from app.schemas.scenario import Scenario
from app.schemas.vehicle import Vehicle

GUIDED_DEMO_PRESETS: tuple[GuidedDemoPresetInfo, ...] = (
    GuidedDemoPresetInfo(
        preset_id="normal_cruise",
        step_number=1,
        title="1. Normal Koridor Seyri",
        subtitle="Dengeli batarya ve açık havada İstanbul–Ankara çok kriterli rota önerisi",
        default_vehicle_id="veh-1",
        strategy="fastest",
        highlights=[
            "Tohumlu (Seed) deterministik koridor başlangıcı",
            "En Hızlı stratejide ≥3 alternatif istasyon puanlaması ve XAI gerekçe",
            "CC-CV (%80 tapering) şarj eğrisi ve koridor SoC/rakım profili",
        ],
    ),
    GuidedDemoPresetInfo(
        preset_id="bolu_critical_battery",
        step_number=2,
        title="2. Bolu Dağı Kritik Batarya (%14 SoC)",
        subtitle="Soğuk/eğimli tırmanışta ani batarya düşüşü ve En Güvenli (%5 tampon) replan",
        default_vehicle_id="veh-2",
        strategy="safe",
        highlights=[
            "Başlangıç En Hızlı planından sonra batarya %14 SoC kritik eşiğine düşürülür",
            "En Güvenli stratejiyle %5 batarya emniyet tabanını koruyan yeni durak seçilir",
            "Eski vs yeni plan süre/maliyet/güvenlik farkı ve denetim günlüğü kaydı",
        ],
    ),
    GuidedDemoPresetInfo(
        preset_id="target_station_fault_replan",
        step_number=3,
        title="3. Hedef İstasyon Arızası & Anlık Replan",
        subtitle="Önerilen birincil şarj istasyonu arızalandığında ≤5 sn otomatik alternatif",
        default_vehicle_id="veh-1",
        strategy="fastest",
        highlights=[
            "Birincil önerilen şarj istasyonunun tüm soketleri arızalı (faulted) duruma geçer",
            "Arızalı durak dışlanarak en yakın yüksek güçlü alternatif ≤5 sn içinde atanır",
            "Harita eski/yeni rota karşılaştırması ve değiştirilemez SQLite denetim kaydı",
        ],
    ),
)


def _safe_audit_call(callback: object, *args: object, **kwargs: object) -> None:
    if not callable(callback):
        return
    try:
        callback(*args, **kwargs)
    except sqlite3.Error:
        return


def _safe_recent_events(store: AuditLogStore, vehicle_id: str) -> list[AuditEventRecord]:
    try:
        events, _ = store.list_events(vehicle_id=vehicle_id, limit=8)
        return events
    except sqlite3.Error:
        return []


def _pick_vehicle(vehicles: list[Vehicle], vehicle_id: str) -> Vehicle:
    for item in vehicles:
        if item.id == vehicle_id:
            return item
    return vehicles[0]


def _to_prev_snapshot(rec_res: AgentRecommendResponse, vehicle: Vehicle) -> PreviousPlanSnapshot:
    winner = rec_res.scored_candidates[0]
    waypoints = rec_res.route_plan.waypoints if rec_res.route_plan is not None else []
    return PreviousPlanSnapshot(
        station_id=winner.station_id,
        station_name=winner.station_name,
        strategy=rec_res.strategy,
        total_minutes=winner.total_minutes,
        estimated_cost_tl=winner.estimated_cost_tl,
        arrival_soc_pct=winner.arrival_soc_pct,
        safety_score=winner.safety_score,
        expected_vehicle_soc_pct=round(vehicle.battery_soc, 2),
        waypoints=waypoints,
    )


def _build_anomaly_spec(
    preset_id: GuidedDemoPresetId,
    vehicle_id: str,
    fault_station: str,
    seed: int,
) -> tuple[Scenario, RoutingStrategy, AgentEventType, str]:
    if preset_id == "bolu_critical_battery":
        return (
            Scenario(
                id="demo-bolu-critical",
                scenario_type=ScenarioType.CRITICAL_BATTERY,
                seed=seed,
                target_vehicle_id=vehicle_id,
                battery_drop_to_soc=14.0,
            ),
            "safe",
            "critical_battery",
            f"{vehicle_id} bataryası Bolu tırmanışı öncesi %14 SoC kritik düzeyine çekildi.",
        )
    return (
        Scenario(
            id="demo-target-fault",
            scenario_type=ScenarioType.STATION_FAULT,
            seed=seed,
            target_vehicle_id=vehicle_id,
            target_station_id=fault_station,
        ),
        "fastest",
        "station_fault",
        f"Birincil önerilen istasyon ({fault_station}) arızalı duruma geçirildi.",
    )


async def _run_anomaly_stage(
    preset_id: GuidedDemoPresetId,
    vehicle_id: str,
    initial_rec: AgentRecommendResponse,
    initial_vehicle: Vehicle,
    hub: LiveSimulationHub,
    agent: ChargingDecisionAgent,
    store: AuditLogStore,
    traces: list[GuidedDemoStepTrace],
) -> tuple[AgentReplanResponse | None, RoutingStrategy]:
    if preset_id == "normal_cruise":
        return None, "fastest"

    scenario, new_strategy, event_type, step_desc = _build_anomaly_spec(
        preset_id, vehicle_id, initial_rec.recommendation.recommended_station_id, hub.seed
    )
    delta = hub.trigger_and_diff(scenario)
    _safe_audit_call(store.record_scenario, scenario=scenario, tick=hub.tick, seed=hub.seed)
    await hub.broadcast_delta(delta)
    traces.append(
        GuidedDemoStepTrace(step_index=len(traces) + 1, layer="scenario", description=step_desc)
    )

    snap_after = hub.snapshot_message()
    veh_after = _pick_vehicle(snap_after.vehicles, vehicle_id)
    replan_res = await agent.replan(
        AgentReplanRequest(
            vehicle_id=veh_after.id,
            strategy=new_strategy,
            event_type=event_type,
            previous_plan=_to_prev_snapshot(initial_rec, initial_vehicle),
            weather_condition="snow" if preset_id == "bolu_critical_battery" else "clear",
            force_replan=True,
        ),
        vehicle=veh_after,
        stations=snap_after.stations,
    )
    _safe_audit_call(store.record_replan, response=replan_res, tick=hub.tick, seed=hub.seed)
    traces.append(
        GuidedDemoStepTrace(
            step_index=len(traces) + 1,
            layer="replan",
            description=(
                f"Yeni durak: {replan_res.recommendation.recommended_station_id} "
                f"({new_strategy} stratejisi, güven {replan_res.recommendation.confidence:.2f})."
            ),
        )
    )
    return replan_res, new_strategy


async def execute_guided_demo(
    payload: GuidedDemoRunRequest,
    hub: LiveSimulationHub,
    agent: ChargingDecisionAgent,
    planner: CorridorRoutePlanner,
    charging_est: ChargingCurveEstimator,
    store: AuditLogStore,
) -> GuidedDemoRunResponse:
    """Seçilen rehberli demo senaryosunu tüm katmanlar üzerinden deterministik çalıştırır."""
    t0 = time.perf_counter()
    preset = next(item for item in GUIDED_DEMO_PRESETS if item.preset_id == payload.preset_id)
    hub.reset_and_snapshot(seed=payload.seed)
    _safe_audit_call(store.record_simulation_reset, tick=hub.tick, seed=hub.seed)
    hub.step_and_diff(dt_seconds=30.0)
    await hub.broadcast_snapshot(hub.snapshot_message())

    snap1 = hub.snapshot_message()
    veh1 = _pick_vehicle(snap1.vehicles, preset.default_vehicle_id)
    initial_rec = await agent.recommend(
        AgentRecommendRequest(vehicle_id=veh1.id, strategy="fastest", event_type="manual_replan"),
        vehicle=veh1,
        stations=snap1.stations,
    )
    _safe_audit_call(
        store.record_recommendation, response=initial_rec, tick=hub.tick, seed=hub.seed
    )
    traces: list[GuidedDemoStepTrace] = [
        GuidedDemoStepTrace(
            step_index=1,
            layer="simulator",
            description=f"Simülasyon Seed {hub.seed} ile başlatıldı ve koridor akışı ısıtıldı.",
        ),
        GuidedDemoStepTrace(
            step_index=2,
            layer="agent",
            description=(
                f"Başlangıç şarj durağı {initial_rec.recommendation.recommended_station_id} "
                f"olarak {len(initial_rec.scored_candidates)} aday arasından seçildi."
            ),
        ),
    ]
    replan_res, final_strategy = await _run_anomaly_stage(
        payload.preset_id, veh1.id, initial_rec, veh1, hub, agent, store, traces
    )
    final_snap = hub.snapshot_message()
    final_veh = _pick_vehicle(final_snap.vehicles, veh1.id)
    active_route = (
        replan_res.route_plan
        if (replan_res is not None and replan_res.route_plan is not None)
        else (
            initial_rec.route_plan
            or planner.plan(
                RoutePlanRequest(vehicle_id=final_veh.id, strategy=final_strategy),
                stations=final_snap.stations,
                vehicle=final_veh,
            )
        )
    )
    telemetry = build_vehicle_telemetry_profile(
        final_veh, final_strategy, 95.0, active_route,
        final_snap.stations, charging_est, hub.control_state(),
    )
    traces.append(
        GuidedDemoStepTrace(
            step_index=len(traces) + 1,
            layer="telemetry_audit",
            description=(
                f"CC-CV (%80 diz: {telemetry.power_at_knee_kw:.0f} kW) telemetri profili "
                "ve SQLite denetim izi hazırlandı."
            ),
        )
    )
    narrative = (
        replan_res.recommendation.summary
        if replan_res is not None
        else initial_rec.recommendation.summary
    )
    return GuidedDemoRunResponse(
        preset_id=payload.preset_id,
        title=preset.title,
        narrative=narrative,
        active_vehicle_id=final_veh.id,
        strategy=final_strategy,
        elapsed_ms=round((time.perf_counter() - t0) * 1000.0, 2),
        steps_executed=traces,
        snapshot=final_snap,
        initial_recommendation=initial_rec,
        replan_result=replan_res,
        telemetry_profile=telemetry,
        recent_audit_events=_safe_recent_events(store, final_veh.id),
    )
