"""İstanbul–Ankara otoyol koridoru segment grafı ve istasyon sapma izdüşümü."""

from dataclasses import dataclass
from functools import lru_cache

from app.schemas.common import OperationalStatus
from app.schemas.station import Station
from app.simulator.corridor_geo import CORRIDOR_WAYPOINTS, project_to_path
from app.simulator.corridor_geo import TOTAL_CORRIDOR_KM as TOTAL_CORRIDOR_KM


@dataclass(frozen=True)
class CorridorSegment:
    """Koridor üzerindeki tekil otoyol segmentinin fiziksel ve coğrafi tanımı."""

    segment_id: str
    name: str
    start_km: float
    end_km: float
    distance_km: float
    slope_pct: float
    ref_speed_kmh: float
    start_lat: float
    start_lon: float
    end_lat: float
    end_lon: float


@dataclass(frozen=True)
class CorridorProjection:
    """Bir coğrafi koordinatın koridor üzerindeki kilometre ve sapma izdüşümü."""

    corridor_km: float
    detour_km: float
    nearest_lat: float
    nearest_lon: float


@dataclass(frozen=True)
class ProjectedStation:
    """Rota yönüne göre izdüşürülmüş ve kullanılabilir soket özeti çıkarılmış istasyon."""

    station: Station
    route_km: float
    corridor_km: float
    detour_km: float
    best_power_kw: float
    total_connectors: int
    occupied_connectors: int
    faulted_connectors: int


def _build_base_segments() -> tuple[CorridorSegment, ...]:
    segments: list[CorridorSegment] = []
    for idx in range(len(CORRIDOR_WAYPOINTS) - 1):
        start_name, s_km, s_lat, s_lon, _, _ = CORRIDOR_WAYPOINTS[idx]
        end_name, e_km, e_lat, e_lon, slope, ref_spd = CORRIDOR_WAYPOINTS[idx + 1]
        segments.append(
            CorridorSegment(
                segment_id=f"seg-{idx + 1:02d}",
                name=f"{start_name} – {end_name}",
                start_km=s_km,
                end_km=e_km,
                distance_km=round(e_km - s_km, 2),
                slope_pct=slope,
                ref_speed_kmh=ref_spd,
                start_lat=s_lat,
                start_lon=s_lon,
                end_lat=e_lat,
                end_lon=e_lon,
            )
        )
    return tuple(segments)


CORRIDOR_SEGMENTS: tuple[CorridorSegment, ...] = _build_base_segments()


def oriented_segments(reverse: bool = False) -> tuple[CorridorSegment, ...]:
    """Seyahat yönüne göre (İstanbul->Ankara veya tersi) yönlendirilmiş segmentleri döndürür."""
    if not reverse:
        return CORRIDOR_SEGMENTS
    flipped: list[CorridorSegment] = []
    for idx, seg in enumerate(reversed(CORRIDOR_SEGMENTS), start=1):
        parts = seg.name.split(" – ")
        rev_name = f"{parts[1]} – {parts[0]}" if len(parts) == 2 else seg.name
        flipped.append(
            CorridorSegment(
                segment_id=f"seg-r{idx:02d}",
                name=rev_name,
                start_km=round(TOTAL_CORRIDOR_KM - seg.end_km, 2),
                end_km=round(TOTAL_CORRIDOR_KM - seg.start_km, 2),
                distance_km=seg.distance_km,
                slope_pct=round(-seg.slope_pct, 2),
                ref_speed_kmh=seg.ref_speed_kmh,
                start_lat=seg.end_lat,
                start_lon=seg.end_lon,
                end_lat=seg.start_lat,
                end_lon=seg.start_lon,
            )
        )
    return tuple(flipped)


@lru_cache(maxsize=512)
def project_to_corridor(lat: float, lon: float) -> CorridorProjection:
    """Verilen koordinatı en yakın koridor segmentine dik izdüşürür."""
    proj = project_to_path(lat, lon)
    return CorridorProjection(
        corridor_km=round(proj.km, 2),
        detour_km=round(min(60.0, 2.0 * proj.offset_km + 0.6), 2),
        nearest_lat=round(proj.lat, 6),
        nearest_lon=round(proj.lon, 6),
    )


def _summarize_station(
    station: Station,
    route_km: float,
    corridor_km: float,
    detour_km: float,
) -> ProjectedStation | None:
    if station.status == OperationalStatus.FAULTED:
        return None
    active_powers = [
        c.max_power_kw
        for c in station.connectors
        if c.status != OperationalStatus.FAULTED
    ]
    if not active_powers:
        return None
    occupied = sum(1 for c in station.connectors if c.status == OperationalStatus.OCCUPIED)
    faulted = sum(1 for c in station.connectors if c.status == OperationalStatus.FAULTED)
    return ProjectedStation(
        station=station,
        route_km=round(route_km, 2),
        corridor_km=corridor_km,
        detour_km=detour_km,
        best_power_kw=max(active_powers),
        total_connectors=len(station.connectors),
        occupied_connectors=occupied,
        faulted_connectors=faulted,
    )


def project_stations_on_route(
    stations: list[Station],
    origin_route_km: float,
    dest_route_km: float,
    reverse: bool = False,
) -> list[ProjectedStation]:
    """Başlangıç ve hedef arasındaki aktif şarj istasyonlarını rota sırasına göre listeler."""
    projected: list[ProjectedStation] = []
    for st in stations:
        proj = project_to_corridor(st.lat, st.lon)
        r_km = TOTAL_CORRIDOR_KM - proj.corridor_km if reverse else proj.corridor_km
        if r_km <= origin_route_km + 0.5 or r_km >= dest_route_km - 0.5:
            continue
        if proj.detour_km > 35.0:
            continue
        item = _summarize_station(st, r_km, proj.corridor_km, proj.detour_km)
        if item is not None:
            projected.append(item)
    projected.sort(key=lambda s: (s.route_km, s.detour_km, s.station.id))
    return projected
