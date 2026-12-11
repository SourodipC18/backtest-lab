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
    .max(30)
    .regex(/^[a-zA-Z0-9.^/:_=-]+$/, "Invalid ticker symbol characters."),
  exchange: z
    .string()
    .trim()
    .max(12)
    .regex(/^[a-zA-Z0-9._-]*$/)
    .optional(),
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
    .enum(["auto", "yahoo", "stooq", "twelvedata", "alphavantage"])
    .default("auto"),
});

export type MarketDataQuery = z.infer<typeof MarketDataQuerySchema>;

export interface ExchangeInfo {
  code: string;
  label: string;
  yahooSuffix: string;
  stooqSuffix: string | null;
  currency: string;
}

export const EXCHANGE_OPTIONS: ExchangeInfo[] = [
  { code: "AUTO", label: "Auto / Full Symbol", yahooSuffix: "", stooqSuffix: ".us", currency: "USD" },
  { code: "US", label: "US (NYSE / NASDAQ)", yahooSuffix: "", stooqSuffix: ".us", currency: "USD" },
  { code: "NS", label: "India NSE (.NS)", yahooSuffix: ".NS", stooqSuffix: null, currency: "INR" },
  { code: "BO", label: "India BSE (.BO)", yahooSuffix: ".BO", stooqSuffix: null, currency: "INR" },
  { code: "L", label: "London LSE (.L)", yahooSuffix: ".L", stooqSuffix: ".uk", currency: "GBP" },
  { code: "DE", label: "Frankfurt XETRA (.DE)", yahooSuffix: ".DE", stooqSuffix: ".de", currency: "EUR" },
  { code: "PA", label: "Euronext Paris (.PA)", yahooSuffix: ".PA", stooqSuffix: ".fr", currency: "EUR" },
  { code: "AS", label: "Amsterdam (.AS)", yahooSuffix: ".AS", stooqSuffix: ".nl", currency: "EUR" },
  { code: "TO", label: "Toronto TSX (.TO)", yahooSuffix: ".TO", stooqSuffix: ".to", currency: "CAD" },
  { code: "HK", label: "Hong Kong HKEX (.HK)", yahooSuffix: ".HK", stooqSuffix: ".hk", currency: "HKD" },
  { code: "T", label: "Tokyo TSE (.T)", yahooSuffix: ".T", stooqSuffix: ".jp", currency: "JPY" },
  { code: "AX", label: "Australia ASX (.AX)", yahooSuffix: ".AX", stooqSuffix: ".au", currency: "AUD" },
  { code: "SW", label: "Swiss SIX (.SW)", yahooSuffix: ".SW", stooqSuffix: ".ch", currency: "CHF" },
  { code: "SS", label: "Shanghai SSE (.SS)", yahooSuffix: ".SS", stooqSuffix: null, currency: "CNY" },
  { code: "SZ", label: "Shenzhen SZSE (.SZ)", yahooSuffix: ".SZ", stooqSuffix: null, currency: "CNY" },
  { code: "SI", label: "Singapore SGX (.SI)", yahooSuffix: ".SI", stooqSuffix: null, currency: "SGD" },
  { code: "KS", label: "Korea KRX (.KS)", yahooSuffix: ".KS", stooqSuffix: null, currency: "KRW" },
  { code: "SA", label: "Brazil B3 (.SA)", yahooSuffix: ".SA", stooqSuffix: null, currency: "BRL" },
];

