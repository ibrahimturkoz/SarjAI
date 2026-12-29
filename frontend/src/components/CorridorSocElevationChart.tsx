import { Mountain, Zap } from "lucide-react";
import { STRATEGY_LABELS } from "../lib/labels";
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
import {
  AXIS,
  ChartFrame,
  ChartGrid,
  ChartLegend,
  ChartTable,
  type ChartState,
} from "./chart-parts";

export interface CorridorSocElevationChartProps {
  state?: ChartState;
  points: CorridorElevationPoint[];
  minSocPct: number;
  peakElevationM: number;
  strategy: RoutingStrategy;
  errorMessage?: string | null;
}

function CorridorSvgCanvas({
  proj,
  label,
}: {
  proj: CorridorChartProjection;
  label: string;
}): JSX.Element {
  const left = SVG_PAD.left;
  const right = SVG_W - SVG_PAD.right;
  return (
    <svg
      viewBox={`0 0 ${SVG_W} ${SVG_H}`}
      role="img"
      aria-label={label}
      className="h-auto w-full select-none"
    >
      <ChartGrid left={(r) => `%${r * 100}`} right={(r) => `${proj.maxElev * r} m`} />
      <path d={proj.elevArea} className="fill-slate-400/25" />
      <path
        d={proj.elevLine}
        fill="none"
        strokeWidth={1.5}
        strokeDasharray="3 3"
        className="stroke-slate-500 dark:stroke-slate-400"
      />
      <line
        x1={left}
        x2={right}
        y1={proj.safeLineY}
        y2={proj.safeLineY}
        strokeWidth={1.3}
        strokeDasharray="6 4"
        className="stroke-rose-500"
      />
      <path
        d={proj.socPath}
        fill="none"
        strokeWidth={2.5}
        strokeLinejoin="round"
        className="stroke-emerald-600 dark:stroke-emerald-400"
      />
      {proj.stops.map((st) => (
        <g key={`${st.stationName}-${st.km}`}>
          <circle cx={st.x} cy={st.yFrom} r={3.5} className="fill-amber-500" />
          <circle
            cx={st.x}
            cy={st.yTo}
            r={4.5}
            className="fill-emerald-600 dark:fill-emerald-400"
          />
          <text
            x={Math.min(right - 36, Math.max(left + 36, st.x))}
            y={st.yTo - 10}
            textAnchor="middle"
            className="fill-emerald-800 text-[12px] font-semibold dark:fill-emerald-200"
          >
            %{st.fromSoc.toFixed(0)}→%{st.toSoc.toFixed(0)}
          </text>
        </g>
      ))}
      <text x={left} y={SVG_H - 10} className={AXIS}>
        {proj.minKm.toFixed(0)} km
      </text>
      <text x={right} y={SVG_H - 10} textAnchor="end" className={AXIS}>
        {proj.maxKm.toFixed(0)} km
      </text>
    </svg>
  );
}

function toRow(pt: CorridorElevationPoint): string[] {
  const stop = pt.is_charging_stop && pt.soc_jump_from_pct != null;
  return [
    stop ? `Şarj: ${pt.station_name ?? "Durak"}` : pt.segment_name,
    `${pt.corridor_km.toFixed(0)} km`,
    `${pt.elevation_m.toFixed(0)} m`,
    stop
      ? `%${pt.soc_jump_from_pct?.toFixed(0)} → %${pt.soc_pct.toFixed(0)}`
      : `%${pt.soc_pct.toFixed(0)}`,
  ];
}

export function CorridorSocElevationChart({
  state = "ready",
  points,
  minSocPct,
  peakElevationM,
  strategy,
  errorMessage = null,
}: CorridorSocElevationChartProps): JSX.Element {
  const frame = {
    icon: Mountain,
    title: "Yol boyunca batarya ve rakım",
    messages: {
      loading: "Yol profili hesaplanıyor...",
      empty: "Yol profili için rota verisi bekleniyor.",
      error: errorMessage ?? "Yol profili yüklenemedi.",
    },
  };
  if (state !== "ready" || points.length < 2) {
    return <ChartFrame {...frame} state={state === "ready" ? "empty" : state} />;
  }
  const proj = projectCorridorGeometry(points);
  const label = formatCorridorSummaryLabel(
    proj,
    STRATEGY_LABELS[strategy],
    peakElevationM,
    minSocPct,
  );
  const count = proj.stops.length;

  return (
    <ChartFrame
      {...frame}
      state="ready"
      subtitle="Tam yolculuk planına göre"
      badge={
        <span className="pill tone-ok">
          <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          {count > 0 ? `${count} şarj durağı` : "Duraksız yolculuk"}
        </span>
      }
    >
      <p className="text-sm tabular-nums">
        En düşük batarya{" "}
        <strong className="font-semibold">%{minSocPct.toFixed(0)}</strong> · En yüksek
        rakım {peakElevationM.toFixed(0)} m
      </p>
      <CorridorSvgCanvas proj={proj} label={label} />
      <ChartLegend
        items={[
          { label: "Batarya (düz çizgi)", swatch: "border-t-[3px] border-emerald-600" },
          { label: "Rakım (gölgeli alan)", swatch: "h-2.5 rounded-sm bg-slate-400/50" },
          {
            label: "%15 alt sınır (kesikli)",
            swatch: "border-t-2 border-dashed border-rose-500",
          },
        ]}
      />
      <ChartTable
        summary={label}
        head={["Bölüm", "Konum", "Rakım", "Batarya"]}
        rows={points.map(toRow)}
      />
    </ChartFrame>
  );
}
