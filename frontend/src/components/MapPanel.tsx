import { Component, Suspense, lazy, type ReactNode } from "react";
import { Map as MapIcon } from "lucide-react";
import type { MapFocus } from "../hooks/use-dashboard";
import type { LiveMapProps } from "./LiveMap";
import { MapRouteLegend } from "./MapRouteLegend";
import { CardHeader, EmptyNotice, ErrorNotice } from "./ui";

const LazyLiveMap = lazy(() => import("./LiveMap"));

class MapErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="p-4">
        <ErrorNotice text="Harita yüklenemedi. Sayfayı yenileyerek tekrar deneyin." />
      </div>
    );
  }
}

export function MapPanel({
  focus,
  ...props
}: Required<Omit<LiveMapProps, "focus">> & { focus: MapFocus | null }): JSX.Element {
  return (
    <section
      id="live-map-panel"
      aria-label="Canlı harita"
      className="card flex flex-col overflow-hidden xl:sticky xl:top-4"
    >
      <div className="p-4">
        <CardHeader
          icon={MapIcon}
          title="Canlı harita"
          subtitle="İstanbul–Ankara koridoru · Ayrıntı için bir işarete tıklayın"
        />
      </div>
      {props.stations.length === 0 ? (
        <div className="px-4 pb-4">
          <EmptyNotice text="Haritada gösterilecek istasyon yok." />
        </div>
      ) : (
        <>
          <div className="h-[400px] lg:h-[560px]">
            <MapErrorBoundary>
              <Suspense
                fallback={
                  <div className="flex h-full animate-pulse items-center justify-center bg-subtle text-sm text-muted">
                    Harita yükleniyor...
                  </div>
                }
              >
                <LazyLiveMap {...props} focus={focus} />
              </Suspense>
            </MapErrorBoundary>
          </div>
          <MapRouteLegend {...props} />
        </>
      )}
    </section>
  );
}