const SUFFIX_ALIAS_MAP: Record<string, ExchangeInfo> = {
  us: EXCHANGE_OPTIONS[1]!,
  ns: EXCHANGE_OPTIONS[2]!,
  nse: EXCHANGE_OPTIONS[2]!,
  bo: EXCHANGE_OPTIONS[3]!,
  bse: EXCHANGE_OPTIONS[3]!,
  l: EXCHANGE_OPTIONS[4]!,
  uk: EXCHANGE_OPTIONS[4]!,
  lse: EXCHANGE_OPTIONS[4]!,
  de: EXCHANGE_OPTIONS[5]!,
  f: EXCHANGE_OPTIONS[5]!,
  pa: EXCHANGE_OPTIONS[6]!,
  fr: EXCHANGE_OPTIONS[6]!,
  as: EXCHANGE_OPTIONS[7]!,
  nl: EXCHANGE_OPTIONS[7]!,
  to: EXCHANGE_OPTIONS[8]!,
  hk: EXCHANGE_OPTIONS[9]!,
  t: EXCHANGE_OPTIONS[10]!,
  jp: EXCHANGE_OPTIONS[10]!,
  ax: EXCHANGE_OPTIONS[11]!,
  au: EXCHANGE_OPTIONS[11]!,
  sw: EXCHANGE_OPTIONS[12]!,
  ch: EXCHANGE_OPTIONS[12]!,
  ss: EXCHANGE_OPTIONS[13]!,
  sz: EXCHANGE_OPTIONS[14]!,
  si: EXCHANGE_OPTIONS[15]!,
  ks: EXCHANGE_OPTIONS[16]!,
  sa: EXCHANGE_OPTIONS[17]!,
};

export interface ResolvedSymbolPlan {
  canonicalSymbol: string;
  currency: string;
  exchangeCode: string;
  yahooSymbol: string;
  stooqSymbol: string | null;
  twelveDataSymbol: string;
  alphaVantageSymbol: string;
  preferNonStooq: boolean;
}

const US_INDEX_STOOQ_MAP: Record<string, string> = {
  "^GSPC": "^spx",
  "^SPX": "^spx",
  "^DJI": "^dji",
  "^IXIC": "^ndq",
  "^NDX": "^ndx",
  "^FTSE": "^ukx",
  "^GDAXI": "^dax",
  "^N225": "^nkx",
};

