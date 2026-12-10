"use client";

import { useEffect, useRef } from "react";
import {
  createChart,
  LineSeries,
  ColorType,
  PriceScaleMode,
  type IChartApi,
} from "lightweight-charts";
import { useWorkstationStore } from "@/stores/workstationStore";
import type { EquityPoint } from "@/types/quant";

interface EquityBenchmarkChartProps {
  equityCurve: EquityPoint[];
  logScale?: boolean;
  height?: number;
}

export function EquityBenchmarkChart({
  equityCurve,
  logScale = false,
  height = 340,
}: EquityBenchmarkChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const theme = useWorkstationStore((s) => s.theme);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || equityCurve.length === 0) return;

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
        mode: logScale ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal,
      },
      timeScale: {
        borderColor: isLight ? "#cbd5e1" : "#222938",
      },
    });

    const strategySeries = chart.addSeries(LineSeries, {
      color: "#3b82f6",
      lineWidth: 2,
      title: "Strategy",
    });

    const benchmarkSeries = chart.addSeries(LineSeries, {
      color: "#94a3b8",
      lineWidth: 1,
      lineStyle: 2,
      title: "Benchmark",
    });

    strategySeries.setData(
      equityCurve.map((pt) => ({
        time: pt.date,
        value: pt.equity,
      }))
    );

    benchmarkSeries.setData(
      equityCurve.map((pt) => ({
        time: pt.date,
        value: pt.benchmarkEquity,
      }))
    );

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
  }, [equityCurve, height, logScale, theme]);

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
