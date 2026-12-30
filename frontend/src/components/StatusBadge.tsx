import { AlertTriangle, CheckCircle2, Clock, type LucideIcon } from "lucide-react";
import { STATUS_LABELS } from "../lib/labels";
import type { OperationalStatus } from "../schemas/common";

export const STATUS_META: Record<
  OperationalStatus,
  { tone: string; bar: string; Icon: LucideIcon }
> = {
  available: { tone: "tone-ok", bar: "bg-emerald-600", Icon: CheckCircle2 },
  occupied: { tone: "tone-warn", bar: "bg-amber-500", Icon: Clock },
  faulted: { tone: "tone-bad", bar: "bg-rose-600", Icon: AlertTriangle },
};

export function StatusBadge({ status }: { status: OperationalStatus }): JSX.Element {
  const { tone, Icon } = STATUS_META[status];
  return (
    <span className={`pill whitespace-nowrap ${tone}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{STATUS_LABELS[status]}</span>
    </span>
  );
}
