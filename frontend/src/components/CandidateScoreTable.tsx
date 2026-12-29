import { CheckCircle2, History } from "lucide-react";
import type { ScoredStation } from "../lib/agent-schemas";

export interface CandidateScoreTableProps {
  candidates: ScoredStation[];
  recommendedStationId: string;
  previousStationId?: string | null;
}

export function CandidateScoreTable({
  candidates,
  recommendedStationId,
  previousStationId = null,
}: CandidateScoreTableProps): JSX.Element {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label="Alternatif şarj istasyonları puan tablosu"
      className="overflow-x-auto rounded-xl border border-line"
    >
      <table className="w-full text-left text-sm tabular-nums">
        <thead className="bg-subtle text-xs text-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              İstasyon
            </th>
            <th scope="col" className="px-2 py-2 text-right font-medium">
              Süre / Maliyet
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Puan
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
          {candidates.map((row, idx) => {
            const isWinner = row.station_id === recommendedStationId;
            const isPrev = !isWinner && row.station_id === previousStationId;
            return (
              <tr key={row.station_id} className={isWinner ? "bg-emerald-500/10" : ""}>
                <td className="px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 font-medium">
                    <span>
                      {idx + 1}. {row.station_name}
                    </span>
                    {isWinner && (
                      <span className="pill tone-ok">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>Önerilen</span>
                      </span>
                    )}
                    {isPrev && (
                      <span className="pill tone-warn">
                        <History className="h-3 w-3" aria-hidden="true" />
                        <span>Önceki Durak</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted">
                    %{row.arrival_soc_pct.toFixed(0)} → %
                    {row.target_exit_soc_pct.toFixed(0)} · Bekleme{" "}
                    {row.wait_minutes.toFixed(0)} dk · Doluluk %
                    {Math.round(row.predicted_occupancy * 100)}
                  </p>
                </td>
                <td className="whitespace-nowrap px-2 py-2.5 text-right">
                  {row.total_minutes.toFixed(0)} dk
                  <p className="text-xs text-muted">
                    {row.estimated_cost_tl.toFixed(0)} TL
                  </p>
                </td>
                <td className="px-3 py-2.5 text-right font-semibold">
                  {row.composite_score.toFixed(1)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
