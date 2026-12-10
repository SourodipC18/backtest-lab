"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Play, AlertTriangle, CheckCircle2, Info, Sliders } from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { EquityBenchmarkChart } from "@/components/charts/EquityBenchmarkChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { runBacktest } from "@/lib/quant/engine";
import { compileStrategy, summarizeRuleNode } from "@/lib/quant/ruleCompiler";
import { formatCurrency, formatPercent } from "@/lib/utils/format";
import { useBacktestStore } from "@/stores/backtestStore";
import { useExperimentStore } from "@/stores/experimentStore";
import { useMarketDataStore } from "@/stores/marketDataStore";
import { useStrategyStore } from "@/stores/strategyStore";
import { useWorkstationStore } from "@/stores/workstationStore";
import type { ExecutionTiming } from "@/types/quant";

export default function BacktestPage() {
  const datasets = useMarketDataStore((s) => s.datasets);
  const initDatasets = useMarketDataStore((s) => s.initDatasets);
  const selectDataset = useMarketDataStore((s) => s.selectDataset);

  const strategies = useStrategyStore((s) => s.strategies);
  const initStrategies = useStrategyStore((s) => s.initStrategies);
  const selectStrategy = useStrategyStore((s) => s.selectStrategy);

  const activeDatasetId = useWorkstationStore((s) => s.activeDatasetId);
  const activeStrategyId = useWorkstationStore((s) => s.activeStrategyId);
  const annualizationFactor = useWorkstationStore((s) => s.annualizationFactor);
  const riskFreeRate = useWorkstationStore((s) => s.riskFreeRate);
  const dateRange = useWorkstationStore((s) => s.dateRange);

  const [executionOverride, setExecutionOverride] = useState<ExecutionTiming | null>(
    null
  );
  const [logScale, setLogScale] = useState(false);

  const lastRunResult = useBacktestStore((s) => s.latestResult);
  const selectedTradeId = useBacktestStore((s) => s.selectedTradeId);
  const setSelectedTradeId = useBacktestStore((s) => s.setSelectedTradeId);
  const setBacktestOutput = useBacktestStore((s) => s.setBacktestOutput);
  const saveCurrentRunAsExperiment = useExperimentStore(
    (s) => s.saveCurrentRunAsExperiment
  );
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    void initDatasets();
    void initStrategies();
  }, [initDatasets, initStrategies]);

  const activeDataset = useMemo(
    () => datasets.find((d) => d.metadata.id === activeDatasetId) ?? datasets[0] ?? null,
    [datasets, activeDatasetId]
  );

  const activeStrategy = useMemo(
    () =>
      strategies.find((s) => s.id === activeStrategyId) ?? strategies[0] ?? null,
    [strategies, activeStrategyId]
  );

  const filteredBars = useMemo(() => {
    if (!activeDataset) return [];
    return activeDataset.bars.filter(
      (b) => b.date >= dateRange.start && b.date <= dateRange.end
    );
  }, [activeDataset, dateRange]);

  const executeSimulation = () => {
    if (!activeStrategy || !activeDataset || filteredBars.length === 0) return;
    const compiled = compileStrategy(activeStrategy, filteredBars);
    const config = {
      ...activeStrategy.backtestConfig,
      executionTiming: executionOverride ?? activeStrategy.backtestConfig.executionTiming,
      annualizationFactor,
      riskFreeRate,
    };
    const res = runBacktest(filteredBars, compiled.evaluator, config);
    setBacktestOutput(res, {
      datasetId: activeDataset.metadata.id,
      datasetSymbol: activeDataset.metadata.symbol,
      datasetName: activeDataset.metadata.name,
      datasetHash: activeDataset.metadata.contentHash,
      isSynthetic: activeDataset.metadata.isSynthetic,
      currency: activeDataset.metadata.currency,
      strategyId: activeStrategy.id,
      strategyName: activeStrategy.metadata.name,
      entrySummary: compiled.entrySummary,
      exitSummary: compiled.exitSummary,
      executedAt: new Date().toISOString(),
    });
  };

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="positive">Phase 2 Engine Active</Badge>
              <Badge variant="positive">Phase 3 Strategies Integrated</Badge>
            </div>
            <h1 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
              Backtest Lab Terminal
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Run any template or custom AST strategy from Strategy Builder through the
              causal bar-by-bar simulation engine.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {lastRunResult ? (
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  const saved = await saveCurrentRunAsExperiment();
                  if (saved) setSavedNotice(true);
                }}
              >
                {savedNotice ? "Saved to History" : "Save Experiment"}
              </Button>
            ) : null}
            <Button asChild variant="outline" size="sm">
              <Link href="/analytics">Performance Analytics</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/strategy-builder">
                <Sliders className="h-3.5 w-3.5" />
                Edit Strategy Rules
              </Link>
            </Button>
            <Button variant="primary" size="sm" onClick={executeSimulation}>
              <Play className="h-3.5 w-3.5" />
              Run Simulation
            </Button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Panel */}
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle>Run Configuration</CardTitle>
              <Badge variant="info">{filteredBars.length} bars</Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)]">
                  Dataset
                </label>
                <select
                  value={activeDataset?.metadata.id ?? ""}
                  onChange={(e) => selectDataset(e.target.value)}
                  className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  {datasets.map((ds) => (
                    <option key={ds.metadata.id} value={ds.metadata.id}>
                      {ds.metadata.symbol} — {ds.metadata.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--text-secondary)]">
                  Strategy (Template or Saved)
                </label>
                <select
                  value={activeStrategy?.id ?? ""}
                  onChange={(e) => {
                    selectStrategy(e.target.value);
                    setExecutionOverride(null);
                  }}
                  className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  {strategies.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.metadata.name} {s.metadata.isTemplate ? "(Template)" : "(Custom)"}
                    </option>
                  ))}
                </select>
              </div>

              {activeStrategy ? (
                <div className="space-y-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-[11px]">
                  <div>
                    <span className="font-semibold text-[var(--text-muted)]">Entry: </span>
                    <span className="font-num text-[var(--text-primary)]">
                      {summarizeRuleNode(activeStrategy.entryRule)}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-[var(--text-muted)]">Exit: </span>
                    <span className="font-num text-[var(--text-primary)]">
                      {summarizeRuleNode(activeStrategy.exitRule)}
                    </span>
                  </div>
                  <div className="font-num flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-2 text-[10px] text-[var(--text-secondary)]">
                    <span>Cap: {formatCurrency(activeStrategy.backtestConfig.initialCapital, "USD", 0)}</span>
                    <span>·</span>
                    <span>Sizing: {activeStrategy.backtestConfig.positionSizing.mode}</span>
                    <span>·</span>
                    <span>Slip: {activeStrategy.backtestConfig.transactionCosts.slippageBps} bps</span>
                  </div>
                </div>
              ) : null}

              <div>
                <label className="block text-[11px] text-[var(--text-secondary)]">
                  Execution Model
                </label>
                <select
                  value={
                    executionOverride ??
                    activeStrategy?.backtestConfig.executionTiming ??
                    "next-open"
                  }
                  onChange={(e) =>
                    setExecutionOverride(e.target.value as ExecutionTiming)
                  }
                  className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
                >
                  <option value="next-open">Next Bar Open (Safe)</option>
                  <option value="same-close">Same Bar Close (Bias Warning)</option>
                </select>
              </div>

              <Button
                variant="primary"
                size="md"
                className="w-full"
                onClick={executeSimulation}
              >
                <Play className="h-3.5 w-3.5" />
                Run Causal Backtest
              </Button>
            </CardContent>
          </Card>

          {/* Right Panel: Chart & Summary */}
          <div className="space-y-4 lg:col-span-8">
            {lastRunResult ? (
              <>
                {lastRunResult.warnings.length > 0 ? (
                  <div className="space-y-1.5">
                    {lastRunResult.warnings.map((w) => (
                      <div
                        key={w}
                        className="flex items-start gap-2 rounded-md border border-[var(--accent-amber)]/40 bg-[var(--accent-amber)]/10 px-3 py-2 text-xs text-[var(--accent-amber)]"
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                ) : null}

                {activeDataset?.metadata.isSynthetic ? (
                  <div className="flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                    <Info className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                    <span>
                      Simulated on <strong>{activeDataset.metadata.symbol}</strong>{" "}
                      (Synthetic Regime Dataset). Hypothetical results do not guarantee
                      future returns.
                    </span>
                  </div>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-4">
                  <Card>
                    <CardContent className="p-3">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Final Equity
                      </div>
                      <div className="font-num mt-1 text-base font-semibold text-[var(--text-primary)]">
                        {formatCurrency(lastRunResult.summary.finalEquity)}
                      </div>
                      <div
                        className={`font-num text-[11px] ${
                          (lastRunResult.summary.totalReturn ?? 0) >= 0
                            ? "text-[var(--accent-emerald)]"
                            : "text-[var(--accent-red)]"
                        }`}
                      >
                        {formatPercent(lastRunResult.summary.totalReturn)}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-3">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Benchmark Return
                      </div>
                      <div className="font-num mt-1 text-base font-semibold text-[var(--text-primary)]">
                        {formatCurrency(lastRunResult.summary.benchmarkFinalEquity)}
                      </div>
                      <div className="font-num text-[11px] text-[var(--text-secondary)]">
                        {formatPercent(lastRunResult.summary.benchmarkTotalReturn)}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-3">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Max Drawdown
                      </div>
                      <div className="font-num mt-1 text-base font-semibold text-[var(--accent-red)]">
                        {formatPercent(lastRunResult.summary.maxDrawdown)}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        Peak-to-trough
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-3">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Closed Trades & Costs
                      </div>
                      <div className="font-num mt-1 text-base font-semibold text-[var(--text-primary)]">
                        {lastRunResult.summary.totalTrades} trades
                      </div>
                      <div className="font-num text-[11px] text-[var(--text-secondary)]">
                        Win: {formatPercent(lastRunResult.summary.winRate, 1, false)} · Costs:{" "}
                        {formatCurrency(lastRunResult.summary.totalTransactionCosts)}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <CardTitle>Strategy vs. Benchmark Equity</CardTitle>
                      <Badge variant="positive">
                        <CheckCircle2 className="h-3 w-3" />
                        Reconciled
                      </Badge>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setLogScale((v) => !v)}
                    >
                      Scale: {logScale ? "Log" : "Linear"}
                    </Button>
                  </CardHeader>
                  <CardContent className="p-3">
                    <EquityBenchmarkChart
                      equityCurve={lastRunResult.equityCurve}
                      trades={lastRunResult.trades}
                      selectedTradeId={selectedTradeId}
                      logScale={logScale}
                      height={320}
                    />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Executed Trades ({lastRunResult.trades.length})</CardTitle>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Engine v{lastRunResult.engineVersion}
                    </span>
                  </CardHeader>
                  <CardContent className="max-h-72 overflow-auto p-0">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[10px] uppercase text-[var(--text-muted)]">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Entry</th>
                          <th className="px-3 py-2">Exit</th>
                          <th className="px-3 py-2">Qty</th>
                          <th className="px-3 py-2">Net P&L</th>
                          <th className="px-3 py-2">Return</th>
                          <th className="px-3 py-2">Exit Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {lastRunResult.trades.map((tr) => (
                          <tr
                            key={tr.id}
                            onClick={() =>
                              setSelectedTradeId(selectedTradeId === tr.id ? null : tr.id)
                            }
                            className={`cursor-pointer ${
                              selectedTradeId === tr.id
                                ? "bg-[var(--accent-blue)]/15"
                                : "hover:bg-[var(--bg-elevated)]/60"
                            }`}
                          >
                            <td className="font-num px-3 py-1.5">{tr.id}</td>
                            <td className="font-num px-3 py-1.5">
                              {tr.entryDate} @ {tr.entryPrice.toFixed(2)}
                            </td>
                            <td className="font-num px-3 py-1.5">
                              {tr.exitDate ?? "Open"}{" "}
                              {tr.exitPrice !== null ? `@ ${tr.exitPrice.toFixed(2)}` : ""}
                            </td>
                            <td className="font-num px-3 py-1.5">
                              {tr.quantity.toFixed(2)}
                            </td>
                            <td
                              className={`font-num px-3 py-1.5 ${
                                tr.netPnl >= 0
                                  ? "text-[var(--accent-emerald)]"
                                  : "text-[var(--accent-red)]"
                              }`}
                            >
                              {formatCurrency(tr.netPnl)}
                            </td>
                            <td
                              className={`font-num px-3 py-1.5 ${
                                tr.returnPct >= 0
                                  ? "text-[var(--accent-emerald)]"
                                  : "text-[var(--accent-red)]"
                              }`}
                            >
                              {formatPercent(tr.returnPct)}
                            </td>
                            <td className="px-3 py-1.5 text-[var(--text-secondary)]">
                              {tr.exitReason}
                            </td>
                          </tr>
                        ))}
                        {lastRunResult.trades.length === 0 ? (
                          <tr>
                            <td
                              colSpan={7}
                              className="px-3 py-6 text-center text-xs text-[var(--text-muted)]"
                            >
                              Zero trades executed for this configuration.
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </>
            ) : (
              <Card>
                <CardContent className="flex h-80 flex-col items-center justify-center p-6 text-center">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Select Strategy & Run Simulation
                  </p>
                  <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">
                    Choose a dataset and any template or custom strategy on the left,
                    then click <strong>Run Causal Backtest</strong>.
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    className="mt-4"
                    onClick={executeSimulation}
                  >
                    <Play className="h-3.5 w-3.5" />
                    Run Causal Backtest
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </WorkstationShell>
  );
}
