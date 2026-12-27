import type { ChargingCurvePoint } from "./schemas";
import { TAPER_KNEE_SOC } from "./telemetry-curves";
import type { CorridorElevationPoint } from "./telemetry-schemas";

export const SVG_W = 620;
export const SVG_H = 240;
export const SVG_PAD = { left: 48, right: 48, top: 26, bottom: 36 } as const;

export interface CcCvChartProjection {
  powerPath: string;
  powerArea: string;
  timePath: string;
  kneeX: number;
  kneePowerY: number;
  minSoc: number;
  maxSoc: number;
  maxKw: number;
  maxMin: number;
  milestones: ChargingCurvePoint[];
}

export interface CorridorStopMarker {
  x: number;
  yFrom: number;
  yTo: number;
  stationName: string;
  fromSoc: number;
  toSoc: number;
  km: number;
}

export interface CorridorChartProjection {
  socPath: string;
  elevArea: string;
  elevLine: string;
  safeLineY: number;
  minKm: number;
  maxKm: number;
  maxElev: number;
  peakX: number;
  peakY: number;
  peakSegment: string;
  stops: CorridorStopMarker[];
}

function selectCcCvMilestones(
  points: ChargingCurvePoint[],
  minSoc: number,
): ChargingCurvePoint[] {
  const lastSoc = points[points.length - 1].soc_pct;
  const targets = [minSoc, 55, TAPER_KNEE_SOC, lastSoc];
  return targets
    .filter((t, idx) => t >= minSoc - 0.5 && targets.indexOf(t) === idx)
    .map((t) =>
      points.reduce((b, p) =>
        Math.abs(p.soc_pct - t) < Math.abs(b.soc_pct - t) ? p : b,
      ),
    );
}

export function projectCcCvGeometry(points: ChargingCurvePoint[]): CcCvChartProjection {
  const minSoc = Math.min(...points.map((p) => p.soc_pct));
  const maxSoc = Math.max(90, ...points.map((p) => p.soc_pct));
  const maxKw = Math.max(
    50,
    Math.ceil(Math.max(...points.map((p) => p.power_kw)) / 20) * 20,
  );
  const maxMin = Math.max(
    10,
    Math.ceil(Math.max(...points.map((p) => p.elapsed_minutes)) / 5) * 5,
  );
  const plotW = SVG_W - SVG_PAD.left - SVG_PAD.right;
  const plotH = SVG_H - SVG_PAD.top - SVG_PAD.bottom;
  const xOf = (soc: number): number =>
    SVG_PAD.left + ((soc - minSoc) / Math.max(1, maxSoc - minSoc)) * plotW;
  const yKw = (kw: number): number => SVG_PAD.top + plotH - (kw / maxKw) * plotH;
  const yMin = (m: number): number => SVG_PAD.top + plotH - (m / maxMin) * plotH;

  const pCoords = points.map(
    (p) => `${xOf(p.soc_pct).toFixed(1)},${yKw(p.power_kw).toFixed(1)}`,
  );
  const tCoords = points.map(
    (p) => `${xOf(p.soc_pct).toFixed(1)},${yMin(p.elapsed_minutes).toFixed(1)}`,
  );
  const baseY = (SVG_PAD.top + plotH).toFixed(1);
  const firstX = xOf(points[0].soc_pct).toFixed(1);
  const lastX = xOf(points[points.length - 1].soc_pct).toFixed(1);
  const kneePt = points.reduce((b, p) =>
    Math.abs(p.soc_pct - TAPER_KNEE_SOC) < Math.abs(b.soc_pct - TAPER_KNEE_SOC) ? p : b,
  );

  return {
    powerPath: `M ${pCoords.join(" L ")}`,
    powerArea: `M ${firstX},${baseY} L ${pCoords.join(" L ")} L ${lastX},${baseY} Z`,
    timePath: `M ${tCoords.join(" L ")}`,
    kneeX: xOf(TAPER_KNEE_SOC),
    kneePowerY: yKw(kneePt.power_kw),
    minSoc,
    maxSoc,
    maxKw,
    maxMin,
    milestones: selectCcCvMilestones(points, minSoc),
  };
}

