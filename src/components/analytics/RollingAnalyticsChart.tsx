"use client";

import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import { computeRollingMetrics } from "@/lib/quant/risk";
import type { EquityPoint } from "@/types/quant";

type RollingMetricKey =
  | "rollingSharpe"
  | "rollingSortino"
  | "rollingVolatility"
  | "rollingBeta"
  | "rollingCorrelation"
  | "rollingReturn";

const METRIC_META: Record<
  RollingMetricKey,
  { label: string; isPercent: boolean; color: string }
> = {
  rollingSharpe: { label: "Rolling Sharpe", isPercent: false, color: "#3b82f6" },
  rollingSortino: { label: "Rolling Sortino", isPercent: false, color: "#10b981" },
  rollingVolatility: {
    label: "Rolling Ann. Volatility (%)",
    isPercent: true,
    color: "#f59e0b",
  },
  rollingBeta: { label: "Rolling Beta", isPercent: false, color: "#a855f7" },
  rollingCorrelation: {
    label: "Rolling Correlation",
    isPercent: false,
    color: "#06b6d4",
  },
  rollingReturn: {
    label: "Rolling Window Return (%)",
    isPercent: true,
    color: "#10b981",
  },
};

export function RollingAnalyticsChart({
  equityCurve,
  annualizationFactor,
  riskFreeRate,
  height = 260,
}: {
  equityCurve: EquityPoint[];
  annualizationFactor: number;
  riskFreeRate: number;
  height?: number;
}) {
  const [windowSize, setWindowSize] = useState<30 | 60 | 90>(60);
  const [metricKey, setMetricKey] = useState<RollingMetricKey>("rollingSharpe");

  const data = useMemo(() => {
    const series = computeRollingMetrics(
      equityCurve,
      windowSize,
      annualizationFactor,
      riskFreeRate
    );
    const meta = METRIC_META[metricKey];
    return series
      .filter((pt) => pt[metricKey] !== null)
      .map((pt) => {
        const raw = pt[metricKey] ?? 0;
        return {
          date: pt.date,
          value: Number((meta.isPercent ? raw * 100 : raw).toFixed(2)),
        };
      });
  }, [equityCurve, windowSize, annualizationFactor, riskFreeRate, metricKey]);

  const meta = METRIC_META[metricKey];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          {([30, 60, 90] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWindowSize(w)}
              className={`font-num rounded border px-2 py-1 text-[11px] cursor-pointer ${
                windowSize === w
                  ? "border-[var(--accent-blue)] bg-[var(--accent-blue)]/15 text-[var(--accent-blue)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
              }`}
            >
              {w}D
            </button>
          ))}
        </div>

        <select
          aria-label="Rolling metric"
          value={metricKey}
          onChange={(e) => setMetricKey(e.target.value as RollingMetricKey)}
          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
        >
          {Object.entries(METRIC_META).map(([k, m]) => (
            <option key={k} value={k}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      {data.length === 0 ? (
        <div
          className="flex items-center justify-center rounded border border-dashed border-[var(--border-subtle)] text-xs text-[var(--text-muted)]"
          style={{ height }}
        >
          Insufficient bars for a {windowSize}-observation rolling window.
        </div>
      ) : (
        <div className="w-full" style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
              <CartesianGrid stroke="#222938" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10, fill: "#64748b" }}
                minTickGap={40}
                axisLine={{ stroke: "#222938" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#64748b" }}
                tickFormatter={(v) => (meta.isPercent ? `${v}%` : `${v}`)}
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
                formatter={(v) => [meta.isPercent ? `${v}%` : `${v}`, meta.label]}
              />
              <ReferenceLine y={0} stroke="#475569" strokeDasharray="3 3" />
              <Line
                type="monotone"
                dataKey="value"
                stroke={meta.color}
                dot={false}
                strokeWidth={1.75}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
