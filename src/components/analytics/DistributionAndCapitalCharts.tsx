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
  AreaChart,
  Area,
  CartesianGrid,
  ScatterChart,
  Scatter,
  LineChart,
  Line,
} from "recharts";
import { mean, median } from "@/lib/quant/statistics";
import type { EquityPoint, TradeRecord } from "@/types/quant";

export function TradeReturnsHistogram({
  trades,
  height = 230,
}: {
  trades: TradeRecord[];
  height?: number;
}) {
  const { bins, meanLabel, medianLabel } = useMemo(() => {
    const closed = trades.filter((t) => !t.isOpen);
    if (closed.length === 0) {
      return { bins: [], meanLabel: undefined, medianLabel: undefined };
    }

    const retsPct = closed.map((t) => t.returnPct * 100);
    const minVal = Math.min(...retsPct);
    const maxVal = Math.max(...retsPct);
    const numBins = Math.min(18, Math.max(6, closed.length));
    const span = Math.max(1, maxVal - minVal);
    const step = span / numBins;

    const counts = new Array<number>(numBins).fill(0);
    for (const r of retsPct) {
      const idx = Math.min(numBins - 1, Math.max(0, Math.floor((r - minVal) / step)));
      counts[idx] = (counts[idx] ?? 0) + 1;
    }

    const built = counts.map((count, i) => {
      const mid = minVal + (i + 0.5) * step;
      return {
        label: `${mid >= 0 ? "+" : ""}${mid.toFixed(1)}%`,
        midpoint: mid,
        count,
      };
    });

    const m = mean(retsPct) ?? 0;
    const med = median(retsPct) ?? 0;
    const nearest = (target: number) =>
      built.reduce((best, curr) =>
        Math.abs(curr.midpoint - target) < Math.abs(best.midpoint - target)
          ? curr
          : best
      ).label;

    return {
      bins: built,
      meanLabel: nearest(m),
      medianLabel: nearest(med),
    };
  }, [trades]);

  if (bins.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-xs text-[var(--text-muted)]"
        style={{ height }}
      >
        No closed trades to plot return distribution.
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
            axisLine={{ stroke: "#222938" }}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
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
            formatter={(val) => [`${val} trades`, "Count"]}
          />
          {meanLabel ? (
            <ReferenceLine x={meanLabel} stroke="#3b82f6" strokeDasharray="3 3" />
          ) : null}
          {medianLabel ? (
            <ReferenceLine x={medianLabel} stroke="#f59e0b" strokeDasharray="2 2" />
          ) : null}
          <Bar dataKey="count" radius={[2, 2, 0, 0]}>
            {bins.map((b, idx) => (
              <Cell
                key={`${b.label}-${idx}`}
                fill={b.midpoint >= 0 ? "#10b981" : "#ef4444"}
                fillOpacity={0.85}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CashVsInvestedChart({
  equityCurve,
  height = 230,
}: {
  equityCurve: EquityPoint[];
  height?: number;
}) {
  const data = useMemo(
    () =>
      equityCurve.map((pt) => ({
        date: pt.date,
        cash: Number(pt.cash.toFixed(2)),
        invested: Number(pt.investedCapital.toFixed(2)),
      })),
    [equityCurve]
  );

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -4, bottom: 0 }}>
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
            dataKey="invested"
            stackId="1"
            stroke="#3b82f6"
            fill="#3b82f6"
            fillOpacity={0.35}
            name="Invested Capital"
          />
          <Area
            type="monotone"
            dataKey="cash"
            stackId="1"
            stroke="#64748b"
            fill="#64748b"
            fillOpacity={0.25}
            name="Cash"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CumulativeCostsChart({
  equityCurve,
  height = 220,
}: {
  equityCurve: EquityPoint[];
  height?: number;
}) {
  const data = useMemo(
    () =>
      equityCurve.map((pt) => ({
        date: pt.date,
        costs: Number(pt.totalTransactionCosts.toFixed(2)),
      })),
    [equityCurve]
  );

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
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
          <Line
            type="stepAfter"
            dataKey="costs"
            stroke="#f59e0b"
            dot={false}
            strokeWidth={1.75}
            name="Cumulative Costs ($)"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StrategyBenchmarkScatter({
  equityCurve,
  height = 240,
}: {
  equityCurve: EquityPoint[];
  height?: number;
}) {
  const points = useMemo(() => {
    const out: Array<{ benchmarkPct: number; strategyPct: number }> = [];
    const stride = Math.max(1, Math.floor(equityCurve.length / 250));
    for (let i = 1; i < equityCurve.length; i += stride) {
      const prev = equityCurve[i - 1]!;
      const curr = equityCurve[i]!;
      const sr = prev.equity > 0 ? (curr.equity / prev.equity - 1) * 100 : 0;
      const br =
        prev.benchmarkEquity > 0
          ? (curr.benchmarkEquity / prev.benchmarkEquity - 1) * 100
          : 0;
      out.push({
        benchmarkPct: Number(br.toFixed(3)),
        strategyPct: Number(sr.toFixed(3)),
      });
    }
    return out;
  }, [equityCurve]);

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="#222938" strokeDasharray="3 3" />
          <XAxis
            type="number"
            dataKey="benchmarkPct"
            name="Benchmark %"
            tick={{ fontSize: 10, fill: "#64748b" }}
            tickFormatter={(v) => `${v}%`}
          />
          <YAxis
            type="number"
            dataKey="strategyPct"
            name="Strategy %"
            tick={{ fontSize: 10, fill: "#64748b" }}
            tickFormatter={(v) => `${v}%`}
          />
          <Tooltip
            cursor={{ strokeDasharray: "3 3" }}
            contentStyle={{
              backgroundColor: "#0f131a",
              borderColor: "#2f394e",
              borderRadius: "6px",
              fontSize: "11px",
              color: "#f1f5f9",
            }}
          />
          <ReferenceLine x={0} stroke="#475569" />
          <ReferenceLine y={0} stroke="#475569" />
          <Scatter data={points} fill="#3b82f6" fillOpacity={0.65} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
