import type { BacktestConfig } from "@/types/quant";

export type MonteCarloMethod =
  | "trade-permutation"
  | "trade-bootstrap"
  | "block-bootstrap";

export interface MonteCarloParams {
  method: MonteCarloMethod;
  numPaths: number;
  seed: number;
  blockLength: number;
  horizonSteps?: number;
  initialCapital: number;
  confidenceLevel: 0.95 | 0.99;
  capitalLossThresholdPct: number;
}

export interface MonteCarloStepBand {
  step: number;
  p5: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
  originalEquity: number | null;
}

export interface MonteCarloSummary {
  method: MonteCarloMethod;
  numPaths: number;
  seed: number;
  horizonSteps: number;
  initialCapital: number;
  confidenceLevel: 0.95 | 0.99;
  medianTerminalEquity: number;
  meanTerminalEquity: number;
  probNegativeTerminalReturn: number;
  probDrawdownExceeds10: number;
  probDrawdownExceeds20: number;
  probDrawdownExceeds30: number;
  drawdown95PercentileLossPct: number;
  /**
   * Terminal-horizon Value-at-Risk expressed as a signed return at `confidenceLevel`
   * (negative values indicate capital loss).
   */
  terminalVarReturn: number;
  terminalCvarReturn: number;
  probCrossCapitalLossThreshold: number;
  capitalLossThresholdPct: number;
}

export interface MonteCarloResult {
  summary: MonteCarloSummary;
  bands: MonteCarloStepBand[];
  samplePaths: number[][];
  notes: string[];
}

export type OptimizationObjective =
  | "sharpe"
  | "sortino"
  | "calmar"
  | "cagr"
  | "maxDrawdown"
  | "profitFactor";

export interface ParameterAxisSpec {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
}

export interface OptimizationRunRow {
  params: Record<string, number>;
  objectiveValue: number | null;
  totalReturn: number | null;
  cagr: number | null;
  sharpeRatio: number | null;
  sortinoRatio: number | null;
  calmarRatio: number | null;
  maxDrawdown: number;
  profitFactor: number | null;
  totalTrades: number;
  meetsConstraints: boolean;
}

export interface OptimizationResult {
  objective: OptimizationObjective;
  xAxis: ParameterAxisSpec;
  yAxis: ParameterAxisSpec;
  xValues: number[];
  yValues: number[];
  /**
   * Matrix indexed [yIndex][xIndex] for 2D sensitivity heatmap.
   */
  heatmapMatrix: Array<Array<number | null>>;
  allResults: OptimizationRunRow[];
  bestResult: OptimizationRunRow | null;
  neighborStabilityMean: number | null;
  evaluatedCount: number;
  truncatedByCap: boolean;
}

export interface WalkForwardFold {
  foldIndex: number;
  trainStart: string;
  trainEnd: string;
  testStart: string;
  testEnd: string;
  selectedParams: Record<string, number>;
  inSampleReturn: number | null;
  inSampleSharpe: number | null;
  outOfSampleReturn: number | null;
  outOfSampleSharpe: number | null;
  outOfSampleMaxDrawdown: number;
  outOfSampleTrades: number;
}

export interface WalkForwardResult {
  mode: "rolling" | "expanding";
  objective: OptimizationObjective;
  folds: WalkForwardFold[];
  oosEquityCurve: Array<{ date: string; equity: number }>;
  aggregateOosReturn: number | null;
  aggregateOosMaxDrawdown: number;
  holdoutSummary: {
    startDate: string;
    endDate: string;
    totalReturn: number | null;
    sharpeRatio: number | null;
    maxDrawdown: number;
    totalTrades: number;
  } | null;
}

export interface StressScenarioSpec {
  id: string;
  name: string;
  description: string;
  commissionMultiplier?: number;
  extraSlippageBps?: number;
  delayExtraBar?: boolean;
  volatilityScale?: number;
  periodicGapShockPct?: number;
  periodicGapEveryBars?: number;
}

export interface StressScenarioResult {
  id: string;
  name: string;
  description: string;
  totalReturn: number | null;
  sharpeRatio: number | null;
  maxDrawdown: number;
  totalTransactionCosts: number;
  deltaReturn: number | null;
  deltaSharpe: number | null;
  deltaMaxDrawdown: number;
  deltaCosts: number;
  configUsed: BacktestConfig;
}
