import { useCallback, useEffect, useRef, useState } from "react";
import {
  detectLiveAnomaly,
  mapRecommendToPlan,
  mapReplanToPlan,
  postAgentRecommend,
  postAgentReplan,
  toPreviousPlanSnapshot,
  type ActiveExplainPlan,
} from "./agent-client";
import type {
  AgentEventType,
  AgentRecommendResponse,
  AgentReplanResponse,
} from "./agent-schemas";
import type { RoutingStrategy, Station, Vehicle } from "./schemas";

export type PlanUiState = "idle" | "loading" | "ready" | "error";

export interface UseExplainableReplanOptions {
  vehicles: Vehicle[];
  stations: Station[];
  selectedVehicleId: string | null;
  autoInitialize: boolean;
}

export interface ExplainableReplanController {
  activeVehicleId: string;
  strategy: RoutingStrategy;
  planState: PlanUiState;
  activePlan: ActiveExplainPlan | null;
  anomalyAlert: string | null;
  errorMessage: string | null;
  selectStrategy: (next: RoutingStrategy) => Promise<void>;
  requestManualReplan: () => Promise<void>;
  selectPlanVehicle: (vehicleId: string) => void;
  applyGuidedOutcome: (params: {
    vehicle: Vehicle;
    stations: Station[];
    initialRecommendation: AgentRecommendResponse;
    replanResult: AgentReplanResponse | null;
    latencyMs: number;
  }) => void;
}