export function resolveSymbolPlan(
  rawSymbol: string,
  marketType: MarketType,
  exchangeInput?: string
): ResolvedSymbolPlan {
  const trimmed = rawSymbol.trim().toUpperCase();
  const explicitEx = exchangeInput?.trim().toUpperCase();
  const effectiveExchange =
    explicitEx && explicitEx !== "AUTO" ? explicitEx : undefined;

  if (marketType === "crypto") {
    const cleanPair = trimmed.replace(/\//g, "-").replace(/\.V$/i, "");
    const base = cleanPair.includes("-")
      ? cleanPair.split("-")[0]!
      : cleanPair.endsWith("USD") && cleanPair.length > 3
      ? cleanPair.slice(0, -3)
      : cleanPair;
    const quote = cleanPair.includes("-") ? cleanPair.split("-")[1]! : "USD";
    return {
      canonicalSymbol: `${base}-${quote}`,
      currency: quote,
      exchangeCode: "CRYPTO",
      yahooSymbol: `${base}-${quote}`,
      stooqSymbol: quote === "USD" ? `${base.toLowerCase()}.v` : null,
      twelveDataSymbol: `${base}/${quote}`,
      alphaVantageSymbol: base,
      preferNonStooq: quote !== "USD",
    };
  }

  if (marketType === "forex") {
    const letters = trimmed.replace(/[^A-Z]/g, "");
    const base = letters.slice(0, 3) || "EUR";
    const quote = letters.slice(3, 6) || "USD";
    return {
      canonicalSymbol: `${base}/${quote}`,
      currency: quote,
      exchangeCode: "FX",
      yahooSymbol: `${base}${quote}=X`,
      stooqSymbol: `${base.toLowerCase()}${quote.toLowerCase()}`,
      twelveDataSymbol: `${base}/${quote}`,
      alphaVantageSymbol: `${base}${quote}`,
      preferNonStooq: false,
    };
  }

  if (marketType === "index" || trimmed.startsWith("^")) {
    const withCaret = trimmed.startsWith("^") ? trimmed : `^${trimmed}`;
    const stooqIdx = US_INDEX_STOOQ_MAP[withCaret] ?? null;
    return {
      canonicalSymbol: withCaret,
      currency: withCaret === "^NSEI" || withCaret === "^BSESN" ? "INR" : "USD",
      exchangeCode: "INDEX",
      yahooSymbol: withCaret,
      stooqSymbol: stooqIdx,
      twelveDataSymbol: withCaret.replace(/^\^/, ""),
      alphaVantageSymbol: withCaret.replace(/^\^/, ""),
      preferNonStooq: stooqIdx === null,
    };
  }

  // Split optional suffix like RELIANCE.NS, SAP.DE, HSBA.L, or US class share BRK.B
  const dotIdx = trimmed.lastIndexOf(".");
  let root = trimmed;
  let detectedExchange: ExchangeInfo | undefined;
  let isUsClassShare = false;

  if (dotIdx > 0 && dotIdx < trimmed.length - 1) {
    const maybeSuffix = trimmed.slice(dotIdx + 1).toLowerCase();
    if (SUFFIX_ALIAS_MAP[maybeSuffix]) {
      root = trimmed.slice(0, dotIdx);
      detectedExchange = SUFFIX_ALIAS_MAP[maybeSuffix];
    } else if (/^[a-c]$/.test(maybeSuffix)) {
      // US share class e.g. BRK.B, BF.B
      isUsClassShare = true;
    }
  }

  if (!detectedExchange && effectiveExchange) {
    detectedExchange = SUFFIX_ALIAS_MAP[effectiveExchange.toLowerCase()];
  }

  const ex = detectedExchange ?? EXCHANGE_OPTIONS[1]!;
  const isNonUs = ex.code !== "US";

  // Hong Kong numeric tickers on Yahoo are 4-digit zero-padded (0700.HK)
  const yahooRoot = isUsClassShare
    ? root.replace(/\./g, "-")
    : ex.code === "HK" && /^\d{1,4}$/.test(root)
    ? root.padStart(4, "0")
    : root;

  const yahooSymbol = `${yahooRoot}${ex.yahooSuffix}`;
  const canonicalSymbol = isUsClassShare
    ? trimmed
    : isNonUs
    ? `${yahooRoot}${ex.yahooSuffix}`
    : root;

  const stooqRoot = (isUsClassShare ? root.replace(/\./g, "-") : root).toLowerCase();
  const stooqSymbol = ex.stooqSuffix ? `${stooqRoot}${ex.stooqSuffix}` : null;

  const twelveDataSymbol = isNonUs
    ? `${yahooRoot}:${ex.code}`
    : trimmed;

  return {
    canonicalSymbol,
    currency: ex.currency,
    exchangeCode: ex.code,
    yahooSymbol,
    stooqSymbol,
    twelveDataSymbol,
    alphaVantageSymbol: canonicalSymbol,
    preferNonStooq: stooqSymbol === null || isNonUs,
  };
}

export interface ProviderAttempt {
  provider: string;
  status: "ok" | "skipped" | "failed";
  detail?: string;
}

export interface ProviderFetchResult {
  providerUsed: string;
  fallbackUsed?: boolean;
  attemptedProviders?: ProviderAttempt[];
  delayedNotice: string;
  adjustmentMethod: PriceAdjustmentMethod;
  bars: OHLCVBar[];
  metadata: DatasetMetadata;
  validationReport: DatasetValidationReport;
}

export async function fetchWithRetry(
  url: string,
  retries = 2,
  timeoutMs = 9000
): Promise<Response> {
  let lastErr: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; BacktestLab/1.0; +https://github.com/SourodipC18/backtest-lab)",
          Accept: "application/json, text/csv, text/plain, */*",
        },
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
  const plan = resolveSymbolPlan(query.symbol, query.marketType, query.exchange);
  if (!plan.stooqSymbol) {
    throw new Error(
      `Stooq does not support exchange "${plan.exchangeCode}" for "${plan.canonicalSymbol}".`
    );
  }

  const url = `https://stooq.com/q/d/l/?s=${encodeURIComponent(plan.stooqSymbol)}&i=d`;
  const res = await fetchWithRetry(url);
  if (!res.ok) {
    throw new Error(`Stooq returned HTTP ${res.status}`);
  }
  const csvText = await res.text();
  const trimmedHead = csvText.trim().toLowerCase();
  if (
    !csvText ||
    trimmedHead.startsWith("no data") ||
    trimmedHead.startsWith("<!doctype") ||
    trimmedHead.startsWith("<html") ||
    trimmedHead.includes("exceeded the daily hits limit")
  ) {
    throw new Error(
      `Stooq has no daily CSV data available for "${plan.canonicalSymbol}" (${plan.stooqSymbol}).`
    );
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
    throw new Error(
      `No valid OHLCV bars returned by Stooq for "${plan.canonicalSymbol}" in the requested window.`
    );
  }

  const now = new Date().toISOString();
  const contentHash = computeDatasetContentHash(filtered);

  return {
    providerUsed: "stooq",
    delayedNotice: "End-of-day historical daily bars via Stooq (not real-time market data).",
    adjustmentMethod: "split-adjusted",
    bars: filtered,
    validationReport: report,
    metadata: {
      id: `api_${plan.canonicalSymbol.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${contentHash.slice(0, 8)}`,
      name: `${plan.canonicalSymbol} (Stooq EOD)`,
      symbol: plan.canonicalSymbol,
      currency: plan.currency,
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
      description: `Fetched via /api/market-data from Stooq (${plan.stooqSymbol}) end-of-day series.`,
    },
  };
}

