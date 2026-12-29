import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import type {
  AuditCategory,
  AuditEventRecord,
  AuditSeverity,
} from "../lib/audit-schemas";
import { humanize, type NameLookup } from "../lib/labels";

export const AUDIT_CATEGORY_LABELS: Record<AuditCategory, string> = {
  scenario_trigger: "Senaryo",
  agent_recommend: "Şarj önerisi",
  agent_replan: "Yeniden planlama",
  simulation_reset: "Sıfırlama",
};

const SEVERITY: Record<AuditSeverity, { label: string; tone: string; Icon: LucideIcon }> =
  {
    info: { label: "Bilgi", tone: "tone-info", Icon: Info },
    warning: { label: "Uyarı", tone: "tone-warn", Icon: AlertTriangle },
    critical: { label: "Kritik", tone: "tone-bad", Icon: AlertOctagon },
  };

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "medium" });
}

function eventNames(event: AuditEventRecord, names?: NameLookup): NameLookup {
  const merged = new Map(names);
  for (const c of event.top_candidates) merged.set(c.station_id, c.station_name);
  return merged;
}

export function AuditReplayBar({
  events,
  index,
  onChange,
  names,
}: {
  events: readonly AuditEventRecord[];
  index: number;
  onChange: (next: number) => void;
  names?: NameLookup;
}): JSX.Element | null {
  const current = events[index];
  if (!current) return null;
  return (
    <div
      aria-label="Adım adım inceleme"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-subtle p-3 text-sm"
    >
      <div className="min-w-0 flex-1" aria-live="polite">
        <p className="text-xs text-muted">
          Adım adım inceleme · Olay {index + 1} / {events.length}
        </p>
        <p className="font-medium">
          {humanize(current.title, eventNames(current, names))}
        </p>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={index <= 0}
          onClick={() => onChange(index - 1)}
          aria-label="Önceki denetim olayı"
          className="btn"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Önceki
        </button>
        <button
          type="button"
          disabled={index >= events.length - 1}
          onClick={() => onChange(index + 1)}
          aria-label="Sonraki denetim olayı"
          className="btn"
        >
          Sonraki
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function EventDetails({
  event,
  names,
}: {
  event: AuditEventRecord;
  names: NameLookup;
}): JSX.Element {
  return (
    <div className="mt-3 space-y-3 border-t border-line pt-3 text-sm">
      <ul className="list-disc space-y-1 pl-5 text-muted">
        {event.rationale.map((line, i) => (
          <li key={i}>{humanize(line, names)}</li>
        ))}
      </ul>
      {event.top_candidates.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {event.top_candidates.map((c) => (
            <span key={c.station_id} className="pill tone-neutral">
              {c.station_name} · {c.composite_score.toFixed(1)} puan ·{" "}
              {c.total_minutes.toFixed(0)} dk
            </span>
          ))}
        </div>
      )}
      <p className="text-xs text-muted">
        Kayıt no {event.id} · Simülasyon adımı {event.tick} · Doğrulama kodu{" "}
        <span className="font-mono">{event.integrity_sha256.slice(0, 12)}</span>
      </p>
    </div>
  );
}

export function AuditEventCard({
  event,
  highlighted = false,
  names,
}: {
  event: AuditEventRecord;
  highlighted?: boolean;
  names?: NameLookup;
}): JSX.Element {
  const [open, setOpen] = useState<boolean>(false);
  const { label, tone, Icon } = SEVERITY[event.severity];
  const lookup = eventNames(event, names);
  const vehicle = event.vehicle_id ? lookup.get(event.vehicle_id) : undefined;
  const hasDetails = event.rationale.length > 0 || event.top_candidates.length > 0;

  return (
    <li
      className={`rounded-xl border p-4 ${highlighted ? "border-accent bg-accent-soft" : "border-line"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className={`pill ${tone}`}>
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </span>
            <span>{AUDIT_CATEGORY_LABELS[event.category]}</span>
            {vehicle && <span>· {vehicle}</span>}
            <time dateTime={event.created_at}>· {formatTimestamp(event.created_at)}</time>
            {event.confidence != null && (
              <span>· Güven %{Math.round(event.confidence * 100)}</span>
            )}
            {event.prompt_injection_blocked && (
              <span className="pill tone-warn">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Enjeksiyon Engellendi
              </span>
            )}
          </div>
          <h3 className="font-semibold">{humanize(event.title, lookup)}</h3>
          <p className="text-sm text-muted">{humanize(event.summary, lookup)}</p>
        </div>
        {hasDetails && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((p) => !p)}
            className="btn"
          >
            Gerekçe
            <ChevronDown
              className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        )}
      </div>
      {open && hasDetails && <EventDetails event={event} names={lookup} />}
    </li>
  );
}
