import { useMemo } from "react";
import { CcCvChargingChart } from "../components/CcCvChargingChart";
import { CorridorSocElevationChart } from "../components/CorridorSocElevationChart";
import { SimulationControlBar } from "../components/SimulationControlBar";
import type {
  RoutePlanResponse,
  RoutingStrategy,
  Station,
  Vehicle,
  WsDeltaMessage,
  WsSnapshotMessage,
} from "../lib/schemas";
import { buildLocalTelemetryProfile } from "../lib/telemetry-curves";
import { useSimulationControl } from "../lib/use-simulation-control";

export interface TelemetryAnalyticsPanelProps {
  tick: number;
  demoMode: boolean;
  vehicles: Vehicle[];
  stations: Station[];
  activeVehicleId: string;
  strategy: RoutingStrategy;
  routePlan: RoutePlanResponse | null;
  autoSyncBackend?: boolean;
  onApplyDelta?: (delta: WsDeltaMessage) => void;
  onApplySnapshot?: (snapshot: WsSnapshotMessage) => void;
}

export function TelemetryAnalyticsPanel({
  tick,
  demoMode,
  vehicles,
  stations,
  activeVehicleId,
  strategy,
  routePlan,
  autoSyncBackend = false,
  onApplyDelta,
  onApplySnapshot,
}: TelemetryAnalyticsPanelProps): JSX.Element {
  const activeVeh = vehicles.find((v) => v.id === activeVehicleId) ?? vehicles[0];
  const sim = useSimulationControl({
    tick,
    activeVehicle: activeVeh,
    strategy,
    autoSyncBackend,
    onApplyDelta,
    onApplySnapshot,
  });

  const localProfile = useMemo(
    () =>
      activeVeh
        ? buildLocalTelemetryProfile(
            activeVeh,
            strategy,
            routePlan,
            stations,
            sim.control,
          )
        : null,
    [activeVeh, strategy, routePlan, stations, sim.control],
  );

  const useRemote =
    sim.remoteProfile !== null &&
    activeVeh !== undefined &&
    sim.remoteProfile.vehicle_id === activeVeh.id &&
    sim.remoteProfile.strategy === strategy &&
    routePlan === null;
  const profile = useRemote ? sim.remoteProfile : localProfile;

  return (
    <section
      aria-label="Etkileşimli telemetri grafikleri ve simülasyon kontrolü"
      className="space-y-4"
    >
      <SimulationControlBar
        control={sim.control}
        demoMode={demoMode}
        busy={sim.busy}
        statusMessage={sim.statusMessage}
        errorMessage={sim.errorMessage}
        onTogglePause={sim.togglePause}
        onSelectSpeed={sim.selectSpeed}
        onSingleStep={sim.singleStep}
        onResetSeed={sim.resetSeed}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <CcCvChargingChart
          state={profile ? "ready" : "empty"}
          charging={profile?.charging ?? null}
          currentSocPct={profile?.current_soc_pct ?? 0}
          targetSocPct={profile?.target_soc_pct ?? 95}
          connectorPowerKw={profile?.connector_power_kw ?? 180}
          powerAtKneeKw={profile?.power_at_knee_kw}
          minutesToKnee={profile?.minutes_to_knee}
        />
        <CorridorSocElevationChart
          state={profile ? "ready" : "empty"}
          points={profile?.corridor_points ?? []}
          minSocPct={profile?.min_soc_pct ?? 0}
          peakElevationM={profile?.peak_elevation_m ?? 0}
          strategy={strategy}
        />
      </div>
    </section>
  );
}
