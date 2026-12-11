"use client";

import { create } from "zustand";
import { getSyntheticPresetDatasets } from "@/lib/data/sampleDatasets";
import {
  deletePersistedDataset,
  loadPersistedDatasets,
  savePersistedDataset,
} from "@/lib/storage/indexedDb";
import { useWorkstationStore } from "@/stores/workstationStore";
import type { MarketDataset } from "@/types/market";

export interface MarketDataState {
  datasets: MarketDataset[];
  initialized: boolean;
  loading: boolean;
  error: string | null;
  initDatasets: () => Promise<void>;
  selectDataset: (id: string) => void;
  addDataset: (dataset: MarketDataset) => Promise<void>;
  removeDataset: (id: string) => Promise<void>;
  getActiveDataset: () => MarketDataset | null;
}

export const useMarketDataStore = create<MarketDataState>((set, get) => ({
  datasets: getSyntheticPresetDatasets(),
  initialized: false,
  loading: false,
  error: null,

  initDatasets: async () => {
    if (get().initialized || get().loading) return;
    set({ loading: true, error: null });
    try {
      const presets = getSyntheticPresetDatasets();
      const persisted = await loadPersistedDatasets();
      const presetIds = new Set(presets.map((p) => p.metadata.id));
      const customDatasets = persisted.filter((d) => !presetIds.has(d.metadata.id));
      const allDatasets = [...customDatasets, ...presets];

      set({ datasets: allDatasets, initialized: true, loading: false });

      const workstation = useWorkstationStore.getState();
      const currentActiveId = workstation.activeDatasetId;
      const existing = allDatasets.find((d) => d.metadata.id === currentActiveId);
      if (!existing && allDatasets[0]) {
        workstation.setActiveDataset(
          allDatasets[0].metadata.id,
          allDatasets[0].metadata.symbol
        );
        workstation.setDateRange({
          start: allDatasets[0].metadata.startDate,
          end: allDatasets[0].metadata.endDate,
        });
      }
    } catch (err) {
      set({
        loading: false,
        initialized: true,
        error: err instanceof Error ? err.message : "Failed to initialize datasets.",
      });
    }
  },

  selectDataset: (id: string) => {
    const target = get().datasets.find((d) => d.metadata.id === id);
    if (!target) return;
    const workstation = useWorkstationStore.getState();
    workstation.setActiveDataset(target.metadata.id, target.metadata.symbol);
    workstation.setDateRange({
      start: target.metadata.startDate,
      end: target.metadata.endDate,
    });
    const isCrypto =
      target.metadata.id === "syn-btc" || target.metadata.marketType === "crypto";
    workstation.setAnnualizationFactor(isCrypto ? 365 : 252);
  },

  addDataset: async (dataset: MarketDataset) => {
    await savePersistedDataset(dataset);
    set((state) => ({
      datasets: [dataset, ...state.datasets.filter((d) => d.metadata.id !== dataset.metadata.id)],
      error: null,
    }));
    const workstation = useWorkstationStore.getState();
    workstation.setActiveDataset(dataset.metadata.id, dataset.metadata.symbol);
    workstation.setDateRange({
      start: dataset.metadata.startDate,
      end: dataset.metadata.endDate,
    });
    const isCrypto =
      dataset.metadata.id === "syn-btc" || dataset.metadata.marketType === "crypto";
    workstation.setAnnualizationFactor(isCrypto ? 365 : 252);
  },

  removeDataset: async (id: string) => {
    const target = get().datasets.find((d) => d.metadata.id === id);
    if (!target || target.metadata.source === "synthetic-preset") {
      return;
    }
    await deletePersistedDataset(id);
    const remaining = get().datasets.filter((d) => d.metadata.id !== id);
    set({ datasets: remaining });

    const workstation = useWorkstationStore.getState();
    if (workstation.activeDatasetId === id) {
      const next = remaining[0];
      if (next) {
        workstation.setActiveDataset(next.metadata.id, next.metadata.symbol);
        workstation.setDateRange({
          start: next.metadata.startDate,
          end: next.metadata.endDate,
        });
      } else {
        workstation.setActiveDataset(null, null);
      }
    }
  },

  getActiveDataset: () => {
    const activeId = useWorkstationStore.getState().activeDatasetId;
    const datasets = get().datasets;
    return datasets.find((d) => d.metadata.id === activeId) ?? datasets[0] ?? null;
  },
}));
