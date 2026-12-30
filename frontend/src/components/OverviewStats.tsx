import type { ReactNode } from "react";
import { AlertTriangle, BatteryMedium, Car, CheckCircle2, PlugZap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { STATUS_LABELS } from "../lib/labels";
import type { OperationalStatus, Station, Vehicle } from "../schemas/common";
import { STATUS_META } from "./StatusBadge";

const STATUSES: OperationalStatus[] = ["available", "occupied", "faulted"];

function StatCard({
  icon: Icon,
  label,
  value,
  children,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="card flex flex-col gap-2 p-4">
      <div className="flex items-center justify-between gap-2 text-sm text-muted">
        <span>{label}</span>
        <Icon className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
      </div>
      <p className="text-2xl font-semibold leading-none tracking-tight tabular-nums">
        {value}
      </p>
      <div className="mt-auto text-xs text-muted">{children}</div>
    </div>
  );
}

function StationBreakdown({ stations }: { stations: Station[] }): JSX.Element {
  const rows = STATUSES.map((status) => ({
    status,
    count: stations.filter((s) => s.status === status).length,
  }));
  return (
    <div className="card col-span-2 flex flex-col gap-2 p-4">
      <div className="flex items-center justify-between gap-2 text-sm text-muted">
        <h2>Şarj istasyonları</h2>
        <PlugZap className="h-4 w-4 text-accent" aria-hidden="true" />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <p className="text-2xl font-semibold leading-none tracking-tight tabular-nums">
          {stations.length}
        </p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {rows.map(({ status, count }) => {
            const { Icon } = STATUS_META[status];
            return (
              <li key={status} className="inline-flex items-center gap-1.5">
                <span className={`rounded-full border p-0.5 ${STATUS_META[status].tone}`}>
                  <Icon className="h-3 w-3" aria-hidden="true" />
                </span>
                <span className="text-muted">{STATUS_LABELS[status]}</span>
                <strong className="font-semibold tabular-nums">{count}</strong>
              </li>
            );
          })}
        </ul>
      </div>
      <div
        aria-hidden="true"
        className="mt-auto flex h-1.5 overflow-hidden rounded-full bg-subtle"
      >
        {rows.map(({ status, count }) => (
          <span
            key={status}
            className={STATUS_META[status].bar}
            style={{ width: `${(count / Math.max(1, stations.length)) * 100}%` }}
          />
        ))}
      </div>
    </div>
  );
}

export function OverviewStats({
  vehicles,
  stations,
}: {
  vehicles: Vehicle[];
  stations: Station[];
}): JSX.Element {
  const critical = vehicles.filter((v) => v.battery_soc < 20).length;
  const avg = vehicles.length
    ? vehicles.reduce((sum, v) => sum + v.battery_soc, 0) / vehicles.length
    : 0;
  const speed = vehicles.length
    ? vehicles.reduce((sum, v) => sum + v.speed_kmh, 0) / vehicles.length
    : 0;
  return (
    <section
      aria-label="İstasyon durum özeti"
      className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
    >
      <StationBreakdown stations={stations} />
      <StatCard icon={Car} label="Aktif araç" value={String(vehicles.length)}>
        Ortalama {speed.toFixed(0)} km/sa
      </StatCard>
      <StatCard
        icon={BatteryMedium}
        label="Ortalama batarya"
        value={vehicles.length ? `%${avg.toFixed(0)}` : "–"}
      >
        {critical > 0 ? (
          <span className="inline-flex items-center gap-1 font-medium text-rose-700 dark:text-rose-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {critical} araçta kritik seviye
          </span>
        ) : (
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Kritik seviyede araç yok
          </span>
        )}
      </StatCard>
    </section>
  );
}
