import type { OHLCVBar } from "@/types/market";
import { correlation, covariance, mean, sampleStdDev } from "@/lib/quant/statistics";

export type RebalanceFrequency = "none" | "monthly" | "quarterly";

export interface MultiAssetBacktestInput {
  assets: Array<{ symbol: string; bars: readonly OHLCVBar[]; weight?: number }>;
  initialCapital: number;
  rebalance: RebalanceFrequency;
  weightingScheme: "equal" | "custom" | "inverse-volatility";
  annualizationFactor?: number;
}

export interface MultiAssetBacktestResult {
  symbols: string[];
  weightsUsed: number[];
  dates: string[];
  portfolioEquity: number[];
  totalReturn: number | null;
  annualizedVolatility: number | null;
  correlationMatrix: Array<Array<number | null>>;
  riskContributionPct: number[];
}

/**
 * Separately tested multi-asset portfolio foundation module supporting
 * equal-weight, custom weights, inverse-volatility (risk-parity proxy),
 * periodic rebalancing, asset correlation, and risk contributions.
 */
export function runMultiAssetPortfolio(
  input: MultiAssetBacktestInput
): MultiAssetBacktestResult {
  const N = input.annualizationFactor ?? 252;
  const k = input.assets.length;
  if (k === 0) {
    return {
      symbols: [],
      weightsUsed: [],
      dates: [],
      portfolioEquity: [],
      totalReturn: null,
      annualizedVolatility: null,
      correlationMatrix: [],
      riskContributionPct: [],
    };
  }

  // Align common dates across all assets
  const dateMaps = input.assets.map((a) => {
    const m = new Map<string, number>();
    for (const b of a.bars) m.set(b.date, b.close);
    return m;
  });
  const commonDates = input.assets[0]!.bars
    .map((b) => b.date)
    .filter((d) => dateMaps.every((m) => m.has(d)));

  if (commonDates.length < 2) {
    return {
      symbols: input.assets.map((a) => a.symbol),
      weightsUsed: [],
      dates: commonDates,
      portfolioEquity: [],
      totalReturn: null,
      annualizedVolatility: null,
      correlationMatrix: [],
      riskContributionPct: [],
    };
  }

  const assetReturns: number[][] = Array.from({ length: k }, () => []);
  for (let i = 1; i < commonDates.length; i += 1) {
    const prevD = commonDates[i - 1]!;
    const currD = commonDates[i]!;
    for (let a = 0; a < k; a += 1) {
      const p0 = dateMaps[a]!.get(prevD)!;
      const p1 = dateMaps[a]!.get(currD)!;
      assetReturns[a]!.push(p0 > 0 ? p1 / p0 - 1 : 0);
    }
  }

  let weights: number[];
  if (input.weightingScheme === "custom") {
    const raw = input.assets.map((a) => Math.max(0, a.weight ?? 0));
    const sum = raw.reduce((acc, w) => acc + w, 0);
    weights = sum > 0 ? raw.map((w) => w / sum) : raw.map(() => 1 / k);
  } else if (input.weightingScheme === "inverse-volatility") {
    const invVols = assetReturns.map((rets) => {
      const s = sampleStdDev(rets);
      return s !== null && s > 0 ? 1 / s : 0;
    });
    const sum = invVols.reduce((acc, v) => acc + v, 0);
    weights = sum > 0 ? invVols.map((v) => v / sum) : invVols.map(() => 1 / k);
  } else {
    weights = new Array<number>(k).fill(1 / k);
  }

  // Simulate portfolio with periodic rebalancing
  let assetBuckets = weights.map((w) => input.initialCapital * w);
  const portfolioEquity: number[] = [input.initialCapital];
  const portReturns: number[] = [];

  for (let i = 1; i < commonDates.length; i += 1) {
    const prevDate = commonDates[i - 1]!;
    const currDate = commonDates[i]!;
    const prevTotal = assetBuckets.reduce((acc, v) => acc + v, 0);

    for (let a = 0; a < k; a += 1) {
      assetBuckets[a] = assetBuckets[a]! * (1 + (assetReturns[a]![i - 1] ?? 0));
    }
    const currTotal = assetBuckets.reduce((acc, v) => acc + v, 0);
    portfolioEquity.push(currTotal);
    portReturns.push(prevTotal > 0 ? currTotal / prevTotal - 1 : 0);

    const monthChanged = prevDate.slice(0, 7) !== currDate.slice(0, 7);
    const quarterOf = (d: string) => Math.floor((Number(d.slice(5, 7)) - 1) / 3);
    const quarterChanged =
      prevDate.slice(0, 4) !== currDate.slice(0, 4) ||
      quarterOf(prevDate) !== quarterOf(currDate);

    if (
      (input.rebalance === "monthly" && monthChanged) ||
      (input.rebalance === "quarterly" && quarterChanged)
    ) {
      assetBuckets = weights.map((w) => currTotal * w);
    }
  }

  const corrMatrix = assetReturns.map((ri, i) =>
    assetReturns.map((rj, j) => (i === j ? 1 : correlation(ri, rj)))
  );

  // Exact Euler marginal risk contribution using target weights and asset covariance matrix
  let targetPortVar = 0;
  const marginalCov = new Array<number>(k).fill(0);
  for (let i = 0; i < k; i += 1) {
    let rowCov = 0;
    for (let j = 0; j < k; j += 1) {
      const covIJ = covariance(assetReturns[i]!, assetReturns[j]!) ?? 0;
      rowCov += weights[j]! * covIJ;
    }
    marginalCov[i] = rowCov;
    targetPortVar += weights[i]! * rowCov;
  }

  const riskContributionPct = weights.map((w, i) =>
    targetPortVar > 0 ? (w * (marginalCov[i] ?? 0)) / targetPortVar : 0
  );

  const portStd = sampleStdDev(portReturns);

  const finalEq = portfolioEquity[portfolioEquity.length - 1] ?? input.initialCapital;
  const totalReturn =
    input.initialCapital > 0 ? finalEq / input.initialCapital - 1 : null;
  const meanPort = mean(portReturns);
  const annualizedVolatility =
    meanPort !== null && portStd !== null ? portStd * Math.sqrt(N) : null;

  return {
    symbols: input.assets.map((a) => a.symbol),
    weightsUsed: weights,
    dates: commonDates,
    portfolioEquity,
    totalReturn,
    annualizedVolatility,
    correlationMatrix: corrMatrix,
    riskContributionPct,
  };
}
