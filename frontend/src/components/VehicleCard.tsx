import {
  AlertTriangle,
  CheckCircle2,
  Gauge,
  MapPin,
  Mountain,
  Navigation,
  Thermometer,
} from "lucide-react";
import { describeLocation } from "../lib/location";
import type { Vehicle } from "../schemas/common";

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
  const soc = vehicle.battery_soc;
  const isCritical = soc < 20;
  const StatusIcon = isCritical ? AlertTriangle : CheckCircle2;
  const facts = [
    { Icon: Gauge, text: `${vehicle.speed_kmh.toFixed(0)} km/sa` },
    {
      Icon: Mountain,
      text: `Eğim ${vehicle.slope_pct < 0 ? "-" : ""}%${Math.abs(vehicle.slope_pct).toFixed(1)}`,
    },
    { Icon: Thermometer, text: `${vehicle.ambient_temp_c.toFixed(0)}°C` },
  ];

  return (
    <article
      aria-label={`${vehicle.name} durum kartı`}
      className={`card space-y-4 p-5 ${selected ? "ring-2 ring-accent" : ""}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{vehicle.name}</h3>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {describeLocation(vehicle.lat, vehicle.lon)}
          </p>
        </div>
        <span className={`pill ${isCritical ? "tone-bad" : "tone-ok"}`}>
          <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isCritical ? "Kritik Batarya" : "Normal Seyir"}</span>
        </span>
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-2xl font-semibold tabular-nums">%{soc.toFixed(1)}</span>
          <span className="text-xs text-muted">
            {vehicle.battery_capacity_kwh} kWh batarya
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Batarya seviyesi"
          aria-valuenow={Math.round(soc)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 overflow-hidden rounded-full bg-subtle"
        >
          <div
            className={`h-full rounded-full transition-all ${isCritical ? "bg-rose-600" : "bg-emerald-600"}`}
            style={{ width: `${soc}%` }}
          />
        </div>
      </div>

      <ul className="flex flex-wrap justify-between gap-2 text-sm tabular-nums text-muted">
        {facts.map(({ Icon, text }, i) => (
          <li key={i} className="inline-flex items-center gap-1.5">
            <Icon className="h-4 w-4" aria-hidden="true" />
            {text}
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => onSelect(vehicle.id)}
        className={`btn w-full ${selected ? "btn-active" : ""}`}
      >
        <Navigation className="h-4 w-4" aria-hidden="true" />
        <span>{selected ? "Seçili araç · Haritada göster" : "Haritada Odakla"}</span>
      </button>
    </article>
  );
}