export function useExplainableReplan({
  vehicles,
  stations,
  selectedVehicleId,
  autoInitialize,
}: UseExplainableReplanOptions): ExplainableReplanController {
  const [internalVehicleId, setInternalVehicleId] = useState<string>("");
  const [strategy, setStrategy] = useState<RoutingStrategy>("fastest");
  const [planState, setPlanState] = useState<PlanUiState>("idle");
  const [activePlan, setActivePlan] = useState<ActiveExplainPlan | null>(null);
  const [anomalyAlert, setAnomalyAlert] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inFlightRef = useRef<boolean>(false);
  const handledSignatureRef = useRef<string>("");

  const activeVehicleId =
    selectedVehicleId ?? (internalVehicleId || (vehicles[0]?.id ?? ""));

  const runInitialPlan = useCallback(
    async (vehId: string, strat: RoutingStrategy): Promise<void> => {
      const veh = vehicles.find((v) => v.id === vehId);
      if (!veh || inFlightRef.current) return;
      inFlightRef.current = true;
      setPlanState("loading");
      setErrorMessage(null);
      const t0 = performance.now();
      try {
        const res = await postAgentRecommend({
          vehicle_id: veh.id,
          strategy: strat,
          event_type: "manual_replan",
          weather_condition: "clear",
          hour_of_day: 14,
          is_weekend: false,
          max_alternatives: 5,
          excluded_station_ids: [],
        });
        const elapsed = Math.max(1, Math.round(performance.now() - t0));
        setActivePlan(mapRecommendToPlan(res, veh, stations, elapsed));
        setPlanState("ready");
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "Öneri hesaplanamadı");
        setPlanState("error");
      } finally {
        inFlightRef.current = false;
      }
    },
    [vehicles, stations],
  );

  const executeReplan = useCallback(
    async (
      nextStrategy: RoutingStrategy,
      eventType: AgentEventType,
      isAutoAnomaly: boolean,
    ): Promise<void> => {
      const veh = vehicles.find((v) => v.id === activeVehicleId);
      if (!veh || inFlightRef.current) return;
      inFlightRef.current = true;
      setPlanState("loading");
      setErrorMessage(null);
      const prevSnap =
        activePlan && activePlan.vehicleId === veh.id
          ? toPreviousPlanSnapshot(activePlan, veh, stations)
          : null;
      const t0 = performance.now();
      try {
        const res = await postAgentReplan({
          vehicle_id: veh.id,
          strategy: nextStrategy,
          event_type: eventType,
          previous_plan: prevSnap,
          weather_condition: "clear",
          hour_of_day: 14,
          is_weekend: false,
          max_alternatives: 5,
          excluded_station_ids: [],
          force_replan: true,
        });
        const elapsed = Math.max(1, Math.round(performance.now() - t0));
        const nextPlan = mapReplanToPlan(
          res,
          veh,
          stations,
          prevSnap?.station_id ?? null,
          elapsed,
        );
        setActivePlan(nextPlan);
        setPlanState("ready");
        if (isAutoAnomaly) {
          setAnomalyAlert(
            `Anomali algılandı: ${res.trigger.explanation} (${elapsed} ms içinde yeniden planlandı)`,
          );
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Yeniden planlama başarısız",
        );
        setPlanState("error");
      } finally {
        inFlightRef.current = false;
      }
    },
    [activePlan, activeVehicleId, stations, vehicles],
  );

  useEffect(() => {
    if (!autoInitialize || !activeVehicleId || stations.length < 3) return;
    if (
      planState === "idle" ||
      (activePlan && activePlan.vehicleId !== activeVehicleId)
    ) {
      void runInitialPlan(activeVehicleId, strategy);
    }
  }, [
    autoInitialize,
    activeVehicleId,
    stations.length,
    planState,
    activePlan,
    strategy,
    runInitialPlan,
  ]);

  useEffect(() => {
    if (!activePlan || planState !== "ready" || inFlightRef.current) return;
    const veh = vehicles.find((v) => v.id === activePlan.vehicleId);
    const anomaly = detectLiveAnomaly(activePlan, veh, stations);
    if (!anomaly || handledSignatureRef.current === anomaly.signature) return;
    handledSignatureRef.current = anomaly.signature;
    void executeReplan(strategy, anomaly.eventType, true);
  }, [activePlan, planState, vehicles, stations, strategy, executeReplan]);

  const selectStrategy = useCallback(
    async (next: RoutingStrategy): Promise<void> => {
      setStrategy(next);
      setAnomalyAlert(null);
      if (activePlan) {
        await executeReplan(next, "manual_replan", false);
      } else if (activeVehicleId) {
        await runInitialPlan(activeVehicleId, next);
      }
    },
    [activePlan, activeVehicleId, executeReplan, runInitialPlan],
  );

  const requestManualReplan = useCallback(async (): Promise<void> => {
    setAnomalyAlert(null);
    await executeReplan(strategy, "manual_replan", false);
  }, [executeReplan, strategy]);

  const selectPlanVehicle = useCallback(
    (vehId: string): void => {
      setInternalVehicleId(vehId);
      setAnomalyAlert(null);
      if (autoInitialize) {
        void runInitialPlan(vehId, strategy);
      }
    },
    [autoInitialize, runInitialPlan, strategy],
  );

  const applyGuidedOutcome = useCallback(
    ({
      vehicle,
      stations: nextStations,
      initialRecommendation,
      replanResult,
      latencyMs,
    }: {
      vehicle: Vehicle;
      stations: Station[];
      initialRecommendation: AgentRecommendResponse;
      replanResult: AgentReplanResponse | null;
      latencyMs: number;
    }): void => {
      setInternalVehicleId(vehicle.id);
      setErrorMessage(null);
      if (replanResult) {
        const prevStId = initialRecommendation.recommendation.recommended_station_id;
        const nextPlan = mapReplanToPlan(
          replanResult,
          vehicle,
          nextStations,
          prevStId,
          latencyMs,
        );
        setStrategy(replanResult.strategy);
        setActivePlan(nextPlan);
        setPlanState("ready");
        setAnomalyAlert(
          `Rehberli Demo: ${replanResult.trigger.explanation} (${Math.round(latencyMs)} ms)`,
        );
        const anomaly = detectLiveAnomaly(nextPlan, vehicle, nextStations);
        handledSignatureRef.current = anomaly?.signature ?? "";
      } else {
        const nextPlan = mapRecommendToPlan(
          initialRecommendation,
          vehicle,
          nextStations,
          latencyMs,
        );
        setStrategy(initialRecommendation.strategy);
        setActivePlan(nextPlan);
        setPlanState("ready");
        setAnomalyAlert(null);
        handledSignatureRef.current = "";
      }
    },
    [],
  );

  return {
    activeVehicleId,
    strategy,
    planState,
    activePlan,
    anomalyAlert,
    errorMessage,
    selectStrategy,
    requestManualReplan,
    selectPlanVehicle,
    applyGuidedOutcome,
  };
}
