"""Seçilen koridor şarj planı için segment bazlı SoC izi ve harita noktası üretimi."""

from app.routing.corridor import TOTAL_CORRIDOR_KM, CorridorSegment
from app.routing.scoring import CorridorEnergyTable
from app.schemas.routing import (
    ChargingStopPlan,
    CorridorSegmentTrace,
    RouteWaypoint,
)
from app.simulator.corridor_geo import CORRIDOR_PATH

StopMark = tuple[float, float, float, float]


def _advance_segment_soc(
    seg: CorridorSegment,
    rate: float,
    s_km: float,
    e_km: float,
    cur_soc: float,
    capacity_kwh: float,
    stop_marks: list[StopMark],
    stop_idx: int,
) -> tuple[CorridorSegmentTrace, float, float, int]:
    entry_soc = cur_soc
    seg_min = cur_soc
    cursor = s_km
    while stop_idx < len(stop_marks) and stop_marks[stop_idx][0] <= e_km + 1e-6:
        st_km, arr_soc, exit_soc, half_det_e = stop_marks[stop_idx]
        if st_km >= cursor - 1e-6:
            seg_min = min(seg_min, arr_soc)
            cur_soc = exit_soc - (half_det_e / capacity_kwh) * 100.0
            seg_min = min(seg_min, cur_soc)
            cursor = st_km
        stop_idx += 1
    rem_kwh = max(0.0, e_km - cursor) * rate
    cur_soc = max(0.0, cur_soc - (rem_kwh / capacity_kwh) * 100.0)
    seg_min = min(seg_min, entry_soc, cur_soc)
    trace = CorridorSegmentTrace(
        segment_id=seg.segment_id,
        name=seg.name,
        start_km=round(s_km, 2),
        end_km=round(e_km, 2),
        distance_km=round(e_km - s_km, 2),
        slope_pct=seg.slope_pct,
        entry_soc_pct=round(max(0.0, min(100.0, entry_soc)), 2),
        exit_soc_pct=round(max(0.0, min(100.0, cur_soc)), 2),
        end_lat=seg.end_lat,
        end_lon=seg.end_lon,
    )
    return trace, cur_soc, seg_min, stop_idx


def trace_corridor_segments(
    table: CorridorEnergyTable,
    origin_r_km: float,
    dest_r_km: float,
    initial_soc: float,
    capacity_kwh: float,
    stop_marks: list[StopMark],
) -> tuple[list[CorridorSegmentTrace], float, float]:
    """Segmentler boyunca batarya değişimini izler; (izler, varış_soc, min_soc) döndürür."""
    traces: list[CorridorSegmentTrace] = []
    cur_soc = initial_soc
    min_soc = initial_soc
    stop_idx = 0
    for idx, seg in enumerate(table.segments):
        s_km = max(seg.start_km, origin_r_km)
        e_km = min(seg.end_km, dest_r_km)
        if e_km <= s_km:
            continue
        trace, cur_soc, seg_min, stop_idx = _advance_segment_soc(
            seg,
            table.rates_kwh_per_km[idx],
            s_km,
            e_km,
            cur_soc,
            capacity_kwh,
            stop_marks,
            stop_idx,
        )
        min_soc = min(min_soc, seg_min)
        traces.append(trace)
    return traces, round(cur_soc, 2), round(max(0.0, min_soc), 2)


def build_route_waypoints(
    reverse: bool,
    origin_r_km: float,
    dest_r_km: float,
    origin_coords: tuple[float, float],
    dest_coords: tuple[float, float],
    stops_with_r_km: list[tuple[float, ChargingStopPlan]],
) -> list[RouteWaypoint]:
    """Harita çizimi için başlangıç, koridor kırılımları, şarj durakları ve hedefi sıralar."""
    o_lat, o_lon = origin_coords
    d_lat, d_lon = dest_coords
    events: list[tuple[float, int, RouteWaypoint]] = [
        (origin_r_km, 0, RouteWaypoint(lat=o_lat, lon=o_lon, label="Başlangıç", kind="origin")),
        (dest_r_km, 3, RouteWaypoint(lat=d_lat, lon=d_lon, label="Varış", kind="destination")),
    ]
    for pt in CORRIDOR_PATH:
        r_km = TOTAL_CORRIDOR_KM - pt.km if reverse else pt.km
        if origin_r_km + 1.0 < r_km < dest_r_km - 1.0:
            wp = RouteWaypoint(lat=pt.lat, lon=pt.lon, label=pt.label, kind="corridor")
            events.append((r_km, 1, wp))
    for r_km, stop in stops_with_r_km:
        label = f"{stop.station_name} (%{stop.exit_soc_pct:.0f})"
        wp = RouteWaypoint(lat=stop.lat, lon=stop.lon, label=label, kind="charging_stop")
        events.append((r_km, 2, wp))
    events.sort(key=lambda item: (item[0], item[1]))
    return [item[2] for item in events]