function buildSocSegmentsAndStops(
  points: CorridorElevationPoint[],
  xOf: (km: number) => number,
  ySoc: (soc: number) => number,
): { socPath: string; stops: CorridorStopMarker[] } {
  const socSegs: string[] = [];
  const stops: CorridorStopMarker[] = [];
  points.forEach((pt, idx) => {
    const x = xOf(pt.corridor_km);
    const jumpFrom = pt.soc_jump_from_pct;
    if (pt.is_charging_stop && jumpFrom !== null && jumpFrom !== undefined) {
      const yFrom = ySoc(jumpFrom);
      const yTo = ySoc(pt.soc_pct);
      socSegs.push(`${idx === 0 ? "M" : "L"} ${x.toFixed(1)},${yFrom.toFixed(1)}`);
      socSegs.push(`L ${x.toFixed(1)},${yTo.toFixed(1)}`);
      stops.push({
        x,
        yFrom,
        yTo,
        stationName: pt.station_name ?? "Şarj Durağı",
        fromSoc: jumpFrom,
        toSoc: pt.soc_pct,
        km: pt.corridor_km,
      });
    } else {
      const cmd = idx === 0 ? "M" : "L";
      socSegs.push(`${cmd} ${x.toFixed(1)},${ySoc(pt.soc_pct).toFixed(1)}`);
    }
  });
  return { socPath: socSegs.join(" "), stops };
}

export function projectCorridorGeometry(
  points: CorridorElevationPoint[],
): CorridorChartProjection {
  const minKm = Math.min(...points.map((p) => p.corridor_km));
  const maxKm = Math.max(minKm + 10, ...points.map((p) => p.corridor_km));
  const maxElev = Math.max(
    500,
    Math.ceil(Math.max(...points.map((p) => p.elevation_m)) / 200) * 200,
  );
  const plotW = SVG_W - SVG_PAD.left - SVG_PAD.right;
  const plotH = SVG_H - SVG_PAD.top - SVG_PAD.bottom;
  const xOf = (km: number): number =>
    SVG_PAD.left + ((km - minKm) / (maxKm - minKm)) * plotW;
  const ySoc = (soc: number): number => SVG_PAD.top + plotH - (soc / 100) * plotH;
  const yElev = (m: number): number => SVG_PAD.top + plotH - (m / maxElev) * plotH;

  const { socPath, stops } = buildSocSegmentsAndStops(points, xOf, ySoc);
  const elevCoords = points.map(
    (p) => `${xOf(p.corridor_km).toFixed(1)},${yElev(p.elevation_m).toFixed(1)}`,
  );
  const baseY = (SVG_PAD.top + plotH).toFixed(1);
  const firstX = xOf(points[0].corridor_km).toFixed(1);
  const lastX = xOf(points[points.length - 1].corridor_km).toFixed(1);
  const peakPt = points.reduce((b, p) => (p.elevation_m > b.elevation_m ? p : b));

  return {
    socPath,
    elevLine: `M ${elevCoords.join(" L ")}`,
    elevArea: `M ${firstX},${baseY} L ${elevCoords.join(" L ")} L ${lastX},${baseY} Z`,
    safeLineY: ySoc(15),
    minKm,
    maxKm,
    maxElev,
    peakX: xOf(peakPt.corridor_km),
    peakY: yElev(peakPt.elevation_m),
    peakSegment: peakPt.segment_name,
    stops,
  };
}

export function formatCorridorSummaryLabel(
  proj: CorridorChartProjection,
  strategy: string,
  peakElevationM: number,
  minSocPct: number,
): string {
  const stopSummary =
    proj.stops.length > 0
      ? proj.stops
          .map(
            (s) =>
              `${s.stationName} (${s.km.toFixed(0)}. km: %${s.fromSoc.toFixed(0)}→%${s.toSoc.toFixed(0)})`,
          )
          .join(", ")
      : "duraksız tek şarjla geçiş";
  return `Koridor batarya SoC ve rakım profili (${strategy}): ${proj.minKm.toFixed(0)}-${proj.maxKm.toFixed(0)} km aralığında en yüksek rakım ${peakElevationM.toFixed(0)} m (${proj.peakSegment}), en düşük batarya %${minSocPct.toFixed(0)} SoC, şarj sıçramaları: ${stopSummary}.`;
}
