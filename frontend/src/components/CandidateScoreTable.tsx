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
      aria-label="Alternatif şarj istasyonları çok kriterli puan tablosu"
      className="overflow-x-auto rounded-lg border border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-800"
    >
      <table className="w-full min-w-[620px] border-collapse text-left text-xs">
        <thead className="bg-slate-100 text-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
          <tr>
            <th scope="col" className="px-3 py-2.5 font-bold">
              Sıra &amp; İstasyon
            </th>
            <th scope="col" className="px-3 py-2.5 font-bold">
              Puan
            </th>
            <th scope="col" className="px-3 py-2.5 font-bold">
              Varış → Çıkış SoC
            </th>
            <th scope="col" className="px-3 py-2.5 font-bold">
              Yol / Kuyruk / Şarj
            </th>
            <th scope="col" className="px-3 py-2.5 font-bold">
              Toplam Süre
            </th>
            <th scope="col" className="px-3 py-2.5 font-bold">
              Maliyet
            </th>
            <th scope="col" className="px-3 py-2.5 font-bold">
              Güvenlik &amp; Doluluk
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
          {candidates.map((row, idx) => {
            const isWinner = row.station_id === recommendedStationId;
            const isPrev =
              previousStationId !== null &&
              row.station_id === previousStationId &&
              !isWinner;
            return (
              <tr
                key={row.station_id}
                className={
                  isWinner
                    ? "bg-emerald-500/10 font-semibold"
                    : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                }
              >
                <td className="px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span>
                      #{idx + 1} {row.station_name}
                    </span>
                    {isWinner && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2 py-0.5 text-[11px] font-bold text-white">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>Önerilen</span>
                      </span>
                    )}
                    {isPrev && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-700 px-2 py-0.5 text-[11px] font-bold text-white">
                        <History className="h-3 w-3" aria-hidden="true" />
                        <span>Önceki Durak</span>
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-3 py-2.5 font-bold">
                  {row.composite_score.toFixed(1)}/100
                </td>
                <td className="px-3 py-2.5">
                  %{row.arrival_soc_pct.toFixed(1)} → %
                  {row.target_exit_soc_pct.toFixed(0)}
                </td>
                <td className="px-3 py-2.5 text-muted">
                  {row.travel_minutes.toFixed(1)} + {row.wait_minutes.toFixed(1)} +{" "}
                  {row.charge_minutes.toFixed(1)} dk
                </td>
                <td className="px-3 py-2.5">{row.total_minutes.toFixed(1)} dk</td>
                <td className="px-3 py-2.5">{row.estimated_cost_tl.toFixed(0)} TL</td>
                <td className="px-3 py-2.5">
                  {row.safety_score.toFixed(0)}/100 · %
                  {Math.round(row.predicted_occupancy * 100)} dolu
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
