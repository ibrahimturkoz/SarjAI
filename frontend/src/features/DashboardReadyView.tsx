import { Suspense, lazy } from "react";
import { DashboardTabs, TabPanel } from "../components/DashboardTabs";
import { MapPanel } from "../components/MapPanel";
import { OverviewStats } from "../components/OverviewStats";
import { SimulationControlBar } from "../components/SimulationControlBar";
import { EmptyNotice, LoadingNotice } from "../components/ui";
import { VehicleCard } from "../components/VehicleCard";
import {
  useDashboard,
  type DashboardController,
  type DashboardReadyViewProps,
} from "../hooks/use-dashboard";
import { GuidedDemoPanel } from "./GuidedDemoPanel";
import { ScenarioPanel } from "./ScenarioPanel";
import { StationListPanel } from "./StationListPanel";
import { VehicleSelect, XaiExplainPanel } from "./XaiExplainPanel";

export type { DashboardReadyViewProps };

const LazyAnalytics = lazy(() =>
  import("./TelemetryAnalyticsPanel").then((m) => ({
    default: m.TelemetryAnalyticsPanel,
  })),
);
const LazyAudit = lazy(() =>
  import("./AuditTimelinePanel").then((m) => ({ default: m.AuditTimelinePanel })),
);

interface SectionProps {
  view: DashboardReadyViewProps;
  dash: DashboardController;
}

function Overview({
  view: { data, autoInitializePlan = false },
  dash,
}: SectionProps): JSX.Element {
  const { replan, sim, plan, stop } = dash;
  const canPlan = data.vehicles.length > 0 && data.stations.length >= 3;
  return (
    <>
      <OverviewStats vehicles={data.vehicles} stations={data.stations} />
      <GuidedDemoPanel
        demoMode={data.demoMode}
        autoFetchPresets={autoInitializePlan}
        onRunComplete={dash.applyDemo}
        onRunningChange={replan.setSuspended}
      />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_460px]">
        <MapPanel
          stations={data.stations}
          vehicles={data.vehicles}
          selectedVehicleId={replan.activeVehicleId || null}
          previousWaypoints={plan?.previousWaypoints ?? []}
          activeWaypoints={dash.waypoints}
          recommendedStationId={stop?.station_id ?? null}
          previousStationId={plan?.previousStationId ?? null}
          focus={dash.focus}
        />
        {canPlan ? (
          <XaiExplainPanel
            vehicles={data.vehicles}
            activeVehicleId={replan.activeVehicleId}
            strategy={replan.strategy}
            planState={replan.planState}
            activePlan={plan}
            anomalyAlert={replan.anomalyAlert}
            errorMessage={replan.errorMessage}
            onSelectVehicle={dash.selectVehicle}
            onSelectStrategy={(next) => void replan.selectStrategy(next)}
            onManualReplan={() => void replan.requestManualReplan()}
          />
        ) : (
          <EmptyNotice text="Şarj önerisi için en az bir araç ve üç istasyon gerekir." />
        )}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <SimulationControlBar
          control={sim.control}
          demoMode={data.demoMode}
          busy={sim.busy}
          statusMessage={sim.statusMessage}
          errorMessage={sim.errorMessage}
          onTogglePause={sim.togglePause}
          onSelectSpeed={sim.selectSpeed}
          onSingleStep={sim.singleStep}
          onResetSeed={sim.resetSeed}
        />
        {data.demoMode && data.vehicles.length > 0 && data.stations.length > 0 && (
          <ScenarioPanel
            vehicles={data.vehicles}
            stations={data.stations}
            onTrigger={dash.triggerScenario}
            defaultVehicleId={replan.activeVehicleId}
            defaultStationId={stop?.station_id}
          />
        )}
      </div>
    </>
  );
}

function Fleet({ view: { data }, dash }: SectionProps): JSX.Element {
  return (
    <>
      <section aria-label="Araç durum kartları" className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">Filo</h2>
        {data.vehicles.length === 0 && <EmptyNotice text="Şu anda aktif araç yok." />}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.vehicles.map((vehicle) => (
            <VehicleCard
              key={vehicle.id}
              vehicle={vehicle}
              selected={dash.replan.activeVehicleId === vehicle.id}
              onSelect={(id) => {
                dash.selectVehicle(id);
                dash.showOnMap(vehicle);
              }}
            />
          ))}
        </div>
      </section>
      <StationListPanel
        stations={data.stations}
        onShowOnMap={(st) => dash.showOnMap(st, st.id)}
      />
    </>
  );
}

export function DashboardReadyView(props: DashboardReadyViewProps): JSX.Element {
  const { data, autoInitializePlan = false } = props;
  const dash = useDashboard(props);
  const { tab, replan, plan } = dash;
  const fallback = <LoadingNotice text="Bölüm yükleniyor..." />;

  return (
    <div className="space-y-4">
      <DashboardTabs active={tab} onChange={dash.setTab} />
      <TabPanel id="overview" active={tab} keepMounted>
        <Overview view={props} dash={dash} />
      </TabPanel>
      <TabPanel id="fleet" active={tab}>
        <Fleet view={props} dash={dash} />
      </TabPanel>
      <TabPanel id="analytics" active={tab}>
        {data.vehicles.length > 0 && (
          <div className="flex max-w-xs">
            <VehicleSelect
              vehicles={data.vehicles}
              value={replan.activeVehicleId}
              onChange={dash.selectVehicle}
            />
          </div>
        )}
        <Suspense fallback={fallback}>
          <LazyAnalytics
            vehicles={data.vehicles}
            stations={data.stations}
            activeVehicleId={replan.activeVehicleId}
            strategy={replan.strategy}
            routePlan={dash.route}
            recommendedStop={dash.stop}
            confidence={plan?.recommendation.confidence}
            loading={replan.planState === "loading"}
            autoSyncBackend={autoInitializePlan}
          />
        </Suspense>
      </TabPanel>
      <TabPanel id="history" active={tab}>
        <Suspense fallback={fallback}>
          <LazyAudit
            vehicles={data.vehicles}
            stations={data.stations}
            activeVehicleId={replan.activeVehicleId}
            refreshSignal={dash.auditSignal}
            autoFetch={autoInitializePlan}
          />
        </Suspense>
      </TabPanel>
    </div>
  );
}
