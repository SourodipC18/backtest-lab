import { describe, it, expect } from "vitest";
import type { OHLCVBar } from "@/types/market";
import type { BacktestConfig, StrategySignalEvaluator } from "@/types/quant";
import { runBacktest } from "@/lib/quant/engine";
import { computePerformanceAnalytics } from "@/lib/quant/metrics";
import { runMonteCarloSimulation } from "@/lib/quant/monteCarlo";
import { compileStrategy } from "@/lib/quant/ruleCompiler";
import { getStarterStrategyTemplates } from "@/lib/quant/strategyTemplates";
import { validateAndNormalizeOHLCV } from "@/lib/validation/ohlcvValidator";

function generateLinearBars(
  count: number,
  startPrice: number,
  stepDelta: number
): OHLCVBar[] {
  const baseMs = Date.UTC(2020, 0, 1);
  return Array.from({ length: count }, (_, i) => {
    const close = Math.max(1, startPrice + i * stepDelta);
    const ts = baseMs + i * 86_400_000;
    return {
      timestamp: ts,
      date: new Date(ts).toISOString().slice(0, 10),
      open: close,
      high: close * 1.005,
      low: close * 0.995,
      close,
      volume: 10_000,
    };
  });
}

function baseConfig(overrides?: Partial<BacktestConfig>): BacktestConfig {
  return {
    initialCapital: 10_000,
    executionTiming: "next-open",
    positionSizing: { mode: "full-equity", value: 1, allowFractional: true },
    transactionCosts: {
      commissionMode: "none",
      commissionValue: 0,
      minCommission: 0,
      slippageBps: 0,
    },
    riskControls: {
      stopLossPct: null,
      takeProfitPct: null,
      trailingStopPct: null,
      maxPositionSizePct: null,
      maxPortfolioExposurePct: null,
      maxHoldingBars: null,
      maxPortfolioDrawdownHaltPct: null,
      conservativeSameBarPolicy: "stop-first",
    },
    closeOpenPositionAtEnd: true,
    annualizationFactor: 252,
    riskFreeRate: 0,
    benchmark: "buy-and-hold",
    ...overrides,
  };
}

describe("Phase 8 — Quantitative Invariants & Edge Cases", () => {
  it("handles constant-price, monotonically increasing, and monotonically decreasing markets", () => {
    const flatBars = Array.from({ length: 60 }, (_, i) => {
      const ts = Date.UTC(2024, 0, 1) + i * 86_400_000;
      return {
        timestamp: ts,
        date: new Date(ts).toISOString().slice(0, 10),
        open: 100,
        high: 100,
        low: 100,
        close: 100,
        volume: 1000,
      };
    });

    const buyOnce: StrategySignalEvaluator = ({ barIndex, hasPosition }) =>
      barIndex === 0 && !hasPosition ? { action: "buy" } : { action: "hold" };

    const flatRes = runBacktest(flatBars, buyOnce, baseConfig());
    const flatMetrics = computePerformanceAnalytics(flatRes);
    expect(flatRes.summary.finalEquity).toBeCloseTo(10_000, 6);
    expect(flatMetrics.sharpeRatio).toBeNull();
    expect(flatMetrics.annualizedVolatility).toBeCloseTo(0, 10);

    // Strictly increasing market -> zero losing trades -> profitFactor must be null
    const upBars = generateLinearBars(80, 100, 1);
    const upRes = runBacktest(upBars, buyOnce, baseConfig());
    const upMetrics = computePerformanceAnalytics(upRes);
    expect(upRes.summary.finalEquity).toBeGreaterThan(10_000);
    expect(upMetrics.losingTrades).toBe(0);
    expect(upMetrics.profitFactor).toBeNull();

    // Strictly decreasing market -> negative return & negative max drawdown
    const downBars = generateLinearBars(80, 200, -1);
    const downRes = runBacktest(downBars, buyOnce, baseConfig());
    const downMetrics = computePerformanceAnalytics(downRes);
    expect(downRes.summary.finalEquity).toBeLessThan(10_000);
    expect(downMetrics.drawdown.maxDrawdown).toBeLessThan(0);
  });

  it("handles unclosed positions at end of backtest when closeOpenPositionAtEnd=false", () => {
    const bars = generateLinearBars(20, 100, 1);
    const buyOnce: StrategySignalEvaluator = ({ barIndex, hasPosition }) =>
      barIndex === 0 && !hasPosition ? { action: "buy" } : { action: "hold" };

    const res = runBacktest(
      bars,
      buyOnce,
      baseConfig({ closeOpenPositionAtEnd: false })
    );
    expect(res.trades).toHaveLength(1);
    expect(res.trades[0]?.isOpen).toBe(true);
    expect(res.trades[0]?.exitDate).toBeNull();
  });

  it("rejects NaN / Infinity OHLCV records without producing non-finite results", () => {
    const { bars, report } = validateAndNormalizeOHLCV(
      [
        { Date: "2025-01-02", Open: Number.NaN, High: 105, Low: 99, Close: 102 },
        { Date: "2025-01-03", Open: 100, High: Number.POSITIVE_INFINITY, Low: 99, Close: 102 },
      ],
      { date: "Date", open: "Open", high: "High", low: "Low", close: "Close" }
    );
    expect(bars).toHaveLength(0);
    expect(report.rejectedRows).toBe(2);
  });

  it("benchmarks 5,000-bar backtest and 2,000-path Monte Carlo within responsive bounds", () => {
    const largeBars = generateLinearBars(5000, 100, 0.02);
    const tpl = getStarterStrategyTemplates()[0]!;
    const t0 = performance.now();
    const compiled = compileStrategy(tpl, largeBars);
    const bt = runBacktest(largeBars, compiled.evaluator, tpl.backtestConfig);
    const btMs = performance.now() - t0;

    const t1 = performance.now();
    const mc = runMonteCarloSimulation(bt, {
      method: "block-bootstrap",
      numPaths: 2000,
      seed: 101,
      blockLength: 10,
      horizonSteps: 252,
      initialCapital: 10_000,
      confidenceLevel: 0.95,
      capitalLossThresholdPct: 0.2,
    });
    const mcMs = performance.now() - t1;

    expect(bt.equityCurve).toHaveLength(5000);
    expect(mc.summary.numPaths).toBe(2000);
    expect(btMs).toBeLessThan(5000);
    expect(mcMs).toBeLessThan(5000);
  });
});
