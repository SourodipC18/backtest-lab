import type { BacktestResult, EquityPoint } from "@/types/quant";
import type { MonthlyReturnRow, PerformanceAnalytics } from "@/types/analytics";
import {
  covariance,
  excessKurtosis,
  mean,
  sampleStdDev,
  sampleVariance,
  skewness,
} from "@/lib/quant/statistics";
import {
  analyzeDrawdowns,
  downsideDeviation,
  historicalVarCvar,
} from "@/lib/quant/risk";

export function computeMonthlyReturnsMatrix(
  equityCurve: readonly EquityPoint[]
): MonthlyReturnRow[] {
  if (equityCurve.length < 2) return [];

  // Map year -> monthIndex (0..11) -> compounded factor
  const yearMap = new Map<number, Map<number, number>>();

  for (let i = 1; i < equityCurve.length; i += 1) {
    const prev = equityCurve[i - 1]!;
    const curr = equityCurve[i]!;
    const ret = prev.equity > 0 ? curr.equity / prev.equity - 1 : 0;
    const year = Number(curr.date.slice(0, 4));
    const monthIdx = Number(curr.date.slice(5, 7)) - 1;
    if (!Number.isInteger(year) || monthIdx < 0 || monthIdx > 11) continue;

    let months = yearMap.get(year);
    if (!months) {
      months = new Map<number, number>();
      yearMap.set(year, months);
    }
    const prevFactor = months.get(monthIdx) ?? 1;
    months.set(monthIdx, prevFactor * (1 + ret));
  }

  const years = Array.from(yearMap.keys()).sort((a, b) => a - b);
  return years.map((year) => {
    const mMap = yearMap.get(year)!;
    const months: Array<number | null> = new Array(12).fill(null);
    let annualFactor = 1;
    let hasMonth = false;

    for (let m = 0; m < 12; m += 1) {
      const factor = mMap.get(m);
      if (factor !== undefined) {
        months[m] = factor - 1;
        annualFactor *= factor;
        hasMonth = true;
      }
    }

    return {
      year,
      months,
      annualReturn: hasMonth ? annualFactor - 1 : null,
    };
  });
}

