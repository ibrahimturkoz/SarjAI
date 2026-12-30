import { useState, type ReactNode } from "react";
import { ChevronDown, RefreshCw, Route, Zap } from "lucide-react";
import { CandidateScoreTable } from "../components/CandidateScoreTable";
import { ReplanComparisonCard } from "../components/ReplanComparisonCard";
import { StrategySelector } from "../components/StrategySelector";
import { CardHeader, EmptyNotice, ErrorNotice, LoadingNotice } from "../components/ui";
import {
  DecisionSummarySection,
  ReasoningChainList,
} from "../components/XaiPlanSections";
import type { ActiveExplainPlan } from "../api/agent-client";
import type { RoutingStrategy, Vehicle } from "../schemas/common";
import type { PlanUiState } from "../hooks/use-explainable-replan";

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

export function VehicleSelect({
  vehicles,
  value,
  onChange,
}: {
  vehicles: Vehicle[];
  value: string;
  onChange: (id: string) => void;
}): JSX.Element {
  return (
    <select
      aria-label="Planlanacak araç seçimi"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="field flex-1"
    >
      {vehicles.map((veh) => (
        <option key={veh.id} value={veh.id}>
          {veh.name} · %{veh.battery_soc.toFixed(0)}
        </option>
      ))}
    </select>
  );
}

function Disclosure({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}): JSX.Element {
  const [open, setOpen] = useState<boolean>(false);
  return (
    <div className="space-y-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((prev) => !prev)}
        className="btn w-full justify-between"
      >
        <span>{label}</span>
        <ChevronDown
          className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open && <div id={id}>{children}</div>}
    </div>
  );
}

export function XaiExplainPanel(props: XaiExplainPanelProps): JSX.Element {
  const { vehicles, activePlan: plan, planState, anomalyAlert } = props;
  const busy = planState === "loading";
  const disabled = busy || vehicles.length === 0;

  return (
    <section
      aria-label="Şarj önerisi ve yeniden planlama paneli"
      className="card space-y-4 p-5"
    >
      <CardHeader
        icon={Route}
        title="Şarj önerisi"
        subtitle="Seçili araç için en uygun durak"
      />

      <div className="flex flex-wrap gap-2">
        {vehicles.length > 0 && (
          <VehicleSelect
            vehicles={vehicles}
            value={props.activeVehicleId}
            onChange={props.onSelectVehicle}
          />
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={props.onManualReplan}
          className="btn-primary"
        >
          <RefreshCw
            className={`h-4 w-4 ${busy ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>{plan ? "Yeniden Planla" : "Öneri Hesapla"}</span>
        </button>
      </div>

      <StrategySelector
        value={props.strategy}
        disabled={disabled}
        onChange={props.onSelectStrategy}
      />

      {anomalyAlert && (
        <div
          role="status"
          aria-live="assertive"
          className="notice tone-warn items-center py-2.5 font-medium"
        >
          <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
          {anomalyAlert}
        </div>
      )}
      {busy && <LoadingNotice text="En uygun şarj durağı hesaplanıyor..." />}
      {planState === "error" && (
        <ErrorNotice text={props.errorMessage ?? "Öneri alınamadı."} />
      )}
      {planState === "idle" && !plan && (
        <EmptyNotice text="Bir strateji seçin veya “Öneri Hesapla” düğmesine basın." />
      )}

      {plan && (
        <div className={`space-y-4 transition-opacity ${busy ? "opacity-60" : ""}`}>
          <DecisionSummarySection plan={plan} />
          {plan.trigger && (
            <ReplanComparisonCard trigger={plan.trigger} comparison={plan.comparison} />
          )}
          <div className="space-y-2">
            <Disclosure
              id="xai-score-table-section"
              label={`Alternatif istasyonlar (${plan.scoredCandidates.length})`}
            >
              <CandidateScoreTable
                candidates={plan.scoredCandidates}
                recommendedStationId={plan.recommendation.recommended_station_id}
                previousStationId={plan.previousStationId}
              />
            </Disclosure>
            <Disclosure
              id="xai-reasoning-steps-section"
              label={`Karar adımları (${plan.reasoningSteps.length})`}
            >
              <ReasoningChainList steps={plan.reasoningSteps} />
            </Disclosure>
          </div>
        </div>
      )}
    </section>
  );
}
