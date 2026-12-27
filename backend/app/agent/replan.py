"""Faz 6 yeniden planlama tetikleyici eşikleri ve eski-yeni plan karşılaştırma motoru."""

from app.schemas.agent import AgentEventType, ScoredStation
from app.schemas.common import OperationalStatus
from app.schemas.replan import (
    AgentReplanRequest,
    PreviousPlanSnapshot,
    ReplanComparison,
    ReplanTrigger,
    ReplanTriggerReason,
)
from app.schemas.routing import RouteWaypoint, RoutingStrategy
from app.schemas.station import Station
from app.schemas.vehicle import Vehicle

CRITICAL_BATTERY_SOC_PCT = 20.0
BATTERY_DEVIATION_THRESHOLD_PCT = 8.0
HIGH_QUEUE_THRESHOLD = 3
ETA_DELAY_THRESHOLD_MIN = 8.0

TRIGGER_REASON_LABELS: dict[ReplanTriggerReason, str] = {
    "station_fault": "Hedef İstasyon Arızası",
    "high_congestion": "Hedef İstasyonda Yüksek Yoğunluk",
    "critical_battery": "Kritik Batarya Seviyesi",
    "battery_deviation": "Beklenmeyen Batarya Sapması",
    "eta_delay": "ETA / Kuyruk Gecikmesi",
    "strategy_change": "Rotalama Stratejisi Değişimi",
    "manual_request": "Sürücü Yeniden Planlama Talebi",
}


def _is_station_faulted(station: Station | None) -> bool:
    if station is None or station.status == OperationalStatus.FAULTED:
        return True
    return all(c.status == OperationalStatus.FAULTED for c in station.connectors)


def _check_station_reasons(
    prev: PreviousPlanSnapshot,
    prev_station: Station | None,
    reevaluated_prev: ScoredStation | None,
) -> tuple[list[ReplanTriggerReason], float]:
    reasons: list[ReplanTriggerReason] = []
    eta_delay = 0.0
    if _is_station_faulted(prev_station):
        reasons.append("station_fault")
        return reasons, eta_delay
    assert prev_station is not None
    if reevaluated_prev is not None:
        eta_delay = round(reevaluated_prev.total_minutes - prev.total_minutes, 1)
    elif prev_station.queue_count > 0:
        eta_delay = round(prev_station.queue_count * 7.5, 1)
    congested = (
        prev_station.queue_count >= HIGH_QUEUE_THRESHOLD
        or (prev_station.status == OperationalStatus.OCCUPIED and prev_station.queue_count >= 2)
        or (reevaluated_prev is not None and reevaluated_prev.predicted_occupancy >= 0.85)
    )
    if congested:
        reasons.append("high_congestion")
    if eta_delay >= ETA_DELAY_THRESHOLD_MIN:
        reasons.append("eta_delay")
    return reasons, eta_delay


def _check_vehicle_and_event_reasons(
    req: AgentReplanRequest,
    vehicle: Vehicle,
    existing: list[ReplanTriggerReason],
) -> tuple[list[ReplanTriggerReason], float]:
    reasons = list(existing)
    battery_drop = 0.0
    prev = req.previous_plan
    if prev is not None and prev.expected_vehicle_soc_pct is not None:
        battery_drop = round(prev.expected_vehicle_soc_pct - vehicle.battery_soc, 1)
    if (
        vehicle.battery_soc <= CRITICAL_BATTERY_SOC_PCT or req.event_type == "critical_battery"
    ) and "critical_battery" not in reasons:
        reasons.append("critical_battery")
    if battery_drop >= BATTERY_DEVIATION_THRESHOLD_PCT and "battery_deviation" not in reasons:
        reasons.append("battery_deviation")
    if req.event_type == "station_fault" and "station_fault" not in reasons:
        reasons.append("station_fault")
    if req.event_type == "high_congestion" and "high_congestion" not in reasons:
        reasons.append("high_congestion")
    if prev is not None and prev.strategy != req.strategy and "strategy_change" not in reasons:
        reasons.append("strategy_change")
    return reasons, battery_drop


def _build_trigger_explanation(
    reasons: list[ReplanTriggerReason],
    needs_replan: bool,
    prev: PreviousPlanSnapshot | None,
    vehicle: Vehicle,
    battery_drop: float,
    eta_delay: float,
) -> str:
    if not needs_replan:
        return (
            f"Aktif eşik aşımı yok (SoC %{vehicle.battery_soc:.1f}); mevcut plan "
            "güncel telemetriyle yeniden doğrulandı."
        )
    labels = ", ".join(TRIGGER_REASON_LABELS[r] for r in reasons[:3])
    target_txt = f"Önceki durak {prev.station_name}" if prev is not None else "Mevcut rota"
    details: list[str] = [f"SoC %{vehicle.battery_soc:.1f}"]
    if battery_drop >= BATTERY_DEVIATION_THRESHOLD_PCT:
        details.append(f"batarya sapması -{battery_drop:.1f} puan")
    if eta_delay >= ETA_DELAY_THRESHOLD_MIN:
        details.append(f"gecikme +{eta_delay:.1f} dk")
    joined = ", ".join(details)
    return f"{target_txt} artık optimal değil ({labels}; {joined}). Yeni rota hesaplandı."[:280]


