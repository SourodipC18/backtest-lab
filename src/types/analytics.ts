export interface MonthlyReturnRow {
  year: number;
  months: Array<number | null>; // 12 entries (0 = Jan .. 11 = Dec), null = unavailable
  annualReturn: number | null;
}

export interface RollingMetricPoint {
  date: string;
  barIndex: number;
  rollingReturn: number | null;
  rollingVolatility: number | null;
  rollingSharpe: number | null;
  rollingSortino: number | null;
  rollingBeta: number | null;
  rollingCorrelation: number | null;
}

export interface DrawdownAnalysis {
  maxDrawdown: number;
  averageDrawdown: number;
  maxDrawdownStartDate: string | null;
  maxDrawdownTroughDate: string | null;
  maxDrawdownRecoveryDate: string | null;
  maxDrawdownDurationBars: number;
  maxRecoveryDurationBars: number | null; // null if unrecovered
  isRecovered: boolean;
}

export interface PerformanceAnalytics {
  // Return metrics
  totalReturn: number | null;
  annualizedReturn: number | null;
  cagr: number | null;
  dailyArithmeticMean: number | null;
  benchmarkReturn: number | null;
  excessReturn: number | null;
  monthlyReturns: MonthlyReturnRow[];

  // Risk metrics
  annualizedVolatility: number | null;
  downsideDeviation: number | null;
  drawdown: DrawdownAnalysis;
  var95: number | null;
  cvar95: number | null;
  var99: number | null;
  cvar99: number | null;
  skewness: number | null;
  excessKurtosis: number | null;
  bestDailyReturn: number | null;
  worstDailyReturn: number | null;

  // Risk-adjusted metrics
  sharpeRatio: number | null;
  sortinoRatio: number | null;
  calmarRatio: number | null;
  informationRatio: number | null;
  beta: number | null;
  jensensAlpha: number | null;

  // Trade statistics
  totalClosedTrades: number;
  winningTrades: number;
  losingTrades: number;
  breakevenTrades: number;
  winRate: number | null;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number | null;
  averageWin: number | null;
  averageLoss: number | null;
  payoffRatio: number | null;
  expectancy: number | null;
  averageHoldingPeriod: number | null;
  maxConsecutiveWins: number;
  maxConsecutiveLosses: number;
  marketExposure: number;
  portfolioTurnover: number;
  totalTransactionCosts: number;
}
