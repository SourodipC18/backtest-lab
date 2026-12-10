"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  ArrowRight,
  Database,
  FlaskConical,
  Settings,
  Save,
} from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/state-panels";
import { WORKSPACE_NAV_ITEMS } from "@/lib/navigation";
import { formatCurrency, formatPercent, formatRatio } from "@/lib/utils/format";
import { useBacktestStore } from "@/stores/backtestStore";
import { useExperimentStore } from "@/stores/experimentStore";
import { useMarketDataStore } from "@/stores/marketDataStore";
import { useStrategyStore } from "@/stores/strategyStore";
import { useWorkstationStore } from "@/stores/workstationStore";

const PHASES = [
  { id: "Phase 0", name: "Project Foundation & Design System", status: "Verified" },
  { id: "Phase 1", name: "Market Data Infrastructure", status: "Verified" },
  { id: "Phase 2", name: "Quantitative Backtesting Engine", status: "Verified" },
  { id: "Phase 3", name: "Visual Strategy Builder", status: "Verified" },
  { id: "Phase 4", name: "Institutional Performance & Risk Analytics", status: "Verified" },
  { id: "Phase 5", name: "Monte Carlo, Stress Testing & Optimization", status: "Verified" },
  { id: "Phase 6", name: "Advanced Research Workspace", status: "Verified" },
  { id: "Phase 7", name: "Market Data Integrations & Exports", status: "Verified" },
  { id: "Phase 8", name: "Production Hardening & Deployment", status: "Verified" },
];

