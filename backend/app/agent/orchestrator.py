"""Faz 5 AI karar ajanı orkestratörü (kural tabanlı puanlama + olay bazlı LLM + fallback)."""

from datetime import datetime, timezone

from app.agent.llm_adapter import EventDrivenLlmAdapter, LlmAdapterOutcome, LlmClientProtocol
from app.agent.reasoning import (
    build_reasoning_steps,
    build_rule_summary_and_rationale,
    to_station_candidates,
)
from app.agent.scoring import CandidateEvaluation, score_candidate_stations
from app.agent.tools import AllowlistToolExecutor, sanitize_driver_note
from app.core.config import Settings
from app.models import ChargingCurveEstimator, OccupancyEstimator, RangeEstimator
from app.routing import CorridorRoutePlanner
from app.schemas.agent import AgentRecommendRequest, AgentRecommendResponse
from app.schemas.recommendation import Recommendation
from app.schemas.routing import RoutePlanRequest, RoutePlanResponse
from app.schemas.station import Station
from app.schemas.vehicle import Vehicle


class InsufficientCandidatesError(ValueError):
    """Karşılaştırma için en az 3 erişilebilir aktif istasyon bulunamadığında fırlatılır."""


def _compute_agent_confidence(evaluations: list[CandidateEvaluation], is_fallback: bool) -> float:
    mean_model_conf = sum(ev.confidence for ev in evaluations) / len(evaluations)
    margin = evaluations[0].scored.composite_score - evaluations[1].scored.composite_score
    margin_bonus = min(0.04, max(0.0, margin * 0.002))
    llm_bonus = 0.01 if not is_fallback else 0.0
    return round(max(0.55, min(0.97, mean_model_conf + margin_bonus + llm_bonus)), 3)


def _plan_supporting_route(
    planner: CorridorRoutePlanner,
    req: AgentRecommendRequest,
    vehicle: Vehicle,
    stations: list[Station],
) -> RoutePlanResponse:
    excluded = set(req.excluded_station_ids)
    filtered = [st for st in stations if st.id not in excluded]
    plan_req = RoutePlanRequest(
        vehicle_id=vehicle.id,
        destination_lat=vehicle.destination_lat,
        destination_lon=vehicle.destination_lon,
        weather_condition=req.weather_condition,
        strategy=req.strategy,
        hour_of_day=req.hour_of_day,
        is_weekend=req.is_weekend,
    )
    return planner.plan(plan_req, stations=filtered, vehicle=vehicle)


def _build_recommendation(
    req: AgentRecommendRequest,
    vehicle: Vehicle,
    evaluations: list[CandidateEvaluation],
    outcome: LlmAdapterOutcome,
) -> Recommendation:
    scored = [ev.scored for ev in evaluations]
    rule_summary, rule_rationale = build_rule_summary_and_rationale(
        scored, req.strategy, req.event_type
    )
    is_fallback = outcome.output is None
    summary = rule_summary if outcome.output is None else outcome.output.summary
    rationale = rule_rationale if outcome.output is None else outcome.output.rationale
    return Recommendation(
        id=f"rec-{vehicle.id}-{req.strategy}-{req.event_type}",
        vehicle_id=vehicle.id,
        recommended_station_id=scored[0].station_id,
        summary=summary,
        rationale=rationale,
        alternatives=to_station_candidates(scored),
        confidence=_compute_agent_confidence(evaluations, is_fallback=is_fallback),
        is_fallback=is_fallback,
        created_at=datetime.now(timezone.utc),
    )


class ChargingDecisionAgent:
    """Deterministik çoklu istasyon puanlama çekirdeği ve güvenli LLM gerekçe ajanı."""

    def __init__(
        self,
        settings: Settings | None = None,
        range_estimator: RangeEstimator | None = None,
        charging_estimator: ChargingCurveEstimator | None = None,
        occupancy_estimator: OccupancyEstimator | None = None,
        route_planner: CorridorRoutePlanner | None = None,
        llm_client: LlmClientProtocol | None = None,
    ) -> None:
        self._settings = settings or Settings()
        self._range = range_estimator or RangeEstimator()
        self._charging = charging_estimator or ChargingCurveEstimator()
        self._occupancy = occupancy_estimator or OccupancyEstimator()
        self._planner = route_planner or CorridorRoutePlanner(
            range_estimator=self._range,
            charging_estimator=self._charging,
            occupancy_estimator=self._occupancy,
        )
        self._llm_adapter = EventDrivenLlmAdapter(self._settings, client=llm_client)

    async def recommend(
        self,
        req: AgentRecommendRequest,
        vehicle: Vehicle,
        stations: list[Station],
    ) -> AgentRecommendResponse:
        """≥3 istasyonu puanlar, gerekçe zinciri üretir; LLM kapalı/hatalıysa fallback döner."""
        clean_note, injection_blocked = sanitize_driver_note(req.driver_note)
        evaluations, evaluated_count = score_candidate_stations(
            vehicle=vehicle, stations=stations, req=req,
            range_est=self._range, charging_est=self._charging, occupancy_est=self._occupancy,
        )
        if len(evaluations) < 3:
            msg = "Karşılaştırma için en az 3 erişilebilir aktif şarj istasyonu bulunamadı."
            raise InsufficientCandidatesError(msg)

        executor = AllowlistToolExecutor(evaluations, vehicle, self._charging)
        outcome = await self._llm_adapter.justify(
            vehicle=vehicle, strategy=req.strategy, event_type=req.event_type,
            evaluations=evaluations, executor=executor, clean_note=clean_note,
        )
        scored = [ev.scored for ev in evaluations]
        rec = _build_recommendation(req, vehicle, evaluations, outcome)
        steps = build_reasoning_steps(
            vehicle=vehicle, strategy=req.strategy, event_type=req.event_type,
            total_stations=len(stations), evaluated_count=evaluated_count,
            scored=scored, is_fallback=rec.is_fallback, tool_count=len(outcome.tool_calls),
        )
        return AgentRecommendResponse(
            strategy=req.strategy,
            event_type=req.event_type,
            recommendation=rec,
            scored_candidates=scored,
            reasoning_steps=steps,
            tool_calls=outcome.tool_calls,
            context_tokens_used=outcome.context_tokens_used,
            prompt_injection_blocked=injection_blocked,
            route_plan=_plan_supporting_route(self._planner, req, vehicle, stations),
        )
