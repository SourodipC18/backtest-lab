export function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i] ?? 0;
  }
  return sum / values.length;
}

export function sampleVariance(values: readonly number[]): number | null {
  if (values.length < 2) return null;
  const m = mean(values);
  if (m === null) return null;
  let sq = 0;
  for (let i = 0; i < values.length; i += 1) {
    const d = (values[i] ?? 0) - m;
    sq += d * d;
  }
  return sq / (values.length - 1);
}

export function sampleStdDev(values: readonly number[]): number | null {
  const v = sampleVariance(values);
  return v === null ? null : Math.sqrt(v);
}

export function covariance(
  xs: readonly number[],
  ys: readonly number[]
): number | null {
  if (xs.length !== ys.length || xs.length < 2) return null;
  const mx = mean(xs);
  const my = mean(ys);
  if (mx === null || my === null) return null;

  let sum = 0;
  for (let i = 0; i < xs.length; i += 1) {
    sum += ((xs[i] ?? 0) - mx) * ((ys[i] ?? 0) - my);
  }
  return sum / (xs.length - 1);
}

export function correlation(
  xs: readonly number[],
  ys: readonly number[]
): number | null {
  const cov = covariance(xs, ys);
  const sx = sampleStdDev(xs);
  const sy = sampleStdDev(ys);
  if (cov === null || sx === null || sy === null || sx === 0 || sy === 0) {
    return null;
  }
  return cov / (sx * sy);
}

export function skewness(values: readonly number[]): number | null {
  const n = values.length;
  if (n < 3) return null;
  const m = mean(values);
  const s = sampleStdDev(values);
  if (m === null || s === null || s === 0) return null;

  let m3 = 0;
  for (let i = 0; i < n; i += 1) {
    m3 += ((values[i] ?? 0) - m) ** 3;
  }
  return (n / ((n - 1) * (n - 2))) * (m3 / s ** 3);
}

export function excessKurtosis(values: readonly number[]): number | null {
  const n = values.length;
  if (n < 4) return null;
  const m = mean(values);
  const s = sampleStdDev(values);
  if (m === null || s === null || s === 0) return null;

  let m4 = 0;
  for (let i = 0; i < n; i += 1) {
    m4 += ((values[i] ?? 0) - m) ** 4;
  }
  const term1 = (n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3));
  const term2 = (3 * (n - 1) ** 2) / ((n - 2) * (n - 3));
  return term1 * (m4 / s ** 4) - term2;
}

export function quantile(sortedAsc: readonly number[], q: number): number | null {
  if (sortedAsc.length === 0) return null;
  const clamped = Math.min(1, Math.max(0, q));
  const pos = (sortedAsc.length - 1) * clamped;
  const lower = Math.floor(pos);
  const upper = Math.ceil(pos);
  if (lower === upper) return sortedAsc[lower] ?? null;
  const weight = pos - lower;
  const a = sortedAsc[lower] ?? 0;
  const b = sortedAsc[upper] ?? 0;
  return a + (b - a) * weight;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return quantile(sorted, 0.5);
}
