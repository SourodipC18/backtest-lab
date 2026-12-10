"use client";

import { useEffect, useState } from "react";
import { Dices, Play, Square, AlertTriangle, Activity } from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { MonteCarloFanChart } from "@/components/charts/MonteCarloFanChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuantWorker } from "@/hooks/useQuantWorker";
import { runStressTestSuite } from "@/lib/quant/stressTesting";
import { formatCurrency, formatPercent, formatRatio } from "@/lib/utils/format";
import { useBacktestStore } from "@/stores/backtestStore";
import { useMarketDataStore } from "@/stores/marketDataStore";
import { useStrategyStore } from "@/stores/strategyStore";
import { useWorkstationStore } from "@/stores/workstationStore";
import type {
  MonteCarloMethod,
  MonteCarloResult,
  StressScenarioResult,
} from "@/types/phase5";

export default function MonteCarloPage() {
  const initDatasets = useMarketDataStore((s) => s.initDatasets);
  const getActiveDataset = useMarketDataStore((s) => s.getActiveDataset);
  const initStrategies = useStrategyStore((s) => s.initStrategies);
  const getActiveStrategy = useStrategyStore((s) => s.getActiveStrategy);
  const dateRange = useWorkstationStore((s) => s.dateRange);

  const latestResult = useBacktestStore((s) => s.latestResult);
  const runActiveBacktest = useBacktestStore((s) => s.runActiveBacktest);

  const { running, progress, error, result, execute, cancel } =
    useQuantWorker<MonteCarloResult>();

  const [method, setMethod] = useState<MonteCarloMethod>("trade-bootstrap");
  const [numPaths, setNumPaths] = useState(1000);
  const [seed, setSeed] = useState(42);
  const [blockLength, setBlockLength] = useState(10);
  const [confidenceLevel, setConfidenceLevel] = useState<0.95 | 0.99>(0.95);
  const [capitalLossThresholdPct, setCapitalLossThresholdPct] = useState(20);
  const [showSamplePaths, setShowSamplePaths] = useState(true);
  const [stressResults, setStressResults] = useState<StressScenarioResult[]>([]);

  useEffect(() => {
    void initDatasets();
    void initStrategies();
  }, [initDatasets, initStrategies]);

  const handleRunMonteCarlo = () => {
    const bt = latestResult ?? runActiveBacktest();
    if (!bt) return;
    execute({
      type: "monte-carlo",
      backtest: bt,
      params: {
        method,
        numPaths,
        seed,
        blockLength,
        initialCapital: bt.config.initialCapital,
        confidenceLevel,
        capitalLossThresholdPct: capitalLossThresholdPct / 100,
      },
    });
  };

  const handleRunStressTests = () => {
    const dataset = getActiveDataset();
    const strategy = getActiveStrategy();
    if (!dataset || !strategy) return;
    const filtered = dataset.bars.filter(
      (b) => b.date >= dateRange.start && b.date <= dateRange.end
    );
    const barsToUse = filtered.length > 0 ? filtered : dataset.bars;
    setStressResults(runStressTestSuite(barsToUse, strategy));
  };

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="positive">Phase 5 Active</Badge>
              <Badge variant="default">Web Worker · Seeded PRNG</Badge>
            </div>
            <h1 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
              Monte Carlo & Stress Testing Laboratory
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Evaluate path-dependency, tail risk, and execution stress scenarios without
              blocking the workstation UI.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {running ? (
              <Button variant="destructive" size="sm" onClick={cancel}>
                <Square className="h-3.5 w-3.5" />
                Cancel ({progress}%)
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={handleRunMonteCarlo}>
                <Dices className="h-3.5 w-3.5" />
                Run Monte Carlo
              </Button>
            )}
          </div>
        </div>

        {/* Controls */}
        <Card>
          <CardHeader>
            <CardTitle>Resampling Parameters</CardTitle>
            {running ? (
              <Badge variant="info">Simulating {progress}%</Badge>
            ) : null}
          </CardHeader>
          <CardContent className="grid gap-3 p-4 text-xs sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                Simulation Method
              </label>
              <select
                aria-label="Simulation Method"
                value={method}
                onChange={(e) => setMethod(e.target.value as MonteCarloMethod)}
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs"
              >
                <option value="trade-permutation">Trade Permutation</option>
                <option value="trade-bootstrap">Trade Bootstrap</option>
                <option value="block-bootstrap">Daily Block Bootstrap</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                Paths (100 – 10,000)
              </label>
              <input
                type="number"
                min={100}
                max={10000}
                step={100}
                value={numPaths}
                onChange={(e) =>
                  setNumPaths(
                    Math.max(100, Math.min(10000, Number(e.target.value) || 1000))
                  )
                }
                className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                Random Seed
              </label>
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value) || 42)}
                className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                Block Length (days)
              </label>
              <input
                type="number"
                min={1}
                max={120}
                disabled={method !== "block-bootstrap"}
                value={blockLength}
                onChange={(e) =>
                  setBlockLength(Math.max(1, Number(e.target.value) || 10))
                }
                className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                VaR Confidence
              </label>
              <select
                value={confidenceLevel}
                onChange={(e) =>
                  setConfidenceLevel(Number(e.target.value) === 0.99 ? 0.99 : 0.95)
                }
                className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs"
              >
                <option value={0.95}>95%</option>
                <option value={0.99}>99%</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                Loss Threshold (%)
              </label>
              <input
                type="number"
                min={1}
                max={95}
                value={capitalLossThresholdPct}
                onChange={(e) =>
                  setCapitalLossThresholdPct(
                    Math.max(1, Math.min(95, Number(e.target.value) || 20))
                  )
                }
                className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
              />
            </div>
          </CardContent>
        </Card>

        {error ? (
          <div className="rounded border border-[var(--accent-red)]/40 bg-[var(--accent-red)]/10 p-3 text-xs text-[var(--accent-red)]">
            {error}
          </div>
        ) : null}

        {result ? (
          <>
            <div className="rounded-md border border-[var(--accent-amber)]/30 bg-[var(--accent-amber)]/10 px-3 py-2 text-[11px] text-[var(--accent-amber)]">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <strong>Disclaimer:</strong> Simulated resampling paths reflect historical
                  sample properties under stationarity assumptions and do not represent
                  guaranteed future probabilities. VaR ({result.summary.confidenceLevel * 100}%
                  terminal horizon) is reported as a signed return (negative = loss).
                  {result.notes.map((n) => (
                    <div key={n} className="mt-0.5 text-[var(--text-secondary)]">
                      {n}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">
                    Median / Mean Terminal
                  </div>
                  <div className="font-num mt-1 text-base font-semibold">
                    {formatCurrency(result.summary.medianTerminalEquity)}
                  </div>
                  <div className="font-num text-[11px] text-[var(--text-secondary)]">
                    Mean: {formatCurrency(result.summary.meanTerminalEquity)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">
                    Prob. Negative Return
                  </div>
                  <div className="font-num mt-1 text-base font-semibold text-[var(--accent-amber)]">
                    {formatPercent(result.summary.probNegativeTerminalReturn, 1, false)}
                  </div>
                  <div className="font-num text-[11px] text-[var(--text-secondary)]">
                    Loss &gt;{capitalLossThresholdPct}%:{" "}
                    {formatPercent(result.summary.probCrossCapitalLossThreshold, 1, false)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">
                    Drawdown Probabilities
                  </div>
                  <div className="font-num mt-1 text-xs font-semibold">
                    &gt;10%: {formatPercent(result.summary.probDrawdownExceeds10, 1, false)} ·
                    &gt;20%: {formatPercent(result.summary.probDrawdownExceeds20, 1, false)}
                  </div>
                  <div className="font-num mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    &gt;30%: {formatPercent(result.summary.probDrawdownExceeds30, 1, false)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">
                    95th Pct Worst DD Loss
                  </div>
                  <div className="font-num mt-1 text-base font-semibold text-[var(--accent-red)]">
                    -{formatPercent(result.summary.drawdown95PercentileLossPct, 2, false)}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    Tail drawdown magnitude
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">
                    Terminal VaR / CVaR ({result.summary.confidenceLevel * 100}%)
                  </div>
                  <div className="font-num mt-1 text-base font-semibold text-[var(--accent-red)]">
                    {formatPercent(result.summary.terminalVarReturn)}
                  </div>
                  <div className="font-num text-[11px] text-[var(--text-secondary)]">
                    CVaR: {formatPercent(result.summary.terminalCvarReturn)}
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>
                  Monte Carlo Equity Fan Chart ({result.summary.numPaths} paths · Seed{" "}
                  {result.summary.seed})
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowSamplePaths((v) => !v)}
                >
                  {showSamplePaths ? "Hide Sample Paths" : "Show Sample Paths"}
                </Button>
              </CardHeader>
              <CardContent className="p-4">
                <MonteCarloFanChart
                  bands={result.bands}
                  samplePaths={result.samplePaths}
                  showSamplePaths={showSamplePaths}
                  height={330}
                />
              </CardContent>
            </Card>
          </>
        ) : null}

        {/* Stress Testing Laboratory */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--accent-blue)]" />
              <CardTitle>Hypothetical Stress-Testing Laboratory</CardTitle>
            </div>
            <Button variant="outline" size="sm" onClick={handleRunStressTests}>
              <Play className="h-3.5 w-3.5" />
              Run Stress Scenarios
            </Button>
          </CardHeader>
          <CardContent className="p-4">
            {stressResults.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Run hypothetical cost, slippage, execution-delay, volatility, and
                overnight-gap shock scenarios against the active strategy and dataset.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[10px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="px-3 py-2">Scenario (Hypothetical)</th>
                      <th className="px-3 py-2">Return (Δ)</th>
                      <th className="px-3 py-2">Sharpe (Δ)</th>
                      <th className="px-3 py-2">Max DD (Δ)</th>
                      <th className="px-3 py-2">Costs (Δ)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {stressResults.map((sc) => (
                      <tr key={sc.id}>
                        <td className="px-3 py-2">
                          <div className="font-medium text-[var(--text-primary)]">
                            {sc.name}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {sc.description}
                          </div>
                        </td>
                        <td className="font-num px-3 py-2">
                          {formatPercent(sc.totalReturn)} (
                          <span className="text-[var(--text-muted)]">
                            {formatPercent(sc.deltaReturn)}
                          </span>
                          )
                        </td>
                        <td className="font-num px-3 py-2">
                          {formatRatio(sc.sharpeRatio)} (
                          <span className="text-[var(--text-muted)]">
                            {formatRatio(sc.deltaSharpe)}
                          </span>
                          )
                        </td>
                        <td className="font-num px-3 py-2 text-[var(--accent-red)]">
                          {formatPercent(sc.maxDrawdown)} (
                          <span className="text-[var(--text-muted)]">
                            {formatPercent(sc.deltaMaxDrawdown)}
                          </span>
                          )
                        </td>
                        <td className="font-num px-3 py-2">
                          {formatCurrency(sc.totalTransactionCosts)} (+
                          {formatCurrency(sc.deltaCosts)})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </WorkstationShell>
  );
}
