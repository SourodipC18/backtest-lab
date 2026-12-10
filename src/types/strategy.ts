import type { BacktestConfig } from "@/types/quant";

export type PriceField = "close" | "open" | "high" | "low" | "volume";

export type IndicatorKind =
  | "SMA"
  | "EMA"
  | "WMA"
  | "RSI"
  | "ATR"
  | "BB_UPPER"
  | "BB_MIDDLE"
  | "BB_LOWER"
  | "MACD_LINE"
  | "MACD_SIGNAL"
  | "MACD_HIST"
  | "ROC"
  | "MOMENTUM"
  | "HIGHEST_HIGH"
  | "LOWEST_LOW"
  | "VOLUME_SMA";

export type OperandSpec =
  | { kind: "price"; field: PriceField }
  | {
      kind: "indicator";
      indicator: IndicatorKind;
      period: number;
      secondaryPeriod?: number;
      signalPeriod?: number;
      stdDev?: number;
      source?: PriceField;
    }
  | { kind: "constant"; value: number };

export type ComparisonOperator =
  | "gt"
  | "lt"
  | "eq"
  | "crosses_above"
  | "crosses_below"
  | "pct_change_gt"
  | "pct_change_lt";

export interface ComparisonConditionNode {
  id: string;
  type: "condition";
  left: OperandSpec;
  operator: ComparisonOperator;
  right: OperandSpec;
  /**
   * Lookback bars for `pct_change_gt` / `pct_change_lt` (e.g. 1 bar = 1-day pct change).
   */
  lookback?: number;
}

export interface LogicalGroupNode {
  id: string;
  type: "group";
  combinator: "AND" | "OR";
  negated?: boolean;
  children: RuleNode[];
}

export type RuleNode = ComparisonConditionNode | LogicalGroupNode;

export interface StrategyParameterDef {
  key: string;
  label: string;
  type: "number";
  min: number;
  max: number;
  step: number;
  value: number;
}

export interface StrategyMetadata {
  id: string;
  name: string;
  description: string;
  category: "trend" | "mean-reversion" | "breakout" | "momentum" | "benchmark" | "custom";
  isTemplate: boolean;
  templateId?: string;
  marketAssumptions: string;
  knownLimitations: string;
  createdAt: string;
  updatedAt: string;
}

export interface StrategyDefinition {
  id: string;
  metadata: StrategyMetadata;
  parameters: StrategyParameterDef[];
  entryRule: RuleNode;
  exitRule: RuleNode;
  backtestConfig: BacktestConfig;
}
