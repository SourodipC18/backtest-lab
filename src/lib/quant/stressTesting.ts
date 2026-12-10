import type { OHLCVBar } from "@/types/market";
import type { StrategySignalEvaluator } from "@/types/quant";
import type { StrategyDefinition } from "@/types/strategy";
import { runBacktest } from "@/lib/quant/engine";
import { computePerformanceAnalytics } from "@/lib/quant/metrics";
import { compileStrategy } from "@/lib/quant/ruleCompiler";
import type { StressScenarioResult, StressScenarioSpec } from "@/types/phase5";

export const DEFAULT_STRESS_SCENARIOS: StressScenarioSpec[] = [
  {
    id: "stress-fee-3x",
    name: "3x Commission Stress",
    description: "Triples brokerage commission assumptions across all entries and exits.",
    commissionMultiplier: 3,
  },
  {
    id: "stress-slippage-50bps",
    name: "+50 bps Liquidity Slippage Shock",
    description: "Adds 50 basis points of adverse slippage to every execution fill.",
    extraSlippageBps: 50,
  },
  {
    id: "stress-delay-1bar",
    name: "Execution Delay (+1 Bar)",
    description: "Delays every entry/exit signal by one additional trading bar before execution.",
    delayExtraBar: true,
  },
  {
    id: "stress-vol-150",
    name: "1.5x Volatility Amplification (Synthetic)",
    description:
      "Hypothetically scales daily log-returns by 1.5x while preserving valid OHLC bounds.",
    volatilityScale: 1.5,
  },
  {
    id: "stress-gap-shock",
    name: "Periodic -4% Overnight Gap Shock (Synthetic)",
    description:
      "Injects a hypothetical -4% overnight gap down every 45 bars to stress stop-loss fills.",
    periodicGapShockPct: -0.04,
    periodicGapEveryBars: 45,
  },
];

function applyBarStress(
  bars: readonly OHLCVBar[],
  spec: StressScenarioSpec
): OHLCVBar[] {
  if (!spec.volatilityScale && !spec.periodicGapShockPct) {
    return [...bars];
  }

  const out: OHLCVBar[] = [];
  let prevClose = bars[0]?.close ?? 100;

  for (let i = 0; i < bars.length; i += 1) {
    const b = bars[i]!;
    if (i === 0) {
      out.push({ ...b });
      prevClose = b.close;
      continue;
    }

    const origPrev = bars[i - 1]!;
    const rawGap = origPrev.close > 0 ? b.open / origPrev.close - 1 : 0;
    const rawBody = b.open > 0 ? b.close / b.open - 1 : 0;
    const volScale = spec.volatilityScale ?? 1;

    let gapRet = rawGap * volScale;
    if (
      spec.periodicGapShockPct &&
      spec.periodicGapEveryBars &&
      i % spec.periodicGapEveryBars === 0
    ) {
      gapRet += spec.periodicGapShockPct;
    }

    const newOpen = Math.max(0.01, prevClose * Math.max(0.1, 1 + gapRet));
    const newClose = Math.max(0.01, newOpen * Math.max(0.1, 1 + rawBody * volScale));

    const upperWickRatio = b.open > 0 ? Math.max(0, b.high - Math.max(b.open, b.close)) / b.open : 0;
    const lowerWickRatio = b.open > 0 ? Math.max(0, Math.min(b.open, b.close) - b.low) / b.open : 0;

    const newHigh = Math.max(newOpen, newClose) + newOpen * upperWickRatio * volScale;
    const newLow = Math.max(
      0.01,
      Math.min(newOpen, newClose) - newOpen * lowerWickRatio * volScale
    );

    out.push({
      ...b,
      open: newOpen,
      high: Math.max(newHigh, newOpen, newClose),
      low: Math.min(newLow, newOpen, newClose),
      close: newClose,
    });
    prevClose = newClose;
  }

  return out;
}

export function runStressTestSuite(
  bars: readonly OHLCVBar[],
  strategy: StrategyDefinition,
  scenarios: StressScenarioSpec[] = DEFAULT_STRESS_SCENARIOS
): StressScenarioResult[] {
  const baseCompiled = compileStrategy(strategy, bars);
  const baseBt = runBacktest(bars, baseCompiled.evaluator, strategy.backtestConfig);
  const baseMetrics = computePerformanceAnalytics(baseBt);

  return scenarios.map((spec) => {
    const stressedBars = applyBarStress(bars, spec);
    const compiled = compileStrategy(strategy, stressedBars);

    let evaluator: StrategySignalEvaluator = compiled.evaluator;
    if (spec.delayExtraBar) {
      const inner = compiled.evaluator;
      evaluator = ({ barIndex, bars: bSlice, hasPosition, positionBarsHeld }) => {
        if (barIndex < 1) return { action: "hold" };
        return inner({
          barIndex: barIndex - 1,
          bars: bSlice.slice(0, barIndex),
          hasPosition,
          positionBarsHeld,
        });
      };
    }

    const baseCosts = strategy.backtestConfig.transactionCosts;
    const commMult = spec.commissionMultiplier ?? 1;
    const configUsed = {
      ...strategy.backtestConfig,
      transactionCosts: {
        ...baseCosts,
        commissionValue: baseCosts.commissionValue * commMult,
        minCommission: baseCosts.minCommission * commMult,
        slippageBps: baseCosts.slippageBps + (spec.extraSlippageBps ?? 0),
      },
    };

    const bt = runBacktest(stressedBars, evaluator, configUsed);
    const m = computePerformanceAnalytics(bt);

    return {
      id: spec.id,
      name: spec.name,
      description: spec.description,
      totalReturn: m.totalReturn,
      sharpeRatio: m.sharpeRatio,
      maxDrawdown: m.drawdown.maxDrawdown,
      totalTransactionCosts: m.totalTransactionCosts,
      deltaReturn:
        m.totalReturn !== null && baseMetrics.totalReturn !== null
          ? m.totalReturn - baseMetrics.totalReturn
          : null,
      deltaSharpe:
        m.sharpeRatio !== null && baseMetrics.sharpeRatio !== null
          ? m.sharpeRatio - baseMetrics.sharpeRatio
          : null,
      deltaMaxDrawdown: m.drawdown.maxDrawdown - baseMetrics.drawdown.maxDrawdown,
      deltaCosts: m.totalTransactionCosts - baseMetrics.totalTransactionCosts,
      configUsed,
    };
  });
}
