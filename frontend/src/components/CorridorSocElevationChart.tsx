import { AlertCircle, Battery, Loader2, Mountain, Zap } from "lucide-react";
import type { RoutingStrategy } from "../lib/schemas";
import type { CorridorElevationPoint } from "../lib/telemetry-schemas";
import {
  SVG_H,
  SVG_PAD,
  SVG_W,
  formatCorridorSummaryLabel,
  projectCorridorGeometry,
  type CorridorChartProjection,
} from "../lib/telemetry-svg-math";

export interface CorridorSocElevationChartProps {
  state?: "loading" | "empty" | "error" | "ready";
  points: CorridorElevationPoint[];
  minSocPct: number;
  peakElevationM: number;
  strategy: RoutingStrategy;
  errorMessage?: string | null;
}

function CorridorStateNotice({
  state,
  errorMessage,
}: {
  state: "loading" | "empty" | "error";
  errorMessage?: string | null;
}): JSX.Element {
  if (state === "loading") {
    return (
      <div aria-live="polite" className="flex items-center gap-2 py-8 text-sm text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
        <span>Koridor batarya ve rakım profili hesaplanıyor...</span>
      </div>
    );
  }
  if (state === "error") {
    return (
      <div
        role="alert"
        className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-900 dark:text-rose-200"
      >
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{errorMessage ?? "Koridor profili yüklenemedi."}</span>
      </div>
    );
  }
  return (
    <p className="py-6 text-sm text-muted">
      Koridor profili için rota verisi bekleniyor.
    </p>
  );
}

function CorridorSvgCanvas({
  proj,
  peakElevationM,
  summaryLabel,
}: {
  proj: CorridorChartProjection;
  peakElevationM: number;
  summaryLabel: string;
}): JSX.Element {
  const { left: pl, right: pr, top: pt, bottom: pb } = SVG_PAD;
  const baseY = SVG_H - pb;
  const rightX = SVG_W - pr;
  return (
    <svg
      viewBox={`0 0 ${SVG_W} ${SVG_H}`}
      role="img"
      aria-label={summaryLabel}
      className="h-auto w-full overflow-visible select-none"
    >
      <title>İstanbul–Ankara Koridoru Batarya SoC (%) ve Rakım (m) Grafiği</title>
      <desc>{summaryLabel}</desc>
      <path
        d={`M ${pl},${pt} V ${baseY} H ${rightX} V ${pt}`}
        fill="none"
        className="stroke-slate-300 dark:stroke-slate-700"
      />
      <path d={proj.elevArea} className="fill-slate-400/20 dark:fill-slate-500/20" />
      <path
        d={proj.elevLine}
        fill="none"
        strokeWidth={1.6}
        strokeDasharray="3 3"
        className="stroke-slate-500 dark:stroke-slate-400"
      />
      <line
        x1={pl}
        y1={proj.safeLineY}
        x2={rightX}
        y2={proj.safeLineY}
        strokeWidth={1.3}
        strokeDasharray="4 4"
        className="stroke-rose-500/80"
      />
      <path
        d={proj.socPath}
        fill="none"
        strokeWidth={2.7}
        className="stroke-emerald-600 dark:stroke-emerald-400"
      />
      {proj.stops.map((st) => (
        <g key={`${st.stationName}-${st.km}`}>
          <circle cx={st.x} cy={st.yFrom} r={3.8} className="fill-amber-500" />
          <circle
            cx={st.x}
            cy={st.yTo}
            r={4.8}
            className="fill-emerald-600 dark:fill-emerald-400"
          />
          <text
            x={Math.min(rightX - 75, Math.max(pl + 4, st.x - 28))}
            y={Math.max(pt + 10, st.yTo - 7)}
            className="fill-emerald-800 text-[10px] font-bold dark:fill-emerald-200"
          >
            ⚡ %{st.fromSoc.toFixed(0)}→%{st.toSoc.toFixed(0)}
          </text>
        </g>
      ))}
      <text
        x={Math.min(rightX - 80, Math.max(pl + 8, proj.peakX - 35))}
        y={Math.max(pt - 6, proj.peakY - 6)}
        className="fill-slate-700 text-[10px] font-semibold dark:fill-slate-300"
      >
        ▲ {peakElevationM.toFixed(0)} m
      </text>
      <text
        x={pl - 6}
        y={pt + 8}
        textAnchor="end"
        className="fill-emerald-700 text-[10px] font-semibold dark:fill-emerald-300"
      >
        %100
      </text>
      <text
        x={pl - 6}
        y={proj.safeLineY + 3}
        textAnchor="end"
        className="fill-rose-600 text-[10px] font-semibold"
      >
        %15
      </text>
      <text
        x={rightX + 6}
        y={pt + 8}
        textAnchor="end"
        className="fill-slate-600 text-[10px] font-semibold dark:fill-slate-300"
      >
        {proj.maxElev} m
      </text>
      <text
        x={pl}
        y={SVG_H - 12}
        className="fill-slate-600 text-[10px] font-medium dark:fill-slate-300"
      >
        {proj.minKm.toFixed(0)} km
      </text>
      <text
        x={rightX}
        y={SVG_H - 12}
        textAnchor="end"
        className="fill-slate-600 text-[10px] font-medium dark:fill-slate-300"
      >
        {proj.maxKm.toFixed(0)} km
      </text>
    </svg>
  );
}

