import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { SVG_H, SVG_PAD, SVG_W } from "../lib/telemetry-svg-math";
import { EmptyNotice, ErrorNotice, LoadingNotice } from "./ui";

export type ChartState = "loading" | "empty" | "error" | "ready";
export const AXIS = "fill-slate-600 text-[12px] dark:fill-slate-300";

export function ChartFrame({
  icon: Icon,
  title,
  subtitle,
  badge,
  state,
  messages,
  children,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  state: ChartState;
  messages: { loading: string; empty: string; error: string };
  children?: ReactNode;
}): JSX.Element {
  return (
    <article aria-label={title} className="card space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="icon-tile">
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div>
            <h3 className="card-title">{title}</h3>
            {state === "ready" && subtitle && <p className="card-subtitle">{subtitle}</p>}
          </div>
        </div>
        {state === "ready" && badge}
      </div>
      {state === "loading" && <LoadingNotice text={messages.loading} />}
      {state === "error" && <ErrorNotice text={messages.error} />}
      {state === "empty" && <EmptyNotice text={messages.empty} />}
      {state === "ready" && children}
    </article>
  );
}

export function ChartGrid({
  left,
  right,
}: {
  left: (ratio: number) => string;
  right: (ratio: number) => string;
}): JSX.Element {
  const x1 = SVG_PAD.left;
  const x2 = SVG_W - SVG_PAD.right;
  const h = SVG_H - SVG_PAD.top - SVG_PAD.bottom;
  return (
    <g>
      {[0, 0.5, 1].map((r) => {
        const y = SVG_PAD.top + h * (1 - r);
        return (
          <g key={r}>
            <line
              x1={x1}
              x2={x2}
              y1={y}
              y2={y}
              className="stroke-slate-200 dark:stroke-slate-700"
            />
            <text x={x1 - 8} y={y + 4} textAnchor="end" className={AXIS}>
              {left(r)}
            </text>
            <text x={x2 + 8} y={y + 4} className={AXIS}>
              {right(r)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export function ChartLegend({
  items,
}: {
  items: { label: string; swatch: string }[];
}): JSX.Element {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted">
      {items.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-2">
          <span aria-hidden="true" className={`w-5 ${item.swatch}`} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

export function ChartTable({
  summary,
  head,
  rows,
}: {
  summary: string;
  head: string[];
  rows: string[][];
}): JSX.Element {
  return (
    <details className="disclosure">
      <summary>Verileri tablo olarak göster</summary>
      <p className="text-xs text-muted">{summary}</p>
      <div className="my-3 max-h-64 overflow-auto">
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="text-muted">
            <tr>
              {head.map((h) => (
                <th key={h} scope="col" className="py-1.5 pr-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j} className="py-1.5 pr-2">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
