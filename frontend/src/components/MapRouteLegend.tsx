import { Car, History, Star } from "lucide-react";
import type { OperationalStatus, RouteWaypoint, Station } from "../schemas/common";
import { STATUS_LABELS } from "../lib/labels";
import { STATUS_META } from "./StatusBadge";

export interface MapRouteLegendProps {
  activeWaypoints: RouteWaypoint[];
  previousWaypoints: RouteWaypoint[];
  stations: Station[];
  recommendedStationId: string | null;
  previousStationId: string | null;
}

const ITEM = "inline-flex items-center gap-1.5";

export function MapRouteLegend({
  activeWaypoints,
  previousWaypoints,
  stations,
  recommendedStationId,
  previousStationId,
}: MapRouteLegendProps): JSX.Element {
  const rec = stations.find((s) => s.id === recommendedStationId);
  const prev =
    previousStationId !== recommendedStationId
      ? stations.find((s) => s.id === previousStationId)
      : undefined;

  return (
    <div
      aria-label="Harita rota ve durak göstergesi"
      className="space-y-2 px-4 py-3 text-xs text-muted"
    >
      {(rec || activeWaypoints.length >= 2) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-medium text-ink">
          {activeWaypoints.length >= 2 && (
            <span className={ITEM}>
              <span aria-hidden="true" className="h-1 w-5 rounded bg-emerald-600" />
              Önerilen rota
            </span>
          )}
          {previousWaypoints.length >= 2 && (
            <span className={ITEM}>
              <span
                aria-hidden="true"
                className="w-5 border-t-2 border-dashed border-amber-600"
              />
              Önceki rota (kesikli)
            </span>
          )}
          {rec && (
            <span className={ITEM}>
              <Star
                className="h-3.5 w-3.5 fill-emerald-600 text-emerald-600"
                aria-hidden="true"
              />
              {rec.name}
            </span>
          )}
          {prev && (
            <span className={ITEM}>
              <History className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              Önceki durak: {prev.name}
            </span>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <span className={ITEM}>
          <Car
            className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400"
            aria-hidden="true"
          />
          Araç
        </span>
        {(Object.keys(STATUS_META) as OperationalStatus[]).map((status) => {
          const { Icon, tone } = STATUS_META[status];
          return (
            <span key={status} className={ITEM}>
              <span className={`rounded-full border p-0.5 ${tone}`}>
                <Icon className="h-3 w-3" aria-hidden="true" />
              </span>
              {STATUS_LABELS[status]}
            </span>
          );
        })}
      </div>
    </div>
  );
}
