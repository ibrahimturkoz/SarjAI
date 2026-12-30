import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Maximize2 } from "lucide-react";
import { CORRIDOR_LINE, toRoutePath } from "../lib/corridor-path";
import type { RouteWaypoint, Station, Vehicle } from "../schemas/common";
import { stopIcon } from "./map-icons";
import { stationSpecs, syncMarkers, vehicleSpecs, type MarkerStore } from "./map-markers";

import type { MapFocus } from "../hooks/use-dashboard";

export interface LiveMapProps {
  stations: Station[];
  vehicles: Vehicle[];
  selectedVehicleId: string | null;
  previousWaypoints?: RouteWaypoint[];
  activeWaypoints?: RouteWaypoint[];
  recommendedStationId?: string | null;
  previousStationId?: string | null;
  focus?: MapFocus | null;
}

const EMPTY: RouteWaypoint[] = [];
const OFFLINE_FALLBACK_TILE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">' +
      '<rect width="256" height="256" fill="#e2e8f0"/>' +
      '<path d="M0 128h256M128 0v256" stroke="#cbd5e1" stroke-width="1"/></svg>',
  );

function fitCorridor(map: L.Map): void {
  map.fitBounds(L.latLngBounds(CORRIDOR_LINE), { padding: [30, 70] });
}

/** Odaklanılan istasyonun penceresini, işareti oluşur oluşmaz açar. */
function openPending(store: MarkerStore, pending: { current: string | null }): void {
  const entry = pending.current ? store.get(pending.current) : undefined;
  if (!entry) return;
  pending.current = null;
  entry.marker.openPopup();
}

function createMap(el: HTMLDivElement): L.Map {
  const map = L.map(el, { zoomSnap: 0.25, zoomControl: false, scrollWheelZoom: false });
  L.control.zoom({ zoomInTitle: "Yakınlaştır", zoomOutTitle: "Uzaklaştır" }).addTo(map);
  map.attributionControl.setPrefix(false);
  fitCorridor(map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap",
    errorTileUrl: OFFLINE_FALLBACK_TILE,
  }).addTo(map);
  L.polyline(CORRIDOR_LINE, {
    color: "#0284c7",
    weight: 2.5,
    dashArray: "4 6",
    opacity: 0.55,
    interactive: false,
  }).addTo(map);
  return map;
}

function drawRoute(
  group: L.LayerGroup,
  points: RouteWaypoint[],
  previous: boolean,
): void {
  if (points.length < 2) return;
  const path = toRoutePath(points);
  L.polyline(path, {
    color: previous ? "#d97706" : "#059669",
    weight: previous ? 4 : 5,
    dashArray: previous ? "8 8" : undefined,
  })
    .bindPopup(previous ? "⚠ Önceki rota" : "✓ Önerilen rota")
    .addTo(group);
}

function drawStop(
  map: L.Map,
  group: L.LayerGroup,
  st: Station | undefined,
  previous: boolean,
): void {
  if (!st) return;
  const at: L.LatLngTuple = [st.lat, st.lon];
  const label = previous ? `⚠ Önceki: ${st.name}` : `★ ${st.name}`;
  L.marker(at, {
    icon: stopIcon(map, at, label, previous),
    title: previous ? `Önceki durak: ${st.name}` : `Önerilen durak: ${st.name}`,
    zIndexOffset: previous ? 950 : 1000,
  }).addTo(group);
}

export default function LiveMap({
  stations,
  vehicles,
  selectedVehicleId,
  previousWaypoints = EMPTY,
  activeWaypoints = EMPTY,
  recommendedStationId = null,
  previousStationId = null,
  focus = null,
}: LiveMapProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const routeRef = useRef<L.LayerGroup | null>(null);
  const markerRef = useRef<L.LayerGroup | null>(null);
  const storeRef = useRef<MarkerStore>(new Map());
  const pendingRef = useRef<string | null>(null);
  const [zoom, setZoom] = useState<number>(7);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const map = createMap(el);
    const store = storeRef.current;
    routeRef.current = L.layerGroup().addTo(map);
    markerRef.current = L.layerGroup().addTo(map);
    map.on("zoomend", () => setZoom(map.getZoom()));
    setZoom(map.getZoom());
    mapRef.current = map;
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            if (el.clientWidth > 0) map.invalidateSize();
          });
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      map.remove();
      store.clear();
      mapRef.current = null;
    };
  }, []);

  const recStop = stations.find((s) => s.id === recommendedStationId);
  const prevStop =
    previousStationId !== recommendedStationId
      ? stations.find((s) => s.id === previousStationId)
      : undefined;
  const stopsRef = useRef({ recStop, prevStop });
  stopsRef.current = { recStop, prevStop };
  const stopKey = `${recStop?.name}:${recStop?.lat}|${prevStop?.name}:${prevStop?.lat}`;

  useEffect(() => {
    const map = mapRef.current;
    const group = routeRef.current;
    if (!map || !group) return;
    group.clearLayers();
    drawRoute(group, activeWaypoints, false);
    drawRoute(group, previousWaypoints, true);
    drawStop(map, group, stopsRef.current.prevStop, true);
    drawStop(map, group, stopsRef.current.recStop, false);
  }, [previousWaypoints, activeWaypoints, stopKey, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !markerRef.current) return;
    syncMarkers(
      storeRef.current,
      [
        ...stationSpecs(stations, zoom, map),
        ...vehicleSpecs(vehicles, selectedVehicleId, zoom),
      ],
      markerRef.current,
    );
    openPending(storeRef.current, pendingRef);
  }, [stations, vehicles, selectedVehicleId, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focus) return;
    map.invalidateSize();
    map.closePopup();
    map.setView([focus.lat, focus.lon], 11, { animate: false });
    pendingRef.current = focus.stationId ? `s:${focus.stationId}` : null;
    openPending(storeRef.current, pendingRef);
  }, [focus]);

  return (
    <div className="relative h-full min-h-[360px] w-full">
      <div
        ref={containerRef}
        role="region"
        aria-label="İstanbul–Ankara şarj istasyonu ve araç canlı haritası"
        className="live-map absolute inset-0"
      />
      <button
        type="button"
        onClick={() => {
          if (mapRef.current) fitCorridor(mapRef.current);
        }}
        className="btn absolute right-3 top-3 z-10 shadow-md"
      >
        <Maximize2 className="h-4 w-4" aria-hidden="true" />
        <span>Tüm güzergâh</span>
      </button>
    </div>
  );
}
