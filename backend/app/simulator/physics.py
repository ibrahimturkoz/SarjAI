"""Araç hareketi ve batarya enerji tüketimi fizik hesaplamaları."""

import math

from app.schemas.vehicle import Vehicle
from app.simulator.corridor_geo import point_at_km, project_to_path
from app.simulator.rng import SimulationRng

EARTH_RADIUS_KM = 6371.0
CORRIDOR_SNAP_KM = 5.0


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """İki coğrafi koordinat arasındaki büyük daire mesafesini (km) hesaplar."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    return 2.0 * EARTH_RADIUS_KM * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def consumption_kwh_per_km(
    speed_kmh: float,
    slope_pct: float,
    ambient_temp_c: float,
) -> float:
    """Hız, yol eğimi ve ortam sıcaklığına göre km başına enerji tüketimini hesaplar."""
    base = 0.165
    aero_penalty = 0.000012 * max(0.0, speed_kmh - 80.0) ** 2
    slope_effect = 0.018 * slope_pct
    thermal_penalty = 0.0025 * abs(ambient_temp_c - 20.0)
    raw = base + aero_penalty + slope_effect + thermal_penalty
    return max(0.05, min(0.65, raw))


def _next_cruise_speed(current_speed: float, rng: SimulationRng) -> float:
    base_speed = current_speed if current_speed > 0.0 else 85.0
    jittered = base_speed + rng.uniform(-4.0, 4.0)
    return round(max(20.0, min(140.0, jittered)), 2)


def _remaining_route(vehicle: Vehicle) -> tuple[float, tuple[float, float] | None]:
    """Kalan mesafeyi ve araç koridordaysa (başlangıç km, hedef km) aralığını döndürür."""
    direct_km = haversine_km(
        vehicle.lat, vehicle.lon, vehicle.destination_lat, vehicle.destination_lon
    )
    if direct_km <= 0.01:
        return direct_km, None
    start = project_to_path(vehicle.lat, vehicle.lon)
    end = project_to_path(vehicle.destination_lat, vehicle.destination_lon)
    road_km = abs(end.km - start.km)
    if max(start.offset_km, end.offset_km) > CORRIDOR_SNAP_KM or road_km <= 0.05:
        return direct_km, None
    return road_km, (start.km, end.km)


def _advance(
    vehicle: Vehicle, span: tuple[float, float] | None, ratio: float
) -> tuple[float, float]:
    if ratio >= 1.0:
        return vehicle.destination_lat, vehicle.destination_lon
    if span is not None:
        return point_at_km(span[0] + (span[1] - span[0]) * ratio)
    return (
        round(vehicle.lat + (vehicle.destination_lat - vehicle.lat) * ratio, 6),
        round(vehicle.lon + (vehicle.destination_lon - vehicle.lon) * ratio, 6),
    )


def step_vehicle(
    vehicle: Vehicle,
    rng: SimulationRng,
    dt_seconds: float = 60.0,
) -> Vehicle:
    """Aracı bir zaman adımı ilerletir ve batarya doluluğunu (SoC) günceller."""
    if dt_seconds <= 0.0:
        msg = "dt_seconds must be positive"
        raise ValueError(msg)

    if vehicle.battery_soc <= 0.0:
        return vehicle.model_copy(update={"speed_kmh": 0.0, "battery_soc": 0.0})

    remaining_km, span = _remaining_route(vehicle)
    if remaining_km <= 0.01:
        return vehicle.model_copy(
            update={
                "lat": vehicle.destination_lat,
                "lon": vehicle.destination_lon,
                "speed_kmh": 0.0,
            }
        )

    cruise_speed = _next_cruise_speed(vehicle.speed_kmh, rng)
    planned_km = cruise_speed * (dt_seconds / 3600.0)
    ratio = min(1.0, planned_km / remaining_km)
    actual_km = remaining_km * ratio

    energy_kwh = actual_km * consumption_kwh_per_km(
        cruise_speed,
        vehicle.slope_pct,
        vehicle.ambient_temp_c,
    )
    soc_drop = (energy_kwh / vehicle.battery_capacity_kwh) * 100.0
    new_soc = round(max(0.0, vehicle.battery_soc - soc_drop), 4)

    new_lat, new_lon = _advance(vehicle, span, ratio)
    final_speed = 0.0 if (ratio >= 1.0 or new_soc <= 0.0) else cruise_speed

    return vehicle.model_copy(
        update={
            "lat": new_lat,
            "lon": new_lon,
            "speed_kmh": final_speed,
            "battery_soc": new_soc,
        }
    )
