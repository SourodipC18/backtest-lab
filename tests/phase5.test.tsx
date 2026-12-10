import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { getSyntheticPresetDatasets } from "@/lib/data/sampleDatasets";
import { runBacktest } from "@/lib/quant/engine";
import { runMonteCarloSimulation } from "@/lib/quant/monteCarlo";
import {
  applyParametersToStrategy,
  runGridOptimization,
} from "@/lib/quant/optimization";
import { compileStrategy } from "@/lib/quant/ruleCompiler";
import { getStarterStrategyTemplates } from "@/lib/quant/strategyTemplates";
import { runStressTestSuite } from "@/lib/quant/stressTesting";
import { runWalkForwardAnalysis } from "@/lib/quant/walkForward";
import { useBacktestStore } from "@/stores/backtestStore";
import { TooltipProvider } from "@/components/ui/tooltip";
import MonteCarloPage from "@/app/monte-carlo/page";
import OptimizationPage from "@/app/optimization/page";

vi.mock("next/navigation", () => ({
  usePathname: () => "/monte-carlo",
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 240 }}>{children}</div>
    ),
  };
});

describe("Phase 5 — Monte Carlo, Optimization, Walk-Forward & Stress Tests", () => {
  const dataset = getSyntheticPresetDatasets().find((d) => d.metadata.id === "syn-tech")!;
  const strategy = getStarterStrategyTemplates()[0]!; // SMA Crossover

  it("produces deterministic seeded Monte Carlo outputs with valid percentile ordering", () => {
    const compiled = compileStrategy(strategy, dataset.bars);
    const bt = runBacktest(dataset.bars, compiled.evaluator, strategy.backtestConfig);

    const mcA = runMonteCarloSimulation(bt, {
      method: "trade-bootstrap",
      numPaths: 200,
      seed: 12345,
      blockLength: 10,
      initialCapital: 10_000,
      confidenceLevel: 0.95,
      capitalLossThresholdPct: 0.2,
    });
    const mcB = runMonteCarloSimulation(bt, {
      method: "trade-bootstrap",
      numPaths: 200,
      seed: 12345,
      blockLength: 10,
      initialCapital: 10_000,
      confidenceLevel: 0.95,
      capitalLossThresholdPct: 0.2,
    });

    expect(mcA).toEqual(mcB);
    for (const band of mcA.bands) {
      expect(band.p5).toBeLessThanOrEqual(band.p25 + 1e-9);
      expect(band.p25).toBeLessThanOrEqual(band.p50 + 1e-9);
      expect(band.p50).toBeLessThanOrEqual(band.p75 + 1e-9);
      expect(band.p75).toBeLessThanOrEqual(band.p95 + 1e-9);
    }

    // Trade permutation & block bootstrap modes
    const perm = runMonteCarloSimulation(bt, {
      method: "trade-permutation",
      numPaths: 150,
      seed: 99,
      blockLength: 5,
      initialCapital: 10_000,
      confidenceLevel: 0.99,
      capitalLossThresholdPct: 0.15,
    });
    expect(perm.summary.numPaths).toBe(150);
    expect(perm.bands.length).toBeGreaterThan(1);

    const block = runMonteCarloSimulation(bt, {
      method: "block-bootstrap",
      numPaths: 120,
      seed: 7,
      blockLength: 15,
      horizonSteps: 100,
      initialCapital: 10_000,
      confidenceLevel: 0.95,
      capitalLossThresholdPct: 0.2,
    });
    expect(block.bands).toHaveLength(101);
  });

  it("matches optimization grid cells to actual backtest runs and runs leak-free walk-forward", () => {
    const slice = dataset.bars.slice(0, 450);
    const opt = runGridOptimization({
      bars: slice,
      strategy,
      xAxis: { key: "fast", label: "Fast SMA", min: 10, max: 20, step: 5 },
      yAxis: { key: "slow", label: "Slow SMA", min: 40, max: 60, step: 10 },
      objective: "sharpe",
      minTrades: 1,
      maxDrawdownLimit: 0.9,
    });

    expect(opt.evaluatedCount).toBe(9);
    expect(opt.heatmapMatrix).toHaveLength(3);
    expect(opt.heatmapMatrix[0]).toHaveLength(3);

    // Verify top result corresponds directly to actual runBacktest
    if (opt.bestResult) {
      const rebuilt = applyParametersToStrategy(strategy, opt.bestResult.params);
      const verifyBt = runBacktest(
        slice,
        compileStrategy(rebuilt, slice).evaluator,
        rebuilt.backtestConfig
      );
      expect(opt.bestResult.totalReturn).toBeCloseTo(
        verifyBt.summary.totalReturn ?? 0,
        8
      );
    }

    // Walk-forward anti-leakage: mutating bars in test period of fold 1 must NOT alter fold 1 training choice
    const wfBase = runWalkForwardAnalysis({
      bars: slice,
      strategy,
      xAxis: { key: "fast", label: "Fast", min: 10, max: 20, step: 5 },
      yAxis: { key: "slow", label: "Slow", min: 40, max: 50, step: 10 },
      objective: "sharpe",
      mode: "rolling",
      numFolds: 2,
      trainBars: 180,
      testBars: 90,
      holdoutPct: 0.1,
      minTrades: 1,
    });

    const mutatedFuture = slice.map((b, idx) =>
      idx >= 180 ? { ...b, open: 900, high: 950, low: 850, close: 920 } : b
    );
    const wfMut = runWalkForwardAnalysis({
      bars: mutatedFuture,
      strategy,
      xAxis: { key: "fast", label: "Fast", min: 10, max: 20, step: 5 },
      yAxis: { key: "slow", label: "Slow", min: 40, max: 50, step: 10 },
      objective: "sharpe",
      mode: "rolling",
      numFolds: 2,
      trainBars: 180,
      testBars: 90,
      holdoutPct: 0.1,
      minTrades: 1,
    });

    expect(wfBase.folds[0]?.selectedParams).toEqual(wfMut.folds[0]?.selectedParams);
    expect(wfBase.folds[0]?.inSampleSharpe).toEqual(wfMut.folds[0]?.inSampleSharpe);
    expect(wfBase.holdoutSummary).not.toBeNull();
  });

  it("computes stress-testing deltas relative to baseline", () => {
    const results = runStressTestSuite(dataset.bars.slice(0, 300), strategy);
    expect(results).toHaveLength(5);
    const fee3x = results.find((r) => r.id === "stress-fee-3x")!;
    expect(fee3x.deltaCosts).toBeGreaterThanOrEqual(0);
  });
});

describe("Phase 5 — Monte Carlo & Optimization UI", () => {
  beforeEach(() => {
    useBacktestStore.setState({
      latestResult: null,
      latestAnalytics: null,
      latestMeta: null,
      selectedTradeId: null,
    });
  });

  it("runs Monte Carlo and Stress Scenarios from MonteCarloPage and renders OptimizationPage", async () => {
    render(
      <TooltipProvider>
        <MonteCarloPage />
      </TooltipProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /Run Monte Carlo/i }));
    await waitFor(() => {
      expect(screen.getByText(/Monte Carlo Equity Fan Chart/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Run Stress Scenarios/i }));
    expect(screen.getByText("3x Commission Stress")).toBeInTheDocument();

    render(
      <TooltipProvider>
        <OptimizationPage />
      </TooltipProvider>
    );
    expect(
      screen.getByText("Parameter Optimization & Walk-Forward Analysis")
    ).toBeInTheDocument();
    expect(screen.getByText(/Overfitting Caution/i)).toBeInTheDocument();
  });
});
