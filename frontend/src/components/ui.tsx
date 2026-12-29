import type { ReactNode } from "react";
import { AlertCircle, Inbox, Loader2, type LucideIcon } from "lucide-react";

export function CardHeader({
  icon: Icon,
  title,
  subtitle,
  children,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: ReactNode;
  children?: ReactNode;
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="icon-tile">
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="card-title">{title}</h2>
          {subtitle && <p className="card-subtitle">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

export function LoadingNotice({ text }: { text: string }): JSX.Element {
  return (
    <div aria-live="polite" className="notice tone-neutral items-center">
      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}

export function ErrorNotice({ text }: { text: string }): JSX.Element {
  return (
    <div role="alert" className="notice tone-bad">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}

export function EmptyNotice({ text }: { text: string }): JSX.Element {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
      <Inbox className="h-6 w-6" aria-hidden="true" />
      <p className="max-w-md">{text}</p>
    </div>
  );
}

export function Metric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}): JSX.Element {
  return (
    <div className="min-w-0 rounded-xl bg-subtle px-3 py-2.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-base font-semibold tabular-nums">{value}</dd>
      {hint && <dd className="text-xs text-muted">{hint}</dd>}
    </div>
  );
}
