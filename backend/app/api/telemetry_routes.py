"""Faz 7 simülasyon akış kontrolü ve CC-CV / koridor telemetri profili API uçları."""

import sqlite3
from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Query, Request, status

from app.api.hub import LiveSimulationHub
from app.api.sessions import session_hub, session_store
from app.core.audit import AuditLogStore
from app.core.config import Settings
from app.core.rate_limit import SlidingWindowRateLimiter
from app.models import ChargingCurveEstimator
from app.routing import CorridorRoutePlanner
from app.schemas.common import OperationalStatus
from app.schemas.models import ChargingCurvePoint, ChargingEstimate, ChargingRequest
from app.schemas.routing import (
    ChargingStopPlan,
    CorridorSegmentTrace,
    RoutePlanRequest,
    RoutePlanResponse,
    RoutingStrategy,
)
from app.schemas.station import Station
from app.schemas.telemetry import (
    CorridorElevationPoint,
    SimulationControlRequest,
    SimulationControlResponse,
    SimulationControlState,
    VehicleTelemetryProfile,
)
from app.schemas.vehicle import Vehicle

telemetry_router = APIRouter(prefix="/api", tags=["telemetry"])

ELEVATION_START_M = 35.0
ELEVATION_GAIN_SCALE = 3.2
TAPER_KNEE_SOC = 80.0
_SAFE_VEHICLE_ID = r"^[A-Za-z0-9_-]{1,64}$"


def _guard_demo_and_rate_limit(request: Request) -> None:
    settings: Settings = request.app.state.settings
    if not settings.demo_mode:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Simülasyon kontrolü yalnızca DEMO_MODE=true iken aktiftir.",
        )
    limiter: SlidingWindowRateLimiter = request.app.state.rate_limiter
    client_ip = request.client.host if request.client else "unknown"
    if not limiter.allow(f"sim-ctrl:{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Dakika başına simülasyon kontrol sınırına ulaşıldı.",
        )


def _find_vehicle_or_404(vehicles: list[Vehicle], vehicle_id: str) -> Vehicle:
    for item in vehicles:
        if item.id == vehicle_id:
            return item
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Araç bulunamadı: {vehicle_id}",
    )


def _resolve_connector_spec(
    route: RoutePlanResponse,
    stations: list[Station],
) -> tuple[float, float]:
    if route.stops:
        first = route.stops[0]
        return first.connector_max_power_kw, first.price_per_kwh
    best_kw, best_price = 180.0, 8.5
    for station in stations:
        if station.status == OperationalStatus.FAULTED:
            continue
        powers = [
            c.max_power_kw
            for c in station.connectors
            if c.status != OperationalStatus.FAULTED
        ]
        if powers and max(powers) > best_kw:
            best_kw, best_price = max(powers), station.price_per_kwh
    return best_kw, best_price


def _extract_knee_metrics(points: list[ChargingCurvePoint]) -> tuple[float, float]:
    nearest = min(points, key=lambda pt: abs(pt.soc_pct - TAPER_KNEE_SOC))
    return nearest.power_kw, nearest.elapsed_minutes


def _interpolate_elevation(
    seg: CorridorSegmentTrace,
    start_elev: float,
    end_elev: float,
    target_km: float,
) -> float:
    span = max(0.01, seg.end_km - seg.start_km)
    ratio = max(0.0, min(1.0, (target_km - seg.start_km) / span))
    return round(start_elev + ratio * (end_elev - start_elev), 1)


def _append_segment_stops(
    points: list[CorridorElevationPoint],
    seg: CorridorSegmentTrace,
    stops: list[ChargingStopPlan],
    start_elev: float,
    end_elev: float,
) -> None:
    for stop in stops:
        if seg.start_km - 1e-6 <= stop.corridor_km <= seg.end_km + 1e-6:
            elev = _interpolate_elevation(seg, start_elev, end_elev, stop.corridor_km)
            points.append(
                CorridorElevationPoint(
                    corridor_km=round(stop.corridor_km, 2),
                    elevation_m=elev,
                    slope_pct=seg.slope_pct,
                    soc_pct=round(stop.exit_soc_pct, 2),
                    segment_name=seg.name,
                    is_charging_stop=True,
                    station_name=stop.station_name,
                    soc_jump_from_pct=round(stop.arrival_soc_pct, 2),
                )
            )


def _fallback_corridor_points(
    route: RoutePlanResponse,
    initial_soc: float,
) -> list[CorridorElevationPoint]:
    end_km = max(route.origin_km + 1.0, route.destination_km)
    return [
        CorridorElevationPoint(
            corridor_km=round(route.origin_km, 2),
            elevation_m=ELEVATION_START_M,
            slope_pct=0.0,
            soc_pct=round(initial_soc, 2),
            segment_name="Başlangıç",
        ),
        CorridorElevationPoint(
            corridor_km=round(end_km, 2),
            elevation_m=ELEVATION_START_M,
            slope_pct=0.0,
            soc_pct=round(route.arrival_soc_pct, 2),
            segment_name="Varış",
        ),
    ]


