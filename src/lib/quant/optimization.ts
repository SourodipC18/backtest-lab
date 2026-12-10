import type { OHLCVBar } from "@/types/market";
import type { StrategyDefinition } from "@/types/strategy";
import { runBacktest } from "@/lib/quant/engine";
import { computePerformanceAnalytics } from "@/lib/quant/metrics";
import { compileStrategy } from "@/lib/quant/ruleCompiler";
import { buildTemplateWithParams } from "@/lib/quant/strategyTemplates";
import type {
  OptimizationObjective,
  OptimizationResult,
  OptimizationRunRow,
  ParameterAxisSpec,
} from "@/types/phase5";

export const MAX_OPTIMIZATION_EVALUATIONS = 225;

export function generateAxisValues(spec: ParameterAxisSpec): number[] {
  const step = Math.max(1e-6, spec.step);
  const out: number[] = [];
  for (let v = spec.min; v <= spec.max + step * 1e-6; v += step) {
    out.push(Math.round(v * 10_000) / 10_000);
    if (out.length >= 25) break;
  }
  return out.length > 0 ? out : [spec.min];
}

export function extractObjectiveScore(
  row: Omit<OptimizationRunRow, "objectiveValue" | "meetsConstraints">,
  objective: OptimizationObjective
): number | null {
  switch (objective) {
    case "sharpe":
      return row.sharpeRatio;
    case "sortino":
      return row.sortinoRatio;
    case "calmar":
      return row.calmarRatio;
    case "cagr":
      return row.cagr;
    case "maxDrawdown":
      // Max drawdown is negative or 0; higher (closer to 0) is better
      return row.maxDrawdown;
    case "profitFactor":
      return row.profitFactor;
  }
}

export function applyParametersToStrategy(
  baseStrategy: StrategyDefinition,
  params: Record<string, number>
): StrategyDefinition {
  if (baseStrategy.metadata.templateId) {
    const rebuilt = buildTemplateWithParams(
      baseStrategy.metadata.templateId,
      params,
      baseStrategy.backtestConfig
    );
    if (rebuilt) {
      return {
        ...rebuilt,
        id: baseStrategy.id,
        metadata: baseStrategy.metadata,
        backtestConfig: {
          ...baseStrategy.backtestConfig,
          riskControls: {
            ...baseStrategy.backtestConfig.riskControls,
            ...(params.stopLossPct !== undefined
              ? { stopLossPct: params.stopLossPct > 0 ? params.stopLossPct : null }
              : {}),
            ...(params.takeProfitPct !== undefined
              ? { takeProfitPct: params.takeProfitPct > 0 ? params.takeProfitPct : null }
              : {}),
          },
          positionSizing: {
            ...baseStrategy.backtestConfig.positionSizing,
            ...(params.positionSizeFrac !== undefined
              ? { value: params.positionSizeFrac }
              : {}),
          },
        },
      };
    }
  }
  return baseStrategy;
}

export function getOptimizableAxesForStrategy(
  strategy: StrategyDefinition
): ParameterAxisSpec[] {
  const axes: ParameterAxisSpec[] = strategy.parameters.map((p) => {
    const span = p.max - p.min;
    const coarseStep = Math.max(p.step, Math.ceil(span / 8));
    return {
      key: p.key,
      label: p.label,
      min: Math.max(p.min, p.value - coarseStep * 3),
      max: Math.min(p.max, p.value + coarseStep * 3),
      step: coarseStep,
    };
  });

  // Always include risk/sizing axes so even 0-param or 1-param strategies have 2D grids
  axes.push({
    key: "stopLossPct",
    label: "Stop Loss (frac)",
    min: 0.02,
    max: 0.14,
    step: 0.02,
  });
  axes.push({
    key: "takeProfitPct",
    label: "Take Profit (frac)",
    min: 0.05,
    max: 0.3,
    step: 0.05,
  });

  return axes;
}

export interface GridOptimizationInput {
  bars: readonly OHLCVBar[];
  strategy: StrategyDefinition;
  xAxis: ParameterAxisSpec;
  yAxis: ParameterAxisSpec;
  objective: OptimizationObjective;
  minTrades: number;
  maxDrawdownLimit: number;
}

