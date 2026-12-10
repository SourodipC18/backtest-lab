"use client";

import { useMemo } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { EquityPoint } from "@/types/quant";

export function UnderwaterChart({
  equityCurve,
  height = 260,
}: {
  equityCurve: EquityPoint[];
  height?: number;
}) {
  const data = useMemo(
    () =>
      equityCurve.map((pt) => ({
        date: pt.date,
        drawdownPct: Number((pt.drawdown * 100).toFixed(2)),
      })),
    [equityCurve]
  );

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-xs text-[var(--text-muted)]"
        style={{ height }}
      >
        No drawdown series available.
      </div>
    );
  }

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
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
            tickFormatter={(v) => `${v}%`}
            domain={["auto", 0]}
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
            formatter={(val) => [`${val}%`, "Drawdown"]}
          />
          <Area
            type="monotone"
            dataKey="drawdownPct"
            stroke="#ef4444"
            fill="#ef4444"
            fillOpacity={0.22}
            strokeWidth={1.5}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
