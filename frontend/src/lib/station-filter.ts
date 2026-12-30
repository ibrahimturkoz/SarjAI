import { z } from "zod";
import { locateOnCorridor } from "./location";
import type { OperationalStatus, Station } from "../schemas/common";

export const StationQuerySchema = z.string().max(60);
export type StationSort = "route" | "price" | "power";

export interface StationFilter {
  query: string;
  status: OperationalStatus | "all";
  sort: StationSort;
}

export function maxPower(st: Station): number {
  return Math.max(...st.connectors.map((c) => c.max_power_kw));
}

export function stationKm(st: Station): number | null {
  return locateOnCorridor(st.lat, st.lon)?.km ?? null;
}

function normalize(text: string): string {
  return text
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

const SORTERS: Record<StationSort, (a: Station, b: Station) => number> = {
  route: (a, b) => (stationKm(a) ?? Infinity) - (stationKm(b) ?? Infinity) || 0,
  price: (a, b) => a.price_per_kwh - b.price_per_kwh,
  power: (a, b) => maxPower(b) - maxPower(a),
};

export function filterStations(stations: Station[], filter: StationFilter): Station[] {
  const q = normalize(filter.query);
  return stations
    .filter((s) => filter.status === "all" || s.status === filter.status)
    .filter((s) => !q || normalize(s.name).includes(q))
    .sort(SORTERS[filter.sort]);
}
