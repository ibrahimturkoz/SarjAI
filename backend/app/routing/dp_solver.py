"""Çok kriterli koridor şarj durağı ve çıkış SoC dinamik programlama çözücüsü."""

from dataclasses import dataclass

from app.models import OccupancyEstimator
from app.routing.corridor import ProjectedStation
from app.routing.scoring import (
    CC_CV_PREFIX,
    DETOUR_SPEED_KMH,
    STRATEGY_CHARGE_WEIGHTS,
    STRATEGY_DEST_RESERVE,
    STRATEGY_EXIT_GRID,
    CorridorEnergyTable,
    interp_cc_cv_prefix,
    score_final_edge,
)
from app.schemas.models import OccupancyEstimate, OccupancyRequest
from app.schemas.routing import RoutePlanRequest

DP_SAFE_SOC_PCT = 5.15
DpCell = tuple[float, float, float, tuple[int, int] | None]


@dataclass(frozen=True)
class PreparedStop:
    """Ön-hesaplı doluluk, sapma ve kümülatif enerji metriklerine sahip aday durak."""

    proj: ProjectedStation
    occ: OccupancyEstimate
    cum_e: float
    cum_min: float
    half_detour_e: float
    detour_min: float
    fixed_stop_min: float
    econ_base_cost: float
    cap_over_ceil: float
    price_per_kwh: float
    safe_base_cost: float


def _build_prepared_stop(
    pst: ProjectedStation,
    occ: OccupancyEstimate,
    cum_e: float,
    cum_min: float,
    table: CorridorEnergyTable,
    req: RoutePlanRequest,
    derating: float,
) -> PreparedStop:
    half_det_e = 0.5 * pst.detour_km * table.detour_kwh_per_km
    det_min = (pst.detour_km / DETOUR_SPEED_KMH) * 60.0
    fixed_min = det_min + occ.estimated_wait_minutes
    ceil_kw = max(3.5, min(pst.best_power_kw, req.vehicle_max_dc_kw) * derating)
    fault_ratio = pst.faulted_connectors / max(1, pst.total_connectors)
    active = pst.total_connectors - pst.faulted_connectors
    single_pen = 12.0 if active < 2 else 0.0
    crowd_fault = occ.predicted_occupancy * 24.0 + fault_ratio * 35.0 + single_pen
    safe_base = crowd_fault + 0.18 * fixed_min + 5.0
    return PreparedStop(
        proj=pst, occ=occ, cum_e=cum_e, cum_min=cum_min,
        half_detour_e=half_det_e, detour_min=det_min, fixed_stop_min=fixed_min,
        econ_base_cost=0.001 * fixed_min + 0.0002 * half_det_e,
        cap_over_ceil=req.battery_capacity_kwh / ceil_kw,
        price_per_kwh=pst.station.price_per_kwh, safe_base_cost=safe_base,
    )


def prepare_candidate_stops(
    projected: list[ProjectedStation],
    table: CorridorEnergyTable,
    occ_estimator: OccupancyEstimator,
    req: RoutePlanRequest,
    origin_r_km: float,
    derating: float,
) -> list[PreparedStop]:
    """Aday istasyonlar için varış doluluğu ve düzleştirilmiş DP katsayılarını hazırlar."""
    items: list[PreparedStop] = []
    for pst in projected:
        cum_e, cum_min = table.slice_metrics(origin_r_km, pst.route_km)
        eta_bucket = min(360.0, max(0.0, round(cum_min / 5.0) * 5.0))
        occ = occ_estimator.predict(
            OccupancyRequest(
                station_id=pst.station.id, hour_of_day=req.hour_of_day,
                is_weekend=req.is_weekend, eta_minutes=eta_bucket,
                total_connectors=pst.total_connectors,
                occupied_connectors=pst.occupied_connectors,
                faulted_connectors=pst.faulted_connectors,
                current_queue=pst.station.queue_count,
            )
        )
        items.append(_build_prepared_stop(pst, occ, cum_e, cum_min, table, req, derating))
    return items


def _exit_levels_with_prefix(
    stop: PreparedStop,
    dest_e: float,
    req: RoutePlanRequest,
) -> tuple[tuple[float, float, bool], ...]:
    rem_e = (dest_e - stop.cum_e) + stop.half_detour_e
    needed_pct = (rem_e / req.battery_capacity_kwh) * 100.0
    exact = round(needed_pct + STRATEGY_DEST_RESERVE[req.strategy], 1)
    grid_set = set(STRATEGY_EXIT_GRID[req.strategy])
    items: list[tuple[float, float, bool]] = [
        (lvl, interp_cc_cv_prefix(lvl), False) for lvl in sorted(grid_set) if 10.0 <= lvl <= 96.0
    ]
    if 10.0 <= exact <= 96.0 and exact not in grid_set:
        items.append((exact, interp_cc_cv_prefix(exact), True))
    return tuple(items)


