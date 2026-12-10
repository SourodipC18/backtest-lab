import type { OHLCVBar } from "@/types/market";
import type {
  BacktestConfig,
  BacktestResult,
  EquityPoint,
  StrategySignalEvaluator,
  TradeRecord,
} from "@/types/quant";
import { atr, drawdownSeries } from "@/lib/quant/indicators";
import {
  applySlippage,
  calculateCommission,
  calculateEntryQuantity,
  evaluateRiskExitOnBar,
} from "@/lib/quant/execution";
import { PortfolioAccount } from "@/lib/quant/portfolio";
import { buildBenchmarkCurve } from "@/lib/quant/benchmark";

export const QUANT_ENGINE_VERSION = "0.2.0";

interface PendingOrder {
  side: "buy" | "sell";
  reason: string;
  queuedAtBar: number;
}

/**
 * Deterministic, causal bar-by-bar backtesting engine.
 * Default sequence per bar t (`next-open`):
 * 1. Process pending orders queued from bar t-1 at bar t Open.
 * 2. Apply directional slippage and commissions.
 * 3. Update cash and position quantity.
 * 4. Evaluate eligible stop-loss, take-profit, and trailing-stop exits on bar t OHLC.
 * 5. Mark open positions to bar t Close and update trailing-stop close anchor.
 * 6. Calculate portfolio equity (cash + qty * close).
 * 7. Evaluate strategy signals using data strictly up to bar t (bars[0..t]).
 * 8. Queue resulting orders for bar t+1 (or execute at bar t close in `same-close` mode).
 * 9. Record portfolio state and enforce max portfolio drawdown halt.
 */
