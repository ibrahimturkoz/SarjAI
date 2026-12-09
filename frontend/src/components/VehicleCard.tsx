import { AlertTriangle, Battery, CheckCircle2, Gauge, Navigation } from "lucide-react";
import type { Vehicle } from "../lib/schemas";

export interface VehicleCardProps {
  vehicle: Vehicle;
  selected: boolean;
  onSelect: (vehicleId: string) => void;
}

export function VehicleCard({
  vehicle,
  selected,
  onSelect,
}: VehicleCardProps): JSX.Element {
  const isCritical = vehicle.battery_soc < 20;
  const barColor = isCritical ? "bg-rose-600" : "bg-emerald-600";

  return (
    <article
      aria-label={`${vehicle.name} durum kartı`}
      className={`rounded-xl border p-4 transition-colors ${
        selected
          ? "border-accent bg-sky-500/5"
          : "border-slate-200 bg-panel dark:border-slate-800"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold">{vehicle.name}</h3>
          <p className="text-xs text-muted">
            {vehicle.lat.toFixed(3)}, {vehicle.lon.toFixed(3)}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            isCritical
              ? "border-rose-700/30 bg-rose-500/15 text-rose-900 dark:text-rose-200"
              : "border-emerald-700/30 bg-emerald-500/15 text-emerald-900 dark:text-emerald-200"
          }`}
        >
          {isCritical ? (
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{isCritical ? "Kritik Batarya" : "Normal Seyir"}</span>
        </span>
      </div>

      <div className="mt-3 space-y-1.5">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="inline-flex items-center gap-1">
            <Battery className="h-3.5 w-3.5" aria-hidden="true" />
            Batarya
          </span>
          <span>%{vehicle.battery_soc.toFixed(1)}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div
            className={`h-full ${barColor}`}
            style={{ width: `${Math.min(100, Math.max(0, vehicle.battery_soc))}%` }}
          />
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-muted">
        <span className="inline-flex items-center gap-1">
          <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
          {vehicle.speed_kmh.toFixed(0)} km/sa
        </span>
        <span>
          Eğim %{vehicle.slope_pct.toFixed(1)} · {vehicle.ambient_temp_c.toFixed(0)}°C
        </span>
      </div>

      <button
        type="button"
        onClick={() => onSelect(vehicle.id)}
        aria-pressed={selected}
        className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
      >
        <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{selected ? "Haritada Odaklandı" : "Haritada Odakla"}</span>
      </button>
    </article>
  );
}
