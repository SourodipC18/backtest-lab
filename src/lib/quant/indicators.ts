import type { OHLCVBar } from "@/types/market";
import type { IndicatorSeries } from "@/types/quant";

/**
 * Simple Moving Average (SMA).
 * Formula: mean of last `period` values.
 * Warm-up: `period - 1` bars (first valid value at index `period - 1`).
 */
export function sma(values: readonly number[], period: number): IndicatorSeries {
  const n = values.length;
  const out: IndicatorSeries = new Array(n).fill(null);
  if (period < 1 || !Number.isInteger(period) || n < period) return out;

  let windowSum = 0;
  for (let i = 0; i < n; i += 1) {
    const val = values[i] ?? 0;
    windowSum += val;
    if (i >= period) {
      windowSum -= values[i - period] ?? 0;
    }
    if (i >= period - 1) {
      out[i] = windowSum / period;
    }
  }
  return out;
}

/**
 * Exponential Moving Average (EMA).
 * Formula: EMA_t = value_t * k + EMA_{t-1} * (1 - k), where k = 2 / (period + 1).
 * Initialization: seeded with SMA(period) at index `period - 1`.
 */
export function ema(values: readonly number[], period: number): IndicatorSeries {
  const n = values.length;
  const out: IndicatorSeries = new Array(n).fill(null);
  if (period < 1 || !Number.isInteger(period) || n < period) return out;

  const k = 2 / (period + 1);
  let seedSum = 0;
  for (let i = 0; i < period; i += 1) {
    seedSum += values[i] ?? 0;
  }
  let prevEma = seedSum / period;
  out[period - 1] = prevEma;

  for (let i = period; i < n; i += 1) {
    const val = values[i] ?? 0;
    prevEma = val * k + prevEma * (1 - k);
    out[i] = prevEma;
  }
  return out;
}

/**
 * Weighted Moving Average (WMA).
 * Formula: sum_{j=1..p}(j * value_{t-p+j}) / (p*(p+1)/2).
 * Warm-up: `period - 1` bars.
 */
export function wma(values: readonly number[], period: number): IndicatorSeries {
  const n = values.length;
  const out: IndicatorSeries = new Array(n).fill(null);
  if (period < 1 || !Number.isInteger(period) || n < period) return out;

  const denom = (period * (period + 1)) / 2;
  for (let i = period - 1; i < n; i += 1) {
    let weightedSum = 0;
    for (let j = 0; j < period; j += 1) {
      weightedSum += (values[i - period + 1 + j] ?? 0) * (j + 1);
    }
    out[i] = weightedSum / denom;
  }
  return out;
}

/**
 * Relative Strength Index (RSI) using Wilder's smoothing.
 * Initialization: simple average of gains/losses over first `period` changes (indices 1..period).
 * Smoothing: avgGain_t = (avgGain_{t-1} * (period - 1) + gain_t) / period.
 * First valid index: `period`.
 */
export function rsi(closes: readonly number[], period = 14): IndicatorSeries {
  const n = closes.length;
  const out: IndicatorSeries = new Array(n).fill(null);
  if (period < 1 || !Number.isInteger(period) || n <= period) return out;

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i += 1) {
    const diff = (closes[i] ?? 0) - (closes[i - 1] ?? 0);
    if (diff > 0) gainSum += diff;
    else lossSum += -diff;
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  const calcRsi = (g: number, l: number): number => {
    if (l === 0 && g === 0) return 50;
    if (l === 0) return 100;
    const rs = g / l;
    return 100 - 100 / (1 + rs);
  };

  out[period] = calcRsi(avgGain, avgLoss);

  for (let i = period + 1; i < n; i += 1) {
    const diff = (closes[i] ?? 0) - (closes[i - 1] ?? 0);
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = calcRsi(avgGain, avgLoss);
  }
  return out;
}

/**
 * True Range (TR).
 * Bar 0: High_0 - Low_0.
 * Bar t >= 1: max(High_t - Low_t, |High_t - Close_{t-1}|, |Low_t - Close_{t-1}|).
 */
export function trueRange(bars: readonly OHLCVBar[]): number[] {
  const n = bars.length;
  const tr = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i += 1) {
    const b = bars[i]!;
    if (i === 0) {
      tr[i] = b.high - b.low;
    } else {
      const prevClose = bars[i - 1]!.close;
      tr[i] = Math.max(
        b.high - b.low,
        Math.abs(b.high - prevClose),
        Math.abs(b.low - prevClose)
      );
    }
  }
  return tr;
}

