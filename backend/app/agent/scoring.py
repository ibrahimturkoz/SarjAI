"""Kural tabanlı çoklu istasyon puanlama matrisi (yol + kuyruk + CC-CV + TL + güvenlik)."""

from dataclasses import dataclass

from app.models import ChargingCurveEstimator, OccupancyEstimator, RangeEstimator
from app.routing.corridor import (
    TOTAL_CORRIDOR_KM,
    ProjectedStation,
    oriented_segments,
    project_to_corridor,
)
from app.routing.scoring import (
    DETOUR_SPEED_KMH,
    MIN_SAFE_SOC_PCT,
    CorridorEnergyTable,
    build_energy_table,
)
from app.schemas.agent import AgentRecommendRequest, ScoredStation
from app.schemas.common import OperationalStatus
from app.schemas.models import ChargingRequest, OccupancyRequest
from app.schemas.routing import RoutingStrategy
from app.schemas.station import Station
from app.schemas.vehicle import Vehicle

DEFAULT_VEHICLE_MAX_DC_KW = 180.0


@dataclass(frozen=True)
class CandidateEvaluation:
    """Puanlanmış istasyon satırı, ham istasyon nesnesi ve model güven skoru."""

    scored: ScoredStation
    station: Station
    confidence: float


@dataclass(frozen=True)
class _RawMetrics:
    pst: ProjectedStation
    arrival_soc: float
    exit_soc: float
    travel_min: float
    wait_min: float
    charge_min: float
    total_min: float
    energy_kwh: float
    cost_tl: float
    predicted_occ: float
    safety_score: float
    confidence: float


@dataclass(frozen=True)
class _ScoringContext:
    origin_r_km: float
    dest_r_km: float
    reverse: bool
    table: CorridorEnergyTable


def _project_active_station(
    station: Station, reverse: bool, excluded_ids: set[str],
) -> ProjectedStation | None:
    if station.id in excluded_ids or station.status == OperationalStatus.FAULTED:
        return None
    powers = [c.max_power_kw for c in station.connectors if c.status != OperationalStatus.FAULTED]
    if not powers:
        return None
    proj = project_to_corridor(station.lat, station.lon)
    if proj.detour_km > 40.0:
        return None
    r_km = TOTAL_CORRIDOR_KM - proj.corridor_km if reverse else proj.corridor_km
    occupied = sum(1 for c in station.connectors if c.status == OperationalStatus.OCCUPIED)
    faulted = sum(1 for c in station.connectors if c.status == OperationalStatus.FAULTED)
    return ProjectedStation(
        station=station, route_km=round(r_km, 2), corridor_km=proj.corridor_km,
        detour_km=proj.detour_km, best_power_kw=max(powers),
        total_connectors=len(station.connectors),
        occupied_connectors=occupied, faulted_connectors=faulted,
    )


def _travel_and_arrival_soc(
    origin_r_km: float, pst: ProjectedStation, table: CorridorEnergyTable,
    battery_soc: float, capacity_kwh: float,
) -> tuple[float, float]:
    corridor_e, corridor_min = table.slice_metrics(
        min(origin_r_km, pst.route_km), max(origin_r_km, pst.route_km)
    )
    turn_min = 2.5 if pst.route_km < origin_r_km - 0.5 else 0.0
    turn_e = 0.35 if turn_min > 0.0 else 0.0
    half_det = 0.5 * pst.detour_km
    detour_e = half_det * table.detour_kwh_per_km
    detour_min = (half_det / DETOUR_SPEED_KMH) * 60.0
    used_soc = ((corridor_e + detour_e + turn_e) / capacity_kwh) * 100.0
    return round(corridor_min + detour_min + turn_min, 2), round(battery_soc - used_soc, 2)


def _target_exit_soc(strategy: RoutingStrategy, arrival_soc: float) -> float:
    clamped = min(96.0, max(0.0, arrival_soc))
    if strategy == "fastest":
        base = min(80.0, max(clamped + 22.0, 78.0))
        desired = base if clamped <= 65.0 else min(98.0, clamped + 12.0)
    elif strategy == "economical":
        base = min(70.0, max(clamped + 16.0, 64.0))
        desired = base if clamped <= 56.0 else min(97.0, clamped + 10.0)
    else:
        base = min(93.0, max(clamped + 30.0, 88.0))
        desired = base if clamped <= 80.0 else min(99.0, clamped + 8.0)
    return round(min(100.0, max(5.5, clamped + 2.0, desired)), 2)


