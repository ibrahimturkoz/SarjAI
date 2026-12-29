import { CORRIDOR_LINE, positionOnCorridor, type LatLon } from "./corridor-path";

// [ad, CORRIDOR_LINE indeksi, koridor km] — corridor_geo.py ile aynı.
const HUBS: readonly [string, number, number][] = [
  ["Kadıköy", 0, 0],
  ["Ataşehir", 1, 6],
  ["Kartal", 2, 20],
  ["Gebze", 5, 48],
  ["İzmit", 9, 94],
  ["Sapanca", 12, 125],
  ["Hendek", 15, 168],
  ["Düzce", 18, 203],
  ["Kaynaşlı", 19, 219],
  ["Bolu Dağı", 22, 240],
  ["Gerede", 28, 307],
  ["Kızılcahamam", 32, 363],
  ["Kazan", 34, 393],
  ["Etimesgut", 37, 426],
  ["Çankaya", 39, 445],
];

const CUMULATIVE: number[] = CORRIDOR_LINE.reduce<number[]>((acc, [lat, lon], i) => {
  if (i === 0) return [0];
  const [pLat, pLon] = CORRIDOR_LINE[i - 1];
  acc.push(acc[i - 1] + Math.hypot((lat - pLat) * 111.13, (lon - pLon) * 84.65));
  return acc;
}, []);

export interface CorridorLocation {
  place: string;
  km: number;
}

export function locateOnCorridor(lat: number, lon: number): CorridorLocation | null {
  const at: LatLon = [lat, lon];
  const pos = positionOnCorridor(at);
  if (pos === null) return null;
  const i = Math.min(Math.floor(pos), CORRIDOR_LINE.length - 2);
  const walked = CUMULATIVE[i] + (pos - i) * (CUMULATIVE[i + 1] - CUMULATIVE[i]);
  const next = Math.max(
    1,
    HUBS.findIndex(([, idx]) => idx >= pos),
  );
  const [fromName, fromIdx, fromKm] = HUBS[next - 1];
  const [toName, toIdx, toKm] = HUBS[next];
  const ratio =
    (walked - CUMULATIVE[fromIdx]) / (CUMULATIVE[toIdx] - CUMULATIVE[fromIdx]);
  const km = fromKm + ratio * (toKm - fromKm);
  return { place: km - fromKm <= toKm - km ? fromName : toName, km };
}

export function describeLocation(lat: number, lon: number): string {
  const loc = locateOnCorridor(lat, lon);
  if (!loc) return `${lat.toFixed(3)}, ${lon.toFixed(3)}`;
  return `${loc.place} civarı · ${Math.round(loc.km)}. km`;
}
