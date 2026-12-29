import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { clusterStations } from "../lib/clustering";
import { CORRIDOR_LINE, toRoutePath } from "../lib/corridor-path";
import type { RouteWaypoint, Station, Vehicle } from "../lib/schemas";
import {
  STATUS_VISUAL,
  clusterIcon,
  clusterText,
  escapeHtml,
  stopIcon,
  vehicleIcon,
} from "./map-icons";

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

function renderClusterMarkers(
  stations: Station[],
  zoom: number,
  map: L.Map,
  group: L.LayerGroup,
): void {
  for (const cluster of clusterStations(stations, zoom)) {
    const single = cluster.stations.length === 1 ? cluster.stations[0] : null;
    const marker = L.marker([cluster.lat, cluster.lon], {
      icon: clusterIcon(cluster, zoom),
      title: single
        ? `${single.name} · ${clusterText(cluster)}`
        : `${cluster.stations.length} istasyon kümesi · ${clusterText(cluster)}`,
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
  zoom: number,
  group: L.LayerGroup,
): void {
  for (const vehicle of vehicles) {
    const selected = vehicle.id === selectedId;
    L.marker([vehicle.lat, vehicle.lon], {
      icon: vehicleIcon(vehicle, selected, zoom),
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
  map: L.Map,
  group: L.LayerGroup,
): void {
  if (previousWaypoints.length >= 2) {
    L.polyline(toRoutePath(previousWaypoints), {
      color: "#d97706",
      weight: 4,
      dashArray: "8 8",
      opacity: 0.9,
    })
      .bindPopup("⚠ Eski Rota (Anomali / Yeniden Planlama Öncesi)")
      .addTo(group);
  }
  if (activeWaypoints.length >= 2) {
    L.polyline(toRoutePath(activeWaypoints), {
      color: "#059669",
      weight: 5,
      opacity: 0.95,
    })
      .bindPopup("✓ Yeni Önerilen Rota")
      .addTo(group);
  }
  if (previousStationId && previousStationId !== recommendedStationId) {
    const prevSt = stations.find((s) => s.id === previousStationId);
    if (prevSt) {
      L.marker([prevSt.lat, prevSt.lon], {
        icon: stopIcon(
          map,
          [prevSt.lat, prevSt.lon],
          `⚠ Eski Durak: ${prevSt.name}`,
          true,
        ),
        zIndexOffset: 950,
      }).addTo(group);
    }
  }
  if (recommendedStationId) {
    const recSt = stations.find((s) => s.id === recommendedStationId);
    if (recSt) {
      L.marker([recSt.lat, recSt.lon], {
        icon: stopIcon(
          map,
          [recSt.lat, recSt.lon],
          `★ Önerilen Durak: ${recSt.name}`,
          false,
        ),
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
  const focusedRef = useRef<string | null>(null);
  const [zoom, setZoom] = useState<number>(7);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomSnap: 0.25 });
    map.fitBounds(L.latLngBounds(CORRIDOR_LINE), { padding: [30, 70] });
    setZoom(map.getZoom());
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
      mapRef.current,
      layerRef.current,
    );
    renderClusterMarkers(stations, zoom, mapRef.current, layerRef.current);
    renderVehicleMarkers(vehicles, selectedVehicleId, zoom, layerRef.current);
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
    if (focusedRef.current === selectedVehicleId) return;
    focusedRef.current = selectedVehicleId;
    const map = mapRef.current;
    const target = vehicles.find((v) => v.id === selectedVehicleId);
    if (map && target && !map.getBounds().pad(-0.1).contains([target.lat, target.lon])) {
      map.panTo([target.lat, target.lon]);
    }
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
