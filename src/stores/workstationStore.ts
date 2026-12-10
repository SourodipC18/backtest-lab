"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { DateRangeSelection, ThemeMode } from "@/types/workstation";

export interface WorkstationState {
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  commandPaletteOpen: boolean;
  activeDatasetId: string | null;
  activeDatasetName: string | null;
  activeStrategyId: string | null;
  activeStrategyName: string | null;
  dateRange: DateRangeSelection;
  annualizationFactor: 252 | 365;
  riskFreeRate: number;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setActiveDataset: (id: string | null, name: string | null) => void;
  setActiveStrategy: (id: string | null, name: string | null) => void;
  setDateRange: (range: DateRangeSelection) => void;
  setAnnualizationFactor: (factor: 252 | 365) => void;
  setRiskFreeRate: (rate: number) => void;
  resetPreferences: () => void;
}

const DEFAULT_PREFERENCES = {
  theme: "dark" as ThemeMode,
  sidebarCollapsed: false,
  activeDatasetId: null as string | null,
  activeDatasetName: null as string | null,
  activeStrategyId: null as string | null,
  activeStrategyName: null as string | null,
  dateRange: {
    start: "2021-01-01",
    end: "2025-12-31",
  },
  annualizationFactor: 252 as 252 | 365,
  riskFreeRate: 0.04,
};

const noopStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export const useWorkstationStore = create<WorkstationState>()(
  persist(
    (set) => ({
      ...DEFAULT_PREFERENCES,
      commandPaletteOpen: false,
      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((state) => ({ theme: state.theme === "dark" ? "light" : "dark" })),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
      setActiveDataset: (activeDatasetId, activeDatasetName) =>
        set({ activeDatasetId, activeDatasetName }),
      setActiveStrategy: (activeStrategyId, activeStrategyName) =>
        set({ activeStrategyId, activeStrategyName }),
      setDateRange: (dateRange) => set({ dateRange }),
      setAnnualizationFactor: (annualizationFactor) => set({ annualizationFactor }),
      setRiskFreeRate: (riskFreeRate) => set({ riskFreeRate }),
      resetPreferences: () => set({ ...DEFAULT_PREFERENCES }),
    }),
    {
      name: "backtestlab-workstation-prefs-v1",
      storage: createJSONStorage(() =>
        typeof window !== "undefined" ? window.localStorage : noopStorage
      ),
      partialize: (state) => ({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
        activeDatasetId: state.activeDatasetId,
        activeDatasetName: state.activeDatasetName,
        activeStrategyId: state.activeStrategyId,
        activeStrategyName: state.activeStrategyName,
        dateRange: state.dateRange,
        annualizationFactor: state.annualizationFactor,
        riskFreeRate: state.riskFreeRate,
      }),
    }
  )
);
