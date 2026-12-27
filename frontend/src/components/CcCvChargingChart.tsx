import { AlertCircle, BatteryCharging, Clock, Loader2, Zap } from "lucide-react";
import type { ChargingCurvePoint, ChargingEstimate } from "../lib/schemas";
import {
  SVG_H,
  SVG_PAD,
  SVG_W,
  projectCcCvGeometry,
  type CcCvChartProjection,
} from "../lib/telemetry-svg-math";

export interface CcCvChargingChartProps {
  state?: "loading" | "empty" | "error" | "ready";
  charging: ChargingEstimate | null;
  currentSocPct: number;
  targetSocPct: number;
  connectorPowerKw: number;
  powerAtKneeKw?: number;
  minutesToKnee?: number;
  errorMessage?: string | null;
}

function CcCvStateNotice({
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
        <span>CC-CV şarj eğrisi hesaplanıyor...</span>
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
        <span>{errorMessage ?? "CC-CV şarj eğrisi yüklenemedi."}</span>
      </div>
    );
  }
  return (
    <p className="py-6 text-sm text-muted">CC-CV grafik verisi için aktif araç seçin.</p>
  );
}

function CcCvSvgCanvas({
  proj,
  kneeKw,
  summaryLabel,
}: {
  proj: CcCvChartProjection;
  kneeKw: number;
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
      <title>CC-CV DC Şarj Güç (kW) ve Süre (dk) Eğrisi</title>
      <desc>{summaryLabel}</desc>
      <path
        d={`M ${pl},${pt} V ${baseY} H ${rightX} V ${pt}`}
        fill="none"
        className="stroke-slate-300 dark:stroke-slate-700"
      />
      <path d={proj.powerArea} className="fill-sky-500/15 dark:fill-sky-400/15" />
      <path
        d={proj.powerPath}
        fill="none"
        strokeWidth={2.6}
        className="stroke-sky-600 dark:stroke-sky-400"
      />
      <path
        d={proj.timePath}
        fill="none"
        strokeWidth={2.2}
        strokeDasharray="6 4"
        className="stroke-amber-600 dark:stroke-amber-400"
      />
      <line
        x1={proj.kneeX}
        y1={pt}
        x2={proj.kneeX}
        y2={baseY}
        strokeWidth={1.8}
        strokeDasharray="4 3"
        className="stroke-rose-600 dark:stroke-rose-400"
      />
      <circle
        cx={proj.kneeX}
        cy={proj.kneePowerY}
        r={5}
        className="fill-rose-600 dark:fill-rose-400"
      />
      <text
        x={Math.min(rightX - 95, proj.kneeX - 42)}
        y={pt - 8}
        className="fill-rose-700 text-[11px] font-bold dark:fill-rose-300"
      >
        ⚡ %80 Tapering ({kneeKw.toFixed(0)} kW)
      </text>
      <text
        x={pl - 6}
        y={pt + 8}
        textAnchor="end"
        className="fill-sky-700 text-[10px] font-semibold dark:fill-sky-300"
      >
        {proj.maxKw} kW
      </text>
      <text
        x={rightX + 6}
        y={pt + 8}
        className="fill-amber-700 text-[10px] font-semibold dark:fill-amber-300"
      >
        {proj.maxMin} dk
      </text>
      <text
        x={pl}
        y={SVG_H - 12}
        className="fill-slate-600 text-[10px] font-medium dark:fill-slate-300"
      >
        %{proj.minSoc.toFixed(0)} SoC
      </text>
      <text
        x={proj.kneeX}
        y={SVG_H - 12}
        textAnchor="middle"
        className="fill-rose-700 text-[10px] font-bold dark:fill-rose-300"
      >
        %80 Kırılma
      </text>
      <text
        x={rightX}
        y={SVG_H - 12}
        textAnchor="end"
        className="fill-slate-600 text-[10px] font-medium dark:fill-slate-300"
      >
        %{proj.maxSoc.toFixed(0)} SoC
      </text>
    </svg>
  );
}

