import L from "leaflet";
import type { StationCluster } from "../lib/clustering";
import type { OperationalStatus, Vehicle } from "../schemas/common";

export const COMPACT_ZOOM = 9;

export const STATUS_VISUAL: Record<
  OperationalStatus,
  { bg: string; glyph: string; label: string }
> = {
  available: { bg: "#047857", glyph: "✓", label: "Müsait" },
  occupied: { bg: "#b45309", glyph: "⏳", label: "Dolu" },
  faulted: { bg: "#be123c", glyph: "!", label: "Arızalı" },
};

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function pill(text: string, bg: string, extra: string): string {
  return `<span style="display:inline-flex;align-items:center;justify-content:center;background:${bg};color:#fff;font-size:11px;line-height:14px;font-weight:700;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,0.4);${extra}">${escapeHtml(text)}</span>`;
}

function zeroSizeIcon(html: string): L.DivIcon {
  return L.divIcon({
    className: "",
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -10],
  });
}

/** Rozeti doğrudan koordinatın merkezine koyar. */
function centeredIcon(badge: string): L.DivIcon {
  return zeroSizeIcon(
    `<span style="position:absolute;left:0;top:0;transform:translate(-50%,-50%);display:flex">${badge}</span>`,
  );
}

/** Koordinatın tam üstüne nokta koyar, etiketi noktanın yanına yerleştirir. */
function anchoredIcon(label: string, color: string, gap: number, shift = -50): L.DivIcon {
  const side = gap < 0 ? `top:${-gap}px` : `bottom:${gap}px`;
  const dot = `<span style="position:absolute;left:-6px;top:-6px;width:12px;height:12px;box-sizing:border-box;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,0.5)"></span>`;
  return zeroSizeIcon(
    `${dot}<span style="position:absolute;left:0;${side};transform:translateX(${shift}%);display:flex">${label}</span>`,
  );
}

export function clusterText(cluster: StationCluster): string {
  const vis = STATUS_VISUAL[cluster.dominantStatus];
  const count = cluster.stations.length;
  return count > 1
    ? `${vis.glyph} ${count} İstasyon (${vis.label})`
    : `${vis.glyph} ${vis.label}`;
}

export function clusterIcon(cluster: StationCluster, zoom: number): L.DivIcon {
  const { bg, glyph } = STATUS_VISUAL[cluster.dominantStatus];
  const style = "border-radius:9999px;border:1.5px solid #fff;";
  if (zoom < COMPACT_ZOOM) {
    const count = cluster.stations.length;
    const text = count > 1 ? `${glyph}${count}` : glyph;
    return centeredIcon(pill(text, bg, `${style}padding:2px 5px`));
  }
  return anchoredIcon(pill(clusterText(cluster), bg, `${style}padding:3px 8px`), bg, 8);
}

export function vehicleIcon(
  vehicle: Vehicle,
  selected: boolean,
  zoom: number,
): L.DivIcon {
  const bg = vehicle.battery_soc < 20 ? "#991b1b" : "#0369a1";
  const ring = selected ? "2.5px solid #facc15" : "1.5px solid #fff";
  const style = `border-radius:8px;border:${ring};`;
  const soc = `%${Math.round(vehicle.battery_soc)}`;
  const full = pill(`⚡ ${vehicle.name} · ${soc}`, bg, `${style}padding:3px 8px`);
  if (zoom >= COMPACT_ZOOM) return anchoredIcon(full, bg, -8);
  if (selected) return anchoredIcon(full, bg, -14);
  return anchoredIcon(pill(`⚡${soc}`, bg, `${style}padding:2px 5px`), bg, -14);
}

/** Uzun durak etiketini harita kenarından taşmayacak şekilde kaydırır. */
export function stopIcon(
  map: L.Map,
  at: L.LatLngExpression,
  text: string,
  previous: boolean,
): L.DivIcon {
  const bg = previous ? "#b45309" : "#065f46";
  const border = previous ? "2px dashed #fde68a" : "2.5px solid #a7f3d0";
  const label = pill(text, bg, `border-radius:9999px;border:${border};padding:4px 10px`);
  const ratio = map.latLngToContainerPoint(at).x / Math.max(1, map.getSize().x);
  const shift = ratio < 0.25 ? -8 : ratio > 0.75 ? -92 : -50;
  return anchoredIcon(label, bg, previous ? 50 : 18, shift);
}
