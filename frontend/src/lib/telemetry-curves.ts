import type {
  ChargingCurvePoint,
  ChargingEstimate,
  ChargingStopPlan,
  CorridorSegmentTrace,
  RoutePlanResponse,
  RoutingStrategy,
  Station,
  Vehicle,
} from "../schemas/common";
import type {
  CorridorElevationPoint,
  SimulationControlState,
  VehicleTelemetryProfile,
} from "../schemas/telemetry";

const ELEVATION_START_M = 35;
const ELEVATION_GAIN_SCALE = 3.2;
export const TAPER_KNEE_SOC = 80;

export function ccCvPowerFactor(socPct: number): number {
  if (socPct < 15) return 0.72 + 0.28 * (socPct / 15);
  if (socPct <= 55) return 1.0;
  if (socPct <= 80) return 1.0 - 0.22 * ((socPct - 55) / 25);
  const taper = 0.78 * Math.exp(-2.05 * ((socPct - 80) / 20));
  return Math.max(0.11, taper);
}

export function thermalDerating(ambientTempC: number): number {
  if (ambientTempC < 15) return Math.max(0.62, 1 - 0.011 * (15 - ambientTempC));
  if (ambientTempC > 35) return Math.max(0.78, 1 - 0.009 * (ambientTempC - 35));
  return 1.0;
}

function sampleCurvePoint(
  soc: number,
  ceilingKw: number,
  elapsedMin: number,
): ChargingCurvePoint {
  const kw = Number(Math.max(3.5, ceilingKw * ccCvPowerFactor(soc)).toFixed(2));
  return {
    soc_pct: Number(soc.toFixed(2)),
    power_kw: kw,
    elapsed_minutes: Number(elapsedMin.toFixed(2)),
  };
}

export function integrateCcCvSlices(
  startSoc: number,
  targetSoc: number,
  capacityKwh: number,
  ceilingKw: number,
): {
  points: ChargingCurvePoint[];
  elapsedMin: number;
  taperMin: number;
  peakKw: number;
} {
  const points: ChargingCurvePoint[] = [sampleCurvePoint(startSoc, ceilingKw, 0)];
  let cursor = startSoc;
  let elapsedMin = 0;
  let taperMin = 0;
  let peakKw = points[0].power_kw;
  let nextSample = Math.floor(cursor / 5) * 5 + 5;

  while (cursor < targetSoc - 1e-6) {
    const nxt = Math.min(targetSoc, cursor + 0.5);
    const mid = (cursor + nxt) / 2;
    const sliceKw = Math.max(3.5, ceilingKw * ccCvPowerFactor(mid));
    peakKw = Math.max(peakKw, sliceKw);
    const dtMin = ((capacityKwh * ((nxt - cursor) / 100)) / sliceKw) * 60;
    elapsedMin += dtMin;
    if (mid > TAPER_KNEE_SOC) taperMin += dtMin;
    const hitKnee = cursor < TAPER_KNEE_SOC && nxt >= TAPER_KNEE_SOC;
    if (nxt >= nextSample || hitKnee || nxt >= targetSoc) {
      points.push(sampleCurvePoint(nxt, ceilingKw, elapsedMin));
      while (nextSample <= nxt) nextSample += 5;
    }
    cursor = nxt;
  }
  return { points, elapsedMin, taperMin, peakKw };
}

export function buildLocalCcCvEstimate(
  vehicle: Vehicle,
  connectorPowerKw: number,
  pricePerKwh = 8.5,
  targetSoc = 95,
): ChargingEstimate {
  const startSoc = Number(Math.min(vehicle.battery_soc, 65).toFixed(2));
  const ceilingKw =
    Math.min(connectorPowerKw, 180) * thermalDerating(vehicle.ambient_temp_c);
  const { points, elapsedMin, taperMin, peakKw } = integrateCcCvSlices(
    startSoc,
    targetSoc,
    vehicle.battery_capacity_kwh,
    ceilingKw,
  );
  const addedKwh = vehicle.battery_capacity_kwh * ((targetSoc - startSoc) / 100);
  const avgKw = elapsedMin > 0 ? addedKwh / (elapsedMin / 60) : ceilingKw;
  return {
    energy_added_kwh: Number(addedKwh.toFixed(2)),
    charging_minutes: Number(elapsedMin.toFixed(2)),
    average_power_kw: Number(avgKw.toFixed(2)),
    peak_power_kw: Number(peakKw.toFixed(2)),
    taper_minutes_above_80: Number(taperMin.toFixed(2)),
    recommended_exit_soc: startSoc < 78 && targetSoc > 82 ? 80 : targetSoc,
    estimated_cost_tl: Number((addedKwh * pricePerKwh).toFixed(2)),
    curve_points: points,
    confidence: 0.9,
  };
}

function appendStopJumps(
  points: CorridorElevationPoint[],
  seg: CorridorSegmentTrace,
  stops: ChargingStopPlan[],
  startElev: number,
  endElev: number,
): void {
  const span = Math.max(0.01, seg.end_km - seg.start_km);
  for (const stop of stops) {
    if (
      stop.corridor_km >= seg.start_km - 1e-6 &&
      stop.corridor_km <= seg.end_km + 1e-6
    ) {
      const ratio = Math.max(0, Math.min(1, (stop.corridor_km - seg.start_km) / span));
      const elev = Number((startElev + ratio * (endElev - startElev)).toFixed(1));
      points.push({
        corridor_km: Number(stop.corridor_km.toFixed(2)),
        elevation_m: elev,
        slope_pct: seg.slope_pct,
        soc_pct: Number(stop.exit_soc_pct.toFixed(2)),
        segment_name: seg.name,
        is_charging_stop: true,
        station_name: stop.station_name,
        soc_jump_from_pct: Number(stop.arrival_soc_pct.toFixed(2)),
      });
    }
  }
}

