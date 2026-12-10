import Papa from "papaparse";
import { z } from "zod";
import {
  computeDatasetContentHash,
  validateAndNormalizeOHLCV,
} from "@/lib/validation/ohlcvValidator";
import type {
  DatasetMetadata,
  DatasetValidationReport,
  MarketType,
  OHLCVBar,
  PriceAdjustmentMethod,
} from "@/types/market";

export const MarketDataQuerySchema = z.object({
  symbol: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .regex(/^[a-zA-Z0-9._-]+$/, "Invalid ticker symbol characters."),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  interval: z.enum(["1d"]).default("1d"),
  marketType: z.enum(["equity", "etf", "crypto", "forex", "index"]).default("equity"),
  provider: z
    .enum(["auto", "stooq", "alphavantage", "twelvedata"])
    .default("auto"),
});

export type MarketDataQuery = z.infer<typeof MarketDataQuerySchema>;

export interface ProviderFetchResult {
  providerUsed: string;
  delayedNotice: string;
  adjustmentMethod: PriceAdjustmentMethod;
  bars: OHLCVBar[];
  metadata: DatasetMetadata;
  validationReport: DatasetValidationReport;
}

function normalizeStooqSymbol(symbol: string, marketType: MarketType): string {
  const clean = symbol.trim().toLowerCase();
  if (clean.includes(".")) return clean;
  if (marketType === "crypto") return `${clean}.v`;
  return `${clean}.us`;
}

export async function fetchWithRetry(
  url: string,
  retries = 2,
  timeoutMs = 8000
): Promise<Response> {
  let lastErr: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "BacktestLab/1.0" },
      });
      clearTimeout(timer);
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
        return res;
      }
      lastErr = new Error(`Upstream HTTP ${res.status}`);
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Upstream fetch failed.");
}

export async function fetchFromStooq(
  query: MarketDataQuery
): Promise<ProviderFetchResult> {
  const stooqSym = normalizeStooqSymbol(query.symbol, query.marketType);
  const url = `https://stooq.com/q/d/l/?s=${encodeURIComponent(stooqSym)}&i=d`;
  const res = await fetchWithRetry(url);
  if (!res.ok) {
    throw new Error(`Stooq returned HTTP ${res.status}`);
  }
  const csvText = await res.text();
  if (!csvText || csvText.trim().toLowerCase().startsWith("no data")) {
    throw new Error(`No historical daily data found on Stooq for "${query.symbol}".`);
  }

  const parsed = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: "greedy",
  });

  const { bars: normalized, report } = validateAndNormalizeOHLCV(parsed.data, {
    date: "Date",
    open: "Open",
    high: "High",
    low: "Low",
    close: "Close",
    volume: "Volume",
  });

  const filtered = normalized.filter((b) => {
    if (query.startDate && b.date < query.startDate) return false;
    if (query.endDate && b.date > query.endDate) return false;
    return true;
  });

  if (filtered.length === 0) {
    throw new Error(`No valid OHLCV bars returned for "${query.symbol}" in the requested window.`);
  }

  const now = new Date().toISOString();
  const contentHash = computeDatasetContentHash(filtered);
  const symbolUpper = query.symbol.toUpperCase();

  return {
    providerUsed: "stooq",
    delayedNotice: "End-of-day historical daily bars (not real-time market data).",
    adjustmentMethod: "split-adjusted",
    bars: filtered,
    validationReport: report,
    metadata: {
      id: `api_${symbolUpper.toLowerCase()}_${contentHash.slice(0, 8)}`,
      name: `${symbolUpper} (Stooq EOD)`,
      symbol: symbolUpper,
      currency: "USD",
      marketType: query.marketType,
      frequency: "1d",
      source: "api-fetch",
      isSynthetic: false,
      adjustmentMethod: "split-adjusted",
      contentHash,
      rowCount: filtered.length,
      startDate: filtered[0]!.date,
      endDate: filtered[filtered.length - 1]!.date,
      createdAt: now,
      updatedAt: now,
      description: "Fetched via /api/market-data from Stooq end-of-day historical series.",
    },
  };
}

