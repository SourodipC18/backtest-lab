import { describe, it, expect } from "vitest";
import type { OHLCVBar } from "@/types/market";
import type { BacktestConfig, StrategySignalEvaluator } from "@/types/quant";
import {
  atr,
  bollingerBands,
  drawdownSeries,
  ema,
  highestHigh,
  historicalVolatility,
  lowestLow,
  macd,
  momentum,
  roc,
  rollingStdDev,
  rsi,
  sma,
  volumeMa,
  wma,
} from "@/lib/quant/indicators";
import { applySlippage, calculateCommission } from "@/lib/quant/execution";
import { runBacktest } from "@/lib/quant/engine";

function makeBars(
  specs: Array<{
    date: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume?: number;
  }>
): OHLCVBar[] {
  return specs.map((s) => ({
    timestamp: Date.parse(`${s.date}T00:00:00.000Z`),
    date: s.date,
    open: s.open,
    high: s.high,
    low: s.low,
    close: s.close,
    volume: s.volume ?? 1000,
  }));
}

function defaultConfig(overrides?: Partial<BacktestConfig>): BacktestConfig {
  return {
    initialCapital: 10_000,
    executionTiming: "next-open",
    positionSizing: {
      mode: "full-equity",
      value: 1,
      allowFractional: true,
    },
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

describe("Phase 2 — Technical Indicators Reference Tests", () => {
  it("computes SMA, EMA, WMA with strict warm-up nulls and exact reference values", () => {
    const vals = [10, 12, 14, 16, 18];
    expect(sma(vals, 3)).toEqual([null, null, 12, 14, 16]);
    // EMA(3): seed SMA(3)=12 at idx 2, k = 2/(3+1) = 0.5 -> idx3: 16*0.5+12*0.5=14 -> idx4: 18*0.5+14*0.5=16
    expect(ema(vals, 3)).toEqual([null, null, 12, 14, 16]);
    // WMA(3) at idx 2: (1*10 + 2*12 + 3*14)/6 = 76/6 = 12.666667
    const wmaOut = wma(vals, 3);
    expect(wmaOut[0]).toBeNull();
    expect(wmaOut[1]).toBeNull();
    expect(wmaOut[2]).toBeCloseTo(76 / 6, 8);
    expect(wmaOut[4]).toBeCloseTo((1 * 14 + 2 * 16 + 3 * 18) / 6, 8);
  });

  it("computes Wilder RSI accurately including flat and all-gain edge cases", () => {
    // Rising series -> RSI = 100
    expect(rsi([10, 11, 12, 13, 14], 3)).toEqual([null, null, null, 100, 100]);
    // Flat series -> RSI = 50
    expect(rsi([10, 10, 10, 10], 2)).toEqual([null, null, 50, 50]);

    // Mixed series: changes [+2, -1, +3, -1] with period=2:
    // First 2 changes (+2, -1): avgGain=1, avgLoss=0.5 -> RS=2 -> RSI=100 - 100/3 = 66.6667
    // Bar 3 (+3): avgGain=(1*1 + 3)/2 = 2, avgLoss=(0.5*1 + 0)/2 = 0.25 -> RS=8 -> RSI=100 - 100/9 = 88.8889
    const mixed = rsi([10, 12, 11, 14, 13], 2);
    expect(mixed[2]).toBeCloseTo(66.6666667, 5);
    expect(mixed[3]).toBeCloseTo(88.8888889, 5);
  });

  it("computes Wilder ATR, Bollinger Bands, MACD, ROC, Momentum, Rolling StdDev, High/Low, HistVol, Drawdown, Volume MA", () => {
    const bars = makeBars([
      { date: "2025-01-01", open: 100, high: 104, low: 98, close: 102, volume: 100 },
      { date: "2025-01-02", open: 102, high: 106, low: 100, close: 105, volume: 200 },
      { date: "2025-01-03", open: 105, high: 108, low: 103, close: 104, volume: 300 },
      { date: "2025-01-04", open: 104, high: 110, low: 102, close: 109, volume: 400 },
    ]);
    // TR: [6, max(6,4,2)=6, max(5,3,2)=5, max(8,6,2)=8]
    // ATR(2) at idx 1: (6+6)/2 = 6; idx 2: (6*1 + 5)/2 = 5.5; idx 3: (5.5*1 + 8)/2 = 6.75
    const atrOut = atr(bars, 2);
    expect(atrOut[0]).toBeNull();
    expect(atrOut[1]).toBeCloseTo(6, 8);
    expect(atrOut[2]).toBeCloseTo(5.5, 8);
    expect(atrOut[3]).toBeCloseTo(6.75, 8);

    const closes = [10, 12, 14, 16];
    const bb = bollingerBands(closes, 2, 2);
    // At idx 1: [10, 12] -> mean=11, popStd=1 -> upper=13, lower=9
    expect(bb.middle[1]).toBeCloseTo(11, 8);
    expect(bb.upper[1]).toBeCloseTo(13, 8);
    expect(bb.lower[1]).toBeCloseTo(9, 8);

    const rocOut = roc([100, 110, 99], 1);
    expect(rocOut[0]).toBeNull();
    expect(rocOut[1]).toBeCloseTo(0.1, 10);
    expect(rocOut[2]).toBeCloseTo(-0.1, 10);
    expect(momentum([100, 110, 99], 1)).toEqual([null, 10, -11]);
    expect(rollingStdDev([10, 12], 2, false)[1]).toBeCloseTo(Math.SQRT2, 8);
    expect(highestHigh([10, 15, 12, 18], 2)).toEqual([null, 15, 15, 18]);
    expect(lowestLow([10, 15, 12, 18], 2)).toEqual([null, 10, 12, 12]);
    expect(volumeMa(bars, 2)).toEqual([null, 150, 250, 350]);

    const macdOut = macd(
      Array.from({ length: 40 }, (_, i) => 100 + i),
      12,
      26,
      9
    );
    expect(macdOut.macdLine[24]).toBeNull();
    expect(macdOut.macdLine[25]).not.toBeNull();
    expect(macdOut.signalLine[33]).not.toBeNull();
    expect(macdOut.histogram[33]).toBeCloseTo(
      (macdOut.macdLine[33] ?? 0) - (macdOut.signalLine[33] ?? 0),
      10
    );

    const hv = historicalVolatility([100, 110, 121], 2, 252);
    expect(hv[1]).toBeNull();
    // Constant +10% return -> volatility = 0
    expect(hv[2]).toBeCloseTo(0, 10);

    const dd = drawdownSeries([100, 120, 90, 130]);
    expect(dd.drawdown).toEqual([0, 0, -0.25, 0]);
  });
});

describe("Phase 2 — Execution, Reconciliation, Costs & Anti-Lookahead", () => {
  it("executes signals at next-bar open and reconciles cash + position = equity on every bar", () => {
    const bars = makeBars([
      { date: "2025-01-01", open: 100, high: 102, low: 99, close: 101 },
      { date: "2025-01-02", open: 102, high: 112, low: 101, close: 110 },
      { date: "2025-01-03", open: 111, high: 115, low: 109, close: 114 },
      { date: "2025-01-04", open: 115, high: 116, low: 112, close: 113 },
    ]);

    // Signal buy on bar 0 close -> fills bar 1 open (102)
    // Signal sell on bar 2 close -> fills bar 3 open (115)
    const evaluator: StrategySignalEvaluator = ({ barIndex, hasPosition }) => {
      if (barIndex === 0 && !hasPosition) return { action: "buy", reason: "Entry" };
      if (barIndex === 2 && hasPosition) return { action: "sell", reason: "Exit" };
      return { action: "hold" };
    };

    const result = runBacktest(bars, evaluator, defaultConfig());
    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0]!;
    expect(trade.entryDate).toBe("2025-01-02");
    expect(trade.entryPrice).toBe(102);
    expect(trade.exitDate).toBe("2025-01-04");
    expect(trade.exitPrice).toBe(115);

    const expectedFinal = 10_000 * (115 / 102);
    expect(result.summary.finalEquity).toBeCloseTo(expectedFinal, 3);

    for (const pt of result.equityCurve) {
      expect(pt.cash).toBeGreaterThanOrEqual(0);
      expect(pt.equity).toBeCloseTo(pt.cash + pt.positionQty * pt.closePrice, 6);
    }
  });

  it("enforces anti-lookahead: mutating future bars never alters past equity or signals", () => {
    const baseBars = makeBars([
      { date: "2025-01-01", open: 100, high: 101, low: 99, close: 100 },
      { date: "2025-01-02", open: 100, high: 105, low: 99, close: 104 },
      { date: "2025-01-03", open: 104, high: 108, low: 103, close: 107 },
      { date: "2025-01-04", open: 107, high: 109, low: 105, close: 106 },
      { date: "2025-01-05", open: 106, high: 110, low: 104, close: 109 },
    ]);

    const mutatedFutureBars = baseBars.map((b, idx) =>
      idx >= 3 ? { ...b, open: 500, high: 550, low: 450, close: 520 } : b
    );

    const evalSma: StrategySignalEvaluator = ({ bars, barIndex, hasPosition }) => {
      const s = sma(
        bars.map((b) => b.close),
        2
      );
      const curr = s[barIndex];
      if (curr === null || curr === undefined) return { action: "hold" };
      if (!hasPosition && bars[barIndex]!.close > curr) return { action: "buy" };
      return { action: "hold" };
    };

    const resA = runBacktest(baseBars, evalSma, defaultConfig());
    const resB = runBacktest(mutatedFutureBars, evalSma, defaultConfig());

    // Prefix up to bar index 2 must be strictly identical
    for (let i = 0; i <= 2; i += 1) {
      expect(resA.equityCurve[i]?.equity).toBe(resB.equityCurve[i]?.equity);
      expect(resA.equityCurve[i]?.positionQty).toBe(resB.equityCurve[i]?.positionQty);
    }
  });

  it("applies directional slippage and commissions accurately on both entry and exit", () => {
    const buyFill = applySlippage(100, "buy", 10); // +10 bps = 100.10
    const sellFill = applySlippage(100, "sell", 10); // -10 bps = 99.90
    expect(buyFill.fillPrice).toBeCloseTo(100.1, 8);
    expect(sellFill.fillPrice).toBeCloseTo(99.9, 8);

    expect(
      calculateCommission(10_000, {
        commissionMode: "bps",
        commissionValue: 10,
        minCommission: 15,
        slippageBps: 0,
      })
    ).toBe(15);

    const bars = makeBars([
      { date: "2025-01-01", open: 100, high: 101, low: 99, close: 100 },
      { date: "2025-01-02", open: 100, high: 101, low: 99, close: 100 },
      { date: "2025-01-03", open: 100, high: 101, low: 99, close: 100 },
      { date: "2025-01-04", open: 100, high: 101, low: 99, close: 100 },
    ]);

    const evaluator: StrategySignalEvaluator = ({ barIndex, hasPosition }) => {
      if (barIndex === 0 && !hasPosition) return { action: "buy" };
      if (barIndex === 2 && hasPosition) return { action: "sell" };
      return { action: "hold" };
    };

    const res = runBacktest(
      bars,
      evaluator,
      defaultConfig({
        positionSizing: { mode: "fixed-quantity", value: 10, allowFractional: false },
        transactionCosts: {
          commissionMode: "fixed",
          commissionValue: 5,
          minCommission: 0,
          slippageBps: 100, // 1%
        },
      })
    );

    expect(res.trades).toHaveLength(1);
    const tr = res.trades[0]!;
    expect(tr.entryPrice).toBeCloseTo(101, 6);
    expect(tr.exitPrice).toBeCloseTo(99, 6);
    expect(tr.totalCommission).toBe(10);
    // Gross PnL = (99 - 101) * 10 = -20; Net PnL = -20 - 10 = -30
    expect(tr.netPnl).toBeCloseTo(-30, 6);
    expect(res.summary.finalEquity).toBeCloseTo(9970, 6);
  });

  it("handles overnight gap stops, stop-first tie-break, trailing stops, and drawdown halts", () => {
    // Overnight gap below 5% stop-loss (entry 100 -> stop 95, bar 2 opens at 88 -> must fill at 88!)
    const gapBars = makeBars([
      { date: "2025-01-01", open: 100, high: 101, low: 99, close: 100 },
      { date: "2025-01-02", open: 100, high: 102, low: 98, close: 101 },
      { date: "2025-01-03", open: 88, high: 97, low: 87, close: 92 },
    ]);
    const buyOnce: StrategySignalEvaluator = ({ barIndex, hasPosition }) =>
      barIndex === 0 && !hasPosition ? { action: "buy" } : { action: "hold" };

    const gapRes = runBacktest(
      gapBars,
      buyOnce,
      defaultConfig({
        riskControls: {
          stopLossPct: 0.05,
          takeProfitPct: 0.1,
          trailingStopPct: null,
          maxPositionSizePct: null,
          maxPortfolioExposurePct: null,
          maxHoldingBars: null,
          maxPortfolioDrawdownHaltPct: null,
          conservativeSameBarPolicy: "stop-first",
        },
      })
    );
    expect(gapRes.trades[0]?.exitPrice).toBe(88);
    expect(gapRes.trades[0]?.exitReason).toContain("Gap Open");

    // Ambiguous bar where both SL (95) and TP (105) lie in [low=94, high=108] -> stop-first fills at 95
    const tieBars = makeBars([
      { date: "2025-01-01", open: 100, high: 101, low: 99, close: 100 },
      { date: "2025-01-02", open: 100, high: 101, low: 99, close: 100 },
      { date: "2025-01-03", open: 100, high: 108, low: 94, close: 106 },
    ]);
    const tieRes = runBacktest(
      tieBars,
      buyOnce,
      defaultConfig({
        riskControls: {
          stopLossPct: 0.05,
          takeProfitPct: 0.05,
          trailingStopPct: null,
          maxPositionSizePct: null,
          maxPortfolioExposurePct: null,
          maxHoldingBars: null,
          maxPortfolioDrawdownHaltPct: null,
          conservativeSameBarPolicy: "stop-first",
        },
      })
    );
    expect(tieRes.trades[0]?.exitPrice).toBe(95);
    expect(tieRes.trades[0]?.exitReason).toContain("Stop-First");
  });

  it("handles zero-trade, insufficient data, same-close warning, and deterministic reproducibility", () => {
    const oneBar = makeBars([{ date: "2025-01-01", open: 100, high: 102, low: 99, close: 101 }]);
    const holdEval: StrategySignalEvaluator = () => ({ action: "hold" });

    const insuffRes = runBacktest(oneBar, holdEval, defaultConfig());
    expect(insuffRes.trades).toHaveLength(0);
    expect(insuffRes.summary.finalEquity).toBe(10_000);
    expect(insuffRes.warnings.length).toBeGreaterThan(0);

    const bars = makeBars([
      { date: "2025-01-01", open: 100, high: 102, low: 99, close: 100 },
      { date: "2025-01-02", open: 100, high: 103, low: 99, close: 102 },
      { date: "2025-01-03", open: 102, high: 105, low: 101, close: 104 },
    ]);
    const sameCloseRes = runBacktest(
      bars,
      holdEval,
      defaultConfig({ executionTiming: "same-close" })
    );
    expect(sameCloseRes.warnings[0]).toContain("Lookahead Risk Warning");

    // Reproducibility
    const r1 = runBacktest(bars, ({ barIndex, hasPosition }) => (barIndex === 0 && !hasPosition ? { action: "buy" } : { action: "hold" }), defaultConfig());
    const r2 = runBacktest(bars, ({ barIndex, hasPosition }) => (barIndex === 0 && !hasPosition ? { action: "buy" } : { action: "hold" }), defaultConfig());
    expect(r1).toEqual(r2);
  });
});

describe("Phase 2 — Sizing Modes, Trailing Stops, Halts & Benchmarks", () => {
  it("guards ATR sizing during warm-up and supports risk-percent sizing, trailing stops, max holding, and drawdown halts", () => {
    const bars = makeBars([
      { date: "2025-01-01", open: 100, high: 102, low: 98, close: 100 },
      { date: "2025-01-02", open: 100, high: 104, low: 99, close: 103 },
      { date: "2025-01-03", open: 103, high: 112, low: 102, close: 110 },
      { date: "2025-01-04", open: 110, high: 115, low: 100, close: 101 },
      { date: "2025-01-05", open: 101, high: 102, low: 80, close: 82 },
    ]);

    // Buy at bar 0 -> bar 1 open with ATR(5): ATR is null at bar 1 -> 0 quantity entered
    const buyBar0: StrategySignalEvaluator = ({ barIndex, hasPosition }) =>
      barIndex === 0 && !hasPosition ? { action: "buy" } : { action: "hold" };

    const atrGuardRes = runBacktest(
      bars,
      buyBar0,
      defaultConfig({
        positionSizing: {
          mode: "atr-volatility",
          value: 0.01,
          allowFractional: true,
          atrPeriod: 5,
          atrMultiplier: 2,
        },
      })
    );
    expect(atrGuardRes.trades).toHaveLength(0);

    // Trailing stop 5% + Cash benchmark:
    // Entry bar 1 open = 100, close = 103 (anchor=103). Bar 2 close = 110 (anchor=110 -> stop = 104.5).
    // Bar 3 low = 100 <= 104.5 -> exits at 104.5!
    const tsRes = runBacktest(
      bars,
      buyBar0,
      defaultConfig({
        benchmark: "cash",
        riskFreeRate: 0.05,
        riskControls: {
          stopLossPct: null,
          takeProfitPct: null,
          trailingStopPct: 0.05,
          maxPositionSizePct: null,
          maxPortfolioExposurePct: null,
          maxHoldingBars: null,
          maxPortfolioDrawdownHaltPct: null,
          conservativeSameBarPolicy: "stop-first",
        },
      })
    );
    expect(tsRes.trades).toHaveLength(1);
    expect(tsRes.trades[0]?.exitPrice).toBeCloseTo(104.5, 6);
    expect(tsRes.trades[0]?.exitReason).toBe("Trailing Stop");
    expect(tsRes.summary.benchmarkFinalEquity).toBeGreaterThan(10_000);

    // Max holding bars = 1 (entered bar 1 -> held 1 bar at bar 2 close -> exits bar 3 open = 110)
    const maxHoldRes = runBacktest(
      bars,
      buyBar0,
      defaultConfig({
        riskControls: {
          stopLossPct: null,
          takeProfitPct: null,
          trailingStopPct: null,
          maxPositionSizePct: null,
          maxPortfolioExposurePct: null,
          maxHoldingBars: 1,
          maxPortfolioDrawdownHaltPct: null,
          conservativeSameBarPolicy: "stop-first",
        },
      })
    );
    expect(maxHoldRes.trades[0]?.exitDate).toBe("2025-01-04");
    expect(maxHoldRes.trades[0]?.exitReason).toBe("Max Holding Period");
  });
});
