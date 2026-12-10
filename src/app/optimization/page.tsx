"use client";

import { useEffect, useMemo, useState } from "react";
import { SlidersHorizontal, Square, AlertTriangle, GitBranch } from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { ParameterHeatmap } from "@/components/analytics/ParameterHeatmap";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuantWorker } from "@/hooks/useQuantWorker";
import { getOptimizableAxesForStrategy } from "@/lib/quant/optimization";
import { formatPercent, formatRatio } from "@/lib/utils/format";
import { useMarketDataStore } from "@/stores/marketDataStore";
import { useStrategyStore } from "@/stores/strategyStore";
import { useWorkstationStore } from "@/stores/workstationStore";
import type {
  OptimizationObjective,
  OptimizationResult,
  WalkForwardResult,
} from "@/types/phase5";

export default function OptimizationPage() {
  const initDatasets = useMarketDataStore((s) => s.initDatasets);
  const getActiveDataset = useMarketDataStore((s) => s.getActiveDataset);
  const initStrategies = useStrategyStore((s) => s.initStrategies);
  const strategies = useStrategyStore((s) => s.strategies);
  const activeStrategyId = useWorkstationStore((s) => s.activeStrategyId);
  const dateRange = useWorkstationStore((s) => s.dateRange);

  const optWorker = useQuantWorker<OptimizationResult>();
  const wfWorker = useQuantWorker<WalkForwardResult>();

  const [objective, setObjective] = useState<OptimizationObjective>("sharpe");
  const [minTrades, setMinTrades] = useState(5);
  const [maxDrawdownLimitPct, setMaxDrawdownLimitPct] = useState(40);
  const [wfMode, setWfMode] = useState<"rolling" | "expanding">("rolling");
  const [wfFolds, setWfFolds] = useState(4);
  const [wfTrainBars, setWfTrainBars] = useState(250);
  const [wfTestBars, setWfTestBars] = useState(100);
  const [wfHoldoutPct, setWfHoldoutPct] = useState(15);

  useEffect(() => {
    void initDatasets();
    void initStrategies();
  }, [initDatasets, initStrategies]);

  const activeStrategy = useMemo(
    () =>
      strategies.find((s) => s.id === activeStrategyId) ?? strategies[0] ?? null,
    [strategies, activeStrategyId]
  );

  const axes = useMemo(
    () => (activeStrategy ? getOptimizableAxesForStrategy(activeStrategy) : []),
    [activeStrategy]
  );

  const [xAxisKey, setXAxisKey] = useState<string>("");
  const [yAxisKey, setYAxisKey] = useState<string>("");

  const effectiveXAxis =
    axes.find((a) => a.key === xAxisKey) ?? axes[0] ?? null;
  const effectiveYAxis =
    axes.find((a) => a.key === yAxisKey) ?? axes[1] ?? axes[0] ?? null;

  const getBars = () => {
    const ds = getActiveDataset();
    if (!ds) return [];
    const filtered = ds.bars.filter(
      (b) => b.date >= dateRange.start && b.date <= dateRange.end
    );
    return filtered.length > 0 ? filtered : ds.bars;
  };

  const handleRunOptimization = () => {
    const bars = getBars();
    if (!activeStrategy || !effectiveXAxis || !effectiveYAxis || bars.length < 30) {
      return;
    }
    optWorker.execute({
      type: "grid-optimization",
      bars,
      strategy: activeStrategy,
      xAxis: effectiveXAxis,
      yAxis: effectiveYAxis,
      objective,
      minTrades,
      maxDrawdownLimit: maxDrawdownLimitPct / 100,
    });
  };

  const handleRunWalkForward = () => {
    const bars = getBars();
    if (!activeStrategy || !effectiveXAxis || !effectiveYAxis || bars.length < 60) {
      return;
    }
    wfWorker.execute({
      type: "walk-forward",
      bars,
      strategy: activeStrategy,
      xAxis: effectiveXAxis,
      yAxis: effectiveYAxis,
      objective,
      mode: wfMode,
      numFolds: wfFolds,
      trainBars: wfTrainBars,
      testBars: wfTestBars,
      holdoutPct: wfHoldoutPct / 100,
      minTrades,
    });
  };

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="positive">Phase 5 Active</Badge>
              <Badge variant="default">Web Worker · Bounded Grid</Badge>
            </div>
            <h1 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
              Parameter Optimization & Walk-Forward Analysis
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Explore parameter stability surfaces and validate out-of-sample
              generalization with strictly causal chronological folds.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {optWorker.running ? (
              <Button variant="destructive" size="sm" onClick={optWorker.cancel}>
                <Square className="h-3.5 w-3.5" />
                Cancel ({optWorker.progress}%)
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={handleRunOptimization}>
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Run Grid Optimization
              </Button>
            )}
          </div>
        </div>

        {/* Overfitting Warning */}
        <div className="flex items-start gap-2 rounded-md border border-[var(--accent-amber)]/35 bg-[var(--accent-amber)]/10 px-3 py-2 text-xs text-[var(--accent-amber)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Overfitting Caution:</strong> Optimizing parameters over historical
            data can overfit random noise. Prefer broad, stable plateaus over isolated
            peaks, and verify generalization using Walk-Forward out-of-sample testing.
          </span>
        </div>

        {/* Grid Controls */}
        <Card>
          <CardHeader>
            <CardTitle>Parameter Grid & Constraints</CardTitle>
            {activeStrategy ? (
              <Badge variant="info">{activeStrategy.metadata.name}</Badge>
            ) : null}
          </CardHeader>
          <CardContent className="grid gap-3 p-4 text-xs sm:grid-cols-3 lg:grid-cols-5">
            <div>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                X-Axis Parameter
              </label>
              <select
                value={effectiveXAxis?.key ?? ""}
                onChange={(e) => setXAxisKey(e.target.value)}
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs"
              >
                {axes.map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.label} ({a.min}..{a.max})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                Y-Axis Parameter
              </label>
              <select
                value={effectiveYAxis?.key ?? ""}
                onChange={(e) => setYAxisKey(e.target.value)}
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs"
              >
                {axes.map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.label} ({a.min}..{a.max})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                Optimization Objective
              </label>
              <select
                value={objective}
                onChange={(e) =>
                  setObjective(e.target.value as OptimizationObjective)
                }
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs"
              >
                <option value="sharpe">Sharpe Ratio</option>
                <option value="sortino">Sortino Ratio</option>
                <option value="calmar">Calmar Ratio</option>
                <option value="cagr">CAGR</option>
                <option value="maxDrawdown">Min Max Drawdown</option>
                <option value="profitFactor">Profit Factor</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                Min Closed Trades
              </label>
              <input
                type="number"
                min={0}
                max={200}
                value={minTrades}
                onChange={(e) => setMinTrades(Math.max(0, Number(e.target.value) || 0))}
                className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                Max Drawdown Limit (%)
              </label>
              <input
                type="number"
                min={5}
                max={99}
                value={maxDrawdownLimitPct}
                onChange={(e) =>
                  setMaxDrawdownLimitPct(
                    Math.max(5, Math.min(99, Number(e.target.value) || 40))
                  )
                }
                className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
              />
            </div>
          </CardContent>
        </Card>

        {optWorker.result ? (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">
                    Evaluated Configs
                  </div>
                  <div className="font-num mt-1 text-base font-semibold">
                    {optWorker.result.evaluatedCount}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {optWorker.result.truncatedByCap ? "Capped at 225" : "Full grid"}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">
                    Best Tested Parameters
                  </div>
                  <div className="font-num mt-1 text-xs font-semibold text-[var(--accent-blue)]">
                    {optWorker.result.bestResult
                      ? Object.entries(optWorker.result.bestResult.params)
                          .map(([k, v]) => `${k}=${v}`)
                          .join(", ")
                      : "None met constraints"}
                  </div>
                  <div className="font-num mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Obj: {formatRatio(optWorker.result.bestResult?.objectiveValue)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">
                    Neighbor Stability Mean
                  </div>
                  <div className="font-num mt-1 text-base font-semibold">
                    {formatRatio(optWorker.result.neighborStabilityMean)}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    Adjacent 8-cell average
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">
                    Best In-Sample Return / DD
                  </div>
                  <div className="font-num mt-1 text-sm font-semibold">
                    {formatPercent(optWorker.result.bestResult?.totalReturn)} /{" "}
                    <span className="text-[var(--accent-red)]">
                      {formatPercent(optWorker.result.bestResult?.maxDrawdown)}
                    </span>
                  </div>
                  <div className="font-num text-[11px] text-[var(--text-secondary)]">
                    Trades: {optWorker.result.bestResult?.totalTrades ?? 0}
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>2D Parameter Sensitivity Heatmap</CardTitle>
                <Badge variant="default">Objective: {optWorker.result.objective}</Badge>
              </CardHeader>
              <CardContent className="p-4">
                <ParameterHeatmap result={optWorker.result} />
              </CardContent>
            </Card>
          </>
        ) : null}

        {/* Walk-Forward Section */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-[var(--accent-blue)]" />
              <CardTitle>Chronological Walk-Forward Analysis</CardTitle>
            </div>
            <Button
              variant="primary"
              size="sm"
              disabled={wfWorker.running}
              onClick={handleRunWalkForward}
            >
              {wfWorker.running ? "Running Walk-Forward..." : "Run Walk-Forward"}
            </Button>
          </CardHeader>
          <CardContent className="space-y-4 p-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-5">
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)]">
                  Window Mode
                </label>
                <select
                  value={wfMode}
                  onChange={(e) =>
                    setWfMode(e.target.value as "rolling" | "expanding")
                  }
                  className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs"
                >
                  <option value="rolling">Rolling Window</option>
                  <option value="expanding">Expanding Window</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)]">
                  Folds
                </label>
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={wfFolds}
                  onChange={(e) =>
                    setWfFolds(Math.max(2, Math.min(10, Number(e.target.value) || 4)))
                  }
                  className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)]">
                  Train Bars
                </label>
                <input
                  type="number"
                  min={60}
                  max={1000}
                  value={wfTrainBars}
                  onChange={(e) =>
                    setWfTrainBars(Math.max(60, Number(e.target.value) || 250))
                  }
                  className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)]">
                  OOS Test Bars / Fold
                </label>
                <input
                  type="number"
                  min={20}
                  max={400}
                  value={wfTestBars}
                  onChange={(e) =>
                    setWfTestBars(Math.max(20, Number(e.target.value) || 100))
                  }
                  className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)]">
                  Final Holdout (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={wfHoldoutPct}
                  onChange={(e) =>
                    setWfHoldoutPct(
                      Math.max(0, Math.min(40, Number(e.target.value) || 0))
                    )
                  }
                  className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                />
              </div>
            </div>

            {wfWorker.result ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                  <div>
                    <span className="text-[var(--text-muted)]">Aggregate OOS Return: </span>
                    <span className="font-num font-semibold">
                      {formatPercent(wfWorker.result.aggregateOosReturn)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Aggregate OOS Max DD: </span>
                    <span className="font-num font-semibold text-[var(--accent-red)]">
                      {formatPercent(wfWorker.result.aggregateOosMaxDrawdown)}
                    </span>
                  </div>
                  {wfWorker.result.holdoutSummary ? (
                    <div>
                      <span className="text-[var(--text-muted)]">Untouched Holdout Return: </span>
                      <span className="font-num font-semibold text-[var(--accent-blue)]">
                        {formatPercent(wfWorker.result.holdoutSummary.totalReturn)} (Sharpe{" "}
                        {formatRatio(wfWorker.result.holdoutSummary.sharpeRatio)})
                      </span>
                    </div>
                  ) : null}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-[11px]">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[10px] uppercase text-[var(--text-muted)]">
                      <tr>
                        <th className="px-2.5 py-2">Fold</th>
                        <th className="px-2.5 py-2">Train Window</th>
                        <th className="px-2.5 py-2">OOS Window</th>
                        <th className="px-2.5 py-2">Selected Params</th>
                        <th className="px-2.5 py-2">IS Sharpe</th>
                        <th className="px-2.5 py-2">OOS Return</th>
                        <th className="px-2.5 py-2">OOS Sharpe</th>
                        <th className="px-2.5 py-2">OOS MaxDD</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {wfWorker.result.folds.map((f) => (
                        <tr key={f.foldIndex}>
                          <td className="font-num px-2.5 py-1.5">#{f.foldIndex}</td>
                          <td className="font-num px-2.5 py-1.5">
                            {f.trainStart} → {f.trainEnd}
                          </td>
                          <td className="font-num px-2.5 py-1.5">
                            {f.testStart} → {f.testEnd}
                          </td>
                          <td className="font-num px-2.5 py-1.5">
                            {Object.entries(f.selectedParams)
                              .map(([k, v]) => `${k}=${v}`)
                              .join(", ")}
                          </td>
                          <td className="font-num px-2.5 py-1.5">
                            {formatRatio(f.inSampleSharpe)}
                          </td>
                          <td className="font-num px-2.5 py-1.5">
                            {formatPercent(f.outOfSampleReturn)}
                          </td>
                          <td className="font-num px-2.5 py-1.5">
                            {formatRatio(f.outOfSampleSharpe)}
                          </td>
                          <td className="font-num px-2.5 py-1.5 text-[var(--accent-red)]">
                            {formatPercent(f.outOfSampleMaxDrawdown)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </WorkstationShell>
  );
}
