import type { OHLCVBar } from "@/types/market";
import type {
  BenchmarkMode,
  BenchmarkPoint,
  ExecutionTiming,
  TransactionCostConfig,
} from "@/types/quant";
import { applySlippage, calculateCommission, capQuantityToCashBudget } from "@/lib/quant/execution";
import { drawdownSeries } from "@/lib/quant/indicators";

export interface BenchmarkParams {
  bars: readonly OHLCVBar[];
  initialCapital: number;
  mode: BenchmarkMode;
  executionTiming: ExecutionTiming;
  transactionCosts: TransactionCostConfig;
  allowFractional: boolean;
  annualizationFactor: number;
  riskFreeRate: number;
}

/**
 * Generates an aligned benchmark equity curve over the exact evaluation period.
 * - "buy-and-hold": buys at bar 0 open (next-open mode enters on bar 0 open or bar 1 open?
 *   Wait: buying at bar 0 open or bar 1 open: to align identically with a signal generated on
 *   bar 0 close -> bar 1 open in `next-open` mode, or bar 0 open for immediate passive entry;
 *   we enter at bar 0 open for `next-open` passive buy-and-hold and bar 0 close for `same-close`,
 *   applying identical commission & slippage assumptions.)
 * - "cash": risk-free accrual at the configured annual risk-free rate (or flat 0% if Rf = 0).
 */
export function buildBenchmarkCurve(params: BenchmarkParams): BenchmarkPoint[] {
  const {
    bars,
    initialCapital,
    mode,
    executionTiming,
    transactionCosts,
    allowFractional,
    annualizationFactor,
    riskFreeRate,
  } = params;

  if (bars.length === 0) return [];

  const equities = new Array<number>(bars.length).fill(initialCapital);

  if (mode === "cash") {
    const periodicRf =
      annualizationFactor > 0
        ? Math.pow(1 + Math.max(0, riskFreeRate), 1 / annualizationFactor) - 1
        : 0;
    let cashEq = initialCapital;
    for (let i = 0; i < bars.length; i += 1) {
      if (i > 0) {
        cashEq *= 1 + periodicRf;
      }
      equities[i] = cashEq;
    }
  } else {
    const entryBar = bars[0]!;
    const rawEntry = executionTiming === "same-close" ? entryBar.close : entryBar.open;
    const { fillPrice } = applySlippage(
      rawEntry,
      "buy",
      transactionCosts.slippageBps
    );
    const qty = capQuantityToCashBudget(
      initialCapital / fillPrice,
      fillPrice,
      initialCapital,
      allowFractional,
      transactionCosts
    );
    const commission = qty > 0 ? calculateCommission(qty * fillPrice, transactionCosts) : 0;
    const remainingCash = Math.max(0, initialCapital - qty * fillPrice - commission);

    for (let i = 0; i < bars.length; i += 1) {
      equities[i] = remainingCash + qty * bars[i]!.close;
    }
  }

  const { drawdown } = drawdownSeries(equities);
  return bars.map((bar, i) => ({
    barIndex: i,
    date: bar.date,
    equity: equities[i] ?? initialCapital,
    drawdown: drawdown[i] ?? 0,
  }));
}
