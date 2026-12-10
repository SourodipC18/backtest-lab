"use client";

import { create } from "zustand";
import { runBacktest } from "@/lib/quant/engine";
import { computePerformanceAnalytics } from "@/lib/quant/metrics";
import { compileStrategy } from "@/lib/quant/ruleCompiler";
import {
  deletePersistedExperiment,
  loadPersistedExperiments,
  savePersistedExperiment,
} from "@/lib/storage/indexedDb";
import { useBacktestStore } from "@/stores/backtestStore";
import { useMarketDataStore } from "@/stores/marketDataStore";
import { useStrategyStore } from "@/stores/strategyStore";
import type { ExperimentRecord } from "@/types/experiment";

export interface ExperimentStoreState {
  experiments: ExperimentRecord[];
  selectedForComparisonIds: string[];
  initialized: boolean;
  error: string | null;
  initExperiments: () => Promise<void>;
  saveCurrentRunAsExperiment: (customName?: string) => Promise<ExperimentRecord | null>;
  updateExperimentMeta: (
    id: string,
    updates: { name?: string; notes?: string; tags?: string[] }
  ) => Promise<void>;
  rerunExperiment: (id: string) => Promise<ExperimentRecord | null>;
  deleteExperiment: (id: string) => Promise<void>;
  toggleComparisonId: (id: string) => void;
}

export const useExperimentStore = create<ExperimentStoreState>((set, get) => ({
  experiments: [],
  selectedForComparisonIds: [],
  initialized: false,
  error: null,

  initExperiments: async () => {
    if (get().initialized) return;
    try {
      const list = await loadPersistedExperiments();
      set({
        experiments: list,
        selectedForComparisonIds: list.slice(0, 3).map((e) => e.id),
        initialized: true,
      });
    } catch (err) {
      set({
        initialized: true,
        error: err instanceof Error ? err.message : "Failed to load experiments.",
      });
    }
  },

  saveCurrentRunAsExperiment: async (customName?: string) => {
    const btState = useBacktestStore.getState();
    const result = btState.latestResult;
    const analytics = btState.latestAnalytics;
    const meta = btState.latestMeta;
    const strategy = useStrategyStore
      .getState()
      .strategies.find((s) => s.id === meta?.strategyId);
    const dataset = useMarketDataStore
      .getState()
      .datasets.find((d) => d.metadata.id === meta?.datasetId);

    if (!result || !analytics || !meta || !strategy) return null;

    const id = `exp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const record: ExperimentRecord = {
      id,
      name:
        customName?.trim() ||
        `${meta.strategyName} on ${meta.datasetSymbol}`,
      createdAt: new Date().toISOString(),
      datasetId: meta.datasetId,
      datasetSymbol: meta.datasetSymbol,
      datasetName: meta.datasetName,
      datasetHash: meta.datasetHash,
      currency: meta.currency,
      frequency: dataset?.metadata.frequency ?? "1d",
      isSynthetic: meta.isSynthetic,
      startDate: result.equityCurve[0]?.date ?? "",
      endDate: result.equityCurve[result.equityCurve.length - 1]?.date ?? "",
      strategyId: meta.strategyId,
      strategyName: meta.strategyName,
      strategySnapshot: structuredClone(strategy),
      engineVersion: result.engineVersion,
      analytics,
      result: structuredClone(result),
      notes: "",
      tags: [meta.datasetSymbol, strategy.metadata.category],
    };

    await savePersistedExperiment(record);
    set((state) => ({
      experiments: [record, ...state.experiments],
      selectedForComparisonIds: [
        record.id,
        ...state.selectedForComparisonIds.slice(0, 3),
      ],
    }));

    return record;
  },

  updateExperimentMeta: async (id, updates) => {
    const target = get().experiments.find((e) => e.id === id);
    if (!target) return;
    const updated: ExperimentRecord = {
      ...target,
      ...(updates.name !== undefined ? { name: updates.name } : {}),
      ...(updates.notes !== undefined ? { notes: updates.notes } : {}),
      ...(updates.tags !== undefined ? { tags: updates.tags } : {}),
    };
    await savePersistedExperiment(updated);
    set((state) => ({
      experiments: state.experiments.map((e) => (e.id === id ? updated : e)),
    }));
  },

  rerunExperiment: async (id) => {
    const target = get().experiments.find((e) => e.id === id);
    if (!target) return null;
    const dataset = useMarketDataStore
      .getState()
      .datasets.find((d) => d.metadata.id === target.datasetId);
    if (!dataset) return null;

    const bars = dataset.bars.filter(
      (b) => b.date >= target.startDate && b.date <= target.endDate
    );
    const compiled = compileStrategy(target.strategySnapshot, bars);
    const res = runBacktest(bars, compiled.evaluator, target.result.config);
    const analytics = computePerformanceAnalytics(res);

    useBacktestStore.getState().setBacktestOutput(res, {
      datasetId: target.datasetId,
      datasetSymbol: target.datasetSymbol,
      datasetName: target.datasetName,
      datasetHash: target.datasetHash,
      isSynthetic: target.isSynthetic,
      currency: target.currency,
      strategyId: target.strategyId,
      strategyName: target.strategyName,
      entrySummary: compiled.entrySummary,
      exitSummary: compiled.exitSummary,
      executedAt: new Date().toISOString(),
    });

    return {
      ...target,
      analytics,
      result: res,
    };
  },

  deleteExperiment: async (id) => {
    await deletePersistedExperiment(id);
    set((state) => ({
      experiments: state.experiments.filter((e) => e.id !== id),
      selectedForComparisonIds: state.selectedForComparisonIds.filter(
        (x) => x !== id
      ),
    }));
  },

  toggleComparisonId: (id) => {
    set((state) => {
      const exists = state.selectedForComparisonIds.includes(id);
      return {
        selectedForComparisonIds: exists
          ? state.selectedForComparisonIds.filter((x) => x !== id)
          : [...state.selectedForComparisonIds, id],
      };
    });
  },
}));