def _compute_safety_score(
    pst: ProjectedStation, arrival_soc: float, exit_soc: float, predicted_occ: float,
) -> float:
    arr_pts = (
        max(0.0, arrival_soc * 2.4)
        if arrival_soc < MIN_SAFE_SOC_PCT
        else 18.0 + min(27.0, (arrival_soc - MIN_SAFE_SOC_PCT) * 0.85)
    )
    active = pst.total_connectors - pst.faulted_connectors
    free_now = max(0, active - pst.occupied_connectors)
    avail = 0.5 + 0.5 * (free_now / max(1, pst.total_connectors))
    rel_pts = min(13.0, active * 3.4) + 12.0 * (1.0 - 0.65 * predicted_occ) * avail
    exit_pts = min(18.0, max(0.0, (exit_soc - 50.0) * 0.42))
    power_pts = min(12.0, (pst.best_power_kw / 300.0) * 12.0)
    return round(max(0.0, min(100.0, arr_pts + rel_pts + exit_pts + power_pts)), 2)


def _evaluate_single_station(
    pst: ProjectedStation, ctx: _ScoringContext, vehicle: Vehicle,
    req: AgentRecommendRequest, occ_est: OccupancyEstimator, chg_est: ChargingCurveEstimator,
) -> _RawMetrics | None:
    travel_min, arrival_soc = _travel_and_arrival_soc(
        ctx.origin_r_km, pst, ctx.table, vehicle.battery_soc, vehicle.battery_capacity_kwh
    )
    if arrival_soc < 0.5 or arrival_soc >= 98.0:
        return None
    exit_soc = _target_exit_soc(req.strategy, arrival_soc)
    occ = occ_est.predict(
        OccupancyRequest(
            station_id=pst.station.id, hour_of_day=req.hour_of_day, is_weekend=req.is_weekend,
            eta_minutes=min(360.0, travel_min), total_connectors=pst.total_connectors,
            occupied_connectors=pst.occupied_connectors, faulted_connectors=pst.faulted_connectors,
            current_queue=pst.station.queue_count,
        )
    )
    chg = chg_est.predict(
        ChargingRequest(
            current_soc=arrival_soc, target_soc=exit_soc,
            battery_capacity_kwh=vehicle.battery_capacity_kwh,
            connector_max_power_kw=pst.best_power_kw, vehicle_max_dc_kw=DEFAULT_VEHICLE_MAX_DC_KW,
            ambient_temp_c=vehicle.ambient_temp_c, price_per_kwh=pst.station.price_per_kwh,
        )
    )
    total_min = round(travel_min + occ.estimated_wait_minutes + chg.charging_minutes, 2)
    safety = _compute_safety_score(pst, arrival_soc, exit_soc, occ.predicted_occupancy)
    conf = round(
        0.34 * ctx.table.mean_confidence + 0.33 * occ.confidence + 0.33 * chg.confidence, 3
    )
    return _RawMetrics(
        pst=pst, arrival_soc=arrival_soc, exit_soc=exit_soc, travel_min=travel_min,
        wait_min=round(occ.estimated_wait_minutes, 2), charge_min=chg.charging_minutes,
        total_min=total_min, energy_kwh=chg.energy_added_kwh, cost_tl=chg.estimated_cost_tl,
        predicted_occ=occ.predicted_occupancy, safety_score=safety, confidence=conf,
    )


def _inv_norm(value: float, low: float, high: float) -> float:
    if high - low < 1e-6:
        return 90.0
    return max(15.0, min(100.0, 100.0 - 82.0 * ((value - low) / (high - low))))


def _composite_score(
    strategy: RoutingStrategy, t_score: float, c_score: float, s_score: float, arr_soc: float,
) -> float:
    if strategy == "fastest":
        raw = 0.65 * t_score + 0.11 * c_score + 0.24 * s_score
    elif strategy == "economical":
        raw = 0.18 * t_score + 0.62 * c_score + 0.20 * s_score
    else:
        raw = 0.18 * t_score + 0.10 * c_score + 0.72 * s_score
    if arr_soc < MIN_SAFE_SOC_PCT:
        raw = max(2.0, raw - 35.0)
    return round(max(0.0, min(100.0, raw)), 2)


