"use client";

import { useEffect, useRef } from "react";
import {
  createChart,
  createSeriesMarkers,
  LineSeries,
  ColorType,
  PriceScaleMode,
  type IChartApi,
  type SeriesMarker,
  type Time,
} from "lightweight-charts";
import { useWorkstationStore } from "@/stores/workstationStore";
import type { EquityPoint, TradeRecord } from "@/types/quant";

interface EquityBenchmarkChartProps {
  equityCurve: EquityPoint[];
  trades?: TradeRecord[];
  selectedTradeId?: number | null;
  displayMode?: "currency" | "percent";
  logScale?: boolean;
  height?: number;
}

export function EquityBenchmarkChart({
  equityCurve,
  trades = [],
  selectedTradeId = null,
  displayMode = "currency",
  logScale = false,
  height = 340,
}: EquityBenchmarkChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const theme = useWorkstationStore((s) => s.theme);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || equityCurve.length === 0) return;

    const initialEq = equityCurve[0]?.equity ?? 10_000;
    const isLight = theme === "light";
    const chart: IChartApi = createChart(container, {
      width: container.clientWidth,
      height,
      layout: {
        background: { type: ColorType.Solid, color: isLight ? "#ffffff" : "#0f131a" },
        textColor: isLight ? "#475569" : "#94a3b8",
        fontFamily: "JetBrains Mono, ui-monospace, monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: isLight ? "#e2e8f0" : "#1b2230" },
        horzLines: { color: isLight ? "#e2e8f0" : "#1b2230" },
      },
      rightPriceScale: {
        borderColor: isLight ? "#cbd5e1" : "#222938",
        mode:
          logScale && displayMode === "currency"
            ? PriceScaleMode.Logarithmic
            : PriceScaleMode.Normal,
      },
      timeScale: {
        borderColor: isLight ? "#cbd5e1" : "#222938",
      },
    });

    const strategySeries = chart.addSeries(LineSeries, {
      color: "#3b82f6",
      lineWidth: 2,
      title: displayMode === "percent" ? "Strategy %" : "Strategy",
    });

    const benchmarkSeries = chart.addSeries(LineSeries, {
      color: "#94a3b8",
      lineWidth: 1,
      lineStyle: 2,
      title: displayMode === "percent" ? "Benchmark %" : "Benchmark",
    });

    const toValue = (val: number) =>
      displayMode === "percent" && initialEq > 0
        ? ((val / initialEq - 1) * 100)
        : val;

    strategySeries.setData(
      equityCurve.map((pt) => ({
        time: pt.date,
        value: toValue(pt.equity),
      }))
    );

    benchmarkSeries.setData(
      equityCurve.map((pt) => ({
        time: pt.date,
        value: toValue(pt.benchmarkEquity),
      }))
    );

    if (trades.length > 0 && typeof createSeriesMarkers === "function") {
      const markers: SeriesMarker<Time>[] = [];
      const tradesToMark =
        selectedTradeId !== null
          ? trades.filter((t) => t.id === selectedTradeId)
          : trades.slice(0, 60);

      for (const tr of tradesToMark) {
        const isHighlighted = selectedTradeId === tr.id;
        markers.push({
          time: tr.entryDate as Time,
          position: "belowBar",
          color: isHighlighted ? "#f59e0b" : "#10b981",
          shape: "arrowUp",
          text: isHighlighted ? `#${tr.id} IN` : "",
        });
        if (tr.exitDate) {
          markers.push({
            time: tr.exitDate as Time,
            position: "aboveBar",
            color: isHighlighted ? "#f59e0b" : "#ef4444",
            shape: "arrowDown",
            text: isHighlighted ? `#${tr.id} OUT` : "",
          });
        }
      }

      markers.sort((a, b) => String(a.time).localeCompare(String(b.time)));
      createSeriesMarkers(strategySeries, markers);
    }

    chart.timeScale().fitContent();

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      chart.applyOptions({ width: Math.floor(entry.contentRect.width) });
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      chart.remove();
    };
  }, [equityCurve, trades, selectedTradeId, displayMode, height, logScale, theme]);

  if (equityCurve.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-md border border-dashed border-[var(--border-subtle)] text-xs text-[var(--text-muted)]"
        style={{ height }}
      >
        Run a simulation to render strategy vs. benchmark equity.
      </div>
    );
  }

  return <div ref={containerRef} className="w-full" style={{ height }} />;
}
