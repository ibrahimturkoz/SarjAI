import L from "leaflet";
import { clusterStations } from "../lib/clustering";
import type { Station, Vehicle } from "../schemas/common";
import {
  COMPACT_ZOOM,
  STATUS_VISUAL,
  clusterIcon,
  clusterText,
  escapeHtml,
  vehicleIcon,
} from "./map-icons";

interface MarkerSpec {
  id: string;
  lat: number;
  lon: number;
  iconKey: string;
  icon: () => L.DivIcon;
  title: string;
  zIndex: number;
  popup?: string;
  onClick?: () => void;
}

interface Entry {
  marker: L.Marker;
  iconKey: string;
  popup?: string;
  onClick?: () => void;
}

export type MarkerStore = Map<string, Entry>;

function createEntry(spec: MarkerSpec, group: L.LayerGroup): Entry {
  const marker = L.marker([spec.lat, spec.lon], {
    icon: spec.icon(),
    title: spec.title,
    alt: spec.title,
    zIndexOffset: spec.zIndex,
  });
  const entry: Entry = { marker, iconKey: spec.iconKey, popup: spec.popup };
  if (spec.popup) marker.bindPopup(spec.popup);
  marker.on("click", () => entry.onClick?.());
  marker.addTo(group);
  return entry;
}

/** İşaretçileri yerinde günceller; açık bilgi penceresi kapanmaz. */
export function syncMarkers(
  store: MarkerStore,
  specs: MarkerSpec[],
  group: L.LayerGroup,
): void {
  const alive = new Set<string>();
  for (const spec of specs) {
    alive.add(spec.id);
    const entry = store.get(spec.id) ?? createEntry(spec, group);
    store.set(spec.id, entry);
    entry.onClick = spec.onClick;
    const pos = entry.marker.getLatLng();
    if (pos.lat !== spec.lat || pos.lng !== spec.lon)
      entry.marker.setLatLng([spec.lat, spec.lon]);
    if (entry.iconKey !== spec.iconKey) {
      entry.marker.setIcon(spec.icon());
      entry.marker.setZIndexOffset(spec.zIndex);
      entry.iconKey = spec.iconKey;
      const el = entry.marker.getElement();
      if (el) el.title = spec.title;
    }
    if (spec.popup && entry.popup !== spec.popup) {
      entry.marker.setPopupContent(spec.popup);
      entry.popup = spec.popup;
    }
  }
  for (const [id, entry] of store) {
    if (alive.has(id)) continue;
    group.removeLayer(entry.marker);
    store.delete(id);
  }
}

function stationPopup(st: Station): string {
  const vis = STATUS_VISUAL[st.status];
  const power = Math.max(...st.connectors.map((c) => c.max_power_kw));
  const free = st.connectors.filter((c) => c.status === "available").length;
  return `<strong>${escapeHtml(st.name)}</strong><br/>${vis.glyph} ${vis.label} · ${free}/${st.connectors.length} soket boş<br/>En fazla ${power} kW · ${st.price_per_kwh} TL/kWh<br/>Kuyruk: ${st.queue_count} araç`;
}

export function stationSpecs(
  stations: Station[],
  zoom: number,
  map: L.Map,
): MarkerSpec[] {
  return clusterStations(stations, zoom).map((cluster) => {
    const single = cluster.stations.length === 1 ? cluster.stations[0] : null;
    const text = clusterText(cluster);
    return {
      id: `s:${cluster.id}`,
      lat: cluster.lat,
      lon: cluster.lon,
      iconKey: `${text}:${zoom >= COMPACT_ZOOM}`,
      icon: () => clusterIcon(cluster, zoom),
      title: single ? `${single.name} · ${text}` : text,
      zIndex: 0,
      popup: single ? stationPopup(single) : undefined,
      onClick: single
        ? undefined
        : () => map.setView([cluster.lat, cluster.lon], Math.min(11, zoom + 2)),
    };
  });
}

export function vehicleSpecs(
  vehicles: Vehicle[],
  selectedId: string | null,
  zoom: number,
): MarkerSpec[] {
  return vehicles.map((v) => {
    const selected = v.id === selectedId;
    return {
      id: `v:${v.id}`,
      lat: v.lat,
      lon: v.lon,
      iconKey: `${Math.round(v.battery_soc)}:${v.battery_soc < 20}:${selected}:${zoom >= COMPACT_ZOOM}`,
      icon: () => vehicleIcon(v, selected, zoom),
      title: `${v.name} (%${Math.round(v.battery_soc)})`,
      zIndex: selected ? 900 : 500,
      popup: `<strong>${escapeHtml(v.name)}</strong><br/>Batarya: %${v.battery_soc.toFixed(1)}<br/>Hız: ${v.speed_kmh.toFixed(0)} km/sa`,
    };
  });
}