export function runBacktest(
  bars: readonly OHLCVBar[],
  evaluator: StrategySignalEvaluator,
  config: BacktestConfig
): BacktestResult {
  const warnings: string[] = [];

  if (config.executionTiming === "same-close") {
    warnings.push(
      "Lookahead Risk Warning: Execution timing is set to 'Same Bar Close'. Using a bar's closing price to both generate a signal and fill at that exact same close is an optimistic execution assumption."
    );
  }

  if (bars.length < 2) {
    warnings.push(
      "Insufficient observations: at least 2 bars are required to evaluate signals and simulate next-bar execution."
    );
    const benchmarkCurve = buildBenchmarkCurve({
      bars,
      initialCapital: config.initialCapital,
      mode: config.benchmark,
      executionTiming: config.executionTiming,
      transactionCosts: config.transactionCosts,
      allowFractional: config.positionSizing.allowFractional,
      annualizationFactor: config.annualizationFactor,
      riskFreeRate: config.riskFreeRate,
    });

    const equityCurve: EquityPoint[] = bars.map((bar, idx) => ({
      barIndex: idx,
      date: bar.date,
      timestamp: bar.timestamp,
      cash: config.initialCapital,
      investedCapital: 0,
      positionQty: 0,
      avgEntryPrice: 0,
      closePrice: bar.close,
      realizedPnl: 0,
      unrealizedPnl: 0,
      totalTransactionCosts: 0,
      equity: config.initialCapital,
      netExposure: 0,
      grossExposure: 0,
      drawdown: 0,
      benchmarkEquity: benchmarkCurve[idx]?.equity ?? config.initialCapital,
    }));

    return {
      engineVersion: QUANT_ENGINE_VERSION,
      config,
      equityCurve,
      benchmarkCurve,
      trades: [],
      warnings,
      haltTriggeredAtBar: null,
      summary: {
        initialCapital: config.initialCapital,
        finalEquity: config.initialCapital,
        totalReturn: 0,
        benchmarkFinalEquity:
          benchmarkCurve[benchmarkCurve.length - 1]?.equity ?? config.initialCapital,
        benchmarkTotalReturn: 0,
        excessReturn: 0,
        maxDrawdown: 0,
        totalTrades: 0,
        winningTrades: 0,
        losingTrades: 0,
        breakevenTrades: 0,
        winRate: null,
        totalCommission: 0,
        totalSlippageCost: 0,
        totalTransactionCosts: 0,
        barsEvaluated: bars.length,
      },
    };
  }

  const account = new PortfolioAccount(config.initialCapital);
  const benchmarkCurve = buildBenchmarkCurve({
    bars,
    initialCapital: config.initialCapital,
    mode: config.benchmark,
    executionTiming: config.executionTiming,
    transactionCosts: config.transactionCosts,
    allowFractional: config.positionSizing.allowFractional,
    annualizationFactor: config.annualizationFactor,
    riskFreeRate: config.riskFreeRate,
  });

  const atrPeriod = config.positionSizing.atrPeriod ?? 14;
  const atrValues =
    config.positionSizing.mode === "atr-volatility"
      ? atr(bars, atrPeriod)
      : null;

  const trades: TradeRecord[] = [];
  const equityCurve: EquityPoint[] = [];

  let nextTradeId = 1;
  let pendingOrder: PendingOrder | null = null;
  let peakEquity = config.initialCapital;
  let haltTriggeredAtBar: number | null = null;

  const executeEntry = (barIndex: number, rawPrice: number, reason: string) => {
    if (account.hasPosition() || haltTriggeredAtBar !== null) return;
    const bar = bars[barIndex]!;
    const { fillPrice, slippageCostPerUnit } = applySlippage(
      rawPrice,
      "buy",
      config.transactionCosts.slippageBps
    );
    const currentEquity = account.totalEquity(rawPrice);
    const currentAtr = atrValues ? (atrValues[barIndex] ?? null) : null;

    const qty = calculateEntryQuantity({
      sizing: config.positionSizing,
      riskControls: config.riskControls,
      availableCash: account.cash,
      currentEquity,
      fillPrice,
      currentAtr,
      costs: config.transactionCosts,
    });

    if (qty <= 0) return;
    const commission = calculateCommission(qty * fillPrice, config.transactionCosts);
    account.openLong({
      tradeId: nextTradeId,
      barIndex,
      date: bar.date,
      quantity: qty,
      fillPrice,
      commission,
      slippageCostPerUnit,
      reason,
      initialAnchorClose: bar.close,
    });
    nextTradeId += 1;
  };

  const executeExit = (barIndex: number, rawPrice: number, reason: string) => {
    if (!account.hasPosition()) return;
    const bar = bars[barIndex]!;
    const { fillPrice, slippageCostPerUnit } = applySlippage(
      rawPrice,
      "sell",
      config.transactionCosts.slippageBps
    );
    const commission = calculateCommission(
      account.position!.quantity * fillPrice,
      config.transactionCosts
    );
    const closed = account.closeLong({
      barIndex,
      date: bar.date,
      fillPrice,
      commission,
      slippageCostPerUnit,
      reason,
    });
    trades.push(closed);
  };

  for (let t = 0; t < bars.length; t += 1) {
    const bar = bars[t]!;
    let enteredThisBar = false;

    // Step 1-3: Process pending orders queued from previous bar at bar t Open
    if (pendingOrder && config.executionTiming === "next-open") {
      if (pendingOrder.side === "sell" && account.hasPosition()) {
        executeExit(t, bar.open, pendingOrder.reason);
      } else if (
        pendingOrder.side === "buy" &&
        !account.hasPosition() &&
        haltTriggeredAtBar === null
      ) {
        executeEntry(t, bar.open, pendingOrder.reason);
        enteredThisBar = account.hasPosition();
      }
      pendingOrder = null;
    }

    // Step 4: Evaluate eligible stop-loss, take-profit, and trailing-stop triggers
    if (account.hasPosition() && account.position) {
      // Only check intrabar stops if we didn't execute a same-close entry at the very end of the bar
      // (for `next-open` entry at open, bar t's range [low, high] is active for the open position)
      const riskTrigger = evaluateRiskExitOnBar(
        bar,
        account.position.avgEntryPrice,
        account.position.trailingAnchorClose,
        config.riskControls
      );

      if (riskTrigger.triggered) {
        // Avoid triggering a stop based on bar open if we entered at this very bar open
        const exitPrice =
          enteredThisBar && riskTrigger.reason.includes("(Gap Open)")
            ? Math.min(riskTrigger.rawExitPrice, bar.open)
            : riskTrigger.rawExitPrice;
        executeExit(t, exitPrice, riskTrigger.reason);
      }
    }

    // Step 5: Mark position to current Close & update trailing anchor strictly using close_t
    if (account.hasPosition() && account.position) {
      if (bar.close > account.position.trailingAnchorClose) {
        account.position.trailingAnchorClose = bar.close;
      }
    }

    // Step 6: Calculate portfolio equity & drawdown
    let equity = account.totalEquity(bar.close);
    if (equity > peakEquity) peakEquity = equity;
    let drawdown = peakEquity > 0 ? equity / peakEquity - 1 : 0;

    // Check max portfolio drawdown halt
    if (
      haltTriggeredAtBar === null &&
      config.riskControls.maxPortfolioDrawdownHaltPct !== null &&
      config.riskControls.maxPortfolioDrawdownHaltPct > 0 &&
      Math.abs(drawdown) >= config.riskControls.maxPortfolioDrawdownHaltPct
    ) {
      haltTriggeredAtBar = t;
      warnings.push(
        `Max portfolio drawdown halt (${(config.riskControls.maxPortfolioDrawdownHaltPct * 100).toFixed(1)}%) triggered on ${bar.date}.`
      );
      if (account.hasPosition()) {
        if (config.executionTiming === "same-close") {
          executeExit(t, bar.close, "Max Drawdown Halt");
          equity = account.totalEquity(bar.close);
          drawdown = peakEquity > 0 ? equity / peakEquity - 1 : 0;
        } else {
          pendingOrder = {
            side: "sell",
            reason: "Max Drawdown Halt",
            queuedAtBar: t,
          };
        }
      }
    }

    // Step 7-8: Evaluate strategy signal strictly using bars[0..t]
    const isLastBar = t === bars.length - 1;
    if (!isLastBar && haltTriggeredAtBar === null && !pendingOrder) {
      const hasPos = account.hasPosition();
      const barsHeld =
        hasPos && account.position ? t - account.position.entryBarIndex : 0;

      // Enforce max holding period first if open
      if (
        hasPos &&
        config.riskControls.maxHoldingBars !== null &&
        config.riskControls.maxHoldingBars > 0 &&
        barsHeld >= config.riskControls.maxHoldingBars
      ) {
        if (config.executionTiming === "same-close") {
          executeExit(t, bar.close, "Max Holding Period");
          equity = account.totalEquity(bar.close);
          drawdown = peakEquity > 0 ? equity / peakEquity - 1 : 0;
        } else {
          pendingOrder = {
            side: "sell",
            reason: "Max Holding Period",
            queuedAtBar: t,
          };
        }
      } else {
        // Provide strictly sliced view [0..t] so evaluators cannot read bars > t
        const causalSlice = bars.slice(0, t + 1);
        const signal = evaluator({
          barIndex: t,
          bars: causalSlice,
          hasPosition: hasPos,
          positionBarsHeld: barsHeld,
        });

        if (signal.action === "buy" && !hasPos) {
          if (config.executionTiming === "same-close") {
            executeEntry(t, bar.close, signal.reason ?? "Strategy Entry");
            equity = account.totalEquity(bar.close);
            drawdown = peakEquity > 0 ? equity / peakEquity - 1 : 0;
          } else {
            pendingOrder = {
              side: "buy",
              reason: signal.reason ?? "Strategy Entry",
              queuedAtBar: t,
            };
          }
        } else if (signal.action === "sell" && hasPos) {
          if (config.executionTiming === "same-close") {
            executeExit(t, bar.close, signal.reason ?? "Strategy Exit");
            equity = account.totalEquity(bar.close);
            drawdown = peakEquity > 0 ? equity / peakEquity - 1 : 0;
          } else {
            pendingOrder = {
              side: "sell",
              reason: signal.reason ?? "Strategy Exit",
              queuedAtBar: t,
            };
          }
        }
      }
    }

    // End-of-backtest open position handling on final bar
    if (isLastBar && account.hasPosition() && account.position) {
      if (config.closeOpenPositionAtEnd) {
        executeExit(t, bar.close, "End of Backtest");
        equity = account.totalEquity(bar.close);
        if (equity > peakEquity) peakEquity = equity;
        drawdown = peakEquity > 0 ? equity / peakEquity - 1 : 0;
      } else {
        const pos = account.position;
        const markPnl = (bar.close - pos.avgEntryPrice) * pos.quantity - pos.entryCommission;
        const costBasis = pos.avgEntryPrice * pos.quantity + pos.entryCommission;
        trades.push({
          id: pos.tradeId,
          entryBarIndex: pos.entryBarIndex,
          exitBarIndex: null,
          entryDate: pos.entryDate,
          exitDate: null,
          entryPrice: pos.avgEntryPrice,
          exitPrice: null,
          quantity: pos.quantity,
          grossPnl: (bar.close - pos.avgEntryPrice) * pos.quantity,
          entryCommission: pos.entryCommission,
          exitCommission: 0,
          totalCommission: pos.entryCommission,
          slippageCost: pos.entrySlippageCost,
          netPnl: markPnl,
          returnPct: costBasis > 0 ? markPnl / costBasis : 0,
          holdingBars: Math.max(0, t - pos.entryBarIndex),
          entryReason: pos.entryReason,
          exitReason: "Open at End (Marked to Close)",
          isOpen: true,
        });
      }
    }

    const invested = account.investedCapital(bar.close);
    const exposureRatio = equity > 0 ? invested / equity : 0;

    equityCurve.push({
      barIndex: t,
      date: bar.date,
      timestamp: bar.timestamp,
      cash: account.cash,
      investedCapital: invested,
      positionQty: account.position?.quantity ?? 0,
      avgEntryPrice: account.position?.avgEntryPrice ?? 0,
      closePrice: bar.close,
      realizedPnl: account.realizedPnl,
      unrealizedPnl: account.unrealizedPnl(bar.close),
      totalTransactionCosts: account.totalTransactionCosts,
      equity,
      netExposure: exposureRatio,
      grossExposure: exposureRatio,
      drawdown,
      benchmarkEquity: benchmarkCurve[t]?.equity ?? config.initialCapital,
    });
  }

  const closedTrades = trades.filter((tr) => !tr.isOpen);
  const winningTrades = closedTrades.filter((tr) => tr.netPnl > 0).length;
  const losingTrades = closedTrades.filter((tr) => tr.netPnl < 0).length;
  const breakevenTrades = closedTrades.filter((tr) => tr.netPnl === 0).length;

  const finalEquity =
    equityCurve[equityCurve.length - 1]?.equity ?? config.initialCapital;
  const benchmarkFinalEquity =
    benchmarkCurve[benchmarkCurve.length - 1]?.equity ?? config.initialCapital;
  const totalReturn =
    config.initialCapital > 0 ? finalEquity / config.initialCapital - 1 : null;
  const benchmarkTotalReturn =
    config.initialCapital > 0
      ? benchmarkFinalEquity / config.initialCapital - 1
      : null;

  const { drawdown: finalDrawdowns } = drawdownSeries(
    equityCurve.map((p) => p.equity)
  );
  const maxDrawdown =
    finalDrawdowns.length > 0 ? Math.min(...finalDrawdowns) : 0;

  return {
    engineVersion: QUANT_ENGINE_VERSION,
    config,
    equityCurve,
    benchmarkCurve,
    trades,
    warnings,
    haltTriggeredAtBar,
    summary: {
      initialCapital: config.initialCapital,
      finalEquity,
      totalReturn,
      benchmarkFinalEquity,
      benchmarkTotalReturn,
      excessReturn:
        totalReturn !== null && benchmarkTotalReturn !== null
          ? totalReturn - benchmarkTotalReturn
          : null,
      maxDrawdown,
      totalTrades: closedTrades.length,
      winningTrades,
      losingTrades,
      breakevenTrades,
      winRate: closedTrades.length > 0 ? winningTrades / closedTrades.length : null,
      totalCommission: account.totalCommission,
      totalSlippageCost: account.totalSlippageCost,
      totalTransactionCosts: account.totalTransactionCosts,
      barsEvaluated: bars.length,
    },
  };
}
