import { BatteryCharging, TrendingDown } from "lucide-react";
import type { ChargingEstimate } from "../schemas/common";
import {
  SVG_H,
  SVG_PAD,
  SVG_W,
  projectCcCvGeometry,
  type CcCvChartProjection,
} from "../lib/telemetry-svg-math";
import {
  AXIS,
  ChartFrame,
  ChartGrid,
  ChartLegend,
  ChartTable,
  type ChartState,
} from "./chart-parts";

export interface CcCvChargingChartProps {
  state?: ChartState;
  charging: ChargingEstimate | null;
  currentSocPct: number;
  targetSocPct: number;
  connectorPowerKw: number;
  powerAtKneeKw?: number;
  minutesToKnee?: number;
  errorMessage?: string | null;
  stationName?: string;
}

function CcCvSvgCanvas({
  proj,
  kneeKw,
  label,
}: {
  proj: CcCvChartProjection;
  kneeKw: number;
  label: string;
}): JSX.Element {
  const showKnee = proj.minSoc < 80 && proj.maxSoc >= 80;
  const right = SVG_W - SVG_PAD.right;
  return (
    <svg
      viewBox={`0 0 ${SVG_W} ${SVG_H}`}
      role="img"
      aria-label={label}
      className="h-auto w-full select-none"
    >
      <ChartGrid
        left={(r) => `${Math.round(proj.maxKw * r)} kW`}
        right={(r) => `${proj.maxMin * r} dk`}
      />
      <path d={proj.powerArea} className="fill-sky-500/15" />
      <path
        d={proj.powerPath}
        fill="none"
        strokeWidth={2.5}
        strokeLinejoin="round"
        className="stroke-sky-600 dark:stroke-sky-400"
      />
      <path
        d={proj.timePath}
        fill="none"
        strokeWidth={2}
        strokeDasharray="6 4"
        className="stroke-amber-600 dark:stroke-amber-400"
      />
      {showKnee && (
        <g>
          <line
            x1={proj.kneeX}
            x2={proj.kneeX}
            y1={SVG_PAD.top}
            y2={SVG_H - SVG_PAD.bottom}
            strokeDasharray="4 3"
            className="stroke-rose-600 dark:stroke-rose-400"
          />
          <circle
            cx={proj.kneeX}
            cy={proj.kneePowerY}
            r={4.5}
            className="fill-rose-600 dark:fill-rose-400"
          />
          <text
            x={Math.min(right - 50, Math.max(SVG_PAD.left + 50, proj.kneeX))}
            y={SVG_PAD.top - 10}
            textAnchor="middle"
            className="fill-rose-700 text-[12px] font-semibold dark:fill-rose-300"
          >
            %80 · {kneeKw.toFixed(0)} kW
          </text>
        </g>
      )}
      <text x={SVG_PAD.left} y={SVG_H - 10} className={AXIS}>
        %{proj.minSoc.toFixed(0)}
      </text>
      <text x={right} y={SVG_H - 10} textAnchor="end" className={AXIS}>
        %{proj.maxSoc.toFixed(0)}
      </text>
    </svg>
  );
}

function describe(
  c: ChargingEstimate,
  from: number,
  to: number,
  kneeKw: number,
  kneeMin: number,
): string {
  const knee =
    from < 80 && to >= 80
      ? ` %80 yavaşlama noktasında ${kneeKw.toFixed(0)} kW (${kneeMin.toFixed(1)} dk).`
      : "";
  return `Şarj eğrisi: %${from.toFixed(0)} seviyesinden %${to.toFixed(0)} seviyesine ${c.charging_minutes.toFixed(1)} dakika, en yüksek güç ${c.peak_power_kw.toFixed(0)} kW.${knee}`;
}

export function CcCvChargingChart(props: CcCvChargingChartProps): JSX.Element {
  const { charging: c, currentSocPct: from, targetSocPct: to, connectorPowerKw } = props;
  const state = props.state ?? "ready";
  const frame = {
    icon: BatteryCharging,
    title: "Şarj eğrisi",
    messages: {
      loading: "Şarj eğrisi hesaplanıyor...",
      empty: "Şarj eğrisini görmek için bir araç seçin.",
      error: props.errorMessage ?? "Şarj eğrisi yüklenemedi.",
    },
  };
  if (state !== "ready" || !c || c.curve_points.length < 2) {
    return <ChartFrame {...frame} state={state === "ready" ? "empty" : state} />;
  }
  const proj = projectCcCvGeometry(c.curve_points);
  const kneeKw = props.powerAtKneeKw ?? c.average_power_kw;
  const kneeMin =
    props.minutesToKnee ?? Math.max(0, c.charging_minutes - c.taper_minutes_above_80);
  const label = describe(c, from, to, kneeKw, kneeMin);
  const source = props.stationName
    ? `Önerilen durak: ${props.stationName}`
    : "Örnek şarj";

  return (
    <ChartFrame
      {...frame}
      state="ready"
      subtitle={`${source} · ${connectorPowerKw.toFixed(0)} kW soket`}
      badge={
        c.taper_minutes_above_80 > 0 && (
          <span className="pill tone-bad">
            <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
            %80 sonrası {c.taper_minutes_above_80.toFixed(1)} dk
          </span>
        )
      }
    >
      <p className="text-sm tabular-nums">
        <strong className="font-semibold">
          %{from.toFixed(0)} → %{to.toFixed(0)}
        </strong>{" "}
        · {c.charging_minutes.toFixed(1)} dk · {c.estimated_cost_tl.toFixed(0)} TL ·{" "}
        {c.energy_added_kwh.toFixed(1)} kWh
      </p>
      <CcCvSvgCanvas proj={proj} kneeKw={kneeKw} label={label} />
      <ChartLegend
        items={[
          { label: "Şarj gücü (düz çizgi)", swatch: "border-t-[3px] border-sky-600" },
          {
            label: "Geçen süre (kesikli)",
            swatch: "border-t-2 border-dashed border-amber-600",
          },
        ]}
      />
      <ChartTable
        summary={label}
        head={["Batarya", "Güç", "Geçen süre"]}
        rows={proj.milestones.map((p) => [
          `%${p.soc_pct.toFixed(0)}`,
          `${p.power_kw.toFixed(0)} kW`,
          `${p.elapsed_minutes.toFixed(1)} dk`,
        ])}
      />
    </ChartFrame>
  );
}