def _to_candidate_evaluation(item: _RawMetrics, comp: float) -> CandidateEvaluation:
    return CandidateEvaluation(
        scored=ScoredStation(
            station_id=item.pst.station.id, station_name=item.pst.station.name,
            corridor_km=item.pst.corridor_km, detour_km=item.pst.detour_km,
            arrival_soc_pct=item.arrival_soc, target_exit_soc_pct=item.exit_soc,
            connector_max_power_kw=item.pst.best_power_kw, travel_minutes=item.travel_min,
            wait_minutes=item.wait_min, charge_minutes=item.charge_min,
            total_minutes=item.total_min, energy_added_kwh=item.energy_kwh,
            estimated_cost_tl=item.cost_tl, predicted_occupancy=item.predicted_occ,
            safety_score=item.safety_score, composite_score=comp,
        ),
        station=item.pst.station,
        confidence=item.confidence,
    )


def _finalize_evaluations(
    pool: list[_RawMetrics], strategy: RoutingStrategy, limit: int,
) -> list[CandidateEvaluation]:
    min_t, max_t = min(m.total_min for m in pool), max(m.total_min for m in pool)
    costs = [0.65 * m.cost_tl + 0.35 * (m.pst.station.price_per_kwh * 25.0) for m in pool]
    min_c, max_c = min(costs), max(costs)
    results = [
        _to_candidate_evaluation(
            item,
            _composite_score(
                strategy,
                _inv_norm(item.total_min, min_t, max_t),
                _inv_norm(costs[idx], min_c, max_c),
                item.safety_score,
                item.arrival_soc,
            ),
        )
        for idx, item in enumerate(pool)
    ]
    results.sort(
        key=lambda e: (-e.scored.composite_score, e.scored.total_minutes, e.scored.station_id)
    )
    return results[:limit]


def _build_scoring_context(
    vehicle: Vehicle, req: AgentRecommendRequest, range_est: RangeEstimator,
) -> _ScoringContext:
    o_proj = project_to_corridor(vehicle.lat, vehicle.lon)
    d_proj = project_to_corridor(vehicle.destination_lat, vehicle.destination_lon)
    reverse = d_proj.corridor_km < o_proj.corridor_km
    o_r = TOTAL_CORRIDOR_KM - o_proj.corridor_km if reverse else o_proj.corridor_km
    d_r = TOTAL_CORRIDOR_KM - d_proj.corridor_km if reverse else d_proj.corridor_km
    cruise = max(75.0, min(130.0, vehicle.speed_kmh if vehicle.speed_kmh >= 25.0 else 100.0))
    table = build_energy_table(
        oriented_segments(reverse=reverse), range_est, vehicle.battery_capacity_kwh,
        cruise, vehicle.ambient_temp_c, req.weather_condition,
    )
    return _ScoringContext(origin_r_km=o_r, dest_r_km=d_r, reverse=reverse, table=table)


def score_candidate_stations(
    vehicle: Vehicle, stations: list[Station], req: AgentRecommendRequest,
    range_est: RangeEstimator, charging_est: ChargingCurveEstimator,
    occupancy_est: OccupancyEstimator,
) -> tuple[list[CandidateEvaluation], int]:
    """Erişilebilir aktif istasyonları çok kriterli matrisle puanlar ve sıralar."""
    ctx = _build_scoring_context(vehicle, req, range_est)
    excluded = set(req.excluded_station_ids)
    forward_safe: list[_RawMetrics] = []
    backup_pool: list[_RawMetrics] = []
    max_r = max(ctx.dest_r_km, ctx.origin_r_km + 25.0)
    for st in stations:
        pst = _project_active_station(st, ctx.reverse, excluded)
        if pst is None:
            continue
        metrics = _evaluate_single_station(pst, ctx, vehicle, req, occupancy_est, charging_est)
        if metrics is None:
            continue
        in_corridor = ctx.origin_r_km - 1.5 <= pst.route_km <= max_r
        if in_corridor and metrics.arrival_soc >= MIN_SAFE_SOC_PCT:
            forward_safe.append(metrics)
        else:
            backup_pool.append(metrics)
    pool = list(forward_safe)
    if len(pool) < 3:
        backup_pool.sort(key=lambda m: (-m.arrival_soc, m.travel_min))
        pool.extend(backup_pool[: max(0, 6 - len(pool))])
    if not pool:
        return [], 0
    return _finalize_evaluations(pool, req.strategy, req.max_alternatives), len(pool)
