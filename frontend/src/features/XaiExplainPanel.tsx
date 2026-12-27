import { useState } from "react";
import {
  AlertCircle,
  BrainCircuit,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { CandidateScoreTable } from "../components/CandidateScoreTable";
import { ReplanComparisonCard } from "../components/ReplanComparisonCard";
import { StrategySelector } from "../components/StrategySelector";
import {
  DecisionSummarySection,
  ReasoningChainList,
} from "../components/XaiPlanSections";
import type { ActiveExplainPlan } from "../lib/agent-client";
import type { RoutingStrategy, Vehicle } from "../lib/schemas";
import type { PlanUiState } from "../lib/use-explainable-replan";

export interface XaiExplainPanelProps {
  vehicles: Vehicle[];
  activeVehicleId: string;
  strategy: RoutingStrategy;
  planState: PlanUiState;
  activePlan: ActiveExplainPlan | null;
  anomalyAlert: string | null;
  errorMessage: string | null;
  onSelectVehicle: (vehicleId: string) => void;
  onSelectStrategy: (next: RoutingStrategy) => void;
  onManualReplan: () => void;
}

export function XaiExplainPanel({
  vehicles,
  activeVehicleId,
  strategy,
  planState,
  activePlan,
  anomalyAlert,
  errorMessage,
  onSelectVehicle,
  onSelectStrategy,
  onManualReplan,
}: XaiExplainPanelProps): JSX.Element {
  const [showTable, setShowTable] = useState<boolean>(false);
  const [showSteps, setShowSteps] = useState<boolean>(false);
  const busy = planState === "loading";

  return (
    <section
      aria-label="Açıklanabilir AI karar ve canlı yeniden planlama paneli"
      className="space-y-4 rounded-xl border border-slate-200 bg-panel p-5 shadow-sm dark:border-slate-800"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BrainCircuit className="h-5 w-5 text-accent" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold">
              Açıklanabilir Şarj Kararı &amp; Canlı Yeniden Planlama (XAI)
            </h2>
            <p className="text-xs text-muted">
              Önce tek bakışta karar, ardından kademeli puan tablosu ve düşünme adımları.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {vehicles.length > 0 && (
            <label className="flex items-center gap-2 text-xs font-semibold">
              <span>Araç:</span>
              <select
                aria-label="Planlanacak araç seçimi"
                value={activeVehicleId}
                onChange={(e) => onSelectVehicle(e.target.value)}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-surface px-3 text-xs dark:border-slate-700"
              >
                {vehicles.map((veh) => (
                  <option key={veh.id} value={veh.id}>
                    {veh.name} (%{veh.battery_soc.toFixed(0)})
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            disabled={busy || vehicles.length === 0}
            onClick={onManualReplan}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{activePlan ? "Yeniden Planla" : "Rota & Öneri Hesapla"}</span>
          </button>
        </div>
      </div>

      <StrategySelector
        value={strategy}
        disabled={busy || vehicles.length === 0}
        onChange={onSelectStrategy}
      />

      {anomalyAlert && (
        <div
          role="status"
          aria-live="assertive"
          className="rounded-lg border border-amber-600/50 bg-amber-500/15 px-3.5 py-2.5 text-xs font-semibold text-amber-950 dark:text-amber-100"
        >
          ⚡ {anomalyAlert}
        </div>
      )}

      {planState === "loading" && (
        <div
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-surface p-4 text-xs text-muted dark:border-slate-800"
        >
          <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
          <span>Çok kriterli şarj durağı ve rota planı hesaplanıyor...</span>
        </div>
      )}

      {planState === "error" && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-900 dark:text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage ?? "Ajan önerisi alınamadı."}</span>
        </div>
      )}

      {planState === "idle" && !activePlan && (
        <p className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-muted dark:border-slate-700">
          Strateji seçerek veya &ldquo;Rota &amp; Öneri Hesapla&rdquo; düğmesiyle çok
          kriterli XAI önerisini başlatın.
        </p>
      )}

      {activePlan && (
        <div className="space-y-3">
          {activePlan.trigger && (
            <ReplanComparisonCard
              trigger={activePlan.trigger}
              comparison={activePlan.comparison}
            />
          )}

          <DecisionSummarySection plan={activePlan} />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-expanded={showTable}
              aria-controls="xai-score-table-section"
              onClick={() => setShowTable((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-surface px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {showTable ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                2. Katman: Alternatif Puan Tablosu ({activePlan.scoredCandidates.length}{" "}
                İstasyon)
              </span>
            </button>

            <button
              type="button"
              aria-expanded={showSteps}
              aria-controls="xai-reasoning-steps-section"
              onClick={() => setShowSteps((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-surface px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {showSteps ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                3. Katman: Düşünme Zinciri Adımları ({activePlan.reasoningSteps.length}{" "}
                Adım)
              </span>
            </button>
          </div>

          {showTable && (
            <div id="xai-score-table-section">
              <CandidateScoreTable
                candidates={activePlan.scoredCandidates}
                recommendedStationId={activePlan.recommendation.recommended_station_id}
                previousStationId={activePlan.previousStationId}
              />
            </div>
          )}

          {showSteps && (
            <div id="xai-reasoning-steps-section">
              <ReasoningChainList steps={activePlan.reasoningSteps} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
