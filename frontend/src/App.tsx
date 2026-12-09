import { useEffect, useState } from "react";
import { AlertCircle, BatteryCharging, Loader2, Moon, Sun } from "lucide-react";
import { StatusBadge } from "./components/StatusBadge";
import { HealthResponseSchema, type HealthResponse } from "./lib/schemas";

export type ViewState = "loading" | "empty" | "error" | "ready";

interface AppProps {
  initialState?: ViewState;
  autoFetchHealth?: boolean;
}

export function App({
  initialState = "loading",
  autoFetchHealth = true,
}: AppProps): JSX.Element {
  const [viewState, setViewState] = useState<ViewState>(initialState);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  useEffect(() => {
    if (!autoFetchHealth) {
      return;
    }
    let cancelled = false;
    fetch("/api/health")
      .then((res) => res.json())
      .then((raw: unknown) => {
        if (cancelled) {
          return;
        }
        const parsed = HealthResponseSchema.safeParse(raw);
        if (parsed.success) {
          setHealth(parsed.data);
          setViewState("ready");
        } else {
          setViewState("error");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setViewState("empty");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [autoFetchHealth]);

  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="border-b border-slate-200 bg-panel px-4 py-3 dark:border-slate-800">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BatteryCharging className="h-6 w-6 text-accent" aria-hidden="true" />
            <div>
              <h1 className="text-lg font-bold tracking-tight">ŞarjAI</h1>
              <p className="text-xs text-muted">
                Akıllı Menzil ve Şarj Rotalama Asistanı · Faz 0 İskeleti
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            aria-label={darkMode ? "Açık temaya geç" : "Koyu temaya geç"}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            {darkMode ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{darkMode ? "Açık" : "Koyu"}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        <section
          aria-live="polite"
          className="rounded-xl border border-slate-200 bg-panel p-6 shadow-sm dark:border-slate-800"
        >
          {viewState === "loading" && (
            <div className="flex items-center gap-3 text-sm text-muted">
              <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
              <span>Sistem durumu kontrol ediliyor...</span>
            </div>
          )}

          {viewState === "empty" && (
            <div className="space-y-2">
              <p className="font-semibold">Henüz aktif simülasyon verisi yok</p>
              <p className="text-sm text-muted">
                Backend servisi başlatıldığında simülasyon ve istasyon akışı burada
                görünecek.
              </p>
            </div>
          )}

          {viewState === "error" && (
            <div
              role="alert"
              className="flex items-center gap-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-900 dark:text-rose-200"
            >
              <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Sağlık yanıtı şema doğrulamasından geçemedi.</span>
            </div>
          )}

          {viewState === "ready" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Altyapı Hazır</h2>
                  <p className="text-sm text-muted">
                    Aktif faz: {health?.phase ?? "0-foundation"} · Demo modu:{" "}
                    {health?.demo_mode ? "Açık" : "Kapalı"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge status="available" />
                  <StatusBadge status="occupied" />
                  <StatusBadge status="faulted" />
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