def _relax_from_source(
    grid: list[list[DpCell | None]],
    levels_by_idx: list[tuple[tuple[float, float, bool], ...]],
    stops: list[PreparedStop],
    start_idx: int,
    src_key: tuple[int, int] | None,
    src_metrics: tuple[float, float, float, float, float],
    req: RoutePlanRequest,
) -> None:
    src_cost, src_soc, src_e, src_min, src_det_e = src_metrics
    soc_k, cap_pct = 100.0 / req.battery_capacity_kwh, req.battery_capacity_kwh * 0.01
    time_w, cost_w = STRATEGY_CHARGE_WEIGHTS[req.strategy]
    mode = 0 if req.strategy == "fastest" else (1 if req.strategy == "economical" else 2)
    min_gap = 0.0 if src_key is None else min(11.0, 0.14 * req.battery_capacity_kwh)
    for t_idx in range(start_idx, len(stops)):
        st = stops[t_idx]
        corr_e = st.cum_e - src_e
        if corr_e < min_gap:
            continue
        if src_soc - corr_e * soc_k < DP_SAFE_SOC_PCT:
            break
        arr_soc = src_soc - (src_det_e + corr_e + st.half_detour_e) * soc_k
        if arr_soc < DP_SAFE_SOC_PCT:
            continue
        drv = st.cum_min - src_min
        buf = (25.0 - arr_soc) ** 2 * 1.6 if (mode == 2 and arr_soc < 25.0) else 0.0
        base = src_cost + (
            drv + st.fixed_stop_min if mode == 0
            else (st.econ_base_cost if mode == 1 else buf + st.safe_base_cost + 0.18 * drv)
        )
        arr_pref, row = CC_CV_PREFIX[int(arr_soc * 2.0)], grid[t_idx]
        tl_k, min_k = cap_pct * st.price_per_kwh * cost_w, st.cap_over_ceil * time_w
        for l_idx, (exit_soc, exit_pref, _) in enumerate(levels_by_idx[t_idx]):
            if exit_soc >= arr_soc + 4.0:
                cand = base + min_k * (exit_pref - arr_pref) + tl_k * (exit_soc - arr_soc)
                cell = row[l_idx]
                if cell is None or cand < cell[0]:
                    row[l_idx] = (cand, arr_soc, exit_soc, src_key)


def _pick_best_terminal(
    grid: list[list[DpCell | None]],
    stops: list[PreparedStop],
    initial_soc: float,
    dest_e: float,
    dest_min: float,
    req: RoutePlanRequest,
) -> tuple[float, tuple[int, int] | None]:
    soc_per_kwh = 100.0 / req.battery_capacity_kwh
    best_cost = float("inf")
    best_key: tuple[int, int] | None = None
    direct_arr = initial_soc - dest_e * soc_per_kwh
    if direct_arr >= DP_SAFE_SOC_PCT:
        best_cost = score_final_edge(req.strategy, dest_min, direct_arr)
    for idx, row in enumerate(grid):
        st = stops[idx]
        rem_soc = ((dest_e - st.cum_e) + st.half_detour_e) * soc_per_kwh
        rem_min = dest_min - st.cum_min
        for lvl_idx, cell in enumerate(row):
            if cell is None:
                continue
            dest_arr = cell[2] - rem_soc
            if dest_arr < DP_SAFE_SOC_PCT:
                continue
            tot = cell[0] + score_final_edge(req.strategy, rem_min, dest_arr)
            if tot < best_cost:
                best_cost = tot
                best_key = (idx, lvl_idx)
    return best_cost, best_key


def solve_optimal_stops(
    stops: list[PreparedStop],
    initial_soc: float,
    dest_e: float,
    dest_min: float,
    req: RoutePlanRequest,
) -> tuple[bool, list[tuple[int, float, float]]]:
    """DAG üzerinde en düşük maliyetli (%5 SoC garantili) şarj durak dizisini çözer."""
    levels = [_exit_levels_with_prefix(s, dest_e, req) for s in stops]
    grid: list[list[DpCell | None]] = [[None] * len(lvls) for lvls in levels]
    _relax_from_source(grid, levels, stops, 0, None, (0.0, initial_soc, 0.0, 0.0, 0.0), req)

    for p_idx, p_st in enumerate(stops):
        lvls_p = levels[p_idx]
        for lvl_idx, cell in enumerate(grid[p_idx]):
            if cell is None or lvls_p[lvl_idx][2]:
                continue
            metrics = (cell[0], cell[2], p_st.cum_e, p_st.cum_min, p_st.half_detour_e)
            _relax_from_source(grid, levels, stops, p_idx + 1, (p_idx, lvl_idx), metrics, req)

    best_cost, cursor = _pick_best_terminal(grid, stops, initial_soc, dest_e, dest_min, req)
    if best_cost == float("inf"):
        return False, []
    chosen: list[tuple[int, float, float]] = []
    while cursor is not None:
        picked = grid[cursor[0]][cursor[1]]
        assert picked is not None
        chosen.append((cursor[0], picked[1], picked[2]))
        cursor = picked[3]
    chosen.reverse()
    return True, chosen