export async function fetchFromTwelveData(
  query: MarketDataQuery,
  apiKey: string
): Promise<ProviderFetchResult> {
  const params = new URLSearchParams({
    symbol: query.symbol,
    interval: "1day",
    outputsize: "2000",
    apikey: apiKey,
  });
  if (query.startDate) params.set("start_date", query.startDate);
  if (query.endDate) params.set("end_date", query.endDate);

  const res = await fetchWithRetry(
    `https://api.twelvedata.com/time_series?${params.toString()}`
  );
  const json = (await res.json()) as {
    status?: string;
    message?: string;
    meta?: { currency?: string };
    values?: Array<Record<string, unknown>>;
  };

  if (!res.ok || json.status === "error" || !Array.isArray(json.values)) {
    throw new Error(json.message || "Twelve Data request failed.");
  }

  const { bars, report } = validateAndNormalizeOHLCV(json.values, {
    date: "datetime",
    open: "open",
    high: "high",
    low: "low",
    close: "close",
    volume: "volume",
  });

  if (bars.length === 0) {
    throw new Error(`No valid OHLCV bars returned by Twelve Data for "${query.symbol}".`);
  }

  const now = new Date().toISOString();
  const contentHash = computeDatasetContentHash(bars);
  const symbolUpper = query.symbol.toUpperCase();

  return {
    providerUsed: "twelvedata",
    delayedNotice: "End-of-day historical bars via Twelve Data (not real-time).",
    adjustmentMethod: "split-adjusted",
    bars,
    validationReport: report,
    metadata: {
      id: `api_${symbolUpper.toLowerCase()}_${contentHash.slice(0, 8)}`,
      name: `${symbolUpper} (Twelve Data)`,
      symbol: symbolUpper,
      currency: json.meta?.currency?.toUpperCase() || "USD",
      marketType: query.marketType,
      frequency: "1d",
      source: "api-fetch",
      isSynthetic: false,
      adjustmentMethod: "split-adjusted",
      contentHash,
      rowCount: bars.length,
      startDate: bars[0]!.date,
      endDate: bars[bars.length - 1]!.date,
      createdAt: now,
      updatedAt: now,
      description: "Fetched via /api/market-data from Twelve Data historical endpoint.",
    },
  };
}

export async function fetchFromAlphaVantage(
  query: MarketDataQuery,
  apiKey: string
): Promise<ProviderFetchResult> {
  const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${encodeURIComponent(
    query.symbol
  )}&outputsize=full&apikey=${encodeURIComponent(apiKey)}`;

  const res = await fetchWithRetry(url);
  const json = (await res.json()) as {
    "Error Message"?: string;
    Note?: string;
    "Time Series (Daily)"?: Record<string, Record<string, string>>;
  };

  if (json["Error Message"] || json.Note || !json["Time Series (Daily)"]) {
    throw new Error(
      json["Error Message"] || json.Note || "Alpha Vantage request failed."
    );
  }

  const rows = Object.entries(json["Time Series (Daily)"]).map(([date, vals]) => ({
    date,
    open: vals["1. open"],
    high: vals["2. high"],
    low: vals["3. low"],
    close: vals["4. close"],
    volume: vals["5. volume"],
  }));

  const { bars: normalized, report } = validateAndNormalizeOHLCV(rows, {
    date: "date",
    open: "open",
    high: "high",
    low: "low",
    close: "close",
    volume: "volume",
  });

  const filtered = normalized.filter((b) => {
    if (query.startDate && b.date < query.startDate) return false;
    if (query.endDate && b.date > query.endDate) return false;
    return true;
  });

  if (filtered.length === 0) {
    throw new Error(`No valid OHLCV bars returned by Alpha Vantage for "${query.symbol}".`);
  }

  const now = new Date().toISOString();
  const contentHash = computeDatasetContentHash(filtered);
  const symbolUpper = query.symbol.toUpperCase();

  return {
    providerUsed: "alphavantage",
    delayedNotice: "End-of-day historical bars via Alpha Vantage (not real-time).",
    adjustmentMethod: "raw",
    bars: filtered,
    validationReport: report,
    metadata: {
      id: `api_${symbolUpper.toLowerCase()}_${contentHash.slice(0, 8)}`,
      name: `${symbolUpper} (Alpha Vantage)`,
      symbol: symbolUpper,
      currency: "USD",
      marketType: query.marketType,
      frequency: "1d",
      source: "api-fetch",
      isSynthetic: false,
      adjustmentMethod: "raw",
      contentHash,
      rowCount: filtered.length,
      startDate: filtered[0]!.date,
      endDate: filtered[filtered.length - 1]!.date,
      createdAt: now,
      updatedAt: now,
      description: "Fetched via /api/market-data from Alpha Vantage daily series.",
    },
  };
}