export function runGridOptimization(
  input: GridOptimizationInput,
  onProgress?: (pct: number) => void
): OptimizationResult {
  const xValues = generateAxisValues(input.xAxis);
  const yValues = generateAxisValues(input.yAxis);

  const heatmapMatrix: Array<Array<number | null>> = Array.from(
    { length: yValues.length },
    () => new Array<number | null>(xValues.length).fill(null)
  );

  const allResults: OptimizationRunRow[] = [];
  const totalPlanned = xValues.length * yValues.length;
  const truncatedByCap = totalPlanned > MAX_OPTIMIZATION_EVALUATIONS;
  const totalToRun = Math.min(totalPlanned, MAX_OPTIMIZATION_EVALUATIONS);

  let count = 0;
  let bestRow: OptimizationRunRow | null = null;
  let bestCoord: { yi: number; xi: number } | null = null;

  for (let yi = 0; yi < yValues.length; yi += 1) {
    for (let xi = 0; xi < xValues.length; xi += 1) {
      if (count >= MAX_OPTIMIZATION_EVALUATIONS) break;
      const xVal = xValues[xi]!;
      const yVal = yValues[yi]!;

      // Skip invalid fast >= slow crossover pairs cleanly
      const params: Record<string, number> = {
        [input.xAxis.key]: xVal,
        [input.yAxis.key]: yVal,
      };

      const candidate = applyParametersToStrategy(input.strategy, params);
      const compiled = compileStrategy(candidate, input.bars);
      const bt = runBacktest(input.bars, compiled.evaluator, candidate.backtestConfig);
      const metrics = computePerformanceAnalytics(bt);

      const baseRow = {
        params,
        totalReturn: metrics.totalReturn,
        cagr: metrics.cagr,
        sharpeRatio: metrics.sharpeRatio,
        sortinoRatio: metrics.sortinoRatio,
        calmarRatio: metrics.calmarRatio,
        maxDrawdown: metrics.drawdown.maxDrawdown,
        profitFactor: metrics.profitFactor,
        totalTrades: metrics.totalClosedTrades,
      };

      const objectiveValue = extractObjectiveScore(baseRow, input.objective);
      const meetsConstraints =
        metrics.totalClosedTrades >= input.minTrades &&
        Math.abs(metrics.drawdown.maxDrawdown) <= input.maxDrawdownLimit;

      const row: OptimizationRunRow = {
        ...baseRow,
        objectiveValue,
        meetsConstraints,
      };

      allResults.push(row);
      heatmapMatrix[yi]![xi] = objectiveValue;

      if (
        meetsConstraints &&
        objectiveValue !== null &&
        (bestRow === null ||
          bestRow.objectiveValue === null ||
          objectiveValue > bestRow.objectiveValue)
      ) {
        bestRow = row;
        bestCoord = { yi, xi };
      }

      count += 1;
      if (onProgress && count % Math.max(1, Math.floor(totalToRun / 10)) === 0) {
        onProgress(Math.round((count / totalToRun) * 100));
      }
    }
    if (count >= MAX_OPTIMIZATION_EVALUATIONS) break;
  }

  allResults.sort((a, b) => {
    if (a.meetsConstraints !== b.meetsConstraints) {
      return a.meetsConstraints ? -1 : 1;
    }
    const av = a.objectiveValue ?? -Infinity;
    const bv = b.objectiveValue ?? -Infinity;
    return bv - av;
  });

  // Compute neighboring parameter stability around bestCoord
  let neighborStabilityMean: number | null = null;
  if (bestCoord) {
    const neighborVals: number[] = [];
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const val = heatmapMatrix[bestCoord.yi + dy]?.[bestCoord.xi + dx];
        if (val !== null && val !== undefined && Number.isFinite(val)) {
          neighborVals.push(val);
        }
      }
    }
    if (neighborVals.length > 0) {
      neighborStabilityMean =
        neighborVals.reduce((acc, v) => acc + v, 0) / neighborVals.length;
    }
  }

  return {
    objective: input.objective,
    xAxis: input.xAxis,
    yAxis: input.yAxis,
    xValues,
    yValues,
    heatmapMatrix,
    allResults,
    bestResult: bestRow,
    neighborStabilityMean,
    evaluatedCount: count,
    truncatedByCap,
  };
}