def evaluate_replan_trigger(
    req: AgentReplanRequest,
    vehicle: Vehicle,
    stations: list[Station],
    reevaluated_prev: ScoredStation | None = None,
) -> ReplanTrigger:
    """Telemetri, istasyon sağlığı ve gecikme eşiklerine göre replan tetikleyicisi üretir."""
    prev = req.previous_plan
    prev_station: Station | None = None
    reasons: list[ReplanTriggerReason] = []
    eta_delay = 0.0
    if prev is not None:
        prev_station = next((st for st in stations if st.id == prev.station_id), None)
        reasons, eta_delay = _check_station_reasons(prev, prev_station, reevaluated_prev)
    reasons, battery_drop = _check_vehicle_and_event_reasons(req, vehicle, reasons)
    needs_replan = len(reasons) > 0
    final_reasons: list[ReplanTriggerReason] = reasons if reasons else ["manual_request"]
    explanation = _build_trigger_explanation(
        final_reasons, needs_replan, prev, vehicle, battery_drop, eta_delay
    )
    return ReplanTrigger(
        needs_replan=needs_replan,
        primary_reason=final_reasons[0],
        triggered_reasons=final_reasons,
        previous_station_id=prev.station_id if prev is not None else None,
        previous_station_status=prev_station.status if prev_station is not None else None,
        battery_drop_pct=battery_drop,
        eta_delay_minutes=eta_delay,
        explanation=explanation,
    )


def resolve_effective_event_type(
    req: AgentReplanRequest, trigger: ReplanTrigger
) -> AgentEventType:
    """Tetikleyici ana nedenini Faz 5 ajan olay tipine eşler."""
    reason = trigger.primary_reason
    if reason == "station_fault":
        return "station_fault"
    if reason in ("high_congestion", "eta_delay"):
        return "high_congestion"
    if reason in ("critical_battery", "battery_deviation"):
        return "critical_battery"
    return req.event_type


def build_replan_comparison(
    prev: PreviousPlanSnapshot,
    winner: ScoredStation,
    new_strategy: RoutingStrategy,
    trigger: ReplanTrigger,
) -> ReplanComparison:
    """Eski plan ile yeni önerilen istasyon arasındaki fark özetini oluşturur."""
    changed = prev.station_id != winner.station_id
    t_delta = round(winner.total_minutes - prev.total_minutes, 1)
    c_delta = round(winner.estimated_cost_tl - prev.estimated_cost_tl, 1)
    s_delta = round(winner.safety_score - prev.safety_score, 1)
    if changed and trigger.primary_reason == "station_fault":
        summary = (
            f"Arızalanan {prev.station_name} yerine {winner.station_name} seçildi: "
            f"toplam {winner.total_minutes:.1f} dk ({t_delta:+.1f} dk), "
            f"{winner.estimated_cost_tl:.0f} TL ({c_delta:+.0f} TL)."
        )
    elif changed:
        summary = (
            f"Eski plan {prev.station_name} ({prev.total_minutes:.1f} dk, "
            f"{prev.estimated_cost_tl:.0f} TL) → Yeni plan {winner.station_name} "
            f"({winner.total_minutes:.1f} dk, {winner.estimated_cost_tl:.0f} TL): "
            f"süre {t_delta:+.1f} dk, maliyet {c_delta:+.0f} TL."
        )
    else:
        summary = (
            f"{winner.station_name} güncel koşullar altında en uygun durak olarak korundu "
            f"({winner.total_minutes:.1f} dk, {winner.estimated_cost_tl:.0f} TL)."
        )
    return ReplanComparison(
        previous_station_id=prev.station_id,
        previous_station_name=prev.station_name,
        new_station_id=winner.station_id,
        new_station_name=winner.station_name,
        station_changed=changed,
        previous_strategy=prev.strategy,
        new_strategy=new_strategy,
        previous_total_minutes=prev.total_minutes,
        new_total_minutes=winner.total_minutes,
        time_delta_minutes=t_delta,
        previous_cost_tl=prev.estimated_cost_tl,
        new_cost_tl=winner.estimated_cost_tl,
        cost_delta_tl=c_delta,
        previous_arrival_soc_pct=prev.arrival_soc_pct,
        new_arrival_soc_pct=winner.arrival_soc_pct,
        safety_delta_pts=s_delta,
        summary=summary[:280],
    )


def synthesize_previous_waypoints(
    prev: PreviousPlanSnapshot | None,
    vehicle: Vehicle,
    stations: list[Station],
) -> list[RouteWaypoint]:
    """Önceki planın waypoint dizisi boşsa araç→eski durak→hedef kesikli hattını üretir."""
    if prev is None:
        return []
    if prev.waypoints:
        return list(prev.waypoints)
    prev_st = next((st for st in stations if st.id == prev.station_id), None)
    if prev_st is None:
        return []
    return [
        RouteWaypoint(lat=vehicle.lat, lon=vehicle.lon, label=vehicle.name, kind="origin"),
        RouteWaypoint(
            lat=prev_st.lat,
            lon=prev_st.lon,
            label=f"Eski Durak: {prev_st.name}",
            kind="charging_stop",
        ),
        RouteWaypoint(
            lat=vehicle.destination_lat,
            lon=vehicle.destination_lon,
            label="Varış Noktası",
            kind="destination",
        ),
    ]
