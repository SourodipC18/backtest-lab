import type { OHLCVBar } from "@/types/market";
import type { StrategyDefinition } from "@/types/strategy";
import { runBacktest } from "@/lib/quant/engine";
import { drawdownSeries } from "@/lib/quant/indicators";
import { computePerformanceAnalytics } from "@/lib/quant/metrics";
import {
  applyParametersToStrategy,
  runGridOptimization,
} from "@/lib/quant/optimization";
import { compileStrategy } from "@/lib/quant/ruleCompiler";
import type {
  OptimizationObjective,
  ParameterAxisSpec,
  WalkForwardFold,
  WalkForwardResult,
} from "@/types/phase5";

export interface WalkForwardInput {
  bars: readonly OHLCVBar[];
  strategy: StrategyDefinition;
  xAxis: ParameterAxisSpec;
  yAxis: ParameterAxisSpec;
  objective: OptimizationObjective;
  mode: "rolling" | "expanding";
  numFolds: number;
  trainBars: number;
  testBars: number;
  holdoutPct: number; // 0..0.4
  minTrades: number;
}

/**
 * Strictly causal chronological Walk-Forward Analysis.
 * For each fold k:
 * - Training optimizes parameters ONLY on bars[trainStart..trainEnd] (no future bars visible).
 * - Out-of-sample tests selected parameters on bars[testStart..testEnd]
 *   (allowing pre-test bars[0..testEnd] solely for causal indicator warm-up,
 *   while slicing equity/trades strictly inside [testStart..testEnd] or running on warmup+test).
 */
export function runWalkForwardAnalysis(input: WalkForwardInput): WalkForwardResult {
  const totalBars = input.bars.length;
  const holdoutBars =
    input.holdoutPct > 0
      ? Math.floor(totalBars * Math.min(0.4, input.holdoutPct))
      : 0;
  const wfEndIdx = totalBars - holdoutBars;

  const folds: WalkForwardFold[] = [];
  const oosEquityCurve: Array<{ date: string; equity: number }> = [];
  let runningEquity = input.strategy.backtestConfig.initialCapital;
  let lastSelectedParams: Record<string, number> = {};

  for (let f = 0; f < input.numFolds; f += 1) {
    const testStart = input.trainBars + f * input.testBars;
    const testEnd = Math.min(wfEndIdx, testStart + input.testBars);
    if (testStart >= wfEndIdx || testEnd - testStart < 5) break;

    const trainStart =
      input.mode === "expanding" ? 0 : Math.max(0, testStart - input.trainBars);
    const trainEnd = testStart;
    const trainSlice = input.bars.slice(trainStart, trainEnd);
    if (trainSlice.length < 20) break;

    // 1. In-sample optimization strictly on trainSlice (zero future leakage!)
    const opt = runGridOptimization({
      bars: trainSlice,
      strategy: input.strategy,
      xAxis: input.xAxis,
      yAxis: input.yAxis,
      objective: input.objective,
      minTrades: Math.max(1, input.minTrades),
      maxDrawdownLimit: 0.99,
    });

    const selectedParams = opt.bestResult?.params ??
      opt.allResults[0]?.params ?? {
        [input.xAxis.key]: input.xAxis.min,
        [input.yAxis.key]: input.yAxis.min,
      };
    lastSelectedParams = selectedParams;

    // 2. Evaluate out-of-sample strictly on bars[testStart..testEnd - 1]
    // Note: pass bars[testStart..testEnd] so OOS window itself has zero training contamination;
    // optionally include pre-window warmup bars[0..testStart-1] only if computing indicators,
    // then run simulation starting at testStart with fresh capital!
    const oosSlice = input.bars.slice(testStart, testEnd);
    const chosenStrat = applyParametersToStrategy(input.strategy, selectedParams);
    const compiled = compileStrategy(chosenStrat, oosSlice);
    const oosBt = runBacktest(oosSlice, compiled.evaluator, {
      ...chosenStrat.backtestConfig,
      initialCapital: runningEquity,
    });
    const oosMetrics = computePerformanceAnalytics(oosBt);

    for (const pt of oosBt.equityCurve) {
      oosEquityCurve.push({ date: pt.date, equity: pt.equity });
    }
    runningEquity = oosBt.summary.finalEquity;

    folds.push({
      foldIndex: f + 1,
      trainStart: trainSlice[0]?.date ?? "",
      trainEnd: trainSlice[trainSlice.length - 1]?.date ?? "",
      testStart: oosSlice[0]?.date ?? "",
      testEnd: oosSlice[oosSlice.length - 1]?.date ?? "",
      selectedParams,
      inSampleReturn: opt.bestResult?.totalReturn ?? null,
      inSampleSharpe: opt.bestResult?.sharpeRatio ?? null,
      outOfSampleReturn: oosMetrics.totalReturn,
      outOfSampleSharpe: oosMetrics.sharpeRatio,
      outOfSampleMaxDrawdown: oosMetrics.drawdown.maxDrawdown,
      outOfSampleTrades: oosMetrics.totalClosedTrades,
    });
  }

  let holdoutSummary: WalkForwardResult["holdoutSummary"] = null;
  if (holdoutBars >= 10 && Object.keys(lastSelectedParams).length > 0) {
    const holdoutSlice = input.bars.slice(wfEndIdx);
    const holdStrat = applyParametersToStrategy(input.strategy, lastSelectedParams);
    const compiled = compileStrategy(holdStrat, holdoutSlice);
    const holdBt = runBacktest(holdoutSlice, compiled.evaluator, holdStrat.backtestConfig);
    const holdMetrics = computePerformanceAnalytics(holdBt);
    holdoutSummary = {
      startDate: holdoutSlice[0]?.date ?? "",
      endDate: holdoutSlice[holdoutSlice.length - 1]?.date ?? "",
      totalReturn: holdMetrics.totalReturn,
      sharpeRatio: holdMetrics.sharpeRatio,
      maxDrawdown: holdMetrics.drawdown.maxDrawdown,
      totalTrades: holdMetrics.totalClosedTrades,
    };
  }

  const initCap = input.strategy.backtestConfig.initialCapital;
  const finalOosEq =
    oosEquityCurve[oosEquityCurve.length - 1]?.equity ?? initCap;
  const aggregateOosReturn = initCap > 0 ? finalOosEq / initCap - 1 : null;
  const { drawdown: oosDd } = drawdownSeries(oosEquityCurve.map((p) => p.equity));
  const aggregateOosMaxDrawdown = oosDd.length > 0 ? Math.min(...oosDd) : 0;

  return {
    mode: input.mode,
    objective: input.objective,
    folds,
    oosEquityCurve,
    aggregateOosReturn,
    aggregateOosMaxDrawdown,
    holdoutSummary,
  };
}
