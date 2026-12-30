import type { RouteWaypoint } from "../schemas/common";

export type LatLon = [number, number];

// backend/app/simulator/corridor_geo.py içindeki CORRIDOR_PATH ile aynı sıra.
export const CORRIDOR_LINE: LatLon[] = [
  [41.0, 29.05],
  [40.9713, 29.1012],
  [40.9057, 29.2094],
  [40.858, 29.29],
  [40.845, 29.37],
  [40.8161, 29.4497],
  [40.782, 29.6],
  [40.78, 29.71],
  [40.77, 29.823],
  [40.7684, 29.9404],
  [40.752, 30.02],
  [40.717, 30.112],
  [40.6864, 30.2724],
  [40.72, 30.465],
  [40.722, 30.61],
  [40.7695, 30.7664],
  [40.812, 30.901],
  [40.842, 30.99],
  [40.8097, 31.1427],
  [40.7805, 31.3219],
  [40.762, 31.44],
  [40.73, 31.455],
  [40.7273, 31.5102],
  [40.762, 31.604],
  [40.78, 31.714],
  [40.736, 31.81],
  [40.766, 32.027],
  [40.74, 32.16],
  [40.778, 32.2097],
  [40.659, 32.329],
  [40.62, 32.465],
  [40.578, 32.583],
  [40.4702, 32.6507],
  [40.325, 32.704],
  [40.2299, 32.68],
  [40.145, 32.652],
  [40.072, 32.609],
  [39.9598, 32.6775],
  [39.955, 32.82],
  [39.9208, 32.8541],
];

const LAT_KM = 111.13;
const LON_KM = 84.65;
const SNAP_KM = 15;

/** Noktanın koridor üzerindeki kesirli indeksini döndürür; uzaktaysa null. */
export function positionOnCorridor([lat, lon]: LatLon): number | null {
  let bestDist = SNAP_KM;
  let bestPos: number | null = null;
  for (let i = 0; i < CORRIDOR_LINE.length - 1; i++) {
    const [aLat, aLon] = CORRIDOR_LINE[i];
    const [bLat, bLon] = CORRIDOR_LINE[i + 1];
    const dx = (bLon - aLon) * LON_KM;
    const dy = (bLat - aLat) * LAT_KM;
    const px = (lon - aLon) * LON_KM;
    const py = (lat - aLat) * LAT_KM;
    const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
    const dist = Math.hypot(px - t * dx, py - t * dy);
    if (dist < bestDist) {
      bestDist = dist;
      bestPos = i + t;
    }
  }
  return bestPos;
}

function corridorBetween(from: LatLon, to: LatLon): LatLon[] {
  const start = positionOnCorridor(from);
  const end = positionOnCorridor(to);
  if (start === null || end === null) return [];
  const lo = Math.floor(Math.min(start, end)) + 1;
  const hi = Math.ceil(Math.max(start, end));
  const between = CORRIDOR_LINE.slice(lo, hi);
  return end < start ? between.reverse() : between;
}

/** Ara koridor noktası içermeyen yedek rotaları yol çizgisine oturtur. */
export function toRoutePath(waypoints: RouteWaypoint[]): LatLon[] {
  const points: LatLon[] = waypoints.map((w) => [w.lat, w.lon]);
  if (waypoints.some((w) => w.kind === "corridor")) return points;
  return points.flatMap((pt, i) =>
    i === 0 ? [pt] : [...corridorBetween(points[i - 1], pt), pt],
  );
}
