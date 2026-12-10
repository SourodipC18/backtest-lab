"use client";

import { RotateCcw, Sun, Moon } from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useWorkstationStore } from "@/stores/workstationStore";

export default function SettingsPage() {
  const theme = useWorkstationStore((s) => s.theme);
  const setTheme = useWorkstationStore((s) => s.setTheme);
  const annualizationFactor = useWorkstationStore((s) => s.annualizationFactor);
  const setAnnualizationFactor = useWorkstationStore((s) => s.setAnnualizationFactor);
  const riskFreeRate = useWorkstationStore((s) => s.riskFreeRate);
  const setRiskFreeRate = useWorkstationStore((s) => s.setRiskFreeRate);
  const dateRange = useWorkstationStore((s) => s.dateRange);
  const setDateRange = useWorkstationStore((s) => s.setDateRange);
  const resetPreferences = useWorkstationStore((s) => s.resetPreferences);

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="positive">Operational</Badge>
              <Badge variant="default">LocalStorage Persisted</Badge>
            </div>
            <h1 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
              Workstation Settings
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Configure appearance and quantitative calculation conventions stored locally
              in your browser.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={resetPreferences}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </Button>
        </div>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>
                Dark mode is optimized for extended quantitative terminal sessions.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button
              variant={theme === "dark" ? "primary" : "outline"}
              size="md"
              onClick={() => setTheme("dark")}
            >
              <Moon className="h-4 w-4" />
              Dark Terminal (Default)
            </Button>
            <Button
              variant={theme === "light" ? "primary" : "outline"}
              size="md"
              onClick={() => setTheme("light")}
            >
              <Sun className="h-4 w-4" />
              Light Institutional
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Quantitative Conventions</CardTitle>
              <CardDescription>
                Applied across Sharpe, Sortino, Volatility, and CAGR calculations.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                Annualization Convention (Trading Periods / Year)
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  variant={annualizationFactor === 252 ? "primary" : "outline"}
                  size="sm"
                  onClick={() => setAnnualizationFactor(252)}
                >
                  252 — Equities / ETFs
                </Button>
                <Button
                  variant={annualizationFactor === 365 ? "primary" : "outline"}
                  size="sm"
                  onClick={() => setAnnualizationFactor(365)}
                >
                  365 — Continuous / Crypto
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="risk-free-rate"
                  className="block text-xs font-medium text-[var(--text-primary)]"
                >
                  Default Risk-Free Rate (%)
                </label>
                <input
                  id="risk-free-rate"
                  type="number"
                  step="0.25"
                  min="0"
                  max="25"
                  value={Number((riskFreeRate * 100).toFixed(2))}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 25) {
                      setRiskFreeRate(parsed / 100);
                    }
                  }}
                  className="font-num mt-1.5 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-blue)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="range-start"
                  className="block text-xs font-medium text-[var(--text-primary)]"
                >
                  Default Start Date
                </label>
                <input
                  id="range-start"
                  type="date"
                  value={dateRange.start}
                  onChange={(e) =>
                    setDateRange({ ...dateRange, start: e.target.value })
                  }
                  className="font-num mt-1.5 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-blue)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="range-end"
                  className="block text-xs font-medium text-[var(--text-primary)]"
                >
                  Default End Date
                </label>
                <input
                  id="range-end"
                  type="date"
                  value={dateRange.end}
                  onChange={(e) =>
                    setDateRange({ ...dateRange, end: e.target.value })
                  }
                  className="font-num mt-1.5 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-blue)] focus:outline-none"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </WorkstationShell>
  );
}
