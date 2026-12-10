import { mean, quantile } from "@/lib/quant/statistics";
import type { BacktestResult } from "@/types/quant";
import type {
  MonteCarloParams,
  MonteCarloResult,
  MonteCarloStepBand,
} from "@/types/phase5";

export const MAX_MONTE_CARLO_PATHS = 10_000;
export const MIN_MONTE_CARLO_PATHS = 100;

function createSeededRng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleInPlace(arr: number[], rng: () => number): void {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
}

export function runMonteCarloSimulation(
  backtest: BacktestResult,
  params: MonteCarloParams,
  onProgress?: (pct: number) => void
): MonteCarloResult {
  const numPaths = Math.min(
    MAX_MONTE_CARLO_PATHS,
    Math.max(MIN_MONTE_CARLO_PATHS, Math.round(params.numPaths))
  );
  const rng = createSeededRng(params.seed);
  const notes: string[] = [];

  const closedTrades = backtest.trades.filter((t) => !t.isOpen);
  const dailyReturns: number[] = [];
  for (let i = 1; i < backtest.equityCurve.length; i += 1) {
    const prev = backtest.equityCurve[i - 1]!;
    const curr = backtest.equityCurve[i]!;
    dailyReturns.push(prev.equity > 0 ? curr.equity / prev.equity - 1 : 0);
  }

  let sourceReturns: number[] = [];
  let originalSeries: number[] = [];
  if (params.method === "block-bootstrap") {
    sourceReturns = dailyReturns;
    originalSeries = backtest.equityCurve.map((pt) => pt.equity);
    notes.push(
      "Block bootstrap preserves short-term serial correlation inside blocks, but assumes return stationarity and cannot invent unprecedented market regimes."
    );
  } else {
    sourceReturns = closedTrades.map((t) => t.returnPct);
    let eq = params.initialCapital;
    originalSeries = [eq];
    for (const r of sourceReturns) {
      eq *= 1 + r;
      originalSeries.push(eq);
    }
    if (params.method === "trade-permutation") {
      notes.push(
        "Trade sequence permutation shuffles observed trade returns without replacement. Under multiplicative compounding, terminal wealth stays identical across permutations while drawdown paths vary."
      );
    } else {
      notes.push(
        "Trade return bootstrap samples historical trade returns with replacement, assuming trade outcomes are independent and identically distributed."
      );
    }
  }

  const defaultHorizon = Math.max(1, sourceReturns.length);
  const horizonSteps = Math.max(
    1,
    Math.min(2500, Math.round(params.horizonSteps ?? defaultHorizon))
  );

  if (sourceReturns.length === 0) {
    const flatBands: MonteCarloStepBand[] = Array.from(
      { length: horizonSteps + 1 },
      (_, step) => ({
        step,
        p5: params.initialCapital,
        p25: params.initialCapital,
        p50: params.initialCapital,
        p75: params.initialCapital,
        p95: params.initialCapital,
        originalEquity: params.initialCapital,
      })
    );
    return {
      summary: {
        method: params.method,
        numPaths,
        seed: params.seed,
        horizonSteps,
        initialCapital: params.initialCapital,
        confidenceLevel: params.confidenceLevel,
        medianTerminalEquity: params.initialCapital,
        meanTerminalEquity: params.initialCapital,
        probNegativeTerminalReturn: 0,
        probDrawdownExceeds10: 0,
        probDrawdownExceeds20: 0,
        probDrawdownExceeds30: 0,
        drawdown95PercentileLossPct: 0,
        terminalVarReturn: 0,
        terminalCvarReturn: 0,
        probCrossCapitalLossThreshold: 0,
        capitalLossThresholdPct: params.capitalLossThresholdPct,
      },
      bands: flatBands,
      samplePaths: [],
      notes: [
        "Insufficient trade/return observations in the source backtest for Monte Carlo resampling.",
      ],
    };
  }

  const blockLen = Math.max(1, Math.min(sourceReturns.length, Math.round(params.blockLength)));
  const stepColumns: Float64Array[] = Array.from(
    { length: horizonSteps + 1 },
    () => new Float64Array(numPaths)
  );
  const terminalEquities = new Array<number>(numPaths);
  const maxDrawdowns = new Array<number>(numPaths);
  const samplePaths: number[][] = [];
  const sampleEvery = Math.max(1, Math.floor(numPaths / 20));
  let lossThresholdHits = 0;

  for (let p = 0; p < numPaths; p += 1) {
    let eq = params.initialCapital;
    let peak = eq;
    let maxDd = 0;
    let crossedLoss = false;
    const minEqThreshold =
      params.initialCapital * (1 - Math.max(0, Math.min(0.99, params.capitalLossThresholdPct)));

    stepColumns[0]![p] = eq;
    const recordSample = p % sampleEvery === 0 && samplePaths.length < 20;
    const sampleArr = recordSample ? [eq] : null;

    if (params.method === "trade-permutation") {
      const perm = [...sourceReturns];
      shuffleInPlace(perm, rng);
      for (let s = 1; s <= horizonSteps; s += 1) {
        const ret = perm[(s - 1) % perm.length] ?? 0;
        eq = Math.max(0, eq * (1 + ret));
        if (eq > peak) peak = eq;
        const dd = peak > 0 ? eq / peak - 1 : 0;
        if (dd < maxDd) maxDd = dd;
        if (eq <= minEqThreshold) crossedLoss = true;
        stepColumns[s]![p] = eq;
        if (sampleArr) sampleArr.push(eq);
      }
    } else if (params.method === "trade-bootstrap") {
      for (let s = 1; s <= horizonSteps; s += 1) {
        const idx = Math.floor(rng() * sourceReturns.length);
        const ret = sourceReturns[idx] ?? 0;
        eq = Math.max(0, eq * (1 + ret));
        if (eq > peak) peak = eq;
        const dd = peak > 0 ? eq / peak - 1 : 0;
        if (dd < maxDd) maxDd = dd;
        if (eq <= minEqThreshold) crossedLoss = true;
        stepColumns[s]![p] = eq;
        if (sampleArr) sampleArr.push(eq);
      }
    } else {
      // Block bootstrap over daily returns (circular wrap when block crosses array end)
      let step = 1;
      while (step <= horizonSteps) {
        const startIdx = Math.floor(rng() * sourceReturns.length);
        for (let b = 0; b < blockLen && step <= horizonSteps; b += 1) {
          const ret = sourceReturns[(startIdx + b) % sourceReturns.length] ?? 0;
          eq = Math.max(0, eq * (1 + ret));
          if (eq > peak) peak = eq;
          const dd = peak > 0 ? eq / peak - 1 : 0;
          if (dd < maxDd) maxDd = dd;
          if (eq <= minEqThreshold) crossedLoss = true;
          stepColumns[step]![p] = eq;
          if (sampleArr) sampleArr.push(eq);
          step += 1;
        }
      }
    }

    terminalEquities[p] = eq;
    maxDrawdowns[p] = maxDd; // negative or 0
    if (crossedLoss) lossThresholdHits += 1;
    if (sampleArr) samplePaths.push(sampleArr);

    if (onProgress && (p + 1) % Math.max(25, Math.floor(numPaths / 10)) === 0) {
      onProgress(Math.round(((p + 1) / numPaths) * 100));
    }
  }

  const bands: MonteCarloStepBand[] = new Array(horizonSteps + 1);
  for (let s = 0; s <= horizonSteps; s += 1) {
    const col = Array.from(stepColumns[s]!).sort((a, b) => a - b);
    bands[s] = {
      step: s,
      p5: quantile(col, 0.05) ?? params.initialCapital,
      p25: quantile(col, 0.25) ?? params.initialCapital,
      p50: quantile(col, 0.5) ?? params.initialCapital,
      p75: quantile(col, 0.75) ?? params.initialCapital,
      p95: quantile(col, 0.95) ?? params.initialCapital,
      originalEquity:
        s < originalSeries.length
          ? (originalSeries[s] ?? null)
          : null,
    };
  }

  const sortedTerminal = [...terminalEquities].sort((a, b) => a - b);
  const terminalReturnsSorted = sortedTerminal.map(
    (eq) => eq / params.initialCapital - 1
  );
  const sortedDd = [...maxDrawdowns].sort((a, b) => a - b); // most negative first

  const alpha = 1 - params.confidenceLevel;
  const terminalVarReturn = quantile(terminalReturnsSorted, alpha) ?? 0;
  const tailReturns = terminalReturnsSorted.filter((r) => r <= terminalVarReturn);
  const terminalCvarReturn =
    tailReturns.length > 0 ? (mean(tailReturns) ?? terminalVarReturn) : terminalVarReturn;

  // 95th percentile worst drawdown loss magnitude (positive number e.g. 0.24 = 24% loss)
  const ddWorst5Pct = quantile(sortedDd, 0.05) ?? 0;

  return {
    summary: {
      method: params.method,
      numPaths,
      seed: params.seed,
      horizonSteps,
      initialCapital: params.initialCapital,
      confidenceLevel: params.confidenceLevel,
      medianTerminalEquity: quantile(sortedTerminal, 0.5) ?? params.initialCapital,
      meanTerminalEquity: mean(sortedTerminal) ?? params.initialCapital,
      probNegativeTerminalReturn:
        terminalReturnsSorted.filter((r) => r < 0).length / numPaths,
      probDrawdownExceeds10:
        maxDrawdowns.filter((d) => d <= -0.1).length / numPaths,
      probDrawdownExceeds20:
        maxDrawdowns.filter((d) => d <= -0.2).length / numPaths,
      probDrawdownExceeds30:
        maxDrawdowns.filter((d) => d <= -0.3).length / numPaths,
      drawdown95PercentileLossPct: Math.abs(ddWorst5Pct),
      terminalVarReturn,
      terminalCvarReturn,
      probCrossCapitalLossThreshold: lossThresholdHits / numPaths,
      capitalLossThresholdPct: params.capitalLossThresholdPct,
    },
    bands,
    samplePaths,
    notes,
  };
}
