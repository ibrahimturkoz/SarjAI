import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldCheck,
  StepBack,
  StepForward,
} from "lucide-react";
import type {
  AuditCategory,
  AuditEventRecord,
  AuditSeverity,
} from "../lib/audit-schemas";

export const AUDIT_CATEGORY_LABELS: Record<AuditCategory, string> = {
  scenario_trigger: "Senaryo Tetiklemesi",
  agent_recommend: "Ajan Şarj Önerisi",
  agent_replan: "Canlı Yeniden Planlama",
  simulation_reset: "Simülasyon Sıfırlama",
};

interface SeverityVisual {
  label: string;
  badgeClass: string;
  Icon: typeof Info;
}

const SEVERITY_VISUALS: Record<AuditSeverity, SeverityVisual> = {
  info: {
    label: "Bilgi",
    badgeClass: "border-sky-500/40 bg-sky-500/10 text-sky-900 dark:text-sky-200",
    Icon: CheckCircle2,
  },
  warning: {
    label: "Uyarı",
    badgeClass: "border-amber-500/40 bg-amber-500/15 text-amber-900 dark:text-amber-200",
    Icon: Info,
  },
  critical: {
    label: "Kritik",
    badgeClass: "border-rose-500/40 bg-rose-500/15 text-rose-900 dark:text-rose-200",
    Icon: AlertTriangle,
  },
};

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export interface AuditReplayBarProps {
  chronologicalEvents: readonly AuditEventRecord[];
  replayIndex: number;
  onChangeIndex: (nextIndex: number) => void;
}

export function AuditReplayBar({
  chronologicalEvents,
  replayIndex,
  onChangeIndex,
}: AuditReplayBarProps): JSX.Element | null {
  if (chronologicalEvents.length === 0) return null;
  const safeIdx = Math.min(Math.max(0, replayIndex), chronologicalEvents.length - 1);
  const current = chronologicalEvents[safeIdx];
  if (!current) return null;

  return (
    <div
      aria-label="Karar geçmişi adım adım inceleme çubuğu"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-surface p-3 text-xs dark:border-slate-800"
    >
      <div className="space-y-0.5">
        <p className="font-bold">
          Adım İnceleme (Replay): Olay {safeIdx + 1} / {chronologicalEvents.length} · #
          {current.id} {current.title}
        </p>
        <p className="text-muted">
          Simülasyon Adımı #{current.tick} · Seed {current.seed} · {current.summary}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={safeIdx <= 0}
          onClick={() => onChangeIndex(safeIdx - 1)}
          aria-label="Önceki denetim olayı"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          <StepBack className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Önceki</span>
        </button>
        <button
          type="button"
          disabled={safeIdx >= chronologicalEvents.length - 1}
          onClick={() => onChangeIndex(safeIdx + 1)}
          aria-label="Sonraki denetim olayı"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          <span>Sonraki</span>
          <StepForward className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export interface AuditEventCardProps {
  event: AuditEventRecord;
  highlighted?: boolean;
}

export function AuditEventCard({
  event,
  highlighted = false,
}: AuditEventCardProps): JSX.Element {
  const [expanded, setExpanded] = useState<boolean>(false);
  const sev = SEVERITY_VISUALS[event.severity];
  const SevIcon = sev.Icon;
  const hasDetails = event.rationale.length > 0 || event.top_candidates.length > 0;

  return (
    <li
      className={`rounded-lg border p-3.5 transition-colors ${
        highlighted
          ? "border-accent bg-sky-500/5"
          : "border-slate-200 bg-surface dark:border-slate-800"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${sev.badgeClass}`}
            >
              <SevIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{sev.label}</span>
            </span>
            <span className="rounded bg-slate-200/70 px-2 py-0.5 text-[11px] font-semibold dark:bg-slate-800">
              {AUDIT_CATEGORY_LABELS[event.category]}
            </span>
            <span className="text-[11px] text-muted">
              #{event.id} · Adım #{event.tick} · {formatTimestamp(event.created_at)}
            </span>
          </div>
          <h3 className="text-sm font-bold">{event.title}</h3>
          <p className="text-xs text-muted">{event.summary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {event.confidence !== null && event.confidence !== undefined && (
            <span className="rounded-md border border-slate-300 px-2 py-1 font-semibold dark:border-slate-700">
              Güven %{(event.confidence * 100).toFixed(0)}
            </span>
          )}
          {event.prompt_injection_blocked && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-1 font-semibold text-amber-900 dark:text-amber-200">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Enjeksiyon Engellendi</span>
            </span>
          )}
          {hasDetails && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Gerekçe</span>
            </button>
          )}
        </div>
      </div>

      {expanded && hasDetails && (
        <div className="mt-3 space-y-2 border-t border-slate-200 pt-2.5 text-xs dark:border-slate-800">
          {event.rationale.length > 0 && (
            <ul className="list-inside list-disc space-y-1 text-muted">
              {event.rationale.map((line, idx) => (
                <li key={`${event.id}-rat-${idx}`}>{line}</li>
              ))}
            </ul>
          )}
          {event.top_candidates.length > 0 && (
            <p className="text-[11px] font-medium text-muted">
              En İyi Adaylar:{" "}
              {event.top_candidates
                .map(
                  (c) =>
                    `${c.station_name} (${c.composite_score.toFixed(1)}p, ${c.total_minutes.toFixed(1)} dk)`,
                )
                .join(" · ")}
            </p>
          )}
          <p className="font-mono text-[10px] text-muted">
            SHA-256: {event.integrity_sha256.slice(0, 24)}...
          </p>
        </div>
      )}
    </li>
  );
}
