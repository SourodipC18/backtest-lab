import { NextRequest, NextResponse } from "next/server";
import {
  fetchFromAlphaVantage,
  fetchFromStooq,
  fetchFromTwelveData,
  MarketDataQuerySchema,
  type ProviderFetchResult,
} from "@/lib/data/marketProviders";

const CACHE_TTL_MS = 15 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 30;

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
  const cacheKey = JSON.stringify(query);
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(
      { ...cached.payload, cached: true },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=900, stale-while-revalidate=300",
        },
      }
    );
  }

  const tdKey = process.env.TWELVEDATA_API_KEY;
  const avKey = process.env.ALPHAVANTAGE_API_KEY;

  try {
    let result: ProviderFetchResult;

    if (query.provider === "twelvedata") {
      if (!tdKey) {
        return NextResponse.json(
          { error: "TWELVEDATA_API_KEY is not configured on the server." },
          { status: 400 }
        );
      }
      result = await fetchFromTwelveData(query, tdKey);
    } else if (query.provider === "alphavantage") {
      if (!avKey) {
        return NextResponse.json(
          { error: "ALPHAVANTAGE_API_KEY is not configured on the server." },
          { status: 400 }
        );
      }
      result = await fetchFromAlphaVantage(query, avKey);
    } else if (query.provider === "stooq") {
      result = await fetchFromStooq(query);
    } else {
      // Auto selection: prefer configured official keys if available, otherwise zero-key Stooq EOD
      if (tdKey) {
        result = await fetchFromTwelveData(query, tdKey);
      } else if (avKey) {
        result = await fetchFromAlphaVantage(query, avKey);
      } else {
        result = await fetchFromStooq(query);
      }
    }

    responseCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      payload: result,
    });

    return NextResponse.json(
      { ...result, cached: false },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=900, stale-while-revalidate=300",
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
