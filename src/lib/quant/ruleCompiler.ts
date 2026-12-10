import type { OHLCVBar } from "@/types/market";
import type { IndicatorSeries, StrategySignalEvaluator } from "@/types/quant";
import type {
  ComparisonConditionNode,
  OperandSpec,
  PriceField,
  RuleNode,
  StrategyDefinition,
} from "@/types/strategy";
import {
  atr,
  bollingerBands,
  ema,
  highestHigh,
  lowestLow,
  macd,
  momentum,
  roc,
  rsi,
  sma,
  volumeMa,
  wma,
} from "@/lib/quant/indicators";

function extractPriceSeries(bars: readonly OHLCVBar[], field: PriceField): number[] {
  return bars.map((b) => b[field]);
}

function operandCacheKey(spec: OperandSpec): string {
  if (spec.kind === "constant") return `const:${spec.value}`;
  if (spec.kind === "price") return `price:${spec.field}`;
  return [
    "ind",
    spec.indicator,
    spec.period,
    spec.secondaryPeriod ?? "",
    spec.signalPeriod ?? "",
    spec.stdDev ?? "",
    spec.source ?? "close",
  ].join(":");
}

export function formatOperandLabel(spec: OperandSpec): string {
  if (spec.kind === "constant") return String(spec.value);
  if (spec.kind === "price") {
    return spec.field.charAt(0).toUpperCase() + spec.field.slice(1);
  }
  switch (spec.indicator) {
    case "BB_UPPER":
      return `BB_Upper(${spec.period}, ${spec.stdDev ?? 2})`;
    case "BB_MIDDLE":
      return `BB_Middle(${spec.period})`;
    case "BB_LOWER":
      return `BB_Lower(${spec.period}, ${spec.stdDev ?? 2})`;
    case "MACD_LINE":
      return `MACD(${spec.period}, ${spec.secondaryPeriod ?? 26})`;
    case "MACD_SIGNAL":
      return `MACD_Signal(${spec.period}, ${spec.secondaryPeriod ?? 26}, ${spec.signalPeriod ?? 9})`;
    case "MACD_HIST":
      return `MACD_Hist(${spec.period}, ${spec.secondaryPeriod ?? 26}, ${spec.signalPeriod ?? 9})`;
    case "VOLUME_SMA":
      return `SMA(Volume, ${spec.period})`;
    case "HIGHEST_HIGH":
      return `HighestHigh(${spec.period})`;
    case "LOWEST_LOW":
      return `LowestLow(${spec.period})`;
    default:
      return `${spec.indicator}(${spec.period})`;
  }
}

const OP_SYMBOLS: Record<ComparisonConditionNode["operator"], string> = {
  gt: ">",
  lt: "<",
  eq: "=",
  crosses_above: "crosses above",
  crosses_below: "crosses below",
  pct_change_gt: "pct change >",
  pct_change_lt: "pct change <",
};

export function summarizeRuleNode(node: RuleNode): string {
  if (node.type === "condition") {
    const left = formatOperandLabel(node.left);
    const right = formatOperandLabel(node.right);
    if (
      node.operator === "pct_change_gt" ||
      node.operator === "pct_change_lt"
    ) {
      const lb = node.lookback ?? 1;
      const cmp = node.operator === "pct_change_gt" ? ">" : "<";
      const pctDisplay =
        node.right.kind === "constant" ? `${(node.right.value * 100).toFixed(2)}%` : right;
      return `PctChange(${left}, ${lb}) ${cmp} ${pctDisplay}`;
    }
    return `${left} ${OP_SYMBOLS[node.operator]} ${right}`;
  }

  const inner = node.children
    .map((c) => {
      const s = summarizeRuleNode(c);
      return c.type === "group" ? `(${s})` : s;
    })
    .join(` ${node.combinator} `);

  return node.negated ? `NOT (${inner})` : inner;
}

export interface OverlaySeriesOutput {
  key: string;
  label: string;
  values: IndicatorSeries;
}

function collectOperands(node: RuleNode, out: OperandSpec[]): void {
  if (node.type === "condition") {
    out.push(node.left, node.right);
    return;
  }
  for (const child of node.children) {
    collectOperands(child, out);
  }
}

function computeOperandSeries(
  bars: readonly OHLCVBar[],
  spec: OperandSpec,
  cache: Map<string, IndicatorSeries>
): IndicatorSeries {
  const key = operandCacheKey(spec);
  const existing = cache.get(key);
  if (existing) return existing;

  let computed: IndicatorSeries;
  if (spec.kind === "constant") {
    computed = new Array<number>(bars.length).fill(spec.value);
  } else if (spec.kind === "price") {
    computed = extractPriceSeries(bars, spec.field);
  } else {
    const src = extractPriceSeries(bars, spec.source ?? "close");
    switch (spec.indicator) {
      case "SMA":
        computed = sma(src, spec.period);
        break;
      case "EMA":
        computed = ema(src, spec.period);
        break;
      case "WMA":
        computed = wma(src, spec.period);
        break;
      case "RSI":
        computed = rsi(src, spec.period);
        break;
      case "ATR":
        computed = atr(bars, spec.period);
        break;
      case "BB_UPPER":
        computed = bollingerBands(src, spec.period, spec.stdDev ?? 2).upper;
        break;
      case "BB_MIDDLE":
        computed = bollingerBands(src, spec.period, spec.stdDev ?? 2).middle;
        break;
      case "BB_LOWER":
        computed = bollingerBands(src, spec.period, spec.stdDev ?? 2).lower;
        break;
      case "MACD_LINE":
        computed = macd(
          src,
          spec.period,
          spec.secondaryPeriod ?? 26,
          spec.signalPeriod ?? 9
        ).macdLine;
        break;
      case "MACD_SIGNAL":
        computed = macd(
          src,
          spec.period,
          spec.secondaryPeriod ?? 26,
          spec.signalPeriod ?? 9
        ).signalLine;
        break;
      case "MACD_HIST":
        computed = macd(
          src,
          spec.period,
          spec.secondaryPeriod ?? 26,
          spec.signalPeriod ?? 9
        ).histogram;
        break;
      case "ROC":
        computed = roc(src, spec.period);
        break;
      case "MOMENTUM":
        computed = momentum(src, spec.period);
        break;
      case "HIGHEST_HIGH":
        computed = highestHigh(
          bars.map((b) => b.high),
          spec.period
        );
        break;
      case "LOWEST_LOW":
        computed = lowestLow(
          bars.map((b) => b.low),
          spec.period
        );
        break;
      case "VOLUME_SMA":
        computed = volumeMa(bars, spec.period);
        break;
    }
  }

  cache.set(key, computed);
  return computed;
}