interface YahooChartResponse {
  chart?: {
    error?: { code?: string; description?: string } | null;
    result?: Array<{
      meta?: {
        symbol?: string;
        currency?: string;
        exchangeName?: string;
        fullExchangeName?: string;
        instrumentType?: string;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
        adjclose?: Array<{
          adjclose?: Array<number | null>;
        }>;
      };
    }>;
  };
}

export async function fetchFromYahoo(
  query: MarketDataQuery
): Promise<ProviderFetchResult> {
  const plan = resolveSymbolPlan(query.symbol, query.marketType, query.exchange);

  const params = new URLSearchParams({
    interval: "1d",
    events: "div,split",
  });
  if (query.startDate || query.endDate) {
    const p1 = query.startDate
      ? Math.floor(Date.parse(`${query.startDate}T00:00:00Z`) / 1000)
      : Math.floor(Date.UTC(2010, 0, 1) / 1000);
    const p2 = query.endDate
      ? Math.floor(Date.parse(`${query.endDate}T23:59:59Z`) / 1000)
      : Math.floor(Date.now() / 1000);
    params.set("period1", String(Math.max(0, p1)));
    params.set("period2", String(Math.max(p1 + 86400, p2)));
  } else {
    params.set("range", "10y");
  }

  let res: Response;
  const qs = params.toString();
  try {
    res = await fetchWithRetry(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(plan.yahooSymbol)}?${qs}`
    );
    if (!res.ok && res.status >= 500) {
      res = await fetchWithRetry(
        `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(plan.yahooSymbol)}?${qs}`,
        1
      );
    }
  } catch {
    res = await fetchWithRetry(
      `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(plan.yahooSymbol)}?${qs}`,
      1
    );
  }

  const json = (await res.json()) as YahooChartResponse;
  const chartErr = json.chart?.error;
  const result = json.chart?.result?.[0];

  if (!res.ok || chartErr || !result) {
    throw new Error(
      chartErr?.description ||
        `Yahoo Finance returned no chart series for "${plan.yahooSymbol}".`
    );
  }

  const timestamps = result.timestamp ?? [];
  const quote = result.indicators?.quote?.[0];
  const adjArr = result.indicators?.adjclose?.[0]?.adjclose ?? [];
  if (!quote || timestamps.length === 0) {
    throw new Error(`Yahoo Finance returned empty price arrays for "${plan.yahooSymbol}".`);
  }

  const rawCurrency = result.meta?.currency?.trim() ?? plan.currency;
  const isPence = rawCurrency === "GBp" || rawCurrency === "GBX";
  const divisor = isPence ? 100 : 1;
  const displayCurrency = isPence ? "GBP" : rawCurrency.toUpperCase();

  // Deduplicate on YYYY-MM-DD keeping latest valid tick if Yahoo emits a same-day tail
  const rowMap = new Map<string, Record<string, unknown>>();
  let hasAnyAdjClose = false;

  for (let i = 0; i < timestamps.length; i += 1) {
    const ts = timestamps[i];
    const o = quote.open?.[i];
    const h = quote.high?.[i];
    const l = quote.low?.[i];
    const c = quote.close?.[i];
    const v = quote.volume?.[i];
    const adj = adjArr[i];
    if (
      ts === undefined ||
      o === null ||
      o === undefined ||
      h === null ||
      h === undefined ||
      l === null ||
      l === undefined ||
      c === null ||
      c === undefined
    ) {
      continue;
    }

    const isoDate = new Date(ts * 1000).toISOString().slice(0, 10);
    // Clamp microscopic floating-point disparities without altering genuine bounds
    const openVal = o / divisor;
    const closeVal = c / divisor;
    const highVal = Math.max(h / divisor, openVal, closeVal);
    const lowVal = Math.min(l / divisor, openVal, closeVal);
    const adjVal =
      adj !== null && adj !== undefined && Number.isFinite(adj) && adj > 0
        ? adj / divisor
        : undefined;
    if (adjVal !== undefined) hasAnyAdjClose = true;

    rowMap.set(isoDate, {
      date: isoDate,
      open: openVal,
      high: highVal,
      low: lowVal,
      close: closeVal,
      volume: v !== null && v !== undefined && v >= 0 ? v : 0,
      ...(adjVal !== undefined ? { adjustedClose: adjVal } : {}),
    });
  }

  const { bars: normalized, report } = validateAndNormalizeOHLCV(
    Array.from(rowMap.values()),
    {
      date: "date",
      open: "open",
      high: "high",
      low: "low",
      close: "close",
      volume: "volume",
      ...(hasAnyAdjClose ? { adjustedClose: "adjustedClose" } : {}),
    }
  );

  if (isPence) {
    report.warnings.push("Converted upstream GBp (pence) prices to GBP (pounds).");
  }

  const filtered = normalized.filter((b) => {
    if (query.startDate && b.date < query.startDate) return false;
    if (query.endDate && b.date > query.endDate) return false;
    return true;
  });

  if (filtered.length === 0) {
    throw new Error(
      `No valid OHLCV bars returned by Yahoo Finance for "${plan.yahooSymbol}" in the requested window.`
    );
  }

  const now = new Date().toISOString();
  const contentHash = computeDatasetContentHash(filtered);
  const adjustmentMethod: PriceAdjustmentMethod = hasAnyAdjClose
    ? "total-return-adjusted"
    : "split-adjusted";

  return {
    providerUsed: "yahoo",
    delayedNotice:
      "End-of-day historical daily bars via Yahoo Finance chart feed (unofficial feed; not real-time).",
    adjustmentMethod,
    bars: filtered,
    validationReport: report,
    metadata: {
      id: `api_${plan.canonicalSymbol.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${contentHash.slice(0, 8)}`,
      name: `${plan.canonicalSymbol} (${result.meta?.exchangeName ?? "Global"} EOD)`,
      symbol: plan.canonicalSymbol,
      currency: displayCurrency,
      marketType: query.marketType,
      frequency: "1d",
      source: "api-fetch",
      isSynthetic: false,
      adjustmentMethod,
      contentHash,
      rowCount: filtered.length,
      startDate: filtered[0]!.date,
      endDate: filtered[filtered.length - 1]!.date,
      createdAt: now,
      updatedAt: now,
      description: `Fetched via /api/market-data from Yahoo Finance (${plan.yahooSymbol}).`,
    },
  };
}

export async function fetchFromTwelveData(
  query: MarketDataQuery,
  apiKey: string
): Promise<ProviderFetchResult> {
  const plan = resolveSymbolPlan(query.symbol, query.marketType, query.exchange);
  const params = new URLSearchParams({
    symbol: plan.twelveDataSymbol,
    interval: "1day",
    outputsize: "2500",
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
    throw new Error(
      `No valid OHLCV bars returned by Twelve Data for "${plan.canonicalSymbol}".`
    );
  }

  const now = new Date().toISOString();
  const contentHash = computeDatasetContentHash(bars);

  return {
    providerUsed: "twelvedata",
    delayedNotice: "End-of-day historical bars via Twelve Data (not real-time).",
    adjustmentMethod: "split-adjusted",
    bars,
    validationReport: report,
    metadata: {
      id: `api_${plan.canonicalSymbol.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${contentHash.slice(0, 8)}`,
      name: `${plan.canonicalSymbol} (Twelve Data)`,
      symbol: plan.canonicalSymbol,
      currency: json.meta?.currency?.toUpperCase() || plan.currency,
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
      description: `Fetched via /api/market-data from Twelve Data (${plan.twelveDataSymbol}).`,
    },
  };
}

export async function fetchFromAlphaVantage(
  query: MarketDataQuery,
  apiKey: string
): Promise<ProviderFetchResult> {
  const plan = resolveSymbolPlan(query.symbol, query.marketType, query.exchange);
  const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${encodeURIComponent(
    plan.alphaVantageSymbol
  )}&outputsize=full&apikey=${encodeURIComponent(apiKey)}`;

  const res = await fetchWithRetry(url);
  const json = (await res.json()) as {
    "Error Message"?: string;
    Note?: string;
    Information?: string;
    "Time Series (Daily)"?: Record<string, Record<string, string>>;
  };

  if (
    json["Error Message"] ||
    json.Note ||
    json.Information ||
    !json["Time Series (Daily)"]
  ) {
    throw new Error(
      json["Error Message"] ||
        json.Note ||
        json.Information ||
        "Alpha Vantage request failed."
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
    throw new Error(
      `No valid OHLCV bars returned by Alpha Vantage for "${plan.canonicalSymbol}".`
    );
  }

  const now = new Date().toISOString();
  const contentHash = computeDatasetContentHash(filtered);

  return {
    providerUsed: "alphavantage",
    delayedNotice: "End-of-day historical bars via Alpha Vantage (not real-time).",
    adjustmentMethod: "raw",
    bars: filtered,
    validationReport: report,
    metadata: {
      id: `api_${plan.canonicalSymbol.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${contentHash.slice(0, 8)}`,
      name: `${plan.canonicalSymbol} (Alpha Vantage)`,
      symbol: plan.canonicalSymbol,
      currency: plan.currency,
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

export async function fetchMarketDataWithFallback(
  query: MarketDataQuery,
  keys: { twelveDataKey?: string; alphaVantageKey?: string }
): Promise<ProviderFetchResult> {
  const plan = resolveSymbolPlan(query.symbol, query.marketType, query.exchange);
  const attempts: ProviderAttempt[] = [];

  if (query.provider !== "auto") {
    if (query.provider === "twelvedata") {
      if (!keys.twelveDataKey) {
        throw new Error("TWELVEDATA_API_KEY is not configured on the server.");
      }
      return fetchFromTwelveData(query, keys.twelveDataKey);
    }
    if (query.provider === "alphavantage") {
      if (!keys.alphaVantageKey) {
        throw new Error("ALPHAVANTAGE_API_KEY is not configured on the server.");
      }
      return fetchFromAlphaVantage(query, keys.alphaVantageKey);
    }
    if (query.provider === "stooq") {
      return fetchFromStooq(query);
    }
    return fetchFromYahoo(query);
  }

  const chain: Array<"twelvedata" | "alphavantage" | "stooq" | "yahoo"> = [];
  if (keys.twelveDataKey) chain.push("twelvedata");
  if (keys.alphaVantageKey) chain.push("alphavantage");
  if (plan.preferNonStooq) {
    chain.push("yahoo");
    if (plan.stooqSymbol) chain.push("stooq");
  } else {
    if (plan.stooqSymbol) chain.push("stooq");
    chain.push("yahoo");
  }

  for (let i = 0; i < chain.length; i += 1) {
    const prov = chain[i]!;
    try {
      let res: ProviderFetchResult;
      if (prov === "twelvedata") {
        res = await fetchFromTwelveData(query, keys.twelveDataKey!);
      } else if (prov === "alphavantage") {
        res = await fetchFromAlphaVantage(query, keys.alphaVantageKey!);
      } else if (prov === "stooq") {
        res = await fetchFromStooq(query);
      } else {
        res = await fetchFromYahoo(query);
      }
      attempts.push({ provider: prov, status: "ok" });
      return {
        ...res,
        fallbackUsed: i > 0,
        attemptedProviders: attempts,
      };
    } catch (err) {
      attempts.push({
        provider: prov,
        status: "failed",
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const summary = attempts
    .map((a) => `${a.provider}: ${a.detail ?? a.status}`)
    .join(" | ");
  throw new Error(
    `Unable to retrieve EOD history for "${plan.canonicalSymbol}" across providers (${summary}).`
  );
}

/**
 * Rescales OHLC prices proportionally by `adjustedClose / close` so split+dividend
 * adjusted series maintain consistent intrabar relationships when running total-return backtests.
 */
export function buildAdjustedCloseDatasetBars(bars: readonly OHLCVBar[]): {
  bars: OHLCVBar[];
  convertedCount: number;
} {
  let convertedCount = 0;
  const scaled = bars.map((bar) => {
    if (
      bar.adjustedClose === undefined ||
      !Number.isFinite(bar.adjustedClose) ||
      bar.adjustedClose <= 0 ||
      bar.close <= 0
    ) {
      return { ...bar };
    }
    const ratio = bar.adjustedClose / bar.close;
    convertedCount += 1;
    const open = Number((bar.open * ratio).toFixed(6));
    const close = Number(bar.adjustedClose.toFixed(6));
    const high = Math.max(Number((bar.high * ratio).toFixed(6)), open, close);
    const low = Math.min(Number((bar.low * ratio).toFixed(6)), open, close);
    return {
      ...bar,
      open,
      high,
      low,
      close,
      adjustedClose: close,
    };
  });
  return { bars: scaled, convertedCount };
}

export interface TickerSearchSuggestion {
  symbol: string;
  name: string;
  exchange: string;
  marketType: Exclude<MarketType, "synthetic">;
  currency: string;
}

const STARTER_GLOBAL_CATALOG: TickerSearchSuggestion[] = [
  { symbol: "SPY", name: "SPDR S&P 500 ETF Trust", exchange: "NYSE Arca", marketType: "etf", currency: "USD" },
  { symbol: "QQQ", name: "Invesco QQQ Trust", exchange: "NASDAQ", marketType: "etf", currency: "USD" },
  { symbol: "AAPL", name: "Apple Inc.", exchange: "NASDAQ", marketType: "equity", currency: "USD" },
  { symbol: "MSFT", name: "Microsoft Corporation", exchange: "NASDAQ", marketType: "equity", currency: "USD" },
  { symbol: "NVDA", name: "NVIDIA Corporation", exchange: "NASDAQ", marketType: "equity", currency: "USD" },
  { symbol: "BRK.B", name: "Berkshire Hathaway Inc. Class B", exchange: "NYSE", marketType: "equity", currency: "USD" },
  { symbol: "RELIANCE.NS", name: "Reliance Industries Limited", exchange: "NSE India", marketType: "equity", currency: "INR" },
  { symbol: "TCS.NS", name: "Tata Consultancy Services Limited", exchange: "NSE India", marketType: "equity", currency: "INR" },
  { symbol: "HDFCBANK.NS", name: "HDFC Bank Limited", exchange: "NSE India", marketType: "equity", currency: "INR" },
  { symbol: "INFY.NS", name: "Infosys Limited", exchange: "NSE India", marketType: "equity", currency: "INR" },
  { symbol: "HSBA.L", name: "HSBC Holdings plc", exchange: "London LSE", marketType: "equity", currency: "GBP" },
  { symbol: "SAP.DE", name: "SAP SE", exchange: "Frankfurt XETRA", marketType: "equity", currency: "EUR" },
  { symbol: "7203.T", name: "Toyota Motor Corporation", exchange: "Tokyo TSE", marketType: "equity", currency: "JPY" },
  { symbol: "0700.HK", name: "Tencent Holdings Limited", exchange: "HKEX", marketType: "equity", currency: "HKD" },
  { symbol: "RY.TO", name: "Royal Bank of Canada", exchange: "Toronto TSX", marketType: "equity", currency: "CAD" },
  { symbol: "BHP.AX", name: "BHP Group Limited", exchange: "ASX Australia", marketType: "equity", currency: "AUD" },
  { symbol: "BTC-USD", name: "Bitcoin USD", exchange: "Crypto", marketType: "crypto", currency: "USD" },
  { symbol: "ETH-USD", name: "Ethereum USD", exchange: "Crypto", marketType: "crypto", currency: "USD" },
  { symbol: "^GSPC", name: "S&P 500 Index", exchange: "Index", marketType: "index", currency: "USD" },
  { symbol: "^NSEI", name: "NIFTY 50 Index", exchange: "NSE Index", marketType: "index", currency: "INR" },
];

function mapYahooQuoteType(qt?: string): Exclude<MarketType, "synthetic"> {
  switch (qt?.toUpperCase()) {
    case "ETF":
      return "etf";
    case "CRYPTOCURRENCY":
      return "crypto";
    case "CURRENCY":
      return "forex";
    case "INDEX":
      return "index";
    default:
      return "equity";
  }
}

export async function searchGlobalTickers(
  query: string
): Promise<TickerSearchSuggestion[]> {
  const clean = query.trim();
  if (!clean) return [];

  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
      clean
    )}&quotesCount=10&newsCount=0&listsCount=0`;
    const res = await fetchWithRetry(url, 1, 5000);
    if (res.ok) {
      const json = (await res.json()) as {
        quotes?: Array<{
          symbol?: string;
          shortname?: string;
          longname?: string;
          exchDisp?: string;
          exchange?: string;
          quoteType?: string;
        }>;
      };
      const items = (json.quotes ?? [])
        .filter((item) => Boolean(item.symbol))
        .filter((item) =>
          ["EQUITY", "ETF", "CRYPTOCURRENCY", "CURRENCY", "INDEX"].includes(
            (item.quoteType ?? "EQUITY").toUpperCase()
          )
        )
        .slice(0, 10)
        .map((item) => {
          const symbol = item.symbol!;
          const mt = mapYahooQuoteType(item.quoteType);
          const plan = resolveSymbolPlan(symbol, mt);
          return {
            symbol,
            name: item.longname || item.shortname || symbol,
            exchange: item.exchDisp || item.exchange || plan.exchangeCode,
            marketType: mt,
            currency: plan.currency,
          };
        });
      if (items.length > 0) return items;
    }
  } catch {
    // Fall back to curated offline global symbol directory
  }

  const lower = clean.toLowerCase();
  return STARTER_GLOBAL_CATALOG.filter(
    (entry) =>
      entry.symbol.toLowerCase().includes(lower) ||
      entry.name.toLowerCase().includes(lower) ||
      entry.exchange.toLowerCase().includes(lower)
  ).slice(0, 10);
}
