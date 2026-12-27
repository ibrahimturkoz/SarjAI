import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Download,
  FileJson,
  FileText,
  History,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  AUDIT_CATEGORY_LABELS,
  AuditEventCard,
  AuditReplayBar,
} from "../components/AuditEventCard";
import {
  fetchAuditEvents,
  fetchTripAuditExport,
  triggerBrowserDownload,
} from "../lib/audit-client";
import type {
  AuditCategory,
  AuditEventRecord,
  AuditExportFormat,
} from "../lib/audit-schemas";
import type { Vehicle } from "../lib/schemas";

export type AuditPanelViewState = "loading" | "empty" | "error" | "ready";

export interface AuditTimelinePanelProps {
  vehicles: readonly Vehicle[];
  activeVehicleId: string;
  refreshSignal: string;
  autoFetch?: boolean;
  initialEvents?: readonly AuditEventRecord[];
}

const CATEGORY_OPTIONS: readonly (AuditCategory | "all")[] = [
  "all",
  "scenario_trigger",
  "agent_recommend",
  "agent_replan",
  "simulation_reset",
];

export function AuditTimelinePanel({
  vehicles,
  activeVehicleId,
  refreshSignal,
  autoFetch = false,
  initialEvents,
}: AuditTimelinePanelProps): JSX.Element {
  const [events, setEvents] = useState<readonly AuditEventRecord[]>(initialEvents ?? []);
  const [viewState, setViewState] = useState<AuditPanelViewState>(() =>
    initialEvents ? (initialEvents.length > 0 ? "ready" : "empty") : "empty",
  );
  const [vehicleScope, setVehicleScope] = useState<"all" | "selected">("all");
  const [categoryFilter, setCategoryFilter] = useState<AuditCategory | "all">("all");
  const [replayIndex, setReplayIndex] = useState<number>(0);
  const [exportBusy, setExportBusy] = useState<AuditExportFormat | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialEvents === undefined) return;
    setEvents(initialEvents);
    setReplayIndex(0);
    setViewState(initialEvents.length > 0 ? "ready" : "empty");
  }, [initialEvents]);

  const effectiveVehicleFilter =
    vehicleScope === "selected" && activeVehicleId ? activeVehicleId : null;

  const loadAuditTrail = useCallback(async (): Promise<void> => {
    setViewState("loading");
    setErrorMessage(null);
    try {
      const res = await fetchAuditEvents({
        vehicleId: effectiveVehicleFilter,
        category: categoryFilter === "all" ? null : categoryFilter,
        limit: 50,
      });
      setEvents(res.events);
      setReplayIndex(Math.max(0, res.events.length - 1));
      setViewState(res.events.length === 0 ? "empty" : "ready");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Denetim kayıtları yüklenemedi.",
      );
      setViewState("error");
    }
  }, [effectiveVehicleFilter, categoryFilter]);

  useEffect(() => {
    if (!autoFetch) return;
    void loadAuditTrail();
  }, [autoFetch, refreshSignal, loadAuditTrail]);

  const chronological = useMemo(() => [...events].sort((a, b) => a.id - b.id), [events]);
  const highlightedId =
    chronological[Math.min(replayIndex, Math.max(0, chronological.length - 1))]?.id ??
    null;

  const handleDownload = async (format: AuditExportFormat): Promise<void> => {
    setExportBusy(format);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const report = await fetchTripAuditExport(format, effectiveVehicleFilter);
      triggerBrowserDownload(report);
      setStatusMessage(`Sefer raporu hazırlandı ve indirildi: ${report.filename}`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Sefer raporu indirilemedi.");
    } finally {
      setExportBusy(null);
    }
  };

  return (
    <section
      aria-label="Karar geçmişi denetim günlüğü ve sefer raporu"
      className="space-y-4 rounded-xl border border-slate-200 bg-panel p-5 shadow-sm dark:border-slate-800"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-accent" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold">
              Karar Geçmişi Denetim Günlüğü &amp; Sefer Raporu
            </h2>
            <p className="text-xs text-muted">
              Değiştirilemez (SQLite append-only) anomali ve ajan karar izi · Sır ve ham
              kullanıcı metni içermez.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exportBusy !== null}
            onClick={() => void handleDownload("md")}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-surface px-3 py-2 text-xs font-semibold hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <FileText className="h-4 w-4 text-sky-600" aria-hidden="true" />
            <span>Sefer Raporunu İndir (.md)</span>
          </button>
          <button
            type="button"
            disabled={exportBusy !== null}
            onClick={() => void handleDownload("json")}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-surface px-3 py-2 text-xs font-semibold hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <FileJson className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>Sefer Raporunu İndir (.json)</span>
          </button>
          <button
            type="button"
            disabled={viewState === "loading"}
            onClick={() => void loadAuditTrail()}
            aria-label="Denetim günlüğünü yenile"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${viewState === "loading" ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Yenile</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-1.5 font-semibold">
          <span>Kapsam:</span>
          <select
            aria-label="Denetim araç kapsamı"
            value={vehicleScope}
            onChange={(e) =>
              setVehicleScope(e.target.value === "selected" ? "selected" : "all")
            }
            className="min-h-[44px] rounded-lg border border-slate-300 bg-surface px-2.5 dark:border-slate-700"
          >
            <option value="all">Tüm Filo ({vehicles.length} Araç)</option>
            {activeVehicleId && (
              <option value="selected">Seçili Araç ({activeVehicleId})</option>
            )}
          </select>
        </label>

        <label className="flex items-center gap-1.5 font-semibold">
          <span>Olay Tipi:</span>
          <select
            aria-label="Denetim olay kategorisi"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as AuditCategory | "all")}
            className="min-h-[44px] rounded-lg border border-slate-300 bg-surface px-2.5 dark:border-slate-700"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt === "all" ? "Tüm Olaylar" : AUDIT_CATEGORY_LABELS[opt]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {statusMessage && (
        <p
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{statusMessage}</span>
        </p>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs font-medium text-rose-900 dark:text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {viewState === "loading" && (
        <div
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-surface p-4 text-xs text-muted dark:border-slate-800"
        >
          <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
          <span>Karar denetim günlüğü yükleniyor...</span>
        </div>
      )}

      {viewState === "empty" && (
        <p className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-muted dark:border-slate-700">
          Henüz kaydedilmiş denetim olayı yok. Bir senaryo tetiklendiğinde veya ajan
          önerisi üretildiğinde zaman damgalı kayıtlar burada listelenir.
        </p>
      )}

      {viewState === "ready" && events.length > 0 && (
        <div className="space-y-3">
          <AuditReplayBar
            chronologicalEvents={chronological}
            replayIndex={replayIndex}
            onChangeIndex={setReplayIndex}
          />
          <ol aria-label="Zaman damgalı karar ve anomali listesi" className="space-y-2.5">
            {events.map((ev) => (
              <AuditEventCard
                key={ev.id}
                event={ev}
                highlighted={ev.id === highlightedId}
              />
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
