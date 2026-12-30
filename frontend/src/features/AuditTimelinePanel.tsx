import { useMemo, useState } from "react";
import { CheckCircle2, Download, History, RefreshCw } from "lucide-react";
import {
  AUDIT_CATEGORY_LABELS,
  AuditEventCard,
  AuditReplayBar,
} from "../components/AuditEventCard";
import { CardHeader, EmptyNotice, ErrorNotice, LoadingNotice } from "../components/ui";
import { fetchTripAuditExport, triggerBrowserDownload } from "../api/audit-client";
import type {
  AuditCategory,
  AuditEventRecord,
  AuditExportFormat,
} from "../schemas/audit";
import { buildNameLookup, errorText } from "../lib/labels";
import type { Station, Vehicle } from "../schemas/common";
import { useAuditTrail } from "../hooks/use-audit-trail";

export interface AuditTimelinePanelProps {
  vehicles: readonly Vehicle[];
  stations?: readonly Station[];
  activeVehicleId: string;
  refreshSignal: string;
  autoFetch?: boolean;
  initialEvents?: readonly AuditEventRecord[];
}

const PAGE = 10;
const NO_STATIONS: readonly Station[] = [];

export function AuditTimelinePanel({
  vehicles,
  stations = NO_STATIONS,
  activeVehicleId,
  refreshSignal,
  autoFetch = false,
  initialEvents,
}: AuditTimelinePanelProps): JSX.Element {
  const [onlySelected, setOnlySelected] = useState<boolean>(false);
  const [category, setCategory] = useState<AuditCategory | null>(null);
  const [limit, setLimit] = useState<number>(PAGE);
  const [exporting, setExporting] = useState<boolean>(false);
  const [status, setStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const vehicleFilter = onlySelected && activeVehicleId ? activeVehicleId : null;
  const trail = useAuditTrail(
    vehicleFilter,
    category,
    refreshSignal,
    autoFetch,
    initialEvents,
  );
  const names = useMemo(() => buildNameLookup(vehicles, stations), [vehicles, stations]);
  const activeId = trail.chronological[trail.replayIndex]?.id;
  const error = exportError ?? trail.error;

  const download = async (format: AuditExportFormat): Promise<void> => {
    setExporting(true);
    setStatus(null);
    setExportError(null);
    try {
      const report = await fetchTripAuditExport(format, vehicleFilter);
      triggerBrowserDownload(report);
      setStatus(`Rapor indirildi: ${report.filename}`);
    } catch (err) {
      setExportError(errorText(err, "Rapor indirilemedi."));
    } finally {
      setExporting(false);
    }
  };

  const changeReplay = (idx: number): void => {
    trail.setReplayIndex(idx);
    const pos = trail.events.findIndex((e) => e.id === trail.chronological[idx]?.id);
    if (pos >= limit) setLimit(pos + 1);
  };

  return (
    <section aria-label="Karar geçmişi ve rapor" className="card space-y-4 p-5">
      <CardHeader
        icon={History}
        title="Karar geçmişi"
        subtitle="Tüm öneriler ve olaylar değiştirilemez kayıtlarda tutulur"
      >
        <div className="flex flex-wrap gap-2">
          {(["md", "json"] as const).map((format) => (
            <button
              key={format}
              type="button"
              disabled={exporting}
              onClick={() => void download(format)}
              aria-label={`Sefer Raporunu İndir (.${format})`}
              className="btn"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {format === "md" ? "Rapor (.md)" : "Veri (.json)"}
            </button>
          ))}
          <button
            type="button"
            disabled={trail.refreshing}
            onClick={() => {
              setExportError(null);
              void trail.reload();
            }}
            aria-label="Denetim günlüğünü yenile"
            className="btn"
          >
            <RefreshCw
              className={`h-4 w-4 ${trail.refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Yenile
          </button>
        </div>
      </CardHeader>

      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Denetim araç kapsamı"
          value={onlySelected ? "selected" : "all"}
          onChange={(e) => setOnlySelected(e.target.value === "selected")}
          className="field"
        >
          <option value="all">Tüm araçlar ({vehicles.length})</option>
          {activeVehicleId && (
            <option value="selected">
              Yalnızca {names.get(activeVehicleId) ?? "seçili araç"}
            </option>
          )}
        </select>
        <select
          aria-label="Denetim olay kategorisi"
          value={category ?? ""}
          onChange={(e) => setCategory((e.target.value || null) as AuditCategory | null)}
          className="field"
        >
          <option value="">Tüm olaylar</option>
          {Object.entries(AUDIT_CATEGORY_LABELS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {status && (
        <p
          role="status"
          className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {status}
        </p>
      )}
      {error && <ErrorNotice text={error} />}
      {trail.viewState === "loading" && (
        <LoadingNotice text="Karar geçmişi yükleniyor..." />
      )}
      {trail.viewState === "empty" && (
        <EmptyNotice text="Henüz kaydedilmiş denetim olayı yok. Bir öneri üretildiğinde veya senaryo çalıştırıldığında burada listelenir." />
      )}
      {trail.viewState === "ready" && trail.events.length > 0 && (
        <div className="space-y-3">
          <AuditReplayBar
            events={trail.chronological}
            index={trail.replayIndex}
            onChange={changeReplay}
            names={names}
          />
          <ol aria-label="Karar ve olay listesi" className="space-y-2.5">
            {trail.events.slice(0, limit).map((ev) => (
              <AuditEventCard
                key={ev.id}
                event={ev}
                highlighted={ev.id === activeId}
                names={names}
              />
            ))}
          </ol>
          {trail.events.length > limit && (
            <button
              type="button"
              onClick={() => setLimit((n) => n + PAGE)}
              className="btn w-full"
            >
              Daha fazla göster ({trail.events.length - limit} kaldı)
            </button>
          )}
        </div>
      )}
    </section>
  );
}
