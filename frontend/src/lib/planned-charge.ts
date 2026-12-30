import type { ScoredStation } from "../schemas/agent";
import type { ChargingEstimate } from "../schemas/common";
import { TAPER_KNEE_SOC, integrateCcCvSlices, thermalDerating } from "./telemetry-curves";

export interface PlannedCharge {
  stationName: string;
  connectorPowerKw: number;
  startSocPct: number;
  targetSocPct: number;
  powerAtKneeKw: number;
  minutesToKnee: number;
  charging: ChargingEstimate;
}

const round2 = (v: number): number => Number(v.toFixed(2));

/** Şarj eğrisini önerilen durağın süre, enerji ve maliyet değerlerine oturtur. */
export function buildPlannedCharge(
  stop: ScoredStation,
  ambientTempC: number,
  confidence: number,
): PlannedCharge {
  const start = stop.arrival_soc_pct;
  const target = stop.target_exit_soc_pct;
  const capacity = stop.energy_added_kwh / ((target - start) / 100);
  const ceiling =
    Math.min(stop.connector_max_power_kw, 180) * thermalDerating(ambientTempC);
  const raw = integrateCcCvSlices(start, target, capacity, ceiling);
  const scale = raw.elapsedMin > 0 ? stop.charge_minutes / raw.elapsedMin : 1;
  const points = raw.points.map((p) => ({
    ...p,
    elapsed_minutes: round2(p.elapsed_minutes * scale),
  }));
  const knee = points.reduce((b, p) =>
    Math.abs(p.soc_pct - TAPER_KNEE_SOC) < Math.abs(b.soc_pct - TAPER_KNEE_SOC) ? p : b,
  );
  return {
    stationName: stop.station_name,
    connectorPowerKw: stop.connector_max_power_kw,
    startSocPct: start,
    targetSocPct: target,
    powerAtKneeKw: knee.power_kw,
    minutesToKnee: knee.elapsed_minutes,
    charging: {
      energy_added_kwh: stop.energy_added_kwh,
      charging_minutes: stop.charge_minutes,
      average_power_kw: round2(stop.energy_added_kwh / (stop.charge_minutes / 60)),
      peak_power_kw: round2(raw.peakKw),
      taper_minutes_above_80: round2(raw.taperMin * scale),
      recommended_exit_soc: target,
      estimated_cost_tl: stop.estimated_cost_tl,
      curve_points: points,
      confidence,
    },
  };
}
