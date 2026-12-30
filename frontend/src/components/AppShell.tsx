import {
  AlertCircle,
  Inbox,
  Loader2,
  Moon,
  Radio,
  RefreshCw,
  Sun,
  WifiOff,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ViewState } from "../hooks/use-live-dashboard";
import type { ConnectionState } from "../api/ws-client";

const CONNECTION_META: Record<
  ConnectionState,
  { label: string; tone: string; Icon: LucideIcon }
> = {
  live: { label: "Canlı", tone: "tone-ok", Icon: Radio },
  connecting: { label: "Bağlanıyor", tone: "tone-neutral", Icon: Loader2 },
  offline: { label: "Bağlantı yok", tone: "tone-warn", Icon: WifiOff },
  error: { label: "Veri hatası", tone: "tone-bad", Icon: AlertCircle },
};

export function TopBar({
  connState,
  darkMode,
  onToggleTheme,
}: {
  connState: ConnectionState;
  darkMode: boolean;
  onToggleTheme: () => void;
}): JSX.Element {
  const { label, tone, Icon } = CONNECTION_META[connState];
  const ThemeIcon = darkMode ? Sun : Moon;
  return (
    <header className="border-b border-line bg-panel">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
            <Zap className="h-5 w-5 fill-current" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-lg font-bold leading-tight tracking-tight">ŞarjAI</h1>
            <p className="hidden truncate text-xs text-muted sm:block">
              Akıllı menzil ve şarj rotası asistanı
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`pill py-1 ${tone}`}>
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{label}</span>
          </span>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={darkMode ? "Açık temaya geç" : "Koyu temaya geç"}
            title={darkMode ? "Açık temaya geç" : "Koyu temaya geç"}
            className="btn w-11 px-0"
          >
            <ThemeIcon className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}

function RetryButton({ onRetry }: { onRetry: () => void }): JSX.Element {
  return (
    <button type="button" onClick={onRetry} className="btn-primary">
      <RefreshCw className="h-4 w-4" aria-hidden="true" />
      <span>Yeniden Bağlan</span>
    </button>
  );
}

export function OfflineBanner({ onRetry }: { onRetry: () => void }): JSX.Element {
  return (
    <div className="notice tone-warn mb-4 flex-wrap items-center justify-between">
      <span className="inline-flex items-center gap-2">
        <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
        Canlı bağlantı kesildi. Son alınan veriler gösteriliyor.
      </span>
      <button type="button" onClick={onRetry} className="btn">
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        <span>Yeniden Bağlan</span>
      </button>
    </div>
  );
}

function LoadingSkeleton(): JSX.Element {
  const block = "animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800";
  return (
    <section aria-live="polite" aria-busy="true" className="space-y-4">
      <p className="flex items-center gap-2 text-sm text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
        <span>Sistem durumu kontrol ediliyor...</span>
      </p>
      <div aria-hidden="true" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`h-24 ${block}`} />
        ))}
      </div>
      <div aria-hidden="true" className="grid gap-4 xl:grid-cols-[1fr_460px]">
        <div className={`h-[420px] ${block}`} />
        <div className={`h-[420px] ${block}`} />
      </div>
    </section>
  );
}

export function AppStateScreen({
  state,
  errorDetail,
  onRetry,
}: {
  state: Exclude<ViewState, "ready">;
  errorDetail: string;
  onRetry: () => void;
}): JSX.Element {
  if (state === "loading") return <LoadingSkeleton />;
  const isError = state === "error";
  const Icon = isError ? AlertCircle : Inbox;
  return (
    <section
      role={isError ? "alert" : undefined}
      aria-live={isError ? undefined : "polite"}
      className="card mx-auto mt-12 flex max-w-lg flex-col items-center gap-3 p-8 text-center"
    >
      <span
        className={`inline-flex h-12 w-12 items-center justify-center rounded-full border ${isError ? "tone-bad" : "tone-neutral"}`}
      >
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="text-lg font-semibold">
        {isError ? "Veriler yüklenemedi" : "Henüz aktif simülasyon verisi yok"}
      </h2>
      <p className="mb-2 text-sm text-muted">
        {isError
          ? errorDetail
          : "Simülasyon başladığında araç ve istasyon bilgileri burada görünecek."}
      </p>
      <RetryButton onRetry={onRetry} />
    </section>
  );
}