export default function DashboardPage() {
  const annualizationFactor = useWorkstationStore((s) => s.annualizationFactor);
  const riskFreeRate = useWorkstationStore((s) => s.riskFreeRate);
  const dateRange = useWorkstationStore((s) => s.dateRange);

  const datasets = useMarketDataStore((s) => s.datasets);
  const initDatasets = useMarketDataStore((s) => s.initDatasets);

  const strategies = useStrategyStore((s) => s.strategies);
  const initStrategies = useStrategyStore((s) => s.initStrategies);

  const latestResult = useBacktestStore((s) => s.latestResult);
  const latestAnalytics = useBacktestStore((s) => s.latestAnalytics);
  const latestMeta = useBacktestStore((s) => s.latestMeta);

  const experiments = useExperimentStore((s) => s.experiments);
  const initExperiments = useExperimentStore((s) => s.initExperiments);

  useEffect(() => {
    void initDatasets();
    void initStrategies();
    void initExperiments();
  }, [initDatasets, initStrategies, initExperiments]);

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="positive">All 8 Phases Operational</Badge>
              <Badge variant="default">{datasets.length} Datasets</Badge>
              <Badge variant="default">{strategies.length} Strategies</Badge>
              <Badge variant="default">{experiments.length} Experiments</Badge>
            </div>
            <h1 className="mt-2 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              Quantitative Research Workstation
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Local-first research environment. All metrics on this dashboard originate
              strictly from your persisted datasets, strategies, and executed experiments.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/settings">
                <Settings className="h-3.5 w-3.5" />
                Preferences
              </Link>
            </Button>
            <Button asChild variant="primary" size="sm">
              <Link href="/backtest">
                <Database className="h-3.5 w-3.5" />
                Open Backtest Lab
              </Link>
            </Button>
          </div>
        </div>

        {/* Dynamic Library & Convention Summary */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Dataset Library
              </div>
              <div className="font-num mt-1.5 text-lg font-semibold text-[var(--text-primary)]">
                {datasets.length} datasets
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                8 synthetic regimes + local imports
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Strategy Library
              </div>
              <div className="font-num mt-1.5 text-lg font-semibold text-[var(--text-primary)]">
                {strategies.length} strategies
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                10 templates + custom rules
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Saved Experiments
              </div>
              <div className="font-num mt-1.5 text-lg font-semibold text-[var(--text-primary)]">
                {experiments.length} runs
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                Persisted in IndexedDB
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Conventions
              </div>
              <div className="font-num mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                {annualizationFactor}d · Rf {(riskFreeRate * 100).toFixed(2)}%
              </div>
              <div className="font-num mt-1 text-[11px] text-[var(--text-secondary)]">
                {dateRange.start} → {dateRange.end}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Dynamic Latest Backtest & Recent Experiments */}
        <div className="grid gap-4 lg:grid-cols-2">
          {latestResult && latestAnalytics && latestMeta ? (
            <Card>
              <CardHeader>
                <CardTitle>Latest Backtest Result</CardTitle>
                <Badge variant="info">
                  {latestMeta.strategyName} · {latestMeta.datasetSymbol}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3 p-4 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">Final Equity</div>
                    <div className="font-num font-semibold">
                      {formatCurrency(latestResult.summary.finalEquity)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">Total Return</div>
                    <div className="font-num font-semibold">
                      {formatPercent(latestAnalytics.totalReturn)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">Sharpe / MaxDD</div>
                    <div className="font-num font-semibold">
                      {formatRatio(latestAnalytics.sharpeRatio)} /{" "}
                      {formatPercent(latestAnalytics.drawdown.maxDrawdown)}
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button asChild variant="primary" size="sm">
                    <Link href="/analytics">Inspect Analytics</Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/experiments">
                      <Save className="h-3.5 w-3.5" />
                      Save Experiment
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              title="No Executed Backtests Yet"
              description="Run your first causal backtest in Backtest Lab or Analytics to inspect live performance, risk, and Monte Carlo results."
              actionLabel="Launch Backtest Lab"
              actionHref="/backtest"
            />
          )}

          {experiments.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Recent Saved Experiments</CardTitle>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/experiments">View All</Link>
                </Button>
              </CardHeader>
              <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
                {experiments.slice(0, 4).map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-center justify-between px-4 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--text-primary)]">
                        {exp.name}
                      </div>
                      <div className="font-num text-[10px] text-[var(--text-muted)]">
                        {exp.datasetSymbol} · {exp.analytics.totalClosedTrades} trades
                      </div>
                    </div>
                    <div className="font-num text-right">
                      <div
                        className={
                          (exp.analytics.totalReturn ?? 0) >= 0
                            ? "text-[var(--accent-emerald)]"
                            : "text-[var(--accent-red)]"
                        }
                      >
                        {formatPercent(exp.analytics.totalReturn)}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        Sharpe {formatRatio(exp.analytics.sharpeRatio)}
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              title="No Saved Experiments Yet"
              description="Save completed backtest runs to build a reproducible research history and compare multiple strategies side by side."
              actionLabel="Open Experiment History"
              actionHref="/experiments"
            />
          )}
        </div>

        {/* Phase Implementation Tracker & Workspace Index */}
        <div className="grid gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>Sequential Phase Roadmap</CardTitle>
              <Badge variant="positive">Production Hardened</Badge>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
              {PHASES.map((phase) => (
                <div
                  key={phase.id}
                  className="flex items-center justify-between px-4 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    {phase.status === "Active" || phase.status === "Verified" ? (
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent-emerald)]" />
                    ) : (
                      <Clock className="h-4 w-4 text-[var(--text-muted)]" />
                    )}
                    <span className="font-num font-semibold text-[var(--text-primary)]">
                      {phase.id}
                    </span>
                    <span className="text-[var(--text-secondary)]">{phase.name}</span>
                  </div>
                  <Badge
                    variant={
                      phase.status === "Active" || phase.status === "Verified"
                        ? "positive"
                        : "planned"
                    }
                  >
                    {phase.status}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>Workstation Modules</CardTitle>
              <FlaskConical className="h-4 w-4 text-[var(--accent-blue)]" />
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2">
              {WORKSPACE_NAV_ITEMS.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="group flex items-center justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs hover:border-[var(--border-strong)]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                      <span className="truncate">{item.label}</span>
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {item.status === "ready" ? "Operational" : `${item.phase} · Planned`}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)]" />
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </WorkstationShell>
  );
}