/**
 * Average True Range (ATR) using Wilder's smoothing.
 * Initialization: SMA(period) of True Range at index `period - 1`.
 */
export function atr(bars: readonly OHLCVBar[], period = 14): IndicatorSeries {
  const n = bars.length;
  const out: IndicatorSeries = new Array(n).fill(null);
  if (period < 1 || !Number.isInteger(period) || n < period) return out;

  const tr = trueRange(bars);
  let sum = 0;
  for (let i = 0; i < period; i += 1) {
    sum += tr[i] ?? 0;
  }
  let prevAtr = sum / period;
  out[period - 1] = prevAtr;

  for (let i = period; i < n; i += 1) {
    prevAtr = (prevAtr * (period - 1) + (tr[i] ?? 0)) / period;
    out[i] = prevAtr;
  }
  return out;
}

/**
 * Rolling Standard Deviation.
 * Supports population (ddof = 0, standard for Bollinger Bands) or sample (ddof = 1).
 */
export function rollingStdDev(
  values: readonly number[],
  period: number,
  population = false
): IndicatorSeries {
  const n = values.length;
  const out: IndicatorSeries = new Array(n).fill(null);
  if (period < 1 || !Number.isInteger(period) || n < period) return out;
  if (!population && period < 2) return out;

  const denom = population ? period : period - 1;
  for (let i = period - 1; i < n; i += 1) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      sum += values[j] ?? 0;
    }
    const mean = sum / period;
    let sqDiffSum = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      const d = (values[j] ?? 0) - mean;
      sqDiffSum += d * d;
    }
    out[i] = Math.sqrt(sqDiffSum / denom);
  }
  return out;
}

export interface BollingerBandsResult {
  middle: IndicatorSeries;
  upper: IndicatorSeries;
  lower: IndicatorSeries;
  bandwidth: IndicatorSeries;
}

/**
 * Bollinger Bands(period, stdDevMultiplier).
 * Middle = SMA(period); Upper/Lower = Middle ± multiplier * PopulationStdDev(period).
 */
export function bollingerBands(
  values: readonly number[],
  period = 20,
  stdDevMultiplier = 2
): BollingerBandsResult {
  const n = values.length;
  const middle = sma(values, period);
  const std = rollingStdDev(values, period, true);
  const upper: IndicatorSeries = new Array(n).fill(null);
  const lower: IndicatorSeries = new Array(n).fill(null);
  const bandwidth: IndicatorSeries = new Array(n).fill(null);

  for (let i = 0; i < n; i += 1) {
    const m = middle[i];
    const s = std[i];
    if (m !== null && m !== undefined && s !== null && s !== undefined) {
      const up = m + stdDevMultiplier * s;
      const lo = m - stdDevMultiplier * s;
      upper[i] = up;
      lower[i] = lo;
      bandwidth[i] = m !== 0 ? (up - lo) / m : null;
    }
  }

  return { middle, upper, lower, bandwidth };
}

export interface MacdResult {
  macdLine: IndicatorSeries;
  signalLine: IndicatorSeries;
  histogram: IndicatorSeries;
}

/**
 * Moving Average Convergence Divergence (MACD).
 * MACD Line = EMA(fast) - EMA(slow); Signal = EMA(signal) on valid MACD values.
 */
