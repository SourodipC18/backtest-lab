import { NextRequest, NextResponse } from "next/server";
import {
  fetchMarketDataWithFallback,
  MarketDataQuerySchema,
  type ProviderFetchResult,
} from "@/lib/data/marketProviders";

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 250;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 40;

const responseCache = new Map<
  string,
  { expiresAt: number; payload: ProviderFetchResult }
>();
const rateLimitLog = new Map<string, number[]>();

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const existing = (rateLimitLog.get(clientKey) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (existing.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitLog.set(clientKey, existing);
    return true;
  }
  existing.push(now);
  rateLimitLog.set(clientKey, existing);
  return false;
}

function getLruCache(key: string): ProviderFetchResult | null {
  const hit = responseCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    responseCache.delete(key);
    return null;
  }
  // Refresh LRU order
  responseCache.delete(key);
  responseCache.set(key, hit);
  return hit.payload;
}

function setLruCache(key: string, payload: ProviderFetchResult): void {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) responseCache.delete(oldestKey);
  }
  responseCache.set(key, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    payload,
  });
}

async function readPersistentCache(key: string): Promise<ProviderFetchResult | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const res = await fetch(`${url}/get/${encodeURIComponent(`btl:md:${key}`)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: string | null };
    if (!json.result) return null;
    return JSON.parse(json.result) as ProviderFetchResult;
  } catch {
    return null;
  }
}

async function writePersistentCache(
  key: string,
  payload: ProviderFetchResult
): Promise<void> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return;
  try {
    await fetch(`${url}/set/${encodeURIComponent(`btl:md:${key}`)}?EX=900`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "text/plain",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(1500),
    });
  } catch {
    // Persistent cache is best-effort
  }
}

export async function GET(req: NextRequest) {
  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (isRateLimited(clientIp)) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before fetching more tickers." },
      { status: 429 }
    );
  }

  const search = req.nextUrl.searchParams;
  const parsed = MarketDataQuerySchema.safeParse({
    symbol: search.get("symbol") ?? "",
    exchange: search.get("exchange") ?? undefined,
    startDate: search.get("startDate") ?? undefined,
    endDate: search.get("endDate") ?? undefined,
    interval: search.get("interval") ?? "1d",
    marketType: search.get("marketType") ?? "equity",
    provider: search.get("provider") ?? "auto",
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid market data query parameters.",
      },
      { status: 400 }
    );
  }

  const query = parsed.data;
  const tdKey = process.env.TWELVEDATA_API_KEY;
  const avKey = process.env.ALPHAVANTAGE_API_KEY;

  if (query.provider === "twelvedata" && !tdKey) {
    return NextResponse.json(
      { error: "TWELVEDATA_API_KEY is not configured on the server." },
      { status: 400 }
    );
  }
  if (query.provider === "alphavantage" && !avKey) {
    return NextResponse.json(
      { error: "ALPHAVANTAGE_API_KEY is not configured on the server." },
      { status: 400 }
    );
  }

  const cacheKey = JSON.stringify(query);
  const localHit = getLruCache(cacheKey);
  if (localHit) {
    return NextResponse.json(
      { ...localHit, cached: true },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
        },
      }
    );
  }

  const redisHit = await readPersistentCache(cacheKey);
  if (redisHit) {
    setLruCache(cacheKey, redisHit);
    return NextResponse.json(
      { ...redisHit, cached: true },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
        },
      }
    );
  }

  try {
    const result = await fetchMarketDataWithFallback(query, {
      twelveDataKey: tdKey,
      alphaVantageKey: avKey,
    });

    setLruCache(cacheKey, result);
    void writePersistentCache(cacheKey, result);

    return NextResponse.json(
      { ...result, cached: false },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to retrieve historical market data from upstream provider.",
      },
      { status: 502 }
    );
  }
}
