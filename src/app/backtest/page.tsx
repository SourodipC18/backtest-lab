"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Play, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { EquityBenchmarkChart } from "@/components/charts/EquityBenchmarkChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { runBacktest } from "@/lib/quant/engine";
import { rsi, sma } from "@/lib/quant/indicators";
import { formatCurrency, formatPercent } from "@/lib/utils/format";
import { useMarketDataStore } from "@/stores/marketDataStore";
import { useWorkstationStore } from "@/stores/workstationStore";
import type {
  BacktestConfig,
  BacktestResult,
  ExecutionTiming,
  PositionSizingMode,
  StrategySignalEvaluator,
} from "@/types/quant";

type QuickStrategyKey = "sma-crossover" | "rsi-reversion" | "buy-and-hold";

export default function BacktestPage() {
  const datasets = useMarketDataStore((s) => s.datasets);
  const initDatasets = useMarketDataStore((s) => s.initDatasets);
  const selectDataset = useMarketDataStore((s) => s.selectDataset);

  const activeDatasetId = useWorkstationStore((s) => s.activeDatasetId);
  const annualizationFactor = useWorkstationStore((s) => s.annualizationFactor);
  const riskFreeRate = useWorkstationStore((s) => s.riskFreeRate);
  const dateRange = useWorkstationStore((s) => s.dateRange);
  const setActiveStrategy = useWorkstationStore((s) => s.setActiveStrategy);

  const [strategyKey, setStrategyKey] = useState<QuickStrategyKey>("sma-crossover");
  const [fastPeriod, setFastPeriod] = useState(20);
  const [slowPeriod, setSlowPeriod] = useState(50);
  const [initialCapital, setInitialCapital] = useState(10_000);
  const [executionTiming, setExecutionTiming] = useState<ExecutionTiming>("next-open");
  const [sizingMode, setSizingMode] = useState<PositionSizingMode>("percent-equity");
  const [sizingPct, setSizingPct] = useState(95);
  const [commissionBps, setCommissionBps] = useState(5);
  const [slippageBps, setSlippageBps] = useState(5);
  const [stopLossPct, setStopLossPct] = useState<number>(8);
  const [takeProfitPct, setTakeProfitPct] = useState<number>(0);
  const [logScale, setLogScale] = useState(false);

  useEffect(() => {
    void initDatasets();
  }, [initDatasets]);

  const activeDataset = useMemo(
    () => datasets.find((d) => d.metadata.id === activeDatasetId) ?? datasets[0] ?? null,
    [datasets, activeDatasetId]
  );

  const filteredBars = useMemo(() => {
    if (!activeDataset) return [];
    return activeDataset.bars.filter(
      (b) => b.date >= dateRange.start && b.date <= dateRange.end
    );
  }, [activeDataset, dateRange]);

  const [lastRunResult, setLastRunResult] = useState<BacktestResult | null>(null);

  const executeSimulation = () => {
    if (filteredBars.length === 0) return;

    const closes = filteredBars.map((b) => b.close);
    const fastSma = sma(closes, Math.max(2, fastPeriod));
    const slowSma = sma(closes, Math.max(fastPeriod + 1, slowPeriod));
    const rsiSeries = rsi(closes, 14);

    const evaluator: StrategySignalEvaluator = ({ barIndex, hasPosition }) => {
      if (strategyKey === "buy-and-hold") {
        return !hasPosition
          ? { action: "buy", reason: "Buy and Hold Entry" }
          : { action: "hold" };
      }

      if (strategyKey === "rsi-reversion") {
        const currRsi = rsiSeries[barIndex];
        if (currRsi === null || currRsi === undefined) return { action: "hold" };
        if (!hasPosition && currRsi < 30) {
          return { action: "buy", reason: `RSI(14) = ${currRsi.toFixed(1)} < 30` };
        }
        if (hasPosition && currRsi > 70) {
          return { action: "sell", reason: `RSI(14) = ${currRsi.toFixed(1)} > 70` };
        }
        return { action: "hold" };
      }

      // SMA Crossover
      if (barIndex < 1) return { action: "hold" };
      const fCurr = fastSma[barIndex];
      const sCurr = slowSma[barIndex];
      const fPrev = fastSma[barIndex - 1];
      const sPrev = slowSma[barIndex - 1];
      if (
        fCurr === null ||
        fCurr === undefined ||
        sCurr === null ||
        sCurr === undefined ||
        fPrev === null ||
        fPrev === undefined ||
        sPrev === null ||
        sPrev === undefined
      ) {
        return { action: "hold" };
      }
      if (!hasPosition && fPrev <= sPrev && fCurr > sCurr) {
        return {
          action: "buy",
          reason: `SMA(${fastPeriod}) crossed above SMA(${slowPeriod})`,
        };
      }
      if (hasPosition && fPrev >= sPrev && fCurr < sCurr) {
        return {
          action: "sell",
          reason: `SMA(${fastPeriod}) crossed below SMA(${slowPeriod})`,
        };
      }
      return { action: "hold" };
    };

    const config: BacktestConfig = {
      initialCapital: Math.max(100, initialCapital),
      executionTiming,
      positionSizing: {
        mode: sizingMode,
        value:
          sizingMode === "percent-equity"
            ? Math.min(1, Math.max(0.05, sizingPct / 100))
            : 1,
        allowFractional: true,
      },
      transactionCosts: {
        commissionMode: commissionBps > 0 ? "bps" : "none",
        commissionValue: Math.max(0, commissionBps),
        minCommission: 0,
        slippageBps: Math.max(0, slippageBps),
      },
      riskControls: {
        stopLossPct: stopLossPct > 0 ? stopLossPct / 100 : null,
        takeProfitPct: takeProfitPct > 0 ? takeProfitPct / 100 : null,
        trailingStopPct: null,
        maxPositionSizePct: null,
        maxPortfolioExposurePct: null,
        maxHoldingBars: null,
        maxPortfolioDrawdownHaltPct: null,
        conservativeSameBarPolicy: "stop-first",
      },
      closeOpenPositionAtEnd: true,
      annualizationFactor,
      riskFreeRate,
      benchmark: "buy-and-hold",
    };

    const labelMap: Record<QuickStrategyKey, string> = {
      "sma-crossover": `SMA(${fastPeriod}/${slowPeriod})`,
      "rsi-reversion": "RSI(14) Mean Rev",
      "buy-and-hold": "Buy & Hold",
    };
    setActiveStrategy(strategyKey, labelMap[strategyKey]);

    const res = runBacktest(filteredBars, evaluator, config);
    setLastRunResult(res);
  };

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="positive">Phase 2 Engine Active</Badge>
              <Badge variant="planned">Phase 3–4 Builder & Full Analytics Upcoming</Badge>
            </div>
            <h1 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
              Backtest Lab Terminal
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Deterministic causal bar-by-bar simulation engine (`Bar t Close → Bar t+1
              Open`). All results below are computed live by the pure TypeScript engine.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/datasets">Change Dataset</Link>
            </Button>
            <Button variant="primary" size="sm" onClick={executeSimulation}>
              <Play className="h-3.5 w-3.5" />
              Run Simulation
            </Button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Panel: Strategy & Execution Parameters */}
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle>Simulation Configuration</CardTitle>
              <Badge variant="info">{filteredBars.length} bars</Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)]">
                  Active Dataset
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
                  Engine Test Strategy
                </label>
                <select
                  value={strategyKey}
                  onChange={(e) => setStrategyKey(e.target.value as QuickStrategyKey)}
                  className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="sma-crossover">SMA Crossover (Trend)</option>
                  <option value="rsi-reversion">RSI(14) Mean Reversion</option>
                  <option value="buy-and-hold">Buy and Hold</option>
                </select>
              </div>

              {strategyKey === "sma-crossover" ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Fast SMA
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={100}
                      value={fastPeriod}
                      onChange={(e) => setFastPeriod(Number(e.target.value) || 20)}
                      className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Slow SMA
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={250}
                      value={slowPeriod}
                      onChange={(e) => setSlowPeriod(Number(e.target.value) || 50)}
                      className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    />
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)]">
                    Initial Capital ($)
                  </label>
                  <input
                    type="number"
                    min={100}
                    step={1000}
                    value={initialCapital}
                    onChange={(e) => setInitialCapital(Number(e.target.value) || 10000)}
                    className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)]">
                    Execution Model
                  </label>
                  <select
                    value={executionTiming}
                    onChange={(e) =>
                      setExecutionTiming(e.target.value as ExecutionTiming)
                    }
                    className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                  >
                    <option value="next-open">Next Bar Open (Safe)</option>
                    <option value="same-close">Same Bar Close (Bias Risk)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)]">
                    Position Sizing
                  </label>
                  <select
                    value={sizingMode}
                    onChange={(e) => setSizingMode(e.target.value as PositionSizingMode)}
                    className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                  >
                    <option value="percent-equity">% of Equity</option>
                    <option value="full-equity">Full Portfolio</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)]">
                    Allocation (%)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    disabled={sizingMode === "full-equity"}
                    value={sizingMode === "full-equity" ? 100 : sizingPct}
                    onChange={(e) => setSizingPct(Number(e.target.value) || 95)}
                    className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)]">
                    Commission (bps)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={commissionBps}
                    onChange={(e) => setCommissionBps(Number(e.target.value) || 0)}
                    className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)]">
                    Slippage (bps)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={slippageBps}
                    onChange={(e) => setSlippageBps(Number(e.target.value) || 0)}
                    className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)]">
                    Stop Loss % (0 = off)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={stopLossPct}
                    onChange={(e) => setStopLossPct(Number(e.target.value) || 0)}
                    className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)]">
                    Take Profit % (0 = off)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    value={takeProfitPct}
                    onChange={(e) => setTakeProfitPct(Number(e.target.value) || 0)}
                    className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                  />
                </div>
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
                      (Synthetic Regime Dataset). Hypothetical results do not represent
                      live trading.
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
                      <CardTitle>Strategy vs. Buy-and-Hold Equity</CardTitle>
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
                          <tr key={tr.id}>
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
                    Configure Parameters & Run Simulation
                  </p>
                  <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">
                    Select a strategy, execution timing, transaction costs, and stop-loss
                    rules on the left, then click <strong>Run Causal Backtest</strong>.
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
