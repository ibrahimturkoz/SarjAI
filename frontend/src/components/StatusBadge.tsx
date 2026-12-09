import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import type { OperationalStatus } from "../lib/schemas";

interface StatusBadgeProps {
  status: OperationalStatus;
}

const STATUS_META: Record<
  OperationalStatus,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  available: {
    label: "Müsait",
    className:
      "border-emerald-700/30 bg-emerald-500/15 text-emerald-900 dark:text-emerald-200",
    Icon: CheckCircle2,
  },
  occupied: {
    label: "Dolu",
    className: "border-amber-700/30 bg-amber-500/15 text-amber-900 dark:text-amber-200",
    Icon: Clock,
  },
  faulted: {
    label: "Arızalı",
    className: "border-rose-700/30 bg-rose-500/15 text-rose-900 dark:text-rose-200",
    Icon: AlertTriangle,
  },
};

export function StatusBadge({ status }: StatusBadgeProps): JSX.Element {
  const { label, className, Icon } = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