function evaluateConditionAt(
  cond: ComparisonConditionNode,
  barIndex: number,
  cache: Map<string, IndicatorSeries>
): boolean {
  const leftSeries = cache.get(operandCacheKey(cond.left));
  const rightSeries = cache.get(operandCacheKey(cond.right));
  if (!leftSeries || !rightSeries) return false;

  const lCurr = leftSeries[barIndex];
  const rCurr = rightSeries[barIndex];
  if (lCurr === null || lCurr === undefined || rCurr === null || rCurr === undefined) {
    return false;
  }

  switch (cond.operator) {
    case "gt":
      return lCurr > rCurr;
    case "lt":
      return lCurr < rCurr;
    case "eq":
      return Math.abs(lCurr - rCurr) <= 1e-9;
    case "crosses_above": {
      if (barIndex < 1) return false;
      const lPrev = leftSeries[barIndex - 1];
      const rPrev = rightSeries[barIndex - 1];
      if (lPrev === null || lPrev === undefined || rPrev === null || rPrev === undefined) {
        return false;
      }
      return lPrev <= rPrev && lCurr > rCurr;
    }
    case "crosses_below": {
      if (barIndex < 1) return false;
      const lPrev = leftSeries[barIndex - 1];
      const rPrev = rightSeries[barIndex - 1];
      if (lPrev === null || lPrev === undefined || rPrev === null || rPrev === undefined) {
        return false;
      }
      return lPrev >= rPrev && lCurr < rCurr;
    }
    case "pct_change_gt":
    case "pct_change_lt": {
      const lb = cond.lookback ?? 1;
      if (barIndex < lb) return false;
      const lPrev = leftSeries[barIndex - lb];
      if (lPrev === null || lPrev === undefined || lPrev === 0) return false;
      const pct = lCurr / lPrev - 1;
      return cond.operator === "pct_change_gt" ? pct > rCurr : pct < rCurr;
    }
  }
}

export function evaluateRuleNodeAt(
  node: RuleNode,
  barIndex: number,
  cache: Map<string, IndicatorSeries>
): boolean {
  if (node.type === "condition") {
    return evaluateConditionAt(node, barIndex, cache);
  }

  let result: boolean;
  if (node.combinator === "AND") {
    result = node.children.every((child) =>
      evaluateRuleNodeAt(child, barIndex, cache)
    );
  } else {
    result = node.children.some((child) =>
      evaluateRuleNodeAt(child, barIndex, cache)
    );
  }
  return node.negated ? !result : result;
}

const PRICE_OVERLAY_INDICATORS = new Set([
  "SMA",
  "EMA",
  "WMA",
  "BB_UPPER",
  "BB_MIDDLE",
  "BB_LOWER",
  "HIGHEST_HIGH",
  "LOWEST_LOW",
]);

/**
 * Compiles a validated declarative StrategyDefinition into a strictly causal
 * StrategySignalEvaluator and extracts price-scale indicator overlays for chart rendering.
 */
export function compileStrategy(
  strategy: StrategyDefinition,
  bars: readonly OHLCVBar[]
): {
  evaluator: StrategySignalEvaluator;
  overlays: OverlaySeriesOutput[];
  entrySummary: string;
  exitSummary: string;
} {
  const operands: OperandSpec[] = [];
  collectOperands(strategy.entryRule, operands);
  collectOperands(strategy.exitRule, operands);

  const cache = new Map<string, IndicatorSeries>();
  const overlays: OverlaySeriesOutput[] = [];
  const seenOverlays = new Set<string>();

  for (const op of operands) {
    const series = computeOperandSeries(bars, op, cache);
    if (
      op.kind === "indicator" &&
      PRICE_OVERLAY_INDICATORS.has(op.indicator) &&
      (op.source ?? "close") === "close"
    ) {
      const key = operandCacheKey(op);
      if (!seenOverlays.has(key)) {
        seenOverlays.add(key);
        overlays.push({
          key,
          label: formatOperandLabel(op),
          values: series,
        });
      }
    }
  }

  const entrySummary = summarizeRuleNode(strategy.entryRule);
  const exitSummary = summarizeRuleNode(strategy.exitRule);

  const evaluator: StrategySignalEvaluator = ({ barIndex, hasPosition }) => {
    if (!hasPosition) {
      const shouldEnter = evaluateRuleNodeAt(strategy.entryRule, barIndex, cache);
      if (shouldEnter) {
        return { action: "buy", reason: entrySummary };
      }
    } else {
      const shouldExit = evaluateRuleNodeAt(strategy.exitRule, barIndex, cache);
      if (shouldExit) {
        return { action: "sell", reason: exitSummary };
      }
    }
    return { action: "hold" };
  };

  return {
    evaluator,
    overlays,
    entrySummary,
    exitSummary,
  };
}
