"use client";

import { useEffect, useRef } from "react";
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  ColorType,
  type IChartApi,
} from "lightweight-charts";
import { useWorkstationStore } from "@/stores/workstationStore";
import type { OHLCVBar } from "@/types/market";

interface CandlestickVolumeChartProps {
  bars: OHLCVBar[];
  height?: number;
}

export function CandlestickVolumeChart({
  bars,
  height = 380,
}: CandlestickVolumeChartProps) {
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
        timeVisible: false,
      },
      crosshair: {
        mode: 0,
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

    const hasVolume = bars.some((b) => b.volume > 0);
    if (hasVolume) {
      const volumeSeries = chart.addSeries(
        HistogramSeries,
        {
          priceFormat: { type: "volume" },
          priceScaleId: "",
        },
        0
      );
      volumeSeries.priceScale().applyOptions({
        scaleMargins: {
          top: 0.8,
          bottom: 0,
        },
      });
      candleSeries.priceScale().applyOptions({
        scaleMargins: {
          top: 0.08,
          bottom: 0.24,
        },
      });

      volumeSeries.setData(
        bars.map((b) => ({
          time: b.date,
          value: b.volume,
          color:
            b.close >= b.open
              ? "rgba(16, 185, 129, 0.35)"
              : "rgba(239, 68, 68, 0.35)",
        }))
      );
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
  }, [bars, height, theme]);

  if (bars.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-md border border-dashed border-[var(--border-subtle)] text-xs text-[var(--text-muted)]"
        style={{ height }}
      >
        No bars available in the selected date window.
      </div>
    );
  }

  return <div ref={containerRef} className="w-full" style={{ height }} />;
}