function CcCvSummaryDetails({
  milestones,
  summaryLabel,
}: {
  milestones: ChargingCurvePoint[];
  summaryLabel: string;
}): JSX.Element {
  return (
    <details className="rounded-lg border border-slate-200 bg-surface px-3 py-2 text-xs dark:border-slate-800">
      <summary className="cursor-pointer font-semibold">
        Ekran okuyucu ve CC-CV kırılma noktası tablo özeti
      </summary>
      <p className="mt-1.5 text-muted">{summaryLabel}</p>
      <table className="mt-2 w-full text-left">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-700">
            <th className="py-1">Batarya (%SoC)</th>
            <th className="py-1">Güç (kW)</th>
            <th className="py-1">Geçen Süre (dk)</th>
          </tr>
        </thead>
        <tbody>
          {milestones.map((pt) => (
            <tr
              key={pt.soc_pct}
              className="border-b border-slate-100 dark:border-slate-800"
            >
              <td className="py-1 font-medium">
                %{pt.soc_pct.toFixed(0)}{" "}
                {Math.abs(pt.soc_pct - 80) <= 1 ? "(Tapering)" : ""}
              </td>
              <td className="py-1">{pt.power_kw.toFixed(1)} kW</td>
              <td className="py-1">{pt.elapsed_minutes.toFixed(1)} dk</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export function CcCvChargingChart({
  state = "ready",
  charging,
  currentSocPct,
  targetSocPct,
  connectorPowerKw,
  powerAtKneeKw,
  minutesToKnee,
  errorMessage = null,
}: CcCvChargingChartProps): JSX.Element {
  const effectiveState =
    state === "ready" && (!charging || charging.curve_points.length < 2)
      ? "empty"
      : state;
  if (effectiveState !== "ready" || !charging) {
    return (
      <article className="rounded-xl border border-slate-200 bg-panel p-4 dark:border-slate-800">
        <h3 className="text-sm font-bold">CC-CV DC Şarj Güç ve Süre Eğrisi</h3>
        <CcCvStateNotice
          state={effectiveState === "ready" ? "empty" : effectiveState}
          errorMessage={errorMessage}
        />
      </article>
    );
  }

  const proj = projectCcCvGeometry(charging.curve_points);
  const kneeKw = powerAtKneeKw ?? charging.average_power_kw;
  const kneeMin =
    minutesToKnee ??
    Math.max(0, charging.charging_minutes - charging.taper_minutes_above_80);
  const endKw = charging.curve_points[charging.curve_points.length - 1].power_kw;
  const summaryLabel = `CC-CV şarj eğrisi: mevcut batarya %${currentSocPct.toFixed(0)}, tepe güç ${charging.peak_power_kw.toFixed(0)} kW, %80 tapering kırılma noktasında ${kneeKw.toFixed(0)} kW (${kneeMin.toFixed(1)} dk), %${targetSocPct.toFixed(0)} hedefinde ${endKw.toFixed(0)} kW ve toplam ${charging.charging_minutes.toFixed(1)} dakika (%80 üstü yavaşlama ${charging.taper_minutes_above_80.toFixed(1)} dk).`;

  return (
    <article
      aria-label="CC-CV şarj eğrisi kartı"
      className="space-y-3 rounded-xl border border-slate-200 bg-panel p-4 dark:border-slate-800"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-bold">
            <BatteryCharging className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>CC-CV Şarj Güç ve Süre Eğrisi (%SoC vs kW &amp; dk)</span>
          </h3>
          <p className="text-xs text-muted">
            Soket Tavanı {connectorPowerKw.toFixed(0)} kW · Tepe{" "}
            {charging.peak_power_kw.toFixed(0)} kW · Önerilen Çıkış %
            {charging.recommended_exit_soc.toFixed(0)}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-900 dark:text-rose-200">
          <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          <span>%80 Tapering: +{charging.taper_minutes_above_80.toFixed(1)} dk</span>
        </span>
      </div>
      <CcCvSvgCanvas proj={proj} kneeKw={kneeKw} summaryLabel={summaryLabel} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 font-semibold">
          <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Düz Çizgi: Şarj Gücü (kW)</span>
          </span>
          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kesikli Çizgi: Süre ({charging.charging_minutes.toFixed(1)} dk)</span>
          </span>
        </div>
        <span className="text-muted">
          Tahmini Maliyet: ₺{charging.estimated_cost_tl.toFixed(0)}
        </span>
      </div>
      <CcCvSummaryDetails milestones={proj.milestones} summaryLabel={summaryLabel} />
    </article>
  );
}
