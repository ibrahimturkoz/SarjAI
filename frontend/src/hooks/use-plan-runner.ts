import { useCallback, useRef, useState } from "react";
import type { ActiveExplainPlan } from "../api/agent-client";
import { errorText } from "../lib/labels";

export type PlanUiState = "idle" | "loading" | "ready" | "error";

export interface PlanOutcome {
  plan: ActiveExplainPlan;
  alert: string | null;
}

export interface PlanRunner {
  planState: PlanUiState;
  activePlan: ActiveExplainPlan | null;
  anomalyAlert: string | null;
  errorMessage: string | null;
  isBusy: () => boolean;
  run: (task: (t0: number) => Promise<PlanOutcome>, fallback: string) => Promise<void>;
  replace: (outcome: PlanOutcome | null) => void;
}

export function elapsedSince(t0: number): number {
  return Math.max(1, Math.round(performance.now() - t0));
}

/** Plan isteklerini sırayla yürütür; geçersiz kılınan yanıtları yok sayar. */
export function usePlanRunner(): PlanRunner {
  const [planState, setPlanState] = useState<PlanUiState>("idle");
  const [activePlan, setActivePlan] = useState<ActiveExplainPlan | null>(null);
  const [anomalyAlert, setAnomalyAlert] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const generation = useRef<number>(0);
  const busy = useRef<boolean>(false);

  const isBusy = useCallback((): boolean => busy.current, []);

  const apply = useCallback((outcome: PlanOutcome | null): void => {
    setActivePlan(outcome?.plan ?? null);
    setAnomalyAlert(outcome?.alert ?? null);
    setErrorMessage(null);
    setPlanState(outcome ? "ready" : "idle");
  }, []);

  const replace = useCallback(
    (outcome: PlanOutcome | null): void => {
      generation.current += 1;
      busy.current = false;
      apply(outcome);
    },
    [apply],
  );

  const run = useCallback(
    async (
      task: (t0: number) => Promise<PlanOutcome>,
      fallback: string,
    ): Promise<void> => {
      if (busy.current) return;
      busy.current = true;
      const mine = ++generation.current;
      setPlanState("loading");
      setErrorMessage(null);
      try {
        const outcome = await task(performance.now());
        if (mine === generation.current) apply(outcome);
      } catch (err) {
        if (mine !== generation.current) return;
        setErrorMessage(errorText(err, fallback));
        setPlanState("error");
      } finally {
        if (mine === generation.current) busy.current = false;
      }
    },
    [apply],
  );

  return { planState, activePlan, anomalyAlert, errorMessage, isBusy, run, replace };
}
