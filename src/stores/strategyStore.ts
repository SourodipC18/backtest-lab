"use client";

import { create } from "zustand";
import { getStarterStrategyTemplates } from "@/lib/quant/strategyTemplates";
import {
  deletePersistedStrategy,
  loadPersistedStrategies,
  savePersistedStrategy,
} from "@/lib/storage/indexedDb";
import { validateStrategyDefinition } from "@/lib/validation/strategySchema";
import { useWorkstationStore } from "@/stores/workstationStore";
import type { StrategyDefinition } from "@/types/strategy";

export interface StrategyStoreState {
  strategies: StrategyDefinition[];
  initialized: boolean;
  loading: boolean;
  error: string | null;
  initStrategies: () => Promise<void>;
  selectStrategy: (id: string) => void;
  saveStrategy: (strategy: StrategyDefinition) => Promise<StrategyDefinition>;
  duplicateStrategy: (id: string, customName?: string) => Promise<StrategyDefinition | null>;
  renameStrategy: (id: string, newName: string) => Promise<void>;
  deleteStrategy: (id: string) => Promise<void>;
  importStrategyJson: (rawJson: string) => Promise<StrategyDefinition>;
  resetTemplate: (id: string) => Promise<StrategyDefinition | null>;
  getActiveStrategy: () => StrategyDefinition | null;
}

export const useStrategyStore = create<StrategyStoreState>((set, get) => ({
  strategies: getStarterStrategyTemplates(),
  initialized: false,
  loading: false,
  error: null,

  initStrategies: async () => {
    if (get().initialized || get().loading) return;
    set({ loading: true, error: null });
    try {
      const templates = getStarterStrategyTemplates();
      const persisted = await loadPersistedStrategies();
      const persistedMap = new Map(persisted.map((s) => [s.id, s]));

      const mergedTemplates = templates.map((tpl) => persistedMap.get(tpl.id) ?? tpl);
      const templateIds = new Set(templates.map((t) => t.id));
      const custom = persisted.filter((s) => !templateIds.has(s.id));
      const all = [...custom, ...mergedTemplates];

      set({ strategies: all, initialized: true, loading: false });

      const workstation = useWorkstationStore.getState();
      const activeId = workstation.activeStrategyId;
      const found = all.find((s) => s.id === activeId);
      if (!found && all[0]) {
        workstation.setActiveStrategy(all[0].id, all[0].metadata.name);
      }
    } catch (err) {
      set({
        loading: false,
        initialized: true,
        error: err instanceof Error ? err.message : "Failed to load strategies.",
      });
    }
  },

  selectStrategy: (id: string) => {
    const target = get().strategies.find((s) => s.id === id);
    if (!target) return;
    useWorkstationStore.getState().setActiveStrategy(target.id, target.metadata.name);
  },

  saveStrategy: async (strategy: StrategyDefinition) => {
    const check = validateStrategyDefinition(strategy);
    if (!check.ok) {
      throw new Error(check.error);
    }

    const updated: StrategyDefinition = {
      ...check.data,
      metadata: {
        ...check.data.metadata,
        id: check.data.id,
        updatedAt: new Date().toISOString(),
      },
    };

    await savePersistedStrategy(updated);
    set((state) => {
      const exists = state.strategies.some((s) => s.id === updated.id);
      const next = exists
        ? state.strategies.map((s) => (s.id === updated.id ? updated : s))
        : [updated, ...state.strategies];
      return { strategies: next, error: null };
    });

    const workstation = useWorkstationStore.getState();
    if (workstation.activeStrategyId === updated.id) {
      workstation.setActiveStrategy(updated.id, updated.metadata.name);
    }
    return updated;
  },

  duplicateStrategy: async (id: string, customName?: string) => {
    const source = get().strategies.find((s) => s.id === id);
    if (!source) return null;
    const now = new Date().toISOString();
    const newId = `strat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const copyName = customName?.trim() || `${source.metadata.name} (Copy)`;
    const cloned: StrategyDefinition = {
      ...structuredClone(source),
      id: newId,
      metadata: {
        ...source.metadata,
        id: newId,
        name: copyName,
        isTemplate: false,
        createdAt: now,
        updatedAt: now,
      },
    };
    await savePersistedStrategy(cloned);
    set((state) => ({ strategies: [cloned, ...state.strategies] }));
    useWorkstationStore.getState().setActiveStrategy(cloned.id, cloned.metadata.name);
    return cloned;
  },

  renameStrategy: async (id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const target = get().strategies.find((s) => s.id === id);
    if (!target) return;
    await get().saveStrategy({
      ...target,
      metadata: {
        ...target.metadata,
        name: trimmed,
      },
    });
  },

  deleteStrategy: async (id: string) => {
    const target = get().strategies.find((s) => s.id === id);
    if (!target || target.metadata.isTemplate) return;
    await deletePersistedStrategy(id);
    const remaining = get().strategies.filter((s) => s.id !== id);
    set({ strategies: remaining });

    const workstation = useWorkstationStore.getState();
    if (workstation.activeStrategyId === id) {
      const next = remaining[0];
      if (next) {
        workstation.setActiveStrategy(next.id, next.metadata.name);
      } else {
        workstation.setActiveStrategy(null, null);
      }
    }
  },

  importStrategyJson: async (rawJson: string) => {
    const parsed: unknown = JSON.parse(rawJson);
    const check = validateStrategyDefinition(parsed);
    if (!check.ok) {
      throw new Error(`Invalid strategy JSON: ${check.error}`);
    }
    const now = new Date().toISOString();
    const newId = `strat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const imported: StrategyDefinition = {
      ...check.data,
      id: newId,
      metadata: {
        ...check.data.metadata,
        id: newId,
        isTemplate: false,
        createdAt: now,
        updatedAt: now,
      },
    };
    await savePersistedStrategy(imported);
    set((state) => ({ strategies: [imported, ...state.strategies] }));
    useWorkstationStore.getState().setActiveStrategy(imported.id, imported.metadata.name);
    return imported;
  },

  resetTemplate: async (id: string) => {
    const original = getStarterStrategyTemplates().find((t) => t.id === id);
    if (!original) return null;
    await deletePersistedStrategy(id);
    set((state) => ({
      strategies: state.strategies.map((s) => (s.id === id ? original : s)),
    }));
    useWorkstationStore.getState().setActiveStrategy(original.id, original.metadata.name);
    return original;
  },

  getActiveStrategy: () => {
    const activeId = useWorkstationStore.getState().activeStrategyId;
    const list = get().strategies;
    return list.find((s) => s.id === activeId) ?? list[0] ?? null;
  },
}));
