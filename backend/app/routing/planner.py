"""Faz 4 ana koridor rotalama orkestratörü (CorridorRoutePlanner)."""

from dataclasses import dataclass

from app.models import ChargingCurveEstimator, OccupancyEstimator, RangeEstimator
from app.models.cache import TtlCache
from app.routing.corridor import (
    TOTAL_CORRIDOR_KM,
    oriented_segments,
    project_stations_on_route,
    project_to_corridor,
)
from app.routing.dp_solver import PreparedStop, prepare_candidate_stops, solve_optimal_stops
from app.routing.scoring import (
    MIN_SAFE_SOC_PCT,
    CorridorEnergyTable,
    build_energy_table,
    thermal_derating_factor,
)
from app.routing.trace import StopMark, build_route_waypoints, trace_corridor_segments
from app.schemas.models import ChargingRequest
from app.schemas.routing import ChargingStopPlan, RoutePlanRequest, RoutePlanResponse
from app.schemas.station import Station
from app.schemas.vehicle import Vehicle


@dataclass(frozen=True)
class _RouteContext:
    req: RoutePlanRequest
    origin_c_km: float
    dest_c_km: float
    origin_r_km: float
    dest_r_km: float
    reverse: bool
    table: CorridorEnergyTable


def _resolve_request_with_vehicle(
    req: RoutePlanRequest,
    vehicle: Vehicle | None,
) -> RoutePlanRequest:
    if vehicle is None:
        return req
    return req.model_copy(
        update={
            "origin_lat": req.origin_lat if req.origin_lat is not None else vehicle.lat,
            "origin_lon": req.origin_lon if req.origin_lon is not None else vehicle.lon,
            "battery_soc": (
                req.battery_soc if req.battery_soc is not None else vehicle.battery_soc
            ),
            "battery_capacity_kwh": vehicle.battery_capacity_kwh,
            "ambient_temp_c": vehicle.ambient_temp_c,
        }
    )


def _build_single_stop_plan(
    pst: PreparedStop, arr_soc: float, exit_soc: float,
    charging_estimator: ChargingCurveEstimator, req: RoutePlanRequest,
) -> tuple[ChargingStopPlan, StopMark, float]:
    arr_r = round(max(MIN_SAFE_SOC_PCT, arr_soc), 2)
    exit_r = round(max(arr_r + 0.5, min(100.0, exit_soc)), 2)
    st = pst.proj.station
    chg = charging_estimator.predict(
        ChargingRequest(
            current_soc=arr_r, target_soc=exit_r,
            battery_capacity_kwh=req.battery_capacity_kwh,
            connector_max_power_kw=pst.proj.best_power_kw,
            vehicle_max_dc_kw=req.vehicle_max_dc_kw,
            ambient_temp_c=req.ambient_temp_c, price_per_kwh=st.price_per_kwh,
        )
    )
    plan = ChargingStopPlan(
        station_id=st.id, station_name=st.name, lat=st.lat, lon=st.lon,
        corridor_km=pst.proj.corridor_km, detour_km=pst.proj.detour_km,
        arrival_soc_pct=arr_r, exit_soc_pct=exit_r,
        connector_max_power_kw=pst.proj.best_power_kw,
        wait_minutes=round(pst.occ.estimated_wait_minutes, 2),
        charge_minutes=chg.charging_minutes, detour_minutes=round(pst.detour_min, 2),
        energy_added_kwh=chg.energy_added_kwh, estimated_cost_tl=chg.estimated_cost_tl,
        price_per_kwh=st.price_per_kwh, predicted_occupancy=pst.occ.predicted_occupancy,
    )
    mark: StopMark = (pst.proj.route_km, arr_r, exit_r, pst.half_detour_e)
    return plan, mark, 0.5 * (chg.confidence + pst.occ.confidence)


def _materialize_stops(
    chosen: list[tuple[int, float, float]],
    prepared: list[PreparedStop],
    charging_estimator: ChargingCurveEstimator,
    req: RoutePlanRequest,
) -> tuple[list[ChargingStopPlan], list[StopMark], float]:
    plans: list[ChargingStopPlan] = []
    marks: list[StopMark] = []
    conf_sum = 0.0
    for st_idx, arr_soc, exit_soc in chosen:
        plan, mark, conf = _build_single_stop_plan(
            prepared[st_idx], arr_soc, exit_soc, charging_estimator, req
        )
        plans.append(plan)
        marks.append(mark)
        conf_sum += conf
    mean_conf = conf_sum / len(chosen) if chosen else 0.92
    return plans, marks, mean_conf


