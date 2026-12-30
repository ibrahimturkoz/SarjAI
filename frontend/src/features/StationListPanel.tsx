import { useState } from "react";
import { MapPin, PlugZap, Search } from "lucide-react";
import { StatusBadge } from "../components/StatusBadge";
import { CardHeader, EmptyNotice } from "../components/ui";
import { STATUS_LABELS } from "../lib/labels";
import type { OperationalStatus, Station } from "../schemas/common";
import {
  StationQuerySchema,
  filterStations,
  maxPower,
  stationKm,
  type StationFilter,
  type StationSort,
} from "../lib/station-filter";

const PAGE = 10;
const FILTERS: (OperationalStatus | "all")[] = [
  "all",
  "available",
  "occupied",
  "faulted",
];

function StationRow({
  st,
  onShow,
}: {
  st: Station;
  onShow: (st: Station) => void;
}): JSX.Element {
  const free = st.connectors.filter((c) => c.status === "available").length;
  const km = stationKm(st);
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3 text-sm tabular-nums md:grid-cols-[minmax(0,2fr)_110px_repeat(4,minmax(0,1fr))_auto]">
      <div className="min-w-0">
        <p className="truncate font-medium">{st.name}</p>
        <p className="text-xs text-muted">
          {km !== null && `${Math.round(km)}. km · `}
          {[...new Set(st.connectors.map((c) => c.connector_type))].join(", ")}
        </p>
      </div>
      <div>
        <StatusBadge status={st.status} />
      </div>
      <dl className="col-span-2 grid grid-cols-4 gap-2 md:contents">
        {[
          ["Güç", `${maxPower(st)} kW`],
          ["Boş soket", `${free}/${st.connectors.length}`],
          ["Kuyruk", `${st.queue_count} araç`],
          ["Fiyat", `${st.price_per_kwh.toFixed(2)} TL`],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        onClick={() => onShow(st)}
        aria-label={`${st.name} istasyonunu haritada göster`}
        className="btn col-span-2 md:col-span-1"
      >
        <MapPin className="h-4 w-4" aria-hidden="true" />
        Haritada göster
      </button>
    </li>
  );
}

export function StationListPanel({
  stations,
  onShowOnMap,
}: {
  stations: Station[];
  onShowOnMap: (st: Station) => void;
}): JSX.Element {
  const [filter, setFilter] = useState<StationFilter>({
    query: "",
    status: "all",
    sort: "route",
  });
  const [limit, setLimit] = useState<number>(PAGE);
  const rows = filterStations(stations, filter);
  const update = (patch: Partial<StationFilter>): void => {
    setFilter((prev) => ({ ...prev, ...patch }));
    setLimit(PAGE);
  };

  return (
    <section aria-label="İstasyon listesi" className="card space-y-4 p-5">
      <CardHeader
        icon={PlugZap}
        title="Şarj istasyonları"
        subtitle={`${rows.length} / ${stations.length} istasyon listeleniyor`}
      />
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="absolute left-3 top-3.5 h-4 w-4 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            maxLength={60}
            value={filter.query}
            placeholder="İstasyon veya ilçe ara"
            aria-label="İstasyon ara"
            onChange={(e) => {
              const parsed = StationQuerySchema.safeParse(e.target.value);
              if (parsed.success) update({ query: parsed.data });
            }}
            className="field w-full pl-9"
          />
        </div>
        <select
          aria-label="Sıralama"
          value={filter.sort}
          onChange={(e) => update({ sort: e.target.value as StationSort })}
          className="field"
        >
          <option value="route">Güzergâh sırası</option>
          <option value="price">En uygun fiyat</option>
          <option value="power">En yüksek güç</option>
        </select>
      </div>
      <div role="group" aria-label="Durum filtresi" className="flex flex-wrap gap-2">
        {FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={filter.status === status}
            onClick={() => update({ status })}
            className={`btn ${filter.status === status ? "btn-active" : ""}`}
          >
            {status === "all" ? "Tümü" : STATUS_LABELS[status]}
            <span className="tabular-nums opacity-80">
              {status === "all"
                ? stations.length
                : stations.filter((s) => s.status === status).length}
            </span>
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <EmptyNotice text="Aramanızla eşleşen istasyon bulunamadı." />
      ) : (
        <ul className="divide-y divide-slate-200 rounded-xl border border-line dark:divide-slate-700">
          {rows.slice(0, limit).map((st) => (
            <StationRow key={st.id} st={st} onShow={onShowOnMap} />
          ))}
        </ul>
      )}
      {rows.length > limit && (
        <button
          type="button"
          onClick={() => setLimit((n) => n + PAGE)}
          className="btn w-full"
        >
          Daha fazla göster ({rows.length - limit} kaldı)
        </button>
      )}
    </section>
  );
}