export function macd(
  values: readonly number[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MacdResult {
  const n = values.length;
  const fastEma = ema(values, fastPeriod);
  const slowEma = ema(values, slowPeriod);
  const macdLine: IndicatorSeries = new Array(n).fill(null);
  const signalLine: IndicatorSeries = new Array(n).fill(null);
  const histogram: IndicatorSeries = new Array(n).fill(null);

  const validMacd: number[] = [];
  const validIndices: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const f = fastEma[i];
    const s = slowEma[i];
    if (f !== null && f !== undefined && s !== null && s !== undefined) {
      const diff = f - s;
      macdLine[i] = diff;
      validMacd.push(diff);
      validIndices.push(i);
    }
  }

  const sigOnValid = ema(validMacd, signalPeriod);
  for (let j = 0; j < validIndices.length; j += 1) {
    const origIdx = validIndices[j]!;
    const sigVal = sigOnValid[j];
    const mVal = macdLine[origIdx];
    if (sigVal !== null && sigVal !== undefined && mVal !== null && mVal !== undefined) {
      signalLine[origIdx] = sigVal;
      histogram[origIdx] = mVal - sigVal;
    }
  }

  return { macdLine, signalLine, histogram };
}

/**
 * Rate of Change (ROC): (P_t / P_{t-period}) - 1.
 * First valid index: `period`.
 */
export function roc(values: readonly number[], period = 10): IndicatorSeries {
  const n = values.length;
  const out: IndicatorSeries = new Array(n).fill(null);
  if (period < 1 || !Number.isInteger(period) || n <= period) return out;

  for (let i = period; i < n; i += 1) {
    const prev = values[i - period] ?? 0;
    const curr = values[i] ?? 0;
    out[i] = prev !== 0 ? curr / prev - 1 : null;
  }
  return out;
}

/**
 * Price Momentum: P_t - P_{t-period}.
 * First valid index: `period`.
 */
export function momentum(values: readonly number[], period = 10): IndicatorSeries {
  const n = values.length;
  const out: IndicatorSeries = new Array(n).fill(null);
  if (period < 1 || !Number.isInteger(period) || n <= period) return out;

  for (let i = period; i < n; i += 1) {
    out[i] = (values[i] ?? 0) - (values[i - period] ?? 0);
  }
  return out;
}

/**
 * Rolling Highest High over `period` bars (inclusive of current bar).
 */
export function highestHigh(values: readonly number[], period: number): IndicatorSeries {
  const n = values.length;
  const out: IndicatorSeries = new Array(n).fill(null);
  if (period < 1 || !Number.isInteger(period) || n < period) return out;

  for (let i = period - 1; i < n; i += 1) {
    let maxVal = -Infinity;
    for (let j = i - period + 1; j <= i; j += 1) {
      const v = values[j] ?? -Infinity;
      if (v > maxVal) maxVal = v;
    }
    out[i] = maxVal;
  }
  return out;
}

/**
 * Rolling Lowest Low over `period` bars (inclusive of current bar).
 */
export function lowestLow(values: readonly number[], period: number): IndicatorSeries {
  const n = values.length;
  const out: IndicatorSeries = new Array(n).fill(null);
  if (period < 1 || !Number.isInteger(period) || n < period) return out;

  for (let i = period - 1; i < n; i += 1) {
    let minVal = Infinity;
    for (let j = i - period + 1; j <= i; j += 1) {
      const v = values[j] ?? Infinity;
      if (v < minVal) minVal = v;
    }
    out[i] = minVal;
  }
  return out;
}

/**
 * Historical Volatility: Sample StdDev of simple returns over `period` bars,
 * annualized by sqrt(annualizationFactor).
 * First valid index: `period` (requires `period` return observations -> `period + 1` prices).
 */
export function historicalVolatility(
  closes: readonly number[],
  period = 20,
  annualizationFactor = 252
): IndicatorSeries {
  const n = closes.length;
  const out: IndicatorSeries = new Array(n).fill(null);
  if (period < 2 || !Number.isInteger(period) || n <= period) return out;

  const returns = new Array<number>(n).fill(0);
  for (let i = 1; i < n; i += 1) {
    const prev = closes[i - 1] ?? 0;
    returns[i] = prev > 0 ? (closes[i] ?? 0) / prev - 1 : 0;
  }

  const sqrtN = Math.sqrt(annualizationFactor);
  for (let i = period; i < n; i += 1) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      sum += returns[j] ?? 0;
    }
    const mean = sum / period;
    let sqDiffSum = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      const d = (returns[j] ?? 0) - mean;
      sqDiffSum += d * d;
    }
    out[i] = Math.sqrt(sqDiffSum / (period - 1)) * sqrtN;
  }
  return out;
}

/**
 * Running Drawdown series from equity or price values: value_t / runningMax_t - 1.
 */
export function drawdownSeries(values: readonly number[]): {
  drawdown: number[];
  runningMax: number[];
} {
  const n = values.length;
  const drawdown = new Array<number>(n).fill(0);
  const runningMax = new Array<number>(n).fill(0);

  let peak = -Infinity;
  for (let i = 0; i < n; i += 1) {
    const v = values[i] ?? 0;
    if (v > peak) peak = v;
    runningMax[i] = peak;
    drawdown[i] = peak > 0 ? v / peak - 1 : 0;
  }

  return { drawdown, runningMax };
}

/**
 * Volume Moving Average (SMA of bar volume).
 */
export function volumeMa(bars: readonly OHLCVBar[], period = 20): IndicatorSeries {
  return sma(
    bars.map((b) => b.volume),
    period
  );
}
