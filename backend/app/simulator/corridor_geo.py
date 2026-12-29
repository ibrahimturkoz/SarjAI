"""İstanbul–Ankara (O-4 / D-750) koridorunun gerçek yol geometrisi."""

import math
from bisect import bisect_right
from dataclasses import dataclass
from functools import lru_cache

LAT_KM_PER_DEG = 111.13
LON_KM_PER_DEG = 84.65
TOTAL_CORRIDOR_KM = 445.0

LatLon = tuple[float, float]

# (ad, koridor km, enlem, boylam, eğim %, referans hız km/sa)
CORRIDOR_WAYPOINTS: tuple[tuple[str, float, float, float, float, float], ...] = (
    ("Kadıköy", 0.0, 41.0000, 29.0500, 0.0, 85.0),
    ("Ataşehir", 6.0, 40.9713, 29.1012, 0.6, 85.0),
    ("Kartal", 20.0, 40.9057, 29.2094, 0.4, 95.0),
    ("Gebze", 48.0, 40.8161, 29.4497, 0.8, 110.0),
    ("İzmit", 94.0, 40.7684, 29.9404, 0.3, 115.0),
    ("Sapanca", 125.0, 40.6864, 30.2724, 1.1, 115.0),
    ("Hendek", 168.0, 40.7695, 30.7664, 0.9, 120.0),
    ("Düzce", 203.0, 40.8097, 31.1427, 1.4, 115.0),
    ("Kaynaşlı", 219.0, 40.7805, 31.3219, 2.8, 105.0),
    ("Bolu Dağı", 240.0, 40.7273, 31.5102, 5.6, 95.0),
    ("Gerede", 307.0, 40.7780, 32.2097, 1.6, 110.0),
    ("Kızılcahamam", 363.0, 40.4702, 32.6507, -1.8, 115.0),
    ("Kazan", 393.0, 40.2299, 32.6800, -2.2, 115.0),
    ("Etimesgut", 426.0, 39.9598, 32.6775, -0.5, 105.0),
    ("Çankaya", 445.0, 39.9208, 32.8541, 0.9, 85.0),
)

# Her segment için yol kıvrımlarını izleyen ara noktalar.
_SHAPE_POINTS: tuple[tuple[LatLon, ...], ...] = (
    (),
    (),
    ((40.858, 29.290), (40.845, 29.370)),
    ((40.782, 29.600), (40.780, 29.710), (40.770, 29.823)),
    ((40.752, 30.020), (40.717, 30.112)),
    ((40.720, 30.465), (40.722, 30.610)),
    ((40.812, 30.901), (40.842, 30.990)),
    (),
    ((40.762, 31.440), (40.730, 31.455)),
    ((40.762, 31.604), (40.780, 31.714), (40.736, 31.810), (40.766, 32.027), (40.740, 32.160)),
    ((40.659, 32.329), (40.620, 32.465), (40.578, 32.583)),
    ((40.325, 32.704),),
    ((40.145, 32.652), (40.072, 32.609)),
    ((39.955, 32.820),),
)


@dataclass(frozen=True)
class PathPoint:
    """Koridor çizgisi üzerindeki kilometreli nokta."""

    km: float
    lat: float
    lon: float
    label: str


@dataclass(frozen=True)
class PathProjection:
    """Bir koordinatın koridor çizgisine izdüşümü."""

    km: float
    offset_km: float
    lat: float
    lon: float


def _flat_km(a: LatLon, b: LatLon) -> float:
    return math.hypot((b[1] - a[1]) * LON_KM_PER_DEG, (b[0] - a[0]) * LAT_KM_PER_DEG)


def _build_path() -> tuple[PathPoint, ...]:
    first = CORRIDOR_WAYPOINTS[0]
    path = [PathPoint(first[1], first[2], first[3], first[0])]
    for idx, shape in enumerate(_SHAPE_POINTS):
        s_name, s_km, s_lat, s_lon, _, _ = CORRIDOR_WAYPOINTS[idx]
        e_name, e_km, e_lat, e_lon, _, _ = CORRIDOR_WAYPOINTS[idx + 1]
        chain = [(s_lat, s_lon), *shape, (e_lat, e_lon)]
        lengths = [_flat_km(a, b) for a, b in zip(chain, chain[1:], strict=False)]
        total = sum(lengths)
        walked = 0.0
        for (lat, lon), length in zip(shape, lengths, strict=False):
            walked += length
            km = s_km + (e_km - s_km) * walked / total
            path.append(PathPoint(round(km, 3), lat, lon, f"{s_name} – {e_name}"))
        path.append(PathPoint(e_km, e_lat, e_lon, e_name))
    return tuple(path)


CORRIDOR_PATH: tuple[PathPoint, ...] = _build_path()
_PATH_KMS: tuple[float, ...] = tuple(pt.km for pt in CORRIDOR_PATH)


def _leg_at(km: float) -> tuple[PathPoint, PathPoint, float]:
    clamped = max(0.0, min(TOTAL_CORRIDOR_KM, km))
    idx = min(len(CORRIDOR_PATH) - 2, bisect_right(_PATH_KMS, clamped) - 1)
    a, b = CORRIDOR_PATH[idx], CORRIDOR_PATH[idx + 1]
    return a, b, (clamped - a.km) / (b.km - a.km)


def point_at_km(km: float, offset_km: float = 0.0) -> LatLon:
    """Koridor kilometresindeki koordinatı, isteğe bağlı dik sapmayla (sol +) döndürür."""
    a, b, t = _leg_at(km)
    lat = a.lat + t * (b.lat - a.lat)
    lon = a.lon + t * (b.lon - a.lon)
    if offset_km != 0.0:
        dx = (b.lon - a.lon) * LON_KM_PER_DEG
        dy = (b.lat - a.lat) * LAT_KM_PER_DEG
        norm = math.hypot(dx, dy)
        lon += (-dy / norm) * offset_km / LON_KM_PER_DEG
        lat += (dx / norm) * offset_km / LAT_KM_PER_DEG
    return round(lat, 6), round(lon, 6)


@lru_cache(maxsize=1024)
def project_to_path(lat: float, lon: float) -> PathProjection:
    """Koordinatı koridor çizgisinin en yakın parçasına dik izdüşürür."""
    px, py = lon * LON_KM_PER_DEG, lat * LAT_KM_PER_DEG
    best = PathProjection(0.0, math.inf, CORRIDOR_PATH[0].lat, CORRIDOR_PATH[0].lon)
    for a, b in zip(CORRIDOR_PATH, CORRIDOR_PATH[1:], strict=False):
        ax, ay = a.lon * LON_KM_PER_DEG, a.lat * LAT_KM_PER_DEG
        dx, dy = b.lon * LON_KM_PER_DEG - ax, b.lat * LAT_KM_PER_DEG - ay
        t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
        offset = math.hypot(px - (ax + t * dx), py - (ay + t * dy))
        if offset < best.offset_km:
            best = PathProjection(
                a.km + t * (b.km - a.km),
                offset,
                a.lat + t * (b.lat - a.lat),
                a.lon + t * (b.lon - a.lon),
            )
    return best


def nearest_hub_name(km: float) -> str:
    """Koridor kilometresine en yakın merkezin adını döndürür."""
    return min(CORRIDOR_WAYPOINTS, key=lambda wp: abs(wp[1] - km))[0]
