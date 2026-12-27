import type { RouteWaypoint, Station } from "../lib/schemas";

export interface MapRouteLegendProps {
  activeWaypoints: RouteWaypoint[];
  previousWaypoints: RouteWaypoint[];
  stations: Station[];
  recommendedStationId: string | null;
  previousStationId: string | null;
}

export function MapRouteLegend({
  activeWaypoints,
  previousWaypoints,
  stations,
  recommendedStationId,
  previousStationId,
}: MapRouteLegendProps): JSX.Element | null {
  const recStation = stations.find((s) => s.id === recommendedStationId);
  const prevStation =
    previousStationId && previousStationId !== recommendedStationId
      ? stations.find((s) => s.id === previousStationId)
      : undefined;

  if (activeWaypoints.length < 2 && previousWaypoints.length < 2 && !recStation) {
    return null;
  }

  return (
    <div
      aria-label="Harita rota ve durak göstergesi"
      className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-panel px-3.5 py-2 text-xs font-semibold dark:border-slate-800"
    >
      {activeWaypoints.length >= 2 && (
        <span className="inline-flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
          <span
            aria-hidden="true"
            className="inline-block h-1 w-5 rounded bg-emerald-600"
          />
          <span>✓ Yeni Önerilen Rota (Düz Çizgi)</span>
        </span>
      )}
      {previousWaypoints.length >= 2 && (
        <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
          <span
            aria-hidden="true"
            className="inline-block w-5 border-t-2 border-dashed border-amber-600"
          />
          <span>⚠ Eski Rota (Kesikli Uyarı Çizgisi)</span>
        </span>
      )}
      {recStation && (
        <span className="text-emerald-900 dark:text-emerald-200">
          ★ Seçili Şarj Durağı: {recStation.name}
        </span>
      )}
      {prevStation && (
        <span className="text-amber-900 dark:text-amber-200">
          ✕ Önceki Durak: {prevStation.name}
        </span>
      )}
    </div>
  );
}