def _assemble_response(
    ctx: _RouteContext,
    reachable: bool,
    warning: str | None,
    stops: list[ChargingStopPlan],
    marks: list[StopMark],
    stop_conf: float,
) -> RoutePlanResponse:
    req = ctx.req
    assert req.origin_lat is not None and req.origin_lon is not None and req.battery_soc is not None
    corridor_e, corridor_min = ctx.table.slice_metrics(ctx.origin_r_km, ctx.dest_r_km)
    detour_km = sum(s.detour_km for s in stops)
    drive_min = round(corridor_min + sum(s.detour_minutes for s in stops), 2)
    wait_min = round(sum(s.wait_minutes for s in stops), 2)
    chg_min = round(sum(s.charge_minutes for s in stops), 2)
    traces, arr_soc, min_soc = trace_corridor_segments(
        ctx.table, ctx.origin_r_km, ctx.dest_r_km, req.battery_soc, req.battery_capacity_kwh, marks
    )
    waypoints = build_route_waypoints(
        ctx.table.segments,
        ctx.origin_r_km,
        ctx.dest_r_km,
        (req.origin_lat, req.origin_lon),
        (req.destination_lat, req.destination_lon),
        [(marks[i][0], stops[i]) for i in range(len(stops))],
    )
    conf = round(max(0.55, min(0.96, 0.55 * ctx.table.mean_confidence + 0.45 * stop_conf)), 3)
    return RoutePlanResponse(
        strategy=req.strategy, reachable=reachable, warning=warning,
        origin_km=ctx.origin_c_km, destination_km=ctx.dest_c_km,
        total_distance_km=round(max(0.0, ctx.dest_r_km - ctx.origin_r_km) + detour_km, 2),
        drive_minutes=drive_min, total_wait_minutes=wait_min, total_charge_minutes=chg_min,
        total_time_minutes=round(drive_min + wait_min + chg_min, 2),
        total_energy_kwh=round(corridor_e + detour_km * ctx.table.detour_kwh_per_km, 2),
        total_charging_cost_tl=round(sum(s.estimated_cost_tl for s in stops), 2),
        arrival_soc_pct=arr_soc, min_corridor_soc_pct=min_soc,
        stops=stops, segments=traces, waypoints=waypoints, confidence=conf,
    )


_EnergyKey = tuple[bool, float, float, float, str]


class CorridorRoutePlanner:
    """Faz 3 fizik modellerini birleştiren çok kriterli koridor rota planlayıcısı."""

    def __init__(
        self,
        range_estimator: RangeEstimator | None = None,
        charging_estimator: ChargingCurveEstimator | None = None,
        occupancy_estimator: OccupancyEstimator | None = None,
    ) -> None:
        self._range = range_estimator or RangeEstimator()
        self._charging = charging_estimator or ChargingCurveEstimator()
        self._occupancy = occupancy_estimator or OccupancyEstimator()
        self._energy_cache: TtlCache[_EnergyKey, CorridorEnergyTable] = TtlCache(
            ttl_seconds=60.0
        )

    def _build_context(self, resolved: RoutePlanRequest) -> _RouteContext:
        assert resolved.origin_lat is not None and resolved.origin_lon is not None
        o_proj = project_to_corridor(resolved.origin_lat, resolved.origin_lon)
        d_proj = project_to_corridor(resolved.destination_lat, resolved.destination_lon)
        reverse = d_proj.corridor_km < o_proj.corridor_km
        o_r = TOTAL_CORRIDOR_KM - o_proj.corridor_km if reverse else o_proj.corridor_km
        d_r = TOTAL_CORRIDOR_KM - d_proj.corridor_km if reverse else d_proj.corridor_km
        e_key: _EnergyKey = (
            reverse,
            round(resolved.battery_capacity_kwh, 2),
            round(resolved.cruise_speed_kmh, 2),
            round(resolved.ambient_temp_c, 1),
            resolved.weather_condition,
        )
        table = self._energy_cache.get(e_key)
        if table is None:
            table = build_energy_table(
                oriented_segments(reverse=reverse),
                self._range,
                resolved.battery_capacity_kwh,
                resolved.cruise_speed_kmh,
                resolved.ambient_temp_c,
                resolved.weather_condition,
            )
            self._energy_cache.set(e_key, table)
        return _RouteContext(
            resolved, o_proj.corridor_km, d_proj.corridor_km, o_r, d_r, reverse, table
        )

    def plan(
        self,
        req: RoutePlanRequest,
        stations: list[Station],
        vehicle: Vehicle | None = None,
    ) -> RoutePlanResponse:
        """Seçilen stratejiye göre (%5 SoC emniyet garantili) en uygun rota planını üretir."""
        resolved = _resolve_request_with_vehicle(req, vehicle)
        assert resolved.battery_soc is not None
        ctx = self._build_context(resolved)
        if resolved.battery_soc < MIN_SAFE_SOC_PCT:
            warn = "Başlangıç batarya seviyesi güvenli alt sınırın (%5 SoC) altında."
            return _assemble_response(ctx, False, warn, [], [], 0.85)

        proj_sts = project_stations_on_route(stations, ctx.origin_r_km, ctx.dest_r_km, ctx.reverse)
        derating = thermal_derating_factor(resolved.ambient_temp_c)
        prepared = prepare_candidate_stops(
            proj_sts, ctx.table, self._occupancy, resolved, ctx.origin_r_km, derating
        )
        dest_e, dest_min = ctx.table.slice_metrics(ctx.origin_r_km, ctx.dest_r_km)
        ok, chosen = solve_optimal_stops(prepared, resolved.battery_soc, dest_e, dest_min, resolved)
        if not ok:
            warn = (
                "Mevcut batarya ve aktif istasyon ağıyla %5 SoC emniyet sınırının "
                "altına düşmeden hedefe ulaşılamıyor."
            )
            return _assemble_response(ctx, False, warn, [], [], 0.80)

        stops, marks, stop_conf = _materialize_stops(chosen, prepared, self._charging, resolved)
        return _assemble_response(ctx, True, None, stops, marks, stop_conf)
