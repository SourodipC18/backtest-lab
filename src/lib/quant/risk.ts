import type { EquityPoint } from "@/types/quant";
import type { DrawdownAnalysis, RollingMetricPoint } from "@/types/analytics";
import {
  correlation,
  covariance,
  mean,
  quantile,
  sampleStdDev,
  sampleVariance,
} from "@/lib/quant/statistics";

export function analyzeDrawdowns(equityCurve: readonly EquityPoint[]): DrawdownAnalysis {
  if (equityCurve.length === 0) {
    return {
      maxDrawdown: 0,
      averageDrawdown: 0,
      maxDrawdownStartDate: null,
      maxDrawdownTroughDate: null,
      maxDrawdownRecoveryDate: null,
      maxDrawdownDurationBars: 0,
      maxRecoveryDurationBars: null,
      isRecovered: true,
    };
  }

  let peak = equityCurve[0]!.equity;
  let peakIdx = 0;

  let maxDd = 0;
  let maxDdPeakIdx = 0;
  let maxDdTroughIdx = 0;
  let maxDdRecoveryIdx: number | null = null;

  let ddSum = 0;
  let ddCount = 0;
  let currentUnderwaterStart = 0;
  let maxDurationBars = 0;

  for (let i = 0; i < equityCurve.length; i += 1) {
    const pt = equityCurve[i]!;
    if (pt.equity >= peak) {
      if (i > currentUnderwaterStart) {
        const dur = i - currentUnderwaterStart;
        if (dur > maxDurationBars) maxDurationBars = dur;
      }
      if (maxDd < 0 && maxDdRecoveryIdx === null && i > maxDdTroughIdx) {
        maxDdRecoveryIdx = i;
      }
      peak = pt.equity;
      peakIdx = i;
      currentUnderwaterStart = i;
    } else {
      const dd = peak > 0 ? pt.equity / peak - 1 : 0;
      ddSum += dd;
      ddCount += 1;
      if (dd < maxDd) {
        maxDd = dd;
        maxDdPeakIdx = peakIdx;
        maxDdTroughIdx = i;
        maxDdRecoveryIdx = null;
      }
    }
  }

  // Handle unrecovered final underwater segment
  const finalUnderwaterDur = equityCurve.length - 1 - currentUnderwaterStart;
  if (equityCurve[equityCurve.length - 1]!.equity < peak && finalUnderwaterDur > maxDurationBars) {
    maxDurationBars = finalUnderwaterDur;
  }

  const isRecovered = maxDd === 0 || maxDdRecoveryIdx !== null;
  const maxRecoveryDurationBars =
    maxDd === 0
      ? 0
      : maxDdRecoveryIdx !== null
        ? maxDdRecoveryIdx - maxDdPeakIdx
        : null;

  return {
    maxDrawdown: maxDd,
    averageDrawdown: ddCount > 0 ? ddSum / ddCount : 0,
    maxDrawdownStartDate: maxDd < 0 ? (equityCurve[maxDdPeakIdx]?.date ?? null) : null,
    maxDrawdownTroughDate: maxDd < 0 ? (equityCurve[maxDdTroughIdx]?.date ?? null) : null,
    maxDrawdownRecoveryDate:
      maxDd < 0 && maxDdRecoveryIdx !== null
        ? (equityCurve[maxDdRecoveryIdx]?.date ?? null)
        : null,
    maxDrawdownDurationBars: maxDurationBars,
    maxRecoveryDurationBars,
    isRecovered,
  };
}

/**
 * Computes Historical Value-at-Risk (VaR) and Conditional VaR (Expected Shortfall).
 * Convention: returns signed return thresholds (negative numbers indicate losses).
 */
export function historicalVarCvar(
  returns: readonly number[],
  confidenceLevel = 0.95
): { varReturn: number | null; cvarReturn: number | null } {
  if (returns.length < 5) return { varReturn: null, cvarReturn: null };
  const sorted = [...returns].sort((a, b) => a - b);
  const alpha = 1 - confidenceLevel;
  const varVal = quantile(sorted, alpha);
  if (varVal === null) return { varReturn: null, cvarReturn: null };

  const tail = sorted.filter((r) => r <= varVal);
  const cvarVal = tail.length > 0 ? mean(tail) : varVal;
  return { varReturn: varVal, cvarReturn: cvarVal };
}

export function downsideDeviation(
  returns: readonly number[],
  targetPeriodicReturn = 0
): number | null {
  if (returns.length < 2) return null;
  let sqSum = 0;
  for (let i = 0; i < returns.length; i += 1) {
    const diff = Math.min(0, (returns[i] ?? 0) - targetPeriodicReturn);
    sqSum += diff * diff;
  }
  return Math.sqrt(sqSum / returns.length);
}

export function computeRollingMetrics(
  equityCurve: readonly EquityPoint[],
  window: number,
  annualizationFactor: number,
  annualRiskFreeRate: number
): RollingMetricPoint[] {
  if (equityCurve.length < 2 || window < 2) return [];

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

  const periodicRf =
    annualizationFactor > 0
      ? Math.pow(1 + Math.max(0, annualRiskFreeRate), 1 / annualizationFactor) - 1
      : 0;
  const sqrtN = Math.sqrt(annualizationFactor);

  const out: RollingMetricPoint[] = [];
  for (let i = 0; i < stratReturns.length; i += 1) {
    const pt = equityCurve[i + 1]!;
    if (i + 1 < window) {
      out.push({
        date: pt.date,
        barIndex: pt.barIndex,
        rollingReturn: null,
        rollingVolatility: null,
        rollingSharpe: null,
        rollingSortino: null,
        rollingBeta: null,
        rollingCorrelation: null,
      });
      continue;
    }

    const sliceS = stratReturns.slice(i + 1 - window, i + 1);
    const sliceB = benchReturns.slice(i + 1 - window, i + 1);

    const startEq = equityCurve[i + 1 - window]!.equity;
    const rollingReturn = startEq > 0 ? pt.equity / startEq - 1 : null;
    const vol = sampleStdDev(sliceS);
    const rollingVolatility = vol !== null ? vol * sqrtN : null;

    const excess = sliceS.map((r) => r - periodicRf);
    const meanEx = mean(excess);
    const stdEx = sampleStdDev(excess);
    const rollingSharpe =
      meanEx !== null && stdEx !== null && stdEx > 0
        ? (meanEx / stdEx) * sqrtN
        : null;

    const dd = downsideDeviation(sliceS, periodicRf);
    const rollingSortino =
      meanEx !== null && dd !== null && dd > 0 ? (meanEx / dd) * sqrtN : null;

    const cov = covariance(sliceS, sliceB);
    const varB = sampleVariance(sliceB);
    const rollingBeta =
      cov !== null && varB !== null && varB > 0 ? cov / varB : null;
    const rollingCorrelation = correlation(sliceS, sliceB);

    out.push({
      date: pt.date,
      barIndex: pt.barIndex,
      rollingReturn,
      rollingVolatility,
      rollingSharpe,
      rollingSortino,
      rollingBeta,
      rollingCorrelation,
    });
  }

  return out;
}
