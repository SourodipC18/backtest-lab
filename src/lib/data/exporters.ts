import { sanitizeCsvCell } from "@/lib/data/importers";
import type { MonthlyReturnRow } from "@/types/analytics";
import type { MonteCarloResult, OptimizationResult } from "@/types/phase5";
import type { BacktestResult } from "@/types/quant";

export function serializeEquityHistoryToCsv(result: BacktestResult): string {
  const header = [
    "date",
    "close_price",
    "cash",
    "invested_capital",
    "position_qty",
    "avg_entry_price",
    "realized_pnl",
    "unrealized_pnl",
    "transaction_costs",
    "equity",
    "drawdown_pct",
    "benchmark_equity",
  ].join(",");

  const rows = result.equityCurve.map((pt) =>
    [
      sanitizeCsvCell(pt.date),
      pt.closePrice.toFixed(6),
      pt.cash.toFixed(4),
      pt.investedCapital.toFixed(4),
      pt.positionQty.toFixed(6),
      pt.avgEntryPrice.toFixed(6),
      pt.realizedPnl.toFixed(4),
      pt.unrealizedPnl.toFixed(4),
      pt.totalTransactionCosts.toFixed(4),
      pt.equity.toFixed(4),
      (pt.drawdown * 100).toFixed(4),
      pt.benchmarkEquity.toFixed(4),
    ].join(",")
  );
  return [header, ...rows].join("\n");
}

export function serializeDailyReturnsToCsv(result: BacktestResult): string {
  const header = "date,strategy_return_pct,benchmark_return_pct,excess_return_pct";
  const rows: string[] = [];
  for (let i = 1; i < result.equityCurve.length; i += 1) {
    const prev = result.equityCurve[i - 1]!;
    const curr = result.equityCurve[i]!;
    const sr = prev.equity > 0 ? curr.equity / prev.equity - 1 : 0;
    const br =
      prev.benchmarkEquity > 0
        ? curr.benchmarkEquity / prev.benchmarkEquity - 1
        : 0;
    rows.push(
      [
        sanitizeCsvCell(curr.date),
        (sr * 100).toFixed(6),
        (br * 100).toFixed(6),
        ((sr - br) * 100).toFixed(6),
      ].join(",")
    );
  }
  return [header, ...rows].join("\n");
}

export function serializeMonthlyReturnsToCsv(rows: MonthlyReturnRow[]): string {
  const header =
    "year,jan,feb,mar,apr,may,jun,jul,aug,sep,oct,nov,dec,annual_pct";
  const lines = rows.map((r) =>
    [
      r.year,
      ...r.months.map((m) => (m !== null ? (m * 100).toFixed(4) : "N/A")),
      r.annualReturn !== null ? (r.annualReturn * 100).toFixed(4) : "N/A",
    ].join(",")
  );
  return [header, ...lines].join("\n");
}

export function serializeOptimizationToCsv(opt: OptimizationResult): string {
  const header = [
    sanitizeCsvCell(opt.xAxis.key),
    sanitizeCsvCell(opt.yAxis.key),
    "objective_value",
    "total_return_pct",
    "cagr_pct",
    "sharpe",
    "sortino",
    "calmar",
    "max_drawdown_pct",
    "profit_factor",
    "total_trades",
    "meets_constraints",
  ].join(",");

  const lines = opt.allResults.map((row) =>
    [
      row.params[opt.xAxis.key] ?? "",
      row.params[opt.yAxis.key] ?? "",
      row.objectiveValue !== null ? row.objectiveValue.toFixed(6) : "N/A",
      row.totalReturn !== null ? (row.totalReturn * 100).toFixed(4) : "N/A",
      row.cagr !== null ? (row.cagr * 100).toFixed(4) : "N/A",
      row.sharpeRatio !== null ? row.sharpeRatio.toFixed(4) : "N/A",
      row.sortinoRatio !== null ? row.sortinoRatio.toFixed(4) : "N/A",
      row.calmarRatio !== null ? row.calmarRatio.toFixed(4) : "N/A",
      (row.maxDrawdown * 100).toFixed(4),
      row.profitFactor !== null ? row.profitFactor.toFixed(4) : "N/A",
      row.totalTrades,
      row.meetsConstraints,
    ].join(",")
  );

  return [header, ...lines].join("\n");
}

export function serializeMonteCarloSummaryToCsv(mc: MonteCarloResult): string {
  const s = mc.summary;
  const rows: Array<[string, string | number]> = [
    ["method", sanitizeCsvCell(s.method)],
    ["num_paths", s.numPaths],
    ["seed", s.seed],
    ["horizon_steps", s.horizonSteps],
    ["initial_capital", s.initialCapital],
    ["median_terminal_equity", s.medianTerminalEquity.toFixed(4)],
    ["mean_terminal_equity", s.meanTerminalEquity.toFixed(4)],
    ["prob_negative_return_pct", (s.probNegativeTerminalReturn * 100).toFixed(2)],
    ["prob_dd_exceeds_10_pct", (s.probDrawdownExceeds10 * 100).toFixed(2)],
    ["prob_dd_exceeds_20_pct", (s.probDrawdownExceeds20 * 100).toFixed(2)],
    ["prob_dd_exceeds_30_pct", (s.probDrawdownExceeds30 * 100).toFixed(2)],
    ["dd_95_pct_loss_magnitude_pct", (s.drawdown95PercentileLossPct * 100).toFixed(4)],
    ["terminal_var_return_pct", (s.terminalVarReturn * 100).toFixed(4)],
    ["terminal_cvar_return_pct", (s.terminalCvarReturn * 100).toFixed(4)],
  ];
  return ["metric,value", ...rows.map(([k, v]) => `${k},${v}`)].join("\n");
}
