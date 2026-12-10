"use client";

import { useMemo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  ReferenceLine,
} from "recharts";
import type { OHLCVBar } from "@/types/market";

interface DailyReturnsHistogramProps {
  bars: OHLCVBar[];
  height?: number;
}

interface HistogramBin {
  label: string;
  midpoint: number;
  count: number;
}

export function DailyReturnsHistogram({
  bars,
  height = 240,
}: DailyReturnsHistogramProps) {
  const { bins, meanPct } = useMemo(() => {
    const returnsPct: number[] = [];
    for (let i = 1; i < bars.length; i += 1) {
      const prev = bars[i - 1];
      const curr = bars[i];
      if (prev && curr && prev.close > 0) {
        returnsPct.push((curr.close / prev.close - 1) * 100);
      }
    }
    if (returnsPct.length === 0) {
      return { bins: [] as HistogramBin[], meanPct: 0 };
    }

    const minVal = Math.min(...returnsPct);
    const maxVal = Math.max(...returnsPct);
    const numBins = 24;
    const span = Math.max(0.5, maxVal - minVal);
    const step = span / numBins;

    const counts = new Array<number>(numBins).fill(0);
    for (const r of returnsPct) {
      const idx = Math.min(numBins - 1, Math.max(0, Math.floor((r - minVal) / step)));
      counts[idx] = (counts[idx] ?? 0) + 1;
    }

    const built: HistogramBin[] = counts.map((count, i) => {
      const start = minVal + i * step;
      const midpoint = start + step / 2;
      return {
        label: `${midpoint >= 0 ? "+" : ""}${midpoint.toFixed(1)}%`,
        midpoint,
        count,
      };
    });

    const mean =
      returnsPct.reduce((acc, val) => acc + val, 0) / returnsPct.length;
    return { bins: built, meanPct: mean };
  }, [bars]);

  if (bins.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-md border border-dashed border-[var(--border-subtle)] text-xs text-[var(--text-muted)]"
        style={{ height }}
      >
        Insufficient observations to compute daily return distribution.
      </div>
    );
  }

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={bins} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <XAxis
            dataKey="label"
            tick={{ fontSize: 10, fill: "#64748b" }}
            interval={3}
            axisLine={{ stroke: "#222938" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: "#64748b" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "rgba(59, 130, 246, 0.08)" }}
            contentStyle={{
              backgroundColor: "#0f131a",
              borderColor: "#2f394e",
              borderRadius: "6px",
              fontSize: "11px",
              color: "#f1f5f9",
            }}
            formatter={(val) => [`${val} days`, "Frequency"]}
          />
          <ReferenceLine
            x={bins.reduce((best, curr) =>
              Math.abs(curr.midpoint - meanPct) < Math.abs(best.midpoint - meanPct)
                ? curr
                : best
            ).label}
            stroke="#3b82f6"
            strokeDasharray="3 3"
          />
          <Bar dataKey="count" radius={[2, 2, 0, 0]}>
            {bins.map((bin, idx) => (
              <Cell
                key={`${bin.label}-${idx}`}
                fill={bin.midpoint >= 0 ? "#10b981" : "#ef4444"}
                fillOpacity={0.8}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
