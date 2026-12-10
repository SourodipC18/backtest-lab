"use client";

import { create } from "zustand";
import { runBacktest } from "@/lib/quant/engine";
import { computePerformanceAnalytics } from "@/lib/quant/metrics";
import { compileStrategy } from "@/lib/quant/ruleCompiler";
import { useMarketDataStore } from "@/stores/marketDataStore";
import { useStrategyStore } from "@/stores/strategyStore";
import { useWorkstationStore } from "@/stores/workstationStore";
import type { PerformanceAnalytics } from "@/types/analytics";
import type { BacktestResult, ExecutionTiming } from "@/types/quant";

export interface BacktestRunMeta {
  datasetId: string;
  datasetSymbol: string;
  datasetName: string;
  datasetHash: string;
  isSynthetic: boolean;
  currency: string;
  strategyId: string;
  strategyName: string;
  entrySummary: string;
  exitSummary: string;
  executedAt: string;
}

export interface BacktestStoreState {
  latestResult: BacktestResult | null;
  latestAnalytics: PerformanceAnalytics | null;
  latestMeta: BacktestRunMeta | null;
  selectedTradeId: number | null;
  setSelectedTradeId: (tradeId: number | null) => void;
  setBacktestOutput: (result: BacktestResult, meta: BacktestRunMeta) => void;
  runActiveBacktest: (executionOverride?: ExecutionTiming | null) => BacktestResult | null;
}

export const useBacktestStore = create<BacktestStoreState>((set) => ({
  latestResult: null,
  latestAnalytics: null,
  latestMeta: null,
  selectedTradeId: null,

  setSelectedTradeId: (selectedTradeId) => set({ selectedTradeId }),

  setBacktestOutput: (result, meta) => {
    const analytics = computePerformanceAnalytics(result);
    set({
      latestResult: result,
      latestAnalytics: analytics,
      latestMeta: meta,
      selectedTradeId: null,
    });
  },

  runActiveBacktest: (executionOverride) => {
    const dataset = useMarketDataStore.getState().getActiveDataset();
    const strategy = useStrategyStore.getState().getActiveStrategy();
    const ws = useWorkstationStore.getState();

    if (!dataset || !strategy) return null;

    const filteredBars = dataset.bars.filter(
      (b) => b.date >= ws.dateRange.start && b.date <= ws.dateRange.end
    );
    const barsToUse = filteredBars.length > 0 ? filteredBars : dataset.bars;
    const compiled = compileStrategy(strategy, barsToUse);

    const config = {
      ...strategy.backtestConfig,
      executionTiming: executionOverride ?? strategy.backtestConfig.executionTiming,
      annualizationFactor:
        dataset.metadata.id === "syn-btc" || dataset.metadata.marketType === "crypto"
          ? 365
          : ws.annualizationFactor,
      riskFreeRate: ws.riskFreeRate,
    };

    const result = runBacktest(barsToUse, compiled.evaluator, config);
    const analytics = computePerformanceAnalytics(result);

    set({
      latestResult: result,
      latestAnalytics: analytics,
      latestMeta: {
        datasetId: dataset.metadata.id,
        datasetSymbol: dataset.metadata.symbol,
        datasetName: dataset.metadata.name,
        datasetHash: dataset.metadata.contentHash,
        isSynthetic: dataset.metadata.isSynthetic,
        currency: dataset.metadata.currency,
        strategyId: strategy.id,
        strategyName: strategy.metadata.name,
        entrySummary: compiled.entrySummary,
        exitSummary: compiled.exitSummary,
        executedAt: new Date().toISOString(),
      },
      selectedTradeId: null,
    });

    return result;
  },
}));
