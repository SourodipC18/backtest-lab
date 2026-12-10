"use client";

import { useEffect, useRef } from "react";
import {
  createChart,
  CandlestickSeries,
  LineSeries,
  ColorType,
  type IChartApi,
} from "lightweight-charts";
import { useWorkstationStore } from "@/stores/workstationStore";
import type { OHLCVBar } from "@/types/market";
import type { OverlaySeriesOutput } from "@/lib/quant/ruleCompiler";

interface PriceOverlayChartProps {
  bars: OHLCVBar[];
  overlays: OverlaySeriesOutput[];
  height?: number;
}

const OVERLAY_COLORS = [
  "#3b82f6",
  "#f59e0b",
  "#a855f7",
  "#06b6d4",
  "#ec4899",
];

export function PriceOverlayChart({
  bars,
  overlays,
  height = 340,
}: PriceOverlayChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const theme = useWorkstationStore((s) => s.theme);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || bars.length === 0) return;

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
      },
      timeScale: {
        borderColor: isLight ? "#cbd5e1" : "#222938",
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#10b981",
      downColor: "#ef4444",
      borderUpColor: "#10b981",
      borderDownColor: "#ef4444",
      wickUpColor: "#10b981",
      wickDownColor: "#ef4444",
    });

    candleSeries.setData(
      bars.map((b) => ({
        time: b.date,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
      }))
    );

    overlays.forEach((overlay, idx) => {
      const line = chart.addSeries(LineSeries, {
        color: OVERLAY_COLORS[idx % OVERLAY_COLORS.length],
        lineWidth: 2,
        title: overlay.label,
      });
      const lineData: Array<{ time: string; value: number }> = [];
      for (let i = 0; i < bars.length; i += 1) {
        const val = overlay.values[i];
        const b = bars[i];
        if (b && val !== null && val !== undefined && Number.isFinite(val)) {
          lineData.push({ time: b.date, value: val });
        }
      }
      line.setData(lineData);
    });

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
  }, [bars, overlays, height, theme]);

  if (bars.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-md border border-dashed border-[var(--border-subtle)] text-xs text-[var(--text-muted)]"
        style={{ height }}
      >
        Select a dataset with bars to preview indicator overlays.
      </div>
    );
  }

  return <div ref={containerRef} className="w-full" style={{ height }} />;
}