def _build_corridor_elevation_points(
    route: RoutePlanResponse,
    initial_soc: float,
) -> list[CorridorElevationPoint]:
    if not route.segments:
        return _fallback_corridor_points(route, initial_soc)
    first = route.segments[0]
    elev = ELEVATION_START_M + first.start_km * 1.4
    points = [
        CorridorElevationPoint(
            corridor_km=round(first.start_km, 2),
            elevation_m=round(elev, 1),
            slope_pct=first.slope_pct,
            soc_pct=round(first.entry_soc_pct, 2),
            segment_name=first.name,
        )
    ]
    ordered_stops = sorted(route.stops, key=lambda item: item.corridor_km)
    for seg in route.segments:
        next_elev = max(20.0, elev + ELEVATION_GAIN_SCALE * seg.distance_km * seg.slope_pct)
        _append_segment_stops(points, seg, ordered_stops, elev, next_elev)
        points.append(
            CorridorElevationPoint(
                corridor_km=round(seg.end_km, 2),
                elevation_m=round(next_elev, 1),
                slope_pct=seg.slope_pct,
                soc_pct=round(seg.exit_soc_pct, 2),
                segment_name=seg.name,
            )
        )
        elev = next_elev
    return points


def build_vehicle_telemetry_profile(
    vehicle: Vehicle,
    strategy: RoutingStrategy,
    target_soc: float,
    route: RoutePlanResponse,
    stations: list[Station],
    charging_est: ChargingCurveEstimator,
    control: SimulationControlState,
) -> VehicleTelemetryProfile:
    power_kw, price_tl = _resolve_connector_spec(route, stations)
    charging: ChargingEstimate = charging_est.predict(
        ChargingRequest(
            current_soc=round(min(vehicle.battery_soc, 65.0), 2),
            target_soc=target_soc,
            battery_capacity_kwh=vehicle.battery_capacity_kwh,
            connector_max_power_kw=power_kw,
            ambient_temp_c=vehicle.ambient_temp_c,
            price_per_kwh=price_tl,
        )
    )
    knee_kw, knee_min = _extract_knee_metrics(charging.curve_points)
    corridor_pts = _build_corridor_elevation_points(route, vehicle.battery_soc)
    min_soc = min(
        route.min_corridor_soc_pct,
        min(pt.soc_jump_from_pct or pt.soc_pct for pt in corridor_pts),
    )
    return VehicleTelemetryProfile(
        vehicle_id=vehicle.id,
        strategy=strategy,
        connector_power_kw=power_kw,
        current_soc_pct=round(vehicle.battery_soc, 2),
        target_soc_pct=target_soc,
        taper_knee_soc_pct=TAPER_KNEE_SOC,
        power_at_knee_kw=knee_kw,
        minutes_to_knee=knee_min,
        charging=charging,
        corridor_points=corridor_pts,
        min_soc_pct=round(min_soc, 2),
        peak_elevation_m=round(max(pt.elevation_m for pt in corridor_pts), 1),
        control=control,
    )


@telemetry_router.get("/simulation/control", response_model=SimulationControlState)
async def get_simulation_control(request: Request) -> SimulationControlState:
    """Aktif simülasyon hız çarpanı, duraklatma ve tick/seed bilgisini döndürür."""
    hub: LiveSimulationHub = session_hub(request)
    return hub.control_state()


@telemetry_router.post("/simulation/control", response_model=SimulationControlResponse)
async def update_simulation_control(
    payload: SimulationControlRequest,
    request: Request,
) -> SimulationControlResponse:
    """Simülasyonu duraklatır, devam ettirir, hızını değiştirir, tek adım atar veya sıfırlar."""
    _guard_demo_and_rate_limit(request)
    hub: LiveSimulationHub = session_hub(request)

    if payload.action == "pause":
        return SimulationControlResponse(control=hub.set_paused(True))
    if payload.action == "resume":
        return SimulationControlResponse(control=hub.set_paused(False))
    if payload.action == "set_speed" and payload.speed_multiplier is not None:
        return SimulationControlResponse(control=hub.set_speed(payload.speed_multiplier))
    if payload.action == "step":
        delta = hub.step_and_diff(dt_seconds=15.0 * float(hub.speed_multiplier))
        await hub.broadcast_delta(delta)
        return SimulationControlResponse(control=hub.control_state(), delta=delta)

    snapshot = hub.reset_and_snapshot(seed=payload.seed)
    store: AuditLogStore = session_store(request)
    try:
        store.record_simulation_reset(tick=hub.tick, seed=hub.seed)
    except sqlite3.Error:
        snapshot = snapshot
    await hub.broadcast_snapshot(snapshot)
    return SimulationControlResponse(control=hub.control_state(), snapshot=snapshot)


@telemetry_router.get(
    "/telemetry/profile/{vehicle_id}",
    response_model=VehicleTelemetryProfile,
)
async def get_vehicle_telemetry_profile(
    vehicle_id: Annotated[str, Path(pattern=_SAFE_VEHICLE_ID)],
    request: Request,
    strategy: RoutingStrategy = "fastest",
    target_soc: Annotated[float, Query(ge=85.0, le=100.0)] = 95.0,
) -> VehicleTelemetryProfile:
    """Seçili araç için CC-CV (%80 tapering) ve koridor SoC/rakım profilini hesaplar."""
    hub: LiveSimulationHub = session_hub(request)
    planner: CorridorRoutePlanner = request.app.state.route_planner
    charging_est: ChargingCurveEstimator = request.app.state.charging_estimator

    snapshot = hub.snapshot_message()
    vehicle = _find_vehicle_or_404(snapshot.vehicles, vehicle_id)
    route = planner.plan(
        RoutePlanRequest(vehicle_id=vehicle.id, strategy=strategy),
        stations=snapshot.stations,
        vehicle=vehicle,
    )
    return build_vehicle_telemetry_profile(
        vehicle=vehicle,
        strategy=strategy,
        target_soc=target_soc,
        route=route,
        stations=snapshot.stations,
        charging_est=charging_est,
        control=hub.control_state(),
    )
