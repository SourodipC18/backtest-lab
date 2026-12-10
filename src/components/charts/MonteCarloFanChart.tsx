"use client";

import { useMemo } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { MonteCarloStepBand } from "@/types/phase5";

interface MonteCarloFanChartProps {
  bands: MonteCarloStepBand[];
  samplePaths?: number[][];
  showSamplePaths?: boolean;
  height?: number;
}

export function MonteCarloFanChart({
  bands,
  samplePaths = [],
  showSamplePaths = false,
  height = 330,
}: MonteCarloFanChartProps) {
  const data = useMemo(() => {
    const stride = Math.max(1, Math.floor(bands.length / 220));
    const sampled: Array<Record<string, number | null>> = [];

    for (let i = 0; i < bands.length; i += stride) {
      const b = bands[i]!;
      const row: Record<string, number | null> = {
        step: b.step,
        p5: Number(b.p5.toFixed(2)),
        p25: Number(b.p25.toFixed(2)),
        p50: Number(b.p50.toFixed(2)),
        p75: Number(b.p75.toFixed(2)),
        p95: Number(b.p95.toFixed(2)),
        original:
          b.originalEquity !== null ? Number(b.originalEquity.toFixed(2)) : null,
      };
      if (showSamplePaths) {
        for (let p = 0; p < Math.min(8, samplePaths.length); p += 1) {
          const val = samplePaths[p]?.[b.step];
          row[`s${p}`] = val !== undefined ? Number(val.toFixed(2)) : null;
        }
      }
      sampled.push(row);
    }

    const last = bands[bands.length - 1];
    if (last && sampled[sampled.length - 1]?.step !== last.step) {
      sampled.push({
        step: last.step,
        p5: Number(last.p5.toFixed(2)),
        p25: Number(last.p25.toFixed(2)),
        p50: Number(last.p50.toFixed(2)),
        p75: Number(last.p75.toFixed(2)),
        p95: Number(last.p95.toFixed(2)),
        original:
          last.originalEquity !== null
            ? Number(last.originalEquity.toFixed(2))
            : null,
      });
    }

    return sampled;
  }, [bands, samplePaths, showSamplePaths]);

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-xs text-[var(--text-muted)]"
        style={{ height }}
      >
        Run Monte Carlo simulation to view percentile equity fan chart.
      </div>
    );
  }

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 14, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#222938" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="step"
            tick={{ fontSize: 10, fill: "#64748b" }}
            axisLine={{ stroke: "#222938" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: "#64748b" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#0f131a",
              borderColor: "#2f394e",
              borderRadius: "6px",
              fontSize: "11px",
              color: "#f1f5f9",
            }}
          />
          <Area
            type="monotone"
            dataKey="p95"
            stroke="#10b981"
            strokeOpacity={0.5}
            fill="#10b981"
            fillOpacity={0.08}
            name="95th Pct"
          />
          <Area
            type="monotone"
            dataKey="p75"
            stroke="#3b82f6"
            strokeOpacity={0.5}
            fill="#3b82f6"
            fillOpacity={0.14}
            name="75th Pct"
          />
          <Area
            type="monotone"
            dataKey="p25"
            stroke="#f59e0b"
            strokeOpacity={0.5}
            fill="#f59e0b"
            fillOpacity={0.08}
            name="25th Pct"
          />
          <Line
            type="monotone"
            dataKey="p5"
            stroke="#ef4444"
            dot={false}
            strokeWidth={1.5}
            strokeDasharray="4 3"
            name="5th Pct"
          />
          <Line
            type="monotone"
            dataKey="p50"
            stroke="#3b82f6"
            dot={false}
            strokeWidth={2.25}
            name="Median (50th)"
          />
          <Line
            type="monotone"
            dataKey="original"
            stroke="#f1f5f9"
            dot={false}
            strokeWidth={1.5}
            name="Original Strategy"
          />
          {showSamplePaths
            ? Array.from({ length: Math.min(8, samplePaths.length) }, (_, idx) => (
                <Line
                  key={idx}
                  type="monotone"
                  dataKey={`s${idx}`}
                  stroke="#64748b"
                  strokeOpacity={0.35}
                  dot={false}
                  strokeWidth={1}
                  legendType="none"
                />
              ))
            : null}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