function CorridorSummaryDetails({
  points,
  summaryLabel,
}: {
  points: CorridorElevationPoint[];
  summaryLabel: string;
}): JSX.Element {
  return (
    <details className="rounded-lg border border-slate-200 bg-surface px-3 py-2 text-xs dark:border-slate-800">
      <summary className="cursor-pointer font-semibold">
        Koridor SoC, rakım ve şarj sıçramaları tablo özeti
      </summary>
      <p className="mt-1.5 text-muted">{summaryLabel}</p>
      <table className="mt-2 w-full text-left">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-700">
            <th className="py-1">Segment / Durak</th>
            <th className="py-1">Konum</th>
            <th className="py-1">Rakım / Eğim</th>
            <th className="py-1">Batarya (%SoC)</th>
          </tr>
        </thead>
        <tbody>
          {points.slice(0, 10).map((pt, idx) => (
            <tr
              key={`${pt.corridor_km}-${idx}`}
              className="border-b border-slate-100 dark:border-slate-800"
            >
              <td className="py-1 font-medium">
                {pt.is_charging_stop
                  ? `⚡ ${pt.station_name ?? "Şarj Durağı"}`
                  : pt.segment_name}
              </td>
              <td className="py-1">{pt.corridor_km.toFixed(0)} km</td>
              <td className="py-1">
                {pt.elevation_m.toFixed(0)} m (%{pt.slope_pct.toFixed(1)})
              </td>
              <td className="py-1">
                {pt.is_charging_stop &&
                pt.soc_jump_from_pct !== null &&
                pt.soc_jump_from_pct !== undefined
                  ? `%${pt.soc_jump_from_pct.toFixed(0)} → %${pt.soc_pct.toFixed(0)}`
                  : `%${pt.soc_pct.toFixed(0)}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export function CorridorSocElevationChart({
  state = "ready",
  points,
  minSocPct,
  peakElevationM,
  strategy,
  errorMessage = null,
}: CorridorSocElevationChartProps): JSX.Element {
  const effectiveState = state === "ready" && points.length < 2 ? "empty" : state;
  if (effectiveState !== "ready") {
    return (
      <article className="rounded-xl border border-slate-200 bg-panel p-4 dark:border-slate-800">
        <h3 className="text-sm font-bold">
          Koridor Batarya SoC &amp; Rakım/Eğim Profili
        </h3>
        <CorridorStateNotice state={effectiveState} errorMessage={errorMessage} />
      </article>
    );
  }

  const proj = projectCorridorGeometry(points);
  const summaryLabel = formatCorridorSummaryLabel(
    proj,
    strategy,
    peakElevationM,
    minSocPct,
  );

  return (
    <article
      aria-label="Koridor batarya SoC ve rakım profili kartı"
      className="space-y-3 rounded-xl border border-slate-200 bg-panel p-4 dark:border-slate-800"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-bold">
            <Mountain className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>Koridor Batarya SoC &amp; Rakım/Eğim Profili</span>
          </h3>
          <p className="text-xs text-muted">
            Zirve Rakım {peakElevationM.toFixed(0)} m · Min Batarya %
            {minSocPct.toFixed(0)} · {proj.stops.length} Şarj Durağı
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
          <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {proj.stops.length > 0
              ? `${proj.stops.length} Şarj Sıçraması`
              : "Duraksız Geçiş"}
          </span>
        </span>
      </div>
      <CorridorSvgCanvas
        proj={proj}
        peakElevationM={peakElevationM}
        summaryLabel={summaryLabel}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 font-semibold">
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
            <Battery className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Düz Çizgi: Batarya %SoC (Sıçramalı)</span>
          </span>
          <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
            <Mountain className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Gölgeli Alan: Rakım / Eğim (m)</span>
          </span>
        </div>
        <span className="text-rose-700 dark:text-rose-300">
          Kesikli Eşik: %15 Güvenli Alt Sınır
        </span>
      </div>
      <CorridorSummaryDetails points={points} summaryLabel={summaryLabel} />
    </article>
  );
}
