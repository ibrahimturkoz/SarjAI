import { useMemo } from "react";
import { CcCvChargingChart } from "../components/CcCvChargingChart";
import { CorridorSocElevationChart } from "../components/CorridorSocElevationChart";
import { TripSummary } from "../components/TripSummary";
import type { ScoredStation } from "../lib/agent-schemas";
import { buildPlannedCharge } from "../lib/planned-charge";
import type {
  RoutePlanResponse,
  RoutingStrategy,
  Station,
  Vehicle,
} from "../lib/schemas";
import { buildLocalTelemetryProfile } from "../lib/telemetry-curves";
import type { SimulationControlState } from "../lib/telemetry-schemas";
import { useRemoteProfile } from "../lib/use-simulation-control";

const NEUTRAL_CONTROL: SimulationControlState = {
  paused: false,
  speed_multiplier: 1,
  tick: 0,
  seed: 42,
};

export interface TelemetryAnalyticsPanelProps {
  vehicles: Vehicle[];
  stations: Station[];
  activeVehicleId: string;
  strategy: RoutingStrategy;
  routePlan: RoutePlanResponse | null;
  recommendedStop?: ScoredStation | null;
  confidence?: number;
  loading?: boolean;
  autoSyncBackend?: boolean;
}

export function TelemetryAnalyticsPanel({
  vehicles,
  stations,
  activeVehicleId,
  strategy,
  routePlan,
  recommendedStop = null,
  confidence = 0.9,
  loading = false,
  autoSyncBackend = false,
}: TelemetryAnalyticsPanelProps): JSX.Element {
  const vehicle = vehicles.find((v) => v.id === activeVehicleId) ?? vehicles[0];
  const remote = useRemoteProfile(
    vehicle?.id,
    strategy,
    autoSyncBackend && !routePlan && !loading,
  );
  const local = useMemo(
    () =>
      vehicle
        ? buildLocalTelemetryProfile(
            vehicle,
            strategy,
            routePlan,
            stations,
            NEUTRAL_CONTROL,
          )
        : null,
    [vehicle, strategy, routePlan, stations],
  );
  const temp = vehicle?.ambient_temp_c ?? 20;
  const planned = useMemo(
    () =>
      recommendedStop ? buildPlannedCharge(recommendedStop, temp, confidence) : null,
    [recommendedStop, temp, confidence],
  );
  const profile = (!routePlan && remote) || local;
  const state = loading && !routePlan ? "loading" : profile ? "ready" : "empty";

  return (
    <section aria-label="Şarj ve yolculuk analizi" className="space-y-4">
      <TripSummary
        route={routePlan}
        loading={loading}
        recommendedStationId={recommendedStop?.station_id ?? null}
      />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <CcCvChargingChart
          state={state}
          stationName={planned?.stationName}
          charging={planned?.charging ?? profile?.charging ?? null}
          currentSocPct={planned?.startSocPct ?? profile?.current_soc_pct ?? 0}
          targetSocPct={planned?.targetSocPct ?? profile?.target_soc_pct ?? 95}
          connectorPowerKw={
            planned?.connectorPowerKw ?? profile?.connector_power_kw ?? 180
          }
          powerAtKneeKw={planned?.powerAtKneeKw ?? profile?.power_at_knee_kw}
          minutesToKnee={planned?.minutesToKnee ?? profile?.minutes_to_knee}
        />
        <CorridorSocElevationChart
          state={state}
          points={profile?.corridor_points ?? []}
          minSocPct={profile?.min_soc_pct ?? 0}
          peakElevationM={profile?.peak_elevation_m ?? 0}
          strategy={strategy}
        />
      </div>
    </section>
  );
}
