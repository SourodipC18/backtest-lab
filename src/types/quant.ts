import type { OHLCVBar } from "@/types/market";

export type IndicatorSeries = Array<number | null>;

export type ExecutionTiming = "next-open" | "same-close";

export type PositionSizingMode =
  | "fixed-dollar"
  | "fixed-quantity"
  | "percent-equity"
  | "full-equity"
  | "atr-volatility"
  | "risk-percent";

export interface PositionSizingConfig {
  mode: PositionSizingMode;
  /**
   * Meaning depends on `mode`:
   * - fixed-dollar: dollar allocation per entry (e.g. 5000)
   * - fixed-quantity: share/unit count (e.g. 10)
   * - percent-equity: fraction 0..1 of available equity (e.g. 0.5)
   * - full-equity: ignored (uses 100% of available equity)
   * - atr-volatility: target risk fraction of equity per 1*ATR move (e.g. 0.01)
   * - risk-percent: fraction of equity risked to stopLossPct (e.g. 0.02)
   */
  value: number;
  allowFractional: boolean;
  atrPeriod?: number;
  atrMultiplier?: number;
}

export type CommissionMode = "none" | "percent" | "bps" | "fixed";

export interface TransactionCostConfig {
  commissionMode: CommissionMode;
  /**
   * - percent: percentage value (e.g. 0.1 means 0.1% = 0.001)
   * - bps: basis points (e.g. 10 means 10 bps = 0.001)
   * - fixed: flat currency fee per executed order
   */
  commissionValue: number;
  minCommission: number;
  slippageBps: number;
}

export interface RiskControlsConfig {
  stopLossPct: number | null;
  takeProfitPct: number | null;
  trailingStopPct: number | null;
  maxPositionSizePct: number | null;
  maxPortfolioExposurePct: number | null;
  maxHoldingBars: number | null;
  maxPortfolioDrawdownHaltPct: number | null;
  /**
   * Documented daily-OHLC ambiguity policy: if both stop-loss and take-profit
   * lie inside the same bar's [low, high], assume stop-loss fills first.
   */
  conservativeSameBarPolicy: "stop-first";
}

export type BenchmarkMode = "buy-and-hold" | "cash";

export interface BacktestConfig {
  initialCapital: number;
  executionTiming: ExecutionTiming;
  positionSizing: PositionSizingConfig;
  transactionCosts: TransactionCostConfig;
  riskControls: RiskControlsConfig;
  closeOpenPositionAtEnd: boolean;
  annualizationFactor: number;
  riskFreeRate: number;
  benchmark: BenchmarkMode;
}

export type SignalAction = "buy" | "sell" | "hold";

export interface StrategySignal {
  action: SignalAction;
  reason?: string;
}

export interface SignalEvaluationContext {
  barIndex: number;
  /**
   * Strictly sliced view or read-only bar array; signal evaluators must only
   * read indices `0..barIndex`.
   */
  bars: readonly OHLCVBar[];
  hasPosition: boolean;
  positionBarsHeld: number;
}

export type StrategySignalEvaluator = (
  ctx: SignalEvaluationContext
) => StrategySignal;

export interface TradeRecord {
  id: number;
  entryBarIndex: number;
  exitBarIndex: number | null;
  entryDate: string;
  exitDate: string | null;
  entryPrice: number;
  exitPrice: number | null;
  quantity: number;
  grossPnl: number;
  entryCommission: number;
  exitCommission: number;
  totalCommission: number;
  slippageCost: number;
  netPnl: number;
  returnPct: number;
  holdingBars: number;
  entryReason: string;
  exitReason: string;
  isOpen: boolean;
}

export interface EquityPoint {
  barIndex: number;
  date: string;
  timestamp: number;
  cash: number;
  investedCapital: number;
  positionQty: number;
  avgEntryPrice: number;
  closePrice: number;
  realizedPnl: number;
  unrealizedPnl: number;
  totalTransactionCosts: number;
  equity: number;
  netExposure: number;
  grossExposure: number;
  drawdown: number;
  benchmarkEquity: number;
}

export interface BenchmarkPoint {
  barIndex: number;
  date: string;
  equity: number;
  drawdown: number;
}

export interface BacktestQuickSummary {
  initialCapital: number;
  finalEquity: number;
  totalReturn: number | null;
  benchmarkFinalEquity: number;
  benchmarkTotalReturn: number | null;
  excessReturn: number | null;
  maxDrawdown: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  breakevenTrades: number;
  winRate: number | null;
  totalCommission: number;
  totalSlippageCost: number;
  totalTransactionCosts: number;
  barsEvaluated: number;
}

export interface BacktestResult {
  engineVersion: string;
  config: BacktestConfig;
  equityCurve: EquityPoint[];
  benchmarkCurve: BenchmarkPoint[];
  trades: TradeRecord[];
  warnings: string[];
  haltTriggeredAtBar: number | null;
  summary: BacktestQuickSummary;
}
