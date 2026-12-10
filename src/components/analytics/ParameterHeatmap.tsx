"use client";

import type { OptimizationResult } from "@/types/phase5";

function cellColor(
  value: number | null,
  minVal: number,
  maxVal: number
): string {
  if (value === null || !Number.isFinite(value)) {
    return "bg-[var(--bg-elevated)] text-[var(--text-muted)]";
  }
  const span = maxVal - minVal;
  const norm = span > 0 ? (value - minVal) / span : 0.5;
  if (norm >= 0.8) return "bg-emerald-500/35 text-emerald-200";
  if (norm >= 0.6) return "bg-emerald-500/20 text-emerald-300";
  if (norm >= 0.4) return "bg-blue-500/20 text-blue-300";
  if (norm >= 0.2) return "bg-amber-500/20 text-amber-300";
  return "bg-red-500/25 text-red-300";
}

export function ParameterHeatmap({ result }: { result: OptimizationResult }) {
  const flatVals = result.heatmapMatrix
    .flat()
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const minVal = flatVals.length > 0 ? Math.min(...flatVals) : 0;
  const maxVal = flatVals.length > 0 ? Math.max(...flatVals) : 1;

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-center text-[11px]">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] text-[10px] text-[var(--text-muted)]">
            <th className="px-2 py-2 text-left">
              {result.yAxis.label} \ {result.xAxis.label}
            </th>
            {result.xValues.map((x) => (
              <th key={x} className="font-num px-2 py-2 font-medium">
                {x}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {result.yValues.map((y, yi) => (
            <tr key={y}>
              <td className="font-num px-2 py-1.5 text-left font-semibold text-[var(--text-primary)]">
                {y}
              </td>
              {result.xValues.map((x, xi) => {
                const val = result.heatmapMatrix[yi]?.[xi] ?? null;
                const isBest =
                  result.bestResult?.params[result.xAxis.key] === x &&
                  result.bestResult?.params[result.yAxis.key] === y;
                return (
                  <td key={`${y}-${x}`} className="p-0.5">
                    <div
                      className={`font-num rounded px-2 py-1.5 ${cellColor(
                        val,
                        minVal,
                        maxVal
                      )} ${isBest ? "ring-2 ring-[var(--accent-blue)] font-bold" : ""}`}
                    >
                      {val === null ? "N/A" : val.toFixed(2)}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
