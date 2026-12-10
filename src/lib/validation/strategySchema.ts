import { z } from "zod";
import type { RuleNode, StrategyDefinition } from "@/types/strategy";

export const OperandSpecSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("price"),
    field: z.enum(["close", "open", "high", "low", "volume"]),
  }),
  z.object({
    kind: z.literal("indicator"),
    indicator: z.enum([
      "SMA",
      "EMA",
      "WMA",
      "RSI",
      "ATR",
      "BB_UPPER",
      "BB_MIDDLE",
      "BB_LOWER",
      "MACD_LINE",
      "MACD_SIGNAL",
      "MACD_HIST",
      "ROC",
      "MOMENTUM",
      "HIGHEST_HIGH",
      "LOWEST_LOW",
      "VOLUME_SMA",
    ]),
    period: z.number().int().min(1).max(500),
    secondaryPeriod: z.number().int().min(1).max(500).optional(),
    signalPeriod: z.number().int().min(1).max(200).optional(),
    stdDev: z.number().positive().max(10).optional(),
    source: z.enum(["close", "open", "high", "low", "volume"]).optional(),
  }),
  z.object({
    kind: z.literal("constant"),
    value: z.number().finite(),
  }),
]);

export const ComparisonConditionSchema = z
  .object({
    id: z.string().min(1),
    type: z.literal("condition"),
    left: OperandSpecSchema,
    operator: z.enum([
      "gt",
      "lt",
      "eq",
      "crosses_above",
      "crosses_below",
      "pct_change_gt",
      "pct_change_lt",
    ]),
    right: OperandSpecSchema,
    lookback: z.number().int().min(1).max(252).optional(),
  })
  .refine(
    (cond) => {
      if (
        cond.operator === "crosses_above" ||
        cond.operator === "crosses_below"
      ) {
        return !(
          cond.left.kind === "constant" && cond.right.kind === "constant"
        );
      }
      return true;
    },
    {
      message: "Crossovers cannot compare two constant values.",
    }
  )
  .refine(
    (cond) => {
      if (
        cond.operator === "pct_change_gt" ||
        cond.operator === "pct_change_lt"
      ) {
        return cond.left.kind !== "constant" && cond.right.kind === "constant";
      }
      return true;
    },
    {
      message:
        "Percentage change operators require a non-constant left series and constant right threshold.",
    }
  );

export const RuleNodeSchema: z.ZodType<RuleNode> = z.lazy(() =>
  z.union([
    ComparisonConditionSchema,
    z.object({
      id: z.string().min(1),
      type: z.literal("group"),
      combinator: z.enum(["AND", "OR"]),
      negated: z.boolean().optional(),
      children: z.array(RuleNodeSchema).min(1, "Condition group must have at least one rule."),
    }),
  ])
);

export const BacktestConfigSchema = z.object({
  initialCapital: z.number().finite().positive(),
  executionTiming: z.enum(["next-open", "same-close"]),
  positionSizing: z.object({
    mode: z.enum([
      "fixed-dollar",
      "fixed-quantity",
      "percent-equity",
      "full-equity",
      "atr-volatility",
      "risk-percent",
    ]),
    value: z.number().finite().positive(),
    allowFractional: z.boolean(),
    atrPeriod: z.number().int().min(1).max(200).optional(),
    atrMultiplier: z.number().finite().positive().max(20).optional(),
  }),
  transactionCosts: z.object({
    commissionMode: z.enum(["none", "percent", "bps", "fixed"]),
    commissionValue: z.number().finite().nonnegative(),
    minCommission: z.number().finite().nonnegative(),
    slippageBps: z.number().finite().nonnegative(),
  }),
  riskControls: z.object({
    stopLossPct: z.number().finite().positive().lt(1).nullable(),
    takeProfitPct: z.number().finite().positive().nullable(),
    trailingStopPct: z.number().finite().positive().lt(1).nullable(),
    maxPositionSizePct: z.number().finite().positive().lte(1).nullable(),
    maxPortfolioExposurePct: z.number().finite().positive().lte(1).nullable(),
    maxHoldingBars: z.number().int().positive().nullable(),
    maxPortfolioDrawdownHaltPct: z.number().finite().positive().lt(1).nullable(),
    conservativeSameBarPolicy: z.literal("stop-first"),
  }),
  closeOpenPositionAtEnd: z.boolean(),
  annualizationFactor: z.number().finite().positive(),
  riskFreeRate: z.number().finite().nonnegative(),
  benchmark: z.enum(["buy-and-hold", "cash"]),
});

export const StrategyDefinitionSchema: z.ZodType<StrategyDefinition> = z.object({
  id: z.string().min(1),
  metadata: z.object({
    id: z.string().min(1),
    name: z.string().min(1).max(120),
    description: z.string().min(1),
    category: z.enum([
      "trend",
      "mean-reversion",
      "breakout",
      "momentum",
      "benchmark",
      "custom",
    ]),
    isTemplate: z.boolean(),
    templateId: z.string().optional(),
    marketAssumptions: z.string(),
    knownLimitations: z.string(),
    createdAt: z.string(),
    updatedAt: z.string(),
  }),
  parameters: z.array(
    z.object({
      key: z.string().min(1),
      label: z.string().min(1),
      type: z.literal("number"),
      min: z.number().finite(),
      max: z.number().finite(),
      step: z.number().finite().positive(),
      value: z.number().finite(),
    })
  ),
  entryRule: RuleNodeSchema,
  exitRule: RuleNodeSchema,
  backtestConfig: BacktestConfigSchema,
});

export function validateStrategyDefinition(input: unknown): {
  ok: true;
  data: StrategyDefinition;
} | {
  ok: false;
  error: string;
} {
  const parsed = StrategyDefinitionSchema.safeParse(input);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }
  const first = parsed.error.issues[0];
  return {
    ok: false,
    error: first
      ? `${first.path.join(".") || "strategy"}: ${first.message}`
      : "Invalid strategy definition.",
  };
}
