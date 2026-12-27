import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { clusterStations, type StationCluster } from "../lib/clustering";
import type { OperationalStatus, RouteWaypoint, Station, Vehicle } from "../lib/schemas";

export interface LiveMapProps {
  stations: Station[];
  vehicles: Vehicle[];
  selectedVehicleId: string | null;
  previousWaypoints?: RouteWaypoint[];
  activeWaypoints?: RouteWaypoint[];
  recommendedStationId?: string | null;
  previousStationId?: string | null;
}

const OFFLINE_FALLBACK_TILE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">' +
      '<rect width="256" height="256" fill="#e2e8f0"/>' +
      '<path d="M0 128h256M128 0v256" stroke="#cbd5e1" stroke-width="1"/></svg>',
  );

const CORRIDOR_LINE: [number, number][] = [
  [40.99, 29.04],
  [40.77, 29.94],
  [40.73, 31.61],
  [39.92, 32.85],
];

const STATUS_VISUAL: Record<
  OperationalStatus,
  { bg: string; glyph: string; label: string }
> = {
  available: { bg: "#047857", glyph: "✓", label: "Müsait" },
  occupied: { bg: "#b45309", glyph: "⏳", label: "Dolu" },
  faulted: { bg: "#be123c", glyph: "!", label: "Arızalı" },
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildClusterHtml(cluster: StationCluster): string {
  const vis = STATUS_VISUAL[cluster.dominantStatus];
  const count = cluster.stations.length;
  const text =
    count > 1
      ? `${vis.glyph} ${count} İstasyon (${vis.label})`
      : `${vis.glyph} ${vis.label}`;
  return `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:9999px;background:${vis.bg};color:#fff;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,0.35);border:1.5px solid #fff">${escapeHtml(text)}</span>`;
}

function buildVehicleHtml(vehicle: Vehicle, isSelected: boolean): string {
  const ring = isSelected ? "2.5px solid #facc15" : "1.5px solid #fff";
  const bg = vehicle.battery_soc < 20 ? "#991b1b" : "#0369a1";
  const label = `⚡ ${vehicle.name} · %${Math.round(vehicle.battery_soc)}`;
  return `<span style="display:inline-flex;align-items:center;padding:4px 9px;border-radius:8px;background:${bg};color:#fff;font-size:11px;font-weight:700;white-space:nowrap;border:${ring};box-shadow:0 2px 6px rgba(0,0,0,0.4)">${escapeHtml(label)}</span>`;
}

function buildStopHighlightHtml(label: string, isPrevious: boolean): string {
  const bg = isPrevious ? "#b45309" : "#065f46";
  const border = isPrevious ? "2px dashed #fde68a" : "2.5px solid #a7f3d0";
  return `<span style="display:inline-flex;align-items:center;padding:4px 10px;border-radius:9999px;background:${bg};color:#fff;font-size:11px;font-weight:800;white-space:nowrap;border:${border};box-shadow:0 2px 8px rgba(0,0,0,0.45)">${escapeHtml(label)}</span>`;
}

function renderClusterMarkers(
  stations: Station[],
  zoom: number,
  map: L.Map,
  group: L.LayerGroup,
): void {
  for (const cluster of clusterStations(stations, zoom)) {
    const single = cluster.stations.length === 1 ? cluster.stations[0] : null;
    const marker = L.marker([cluster.lat, cluster.lon], {
      icon: L.divIcon({ className: "", html: buildClusterHtml(cluster) }),
      title: single ? single.name : `${cluster.stations.length} istasyon kümesi`,
    });
    if (!single) {
      marker.on("click", () =>
        map.setView([cluster.lat, cluster.lon], Math.min(11, zoom + 2)),
      );
    } else {
      const vis = STATUS_VISUAL[single.status];
      marker.bindPopup(
        `<strong>${escapeHtml(single.name)}</strong><br/>Durum: ${vis.glyph} ${vis.label}<br/>Kuyruk: ${single.queue_count} araç · ${single.price_per_kwh} TL/kWh`,
      );
    }
    marker.addTo(group);
  }
}

function renderVehicleMarkers(
  vehicles: Vehicle[],
  selectedId: string | null,
  group: L.LayerGroup,
): void {
  for (const vehicle of vehicles) {
    const selected = vehicle.id === selectedId;
    L.marker([vehicle.lat, vehicle.lon], {
      icon: L.divIcon({ className: "", html: buildVehicleHtml(vehicle, selected) }),
      title: `${vehicle.name} (%${Math.round(vehicle.battery_soc)})`,
      zIndexOffset: selected ? 900 : 500,
    })
      .bindPopup(
        `<strong>${escapeHtml(vehicle.name)}</strong><br/>Batarya: %${vehicle.battery_soc.toFixed(1)}<br/>Hız: ${vehicle.speed_kmh.toFixed(0)} km/sa`,
      )
      .addTo(group);
  }
}

function renderRouteOverlays(
  previousWaypoints: RouteWaypoint[],
  activeWaypoints: RouteWaypoint[],
  stations: Station[],
  recommendedStationId: string | null,
  previousStationId: string | null,
  group: L.LayerGroup,
): void {
  if (previousWaypoints.length >= 2) {
    const pts: [number, number][] = previousWaypoints.map((w) => [w.lat, w.lon]);
    L.polyline(pts, {
      color: "#d97706",
      weight: 4,
      dashArray: "8 8",
      opacity: 0.9,
    })
      .bindPopup("⚠ Eski Rota (Anomali / Yeniden Planlama Öncesi)")
      .addTo(group);
  }
  if (activeWaypoints.length >= 2) {
    const pts: [number, number][] = activeWaypoints.map((w) => [w.lat, w.lon]);
    L.polyline(pts, { color: "#059669", weight: 5, opacity: 0.95 })
      .bindPopup("✓ Yeni Önerilen Rota")
      .addTo(group);
  }
  if (previousStationId && previousStationId !== recommendedStationId) {
    const prevSt = stations.find((s) => s.id === previousStationId);
    if (prevSt) {
      L.marker([prevSt.lat, prevSt.lon], {
        icon: L.divIcon({
          className: "",
          html: buildStopHighlightHtml(`⚠ Eski Durak: ${prevSt.name}`, true),
        }),
        zIndexOffset: 950,
      }).addTo(group);
    }
  }
  if (recommendedStationId) {
    const recSt = stations.find((s) => s.id === recommendedStationId);
    if (recSt) {
      L.marker([recSt.lat, recSt.lon], {
        icon: L.divIcon({
          className: "",
          html: buildStopHighlightHtml(`★ Önerilen Durak: ${recSt.name}`, false),
        }),
        zIndexOffset: 1000,
      }).addTo(group);
    }
  }
}

export default function LiveMap({
  stations,
  vehicles,
  selectedVehicleId,
  previousWaypoints = [],
  activeWaypoints = [],
  recommendedStationId = null,
  previousStationId = null,
}: LiveMapProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const [zoom, setZoom] = useState<number>(7);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { center: [40.55, 30.95], zoom: 7 });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      errorTileUrl: OFFLINE_FALLBACK_TILE,
    }).addTo(map);
    L.polyline(CORRIDOR_LINE, {
      color: "#0284c7",
      weight: 2.5,
      dashArray: "4 6",
      opacity: 0.55,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    map.on("zoomend", () => setZoom(map.getZoom()));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!layerRef.current || !mapRef.current) return;
    layerRef.current.clearLayers();
    renderRouteOverlays(
      previousWaypoints,
      activeWaypoints,
      stations,
      recommendedStationId,
      previousStationId,
      layerRef.current,
    );
    renderClusterMarkers(stations, zoom, mapRef.current, layerRef.current);
    renderVehicleMarkers(vehicles, selectedVehicleId, layerRef.current);
  }, [
    stations,
    vehicles,
    selectedVehicleId,
    zoom,
    previousWaypoints,
    activeWaypoints,
    recommendedStationId,
    previousStationId,
  ]);

  useEffect(() => {
    if (!selectedVehicleId || !mapRef.current) return;
    const target = vehicles.find((v) => v.id === selectedVehicleId);
    if (target) mapRef.current.panTo([target.lat, target.lon]);
  }, [selectedVehicleId, vehicles]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="İstanbul–Ankara şarj istasyonu ve araç canlı haritası"
      className="h-[380px] w-full rounded-xl border border-slate-300 dark:border-slate-700"
    />
  );
}
