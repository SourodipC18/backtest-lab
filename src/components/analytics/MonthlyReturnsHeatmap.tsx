"use client";

import type { MonthlyReturnRow } from "@/types/analytics";

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function cellBackground(val: number | null): string {
  if (val === null) return "bg-[var(--bg-elevated)]/40 text-[var(--text-muted)]";
  if (val >= 0.08) return "bg-emerald-500/30 text-emerald-300";
  if (val >= 0.02) return "bg-emerald-500/18 text-emerald-400";
  if (val > 0) return "bg-emerald-500/10 text-emerald-400";
  if (val === 0) return "bg-[var(--bg-elevated)] text-[var(--text-secondary)]";
  if (val <= -0.08) return "bg-red-500/30 text-red-300";
  if (val <= -0.02) return "bg-red-500/18 text-red-400";
  return "bg-red-500/10 text-red-400";
}

export function MonthlyReturnsHeatmap({ rows }: { rows: MonthlyReturnRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-[var(--text-muted)]">
        Insufficient observations for monthly return matrix.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-center text-[11px]">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] text-[10px] uppercase text-[var(--text-muted)]">
            <th className="px-2 py-2 text-left">Year</th>
            {MONTH_LABELS.map((m) => (
              <th key={m} className="px-1.5 py-2 font-medium">
                {m}
              </th>
            ))}
            <th className="px-2 py-2 text-right font-semibold">Annual</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {rows.map((row) => (
            <tr key={row.year}>
              <td className="font-num px-2 py-1.5 text-left font-semibold text-[var(--text-primary)]">
                {row.year}
              </td>
              {row.months.map((val, mIdx) => (
                <td key={mIdx} className="p-0.5">
                  <div
                    className={`font-num rounded px-1.5 py-1 ${cellBackground(val)}`}
                    title={
                      val !== null
                        ? `${row.year} ${MONTH_LABELS[mIdx]}: ${(val * 100).toFixed(2)}%`
                        : `${row.year} ${MONTH_LABELS[mIdx]}: N/A`
                    }
                  >
                    {val === null
                      ? "N/A"
                      : `${val > 0 ? "+" : ""}${(val * 100).toFixed(1)}%`}
                  </div>
                </td>
              ))}
              <td className="p-0.5 text-right">
                <div
                  className={`font-num rounded px-2 py-1 font-semibold ${cellBackground(
                    row.annualReturn
                  )}`}
                >
                  {row.annualReturn === null
                    ? "N/A"
                    : `${row.annualReturn > 0 ? "+" : ""}${(
                        row.annualReturn * 100
                      ).toFixed(1)}%`}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