export function computePerformanceAnalytics(
  result: BacktestResult
): PerformanceAnalytics {
  const { equityCurve, trades, config } = result;
  const N = config.annualizationFactor > 0 ? config.annualizationFactor : 252;
  const sqrtN = Math.sqrt(N);

  const stratReturns: number[] = [];
  const benchReturns: number[] = [];
  for (let i = 1; i < equityCurve.length; i += 1) {
    const prev = equityCurve[i - 1]!;
    const curr = equityCurve[i]!;
    stratReturns.push(prev.equity > 0 ? curr.equity / prev.equity - 1 : 0);
    benchReturns.push(
      prev.benchmarkEquity > 0 ? curr.benchmarkEquity / prev.benchmarkEquity - 1 : 0
    );
  }

  const initialEq = config.initialCapital;
  const finalEq = equityCurve[equityCurve.length - 1]?.equity ?? initialEq;
  const totalReturn = initialEq > 0 ? finalEq / initialEq - 1 : null;

  const benchFinal =
    equityCurve[equityCurve.length - 1]?.benchmarkEquity ?? initialEq;
  const benchmarkReturn = initialEq > 0 ? benchFinal / initialEq - 1 : null;
  const excessReturn =
    totalReturn !== null && benchmarkReturn !== null
      ? totalReturn - benchmarkReturn
      : null;

  // Elapsed calendar time CAGR convention: elapsedDays / 365.25
  let cagr: number | null = null;
  let annualizedReturn: number | null = null;
  if (equityCurve.length >= 2 && initialEq > 0 && finalEq > 0) {
    const msElapsed =
      equityCurve[equityCurve.length - 1]!.timestamp - equityCurve[0]!.timestamp;
    const years = msElapsed / (86_400_000 * 365.25);
    if (years > 0) {
      cagr = Math.pow(finalEq / initialEq, 1 / years) - 1;
    }
    const tradingYears = stratReturns.length / N;
    if (tradingYears > 0) {
      annualizedReturn = Math.pow(finalEq / initialEq, 1 / tradingYears) - 1;
    }
  }

  const dailyMean = mean(stratReturns);
  const dailyStd = sampleStdDev(stratReturns);
  const annualizedVolatility = dailyStd !== null ? dailyStd * sqrtN : null;

  const periodicRf = Math.pow(1 + Math.max(0, config.riskFreeRate), 1 / N) - 1;
  const excessPeriodic = stratReturns.map((r) => r - periodicRf);
  const meanExcess = mean(excessPeriodic);
  const stdExcess = sampleStdDev(excessPeriodic);
  const sharpeRatio =
    meanExcess !== null && stdExcess !== null && stdExcess > 0
      ? (meanExcess / stdExcess) * sqrtN
      : null;

  const ddDev = downsideDeviation(stratReturns, periodicRf);
  const sortinoRatio =
    meanExcess !== null && ddDev !== null && ddDev > 0
      ? (meanExcess / ddDev) * sqrtN
      : null;

  const drawdown = analyzeDrawdowns(equityCurve);
  const calmarRatio =
    cagr !== null && drawdown.maxDrawdown < 0
      ? cagr / Math.abs(drawdown.maxDrawdown)
      : null;

  const activeReturns = stratReturns.map((r, i) => r - (benchReturns[i] ?? 0));
  const meanActive = mean(activeReturns);
  const stdActive = sampleStdDev(activeReturns);
  const informationRatio =
    meanActive !== null && stdActive !== null && stdActive > 0
      ? (meanActive / stdActive) * sqrtN
      : null;

  const cov = covariance(stratReturns, benchReturns);
  const varB = sampleVariance(benchReturns);
  const beta = cov !== null && varB !== null && varB > 0 ? cov / varB : null;
  const meanBenchExcess = mean(benchReturns.map((r) => r - periodicRf));
  const jensensAlpha =
    beta !== null && meanExcess !== null && meanBenchExcess !== null
      ? (meanExcess - beta * meanBenchExcess) * N
      : null;

  const { varReturn: var95, cvarReturn: cvar95 } = historicalVarCvar(
    stratReturns,
    0.95
  );
  const { varReturn: var99, cvarReturn: cvar99 } = historicalVarCvar(
    stratReturns,
    0.99
  );

  // Trade statistics (closed trades only; breakeven netPnl === 0 treated as neutral)
  const closed = trades.filter((t) => !t.isOpen);
  const wins = closed.filter((t) => t.netPnl > 0);
  const losses = closed.filter((t) => t.netPnl < 0);
  const breakeven = closed.filter((t) => t.netPnl === 0);

  const grossProfit = wins.reduce((acc, t) => acc + t.netPnl, 0);
  const grossLoss = losses.reduce((acc, t) => acc + t.netPnl, 0); // negative or 0
  const profitFactor =
    grossLoss < 0 ? grossProfit / Math.abs(grossLoss) : null;

  const winRate = closed.length > 0 ? wins.length / closed.length : null;
  const averageWin = wins.length > 0 ? grossProfit / wins.length : null;
  const averageLoss = losses.length > 0 ? grossLoss / losses.length : null;
  const payoffRatio =
    averageWin !== null && averageLoss !== null && averageLoss < 0
      ? averageWin / Math.abs(averageLoss)
      : null;

  const expectancy =
    closed.length > 0 && winRate !== null
      ? winRate * (averageWin ?? 0) -
        (losses.length / closed.length) * Math.abs(averageLoss ?? 0)
      : null;

  const averageHoldingPeriod =
    closed.length > 0
      ? closed.reduce((acc, t) => acc + t.holdingBars, 0) / closed.length
      : null;

  let maxConsecutiveWins = 0;
  let maxConsecutiveLosses = 0;
  let curW = 0;
  let curL = 0;
  for (const t of closed) {
    if (t.netPnl > 0) {
      curW += 1;
      curL = 0;
      if (curW > maxConsecutiveWins) maxConsecutiveWins = curW;
    } else if (t.netPnl < 0) {
      curL += 1;
      curW = 0;
      if (curL > maxConsecutiveLosses) maxConsecutiveLosses = curL;
    } else {
      curW = 0;
      curL = 0;
    }
  }

  const exposedBars = equityCurve.filter((pt) => pt.positionQty > 0).length;
  const marketExposure =
    equityCurve.length > 0 ? exposedBars / equityCurve.length : 0;

  const totalTradedNotional = trades.reduce(
    (acc, t) =>
      acc +
      t.entryPrice * t.quantity +
      (t.exitPrice !== null ? t.exitPrice * t.quantity : 0),
    0
  );
  const avgEquity = mean(equityCurve.map((pt) => pt.equity)) ?? initialEq;
  const portfolioTurnover = avgEquity > 0 ? totalTradedNotional / avgEquity : 0;

  return {
    totalReturn,
    annualizedReturn,
    cagr,
    dailyArithmeticMean: dailyMean,
    benchmarkReturn,
    excessReturn,
    monthlyReturns: computeMonthlyReturnsMatrix(equityCurve),
    annualizedVolatility,
    downsideDeviation: ddDev !== null ? ddDev * sqrtN : null,
    drawdown,
    var95,
    cvar95,
    var99,
    cvar99,
    skewness: skewness(stratReturns),
    excessKurtosis: excessKurtosis(stratReturns),
    bestDailyReturn: stratReturns.length > 0 ? Math.max(...stratReturns) : null,
    worstDailyReturn: stratReturns.length > 0 ? Math.min(...stratReturns) : null,
    sharpeRatio,
    sortinoRatio,
    calmarRatio,
    informationRatio,
    beta,
    jensensAlpha,
    totalClosedTrades: closed.length,
    winningTrades: wins.length,
    losingTrades: losses.length,
    breakevenTrades: breakeven.length,
    winRate,
    grossProfit,
    grossLoss,
    profitFactor,
    averageWin,
    averageLoss,
    payoffRatio,
    expectancy,
    averageHoldingPeriod,
    maxConsecutiveWins,
    maxConsecutiveLosses,
    marketExposure,
    portfolioTurnover,
    totalTransactionCosts: result.summary.totalTransactionCosts,
  };
}
