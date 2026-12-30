import { AlertTriangle, Info, Navigation, Zap } from "lucide-react";
import { STRATEGY_LABELS, formatDuration, humanize } from "../lib/labels";
import type { RoutePlanResponse } from "../schemas/common";
import { CardHeader, EmptyNotice, LoadingNotice, Metric } from "./ui";

export function TripSummary({
  route,
  loading = false,
  recommendedStationId = null,
}: {
  route: RoutePlanResponse | null;
  loading?: boolean;
  recommendedStationId?: string | null;
}): JSX.Element {
  const differs =
    route !== null &&
    recommendedStationId !== null &&
    route.stops[0]?.station_id !== recommendedStationId;
  const warning =
    route?.warning ??
    (route && !route.reachable ? "Hedefe güvenli şekilde ulaşılamıyor." : null);

  return (
    <section aria-label="Yolculuk özeti" className="card space-y-4 p-5">
      <CardHeader
        icon={Navigation}
        title="Tam yolculuk planı"
        subtitle={
          route
            ? `Varış noktasına kadar · ${STRATEGY_LABELS[route.strategy]} strateji`
            : undefined
        }
      />
      {!route &&
        (loading ? (
          <LoadingNotice text="Yolculuk planı hesaplanıyor..." />
        ) : (
          <EmptyNotice text="Yolculuk özetini görmek için önce bir öneri hesaplayın." />
        ))}
      {route && (
        <>
          {warning && (
            <div className="notice tone-warn">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{humanize(warning)}</span>
            </div>
          )}
          <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Metric
              label="Mesafe"
              value={`${route.total_distance_km.toFixed(0)} km`}
              hint={`${route.total_energy_kwh.toFixed(0)} kWh tüketim`}
            />
            <Metric
              label="Toplam süre"
              value={formatDuration(route.total_time_minutes)}
              hint={`${formatDuration(route.total_charge_minutes + route.total_wait_minutes)} şarj ve bekleme`}
            />
            <Metric
              label="Şarj maliyeti"
              value={`${route.total_charging_cost_tl.toFixed(0)} TL`}
              hint={`${route.stops.length} durak`}
            />
            <Metric
              label="Varışta batarya"
              value={`%${route.arrival_soc_pct.toFixed(0)}`}
              hint={`En düşük %${route.min_corridor_soc_pct.toFixed(0)}`}
            />
          </dl>
          {route.stops.length > 0 && (
            <ol className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {route.stops.map((s, i) => (
                <li
                  key={`${s.station_id}-${i}`}
                  className="flex items-start gap-2.5 rounded-xl border border-line p-3 text-sm"
                >
                  <Zap
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium">
                      {i + 1}. {s.station_name}
                    </p>
                    <p className="text-xs tabular-nums text-muted">
                      {s.corridor_km.toFixed(0)}. km · %{s.arrival_soc_pct.toFixed(0)} → %
                      {s.exit_soc_pct.toFixed(0)} · {s.charge_minutes.toFixed(0)} dk ·{" "}
                      {s.estimated_cost_tl.toFixed(0)} TL
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {differs && (
            <p className="flex items-start gap-2 text-xs text-muted">
              <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
              Bu plan yolculuğun tamamı için ayrıca hesaplanır. Durakları, tek bir durak
              için verilen şarj önerisinden farklı olabilir.
            </p>
          )}
        </>
      )}
    </section>
  );
}