function buildFallbackCorridorPoints(vehicle: Vehicle): CorridorElevationPoint[] {
  const baseSoc = Number(Math.max(28, vehicle.battery_soc).toFixed(1));
  const arrivalBolu = Math.max(14, Number((baseSoc - 24).toFixed(1)));
  return [
    {
      corridor_km: 0,
      elevation_m: 35,
      slope_pct: 0.4,
      soc_pct: baseSoc,
      segment_name: "Kadıköy – Gebze",
      is_charging_stop: false,
    },
    {
      corridor_km: 140,
      elevation_m: 265,
      slope_pct: 1.1,
      soc_pct: Math.max(20, Number((baseSoc - 13).toFixed(1))),
      segment_name: "İzmit – Sapanca",
      is_charging_stop: false,
    },
    {
      corridor_km: 240,
      elevation_m: 680,
      slope_pct: 2.8,
      soc_pct: 80,
      segment_name: "Düzce – Kaynaşlı",
      is_charging_stop: true,
      station_name: "Kaynaşlı DC İstasyonu",
      soc_jump_from_pct: arrivalBolu,
    },
    {
      corridor_km: 268,
      elevation_m: 1185,
      slope_pct: 5.6,
      soc_pct: 66,
      segment_name: "Kaynaşlı – Bolu Dağı",
      is_charging_stop: false,
    },
    {
      corridor_km: 316,
      elevation_m: 1425,
      slope_pct: 1.6,
      soc_pct: 55,
      segment_name: "Bolu Dağı – Gerede",
      is_charging_stop: false,
    },
    {
      corridor_km: 445,
      elevation_m: 894,
      slope_pct: -0.8,
      soc_pct: 36,
      segment_name: "Kızılcahamam – Çankaya",
      is_charging_stop: false,
    },
  ];
}

export function buildCorridorElevationPoints(
  route: RoutePlanResponse | null,
  vehicle: Vehicle,
): CorridorElevationPoint[] {
  if (!route || route.segments.length === 0) {
    return buildFallbackCorridorPoints(vehicle);
  }
  const first = route.segments[0];
  let elev = ELEVATION_START_M + first.start_km * 1.4;
  const points: CorridorElevationPoint[] = [
    {
      corridor_km: Number(first.start_km.toFixed(2)),
      elevation_m: Number(elev.toFixed(1)),
      slope_pct: first.slope_pct,
      soc_pct: Number(first.entry_soc_pct.toFixed(2)),
      segment_name: first.name,
      is_charging_stop: false,
    },
  ];
  const stops = [...route.stops].sort((a, b) => a.corridor_km - b.corridor_km);
  for (const seg of route.segments) {
    const nextElev = Math.max(
      20,
      elev + ELEVATION_GAIN_SCALE * seg.distance_km * seg.slope_pct,
    );
    appendStopJumps(points, seg, stops, elev, nextElev);
    points.push({
      corridor_km: Number(seg.end_km.toFixed(2)),
      elevation_m: Number(nextElev.toFixed(1)),
      slope_pct: seg.slope_pct,
      soc_pct: Number(seg.exit_soc_pct.toFixed(2)),
      segment_name: seg.name,
      is_charging_stop: false,
    });
    elev = nextElev;
  }
  return points;
}

export function buildLocalTelemetryProfile(
  vehicle: Vehicle,
  strategy: RoutingStrategy,
  route: RoutePlanResponse | null,
  stations: Station[],
  control: SimulationControlState,
): VehicleTelemetryProfile {
  const firstStop = route?.stops[0];
  const fallbackStation = stations.find((st) => st.status !== "faulted");
  const powerKw =
    firstStop?.connector_max_power_kw ??
    fallbackStation?.connectors[0]?.max_power_kw ??
    180;
  const priceTl = firstStop?.price_per_kwh ?? fallbackStation?.price_per_kwh ?? 8.5;
  const charging = buildLocalCcCvEstimate(vehicle, powerKw, priceTl, 95);
  const kneePt = charging.curve_points.reduce((best, pt) =>
    Math.abs(pt.soc_pct - TAPER_KNEE_SOC) < Math.abs(best.soc_pct - TAPER_KNEE_SOC)
      ? pt
      : best,
  );
  const corridorPts = buildCorridorElevationPoints(route, vehicle);
  const minSoc = Math.min(...corridorPts.map((pt) => pt.soc_jump_from_pct ?? pt.soc_pct));
  const peakElev = Math.max(...corridorPts.map((pt) => pt.elevation_m));

  return {
    vehicle_id: vehicle.id,
    strategy,
    connector_power_kw: powerKw,
    current_soc_pct: Number(vehicle.battery_soc.toFixed(2)),
    target_soc_pct: 95,
    taper_knee_soc_pct: TAPER_KNEE_SOC,
    power_at_knee_kw: kneePt.power_kw,
    minutes_to_knee: kneePt.elapsed_minutes,
    charging,
    corridor_points: corridorPts,
    min_soc_pct: Number(minSoc.toFixed(2)),
    peak_elevation_m: Number(peakElev.toFixed(1)),
    control,
  };
}
