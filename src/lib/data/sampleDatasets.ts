import {
  computeDatasetContentHash,
  validateAndNormalizeOHLCV,
} from "@/lib/validation/ohlcvValidator";
import type {
  DatasetMetadata,
  MarketDataset,
  MarketType,
  OHLCVBar,
} from "@/types/market";

interface RegimeSpec {
  id: string;
  name: string;
  symbol: string;
  currency: string;
  marketType: MarketType;
  seed: number;
  startPrice: number;
  annualDrift: number;
  annualVol: number;
  meanReversion?: { anchor: number; speed: number };
  volClustering?: number;
  continuous24x7?: boolean;
  baseVolume: number;
  description: string;
}

const REGIME_SPECS: RegimeSpec[] = [
  {
    id: "syn-spy",
    name: "Synthetic Broad Equity Index",
    symbol: "SYN-SPY",
    currency: "USD",
    marketType: "synthetic",
    seed: 10101,
    startPrice: 410,
    annualDrift: 0.095,
    annualVol: 0.16,
    volClustering: 0.25,
    baseVolume: 68_000_000,
    description:
      "Synthetic broad-market equity index regime with ~9.5% drift, ~16% annualized volatility, and mild volatility clustering.",
  },
  {
    id: "syn-tech",
    name: "Synthetic Technology Growth Equity",
    symbol: "SYN-TECH",
    currency: "USD",
    marketType: "synthetic",
    seed: 20202,
    startPrice: 145,
    annualDrift: 0.16,
    annualVol: 0.31,
    volClustering: 0.35,
    baseVolume: 42_000_000,
    description:
      "Synthetic large-cap growth equity with higher upside momentum and elevated ~31% annualized volatility.",
  },
  {
    id: "syn-btc",
    name: "Synthetic High-Volatility Crypto Asset",
    symbol: "SYN-BTC",
    currency: "USD",
    marketType: "synthetic",
    seed: 30303,
    startPrice: 28_500,
    annualDrift: 0.24,
    annualVol: 0.64,
    volClustering: 0.45,
    continuous24x7: true,
    baseVolume: 28_500,
    description:
      "Synthetic 365-day/year crypto-style series exhibiting ~64% annualized volatility, sharp drawdowns, and weekend trading.",
  },
  {
    id: "syn-def",
    name: "Synthetic Defensive Consumer Equity",
    symbol: "SYN-DEF",
    currency: "USD",
    marketType: "synthetic",
    seed: 40404,
    startPrice: 78,
    annualDrift: 0.06,
    annualVol: 0.115,
    volClustering: 0.15,
    baseVolume: 11_500_000,
    description:
      "Synthetic low-beta defensive equity profile with ~11.5% annualized volatility and modest steady drift.",
  },
  {
    id: "syn-side",
    name: "Synthetic Sideways / Range-Bound Market",
    symbol: "SYN-SIDE",
    currency: "USD",
    marketType: "synthetic",
    seed: 50505,
    startPrice: 100,
    annualDrift: 0.0,
    annualVol: 0.19,
    meanReversion: { anchor: 100, speed: 0.035 },
    baseVolume: 18_000_000,
    description:
      "Synthetic Ornstein–Uhlenbeck mean-reverting regime oscillating around 100, suited for testing RSI and Bollinger mean-reversion.",
  },
  {
    id: "syn-bull",
    name: "Synthetic Sustained Bull Market",
    symbol: "SYN-BULL",
    currency: "USD",
    marketType: "synthetic",
    seed: 60606,
    startPrice: 220,
    annualDrift: 0.23,
    annualVol: 0.15,
    volClustering: 0.2,
    baseVolume: 34_000_000,
    description:
      "Synthetic trend-following bull market regime with strong positive drift and relatively shallow pullbacks.",
  },
  {
    id: "syn-bear",
    name: "Synthetic Bear Market Regime",
    symbol: "SYN-BEAR",
    currency: "USD",
    marketType: "synthetic",
    seed: 70707,
    startPrice: 310,
    annualDrift: -0.18,
    annualVol: 0.28,
    volClustering: 0.4,
    baseVolume: 51_000_000,
    description:
      "Synthetic prolonged bear market with negative drift, sharp counter-trend rallies, and elevated downside volatility.",
  },
  {
    id: "syn-hvol",
    name: "Synthetic High-Volatility Shock Regime",
    symbol: "SYN-HVOL",
    currency: "USD",
    marketType: "synthetic",
    seed: 80808,
    startPrice: 160,
    annualDrift: 0.04,
    annualVol: 0.44,
    volClustering: 0.65,
    baseVolume: 64_000_000,
    description:
      "Synthetic regime with heavy volatility clustering and overnight gap shocks for stress-testing stop-losses and position sizing.",
  },
];

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleNormal(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function generateTradingDates(
  startIso: string,
  endIso: string,
  continuous24x7: boolean
): Array<{ timestamp: number; date: string }> {
  const dates: Array<{ timestamp: number; date: string }> = [];
  let cursor = Date.parse(`${startIso}T00:00:00.000Z`);
  const end = Date.parse(`${endIso}T00:00:00.000Z`);
  const dayMs = 86_400_000;

  while (cursor <= end) {
    const d = new Date(cursor);
    const dayOfWeek = d.getUTCDay();
    if (continuous24x7 || (dayOfWeek !== 0 && dayOfWeek !== 6)) {
      dates.push({
        timestamp: cursor,
        date: d.toISOString().slice(0, 10),
      });
    }
    cursor += dayMs;
  }
  return dates;
}

function roundPrice(value: number): number {
  return Math.max(0.01, Math.round(value * 100) / 100);
}

function buildSyntheticBars(spec: RegimeSpec): OHLCVBar[] {
  const rng = createMulberry32(spec.seed);
  const dates = generateTradingDates(
    "2022-01-03",
    "2025-12-31",
    Boolean(spec.continuous24x7)
  );
  const periodsPerYear = spec.continuous24x7 ? 365 : 252;
  const dt = 1 / periodsPerYear;
  const baseDailyVol = spec.annualVol * Math.sqrt(dt);
  const baseDailyDrift = spec.annualDrift * dt;
  const clustering = spec.volClustering ?? 0.2;

  let prevClose = spec.startPrice;
  let volMultiplier = 1;
  const bars: OHLCVBar[] = [];

  for (const { timestamp, date } of dates) {
    const zGap = sampleNormal(rng);
    const zBody = sampleNormal(rng);
    const shock = Math.abs(zBody);

    // GARCH-like volatility persistence clamped to realistic bounds
    volMultiplier = Math.min(
      2.6,
      Math.max(
        0.55,
        (1 - clustering * 0.25) * volMultiplier + clustering * 0.25 * (0.65 + shock * 0.55)
      )
    );

    const stepVol = baseDailyVol * volMultiplier;
    const gapReturn = zGap * stepVol * 0.28;
    const open = roundPrice(prevClose * Math.exp(gapReturn));

    let bodyDrift = baseDailyDrift - 0.5 * stepVol * stepVol;
    if (spec.meanReversion) {
      const logDev = Math.log(spec.meanReversion.anchor / Math.max(0.01, prevClose));
      bodyDrift += spec.meanReversion.speed * logDev;
    }

    const close = roundPrice(open * Math.exp(bodyDrift + zBody * stepVol));
    const upperWickPct = Math.abs(sampleNormal(rng)) * stepVol * 0.55;
    const lowerWickPct = Math.abs(sampleNormal(rng)) * stepVol * 0.55;

    const bodyMax = Math.max(open, close);
    const bodyMin = Math.min(open, close);
    const high = roundPrice(bodyMax * (1 + upperWickPct));
    const low = roundPrice(Math.max(0.01, bodyMin * (1 - lowerWickPct)));

    const volumeNoise = 0.7 + rng() * 0.6 + shock * 0.35;
    const volume = Math.max(1, Math.round(spec.baseVolume * volumeNoise));

    bars.push({
      timestamp,
      date,
      open,
      high,
      low,
      close,
      volume,
    });

    prevClose = close;
  }

  return bars;
}

let cachedPresets: MarketDataset[] | null = null;

export function getSyntheticPresetDatasets(): MarketDataset[] {
  if (cachedPresets) return cachedPresets;

  const now = "2026-01-01T00:00:00.000Z";
  cachedPresets = REGIME_SPECS.map((spec) => {
    const rawBars = buildSyntheticBars(spec);
    const { bars, report } = validateAndNormalizeOHLCV(
      rawBars.map((b) => ({
        date: b.date,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
        volume: b.volume,
      })),
      {
        date: "date",
        open: "open",
        high: "high",
        low: "low",
        close: "close",
        volume: "volume",
      }
    );

    const metadata: DatasetMetadata = {
      id: spec.id,
      name: spec.name,
      symbol: spec.symbol,
      currency: spec.currency,
      marketType: spec.marketType,
      frequency: "1d",
      source: "synthetic-preset",
      isSynthetic: true,
      adjustmentMethod: "raw",
      contentHash: computeDatasetContentHash(bars),
      rowCount: bars.length,
      startDate: bars[0]?.date ?? "N/A",
      endDate: bars[bars.length - 1]?.date ?? "N/A",
      createdAt: now,
      updatedAt: now,
      description: spec.description,
    };

    return {
      metadata,
      bars,
      validationReport: report,
    };
  });

  return cachedPresets;
}
