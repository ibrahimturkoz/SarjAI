"""İstanbul–Ankara otoyol koridoru segment grafı ve istasyon sapma izdüşümü."""

from dataclasses import dataclass
from functools import lru_cache

from app.schemas.common import OperationalStatus
from app.schemas.station import Station

LAT_KM_PER_DEG = 111.13
LON_KM_PER_DEG = 84.65
TOTAL_CORRIDOR_KM = 445.0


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


_WAYPOINTS: tuple[tuple[str, float, float, float, float, float], ...] = (
    ("Kadıköy", 0.0, 41.0000, 29.0500, 0.0, 85.0),
    ("Ataşehir", 14.0, 40.9850, 29.1650, 0.6, 85.0),
    ("Kartal", 32.0, 40.9320, 29.3050, 0.4, 95.0),
    ("Gebze", 62.0, 40.8520, 29.5600, 0.8, 110.0),
    ("İzmit", 108.0, 40.7520, 29.9650, 0.3, 115.0),
    ("Sapanca", 140.0, 40.6850, 30.2450, 1.1, 115.0),
    ("Hendek", 178.0, 40.6020, 30.5750, 0.9, 120.0),
    ("Düzce", 222.0, 40.5020, 30.9550, 1.4, 115.0),
    ("Kaynaşlı", 240.0, 40.4560, 31.1100, 2.8, 105.0),
    ("Bolu Dağı", 268.0, 40.3820, 31.3500, 5.6, 95.0),
    ("Gerede", 316.0, 40.2620, 31.7600, 1.6, 110.0),
    ("Kızılcahamam", 368.0, 40.1300, 32.2050, -1.8, 115.0),
    ("Kazan", 402.0, 40.0400, 32.4950, -2.2, 115.0),
    ("Etimesgut", 428.0, 39.9680, 32.7150, -0.5, 105.0),
    ("Çankaya", 445.0, 39.9208, 32.8541, 0.9, 85.0),
)


def _build_base_segments() -> tuple[CorridorSegment, ...]:
    segments: list[CorridorSegment] = []
    for idx in range(len(_WAYPOINTS) - 1):
        start_name, s_km, s_lat, s_lon, _, _ = _WAYPOINTS[idx]
        end_name, e_km, e_lat, e_lon, slope, ref_spd = _WAYPOINTS[idx + 1]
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
    best_perp_km = float("inf")
    best_km = 0.0
    best_lat = CORRIDOR_SEGMENTS[0].start_lat
    best_lon = CORRIDOR_SEGMENTS[0].start_lon

    for seg in CORRIDOR_SEGMENTS:
        ax, ay = seg.start_lon * LON_KM_PER_DEG, seg.start_lat * LAT_KM_PER_DEG
        bx, by = seg.end_lon * LON_KM_PER_DEG, seg.end_lat * LAT_KM_PER_DEG
        px, py = lon * LON_KM_PER_DEG, lat * LAT_KM_PER_DEG
        dx, dy = bx - ax, by - ay
        seg_len_sq = dx * dx + dy * dy
        t = 0.0 if seg_len_sq <= 1e-9 else ((px - ax) * dx + (py - ay) * dy) / seg_len_sq
        t_clamped = max(0.0, min(1.0, t))
        nx, ny = ax + t_clamped * dx, ay + t_clamped * dy
        perp_km = ((px - nx) ** 2 + (py - ny) ** 2) ** 0.5
        if perp_km < best_perp_km:
            best_perp_km = perp_km
            best_km = seg.start_km + t_clamped * seg.distance_km
            best_lat = seg.start_lat + t_clamped * (seg.end_lat - seg.start_lat)
            best_lon = seg.start_lon + t_clamped * (seg.end_lon - seg.start_lon)

    detour = min(60.0, 2.0 * best_perp_km + 0.6)
    return CorridorProjection(
        corridor_km=round(best_km, 2),
        detour_km=round(detour, 2),
        nearest_lat=round(best_lat, 6),
        nearest_lon=round(best_lon, 6),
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
