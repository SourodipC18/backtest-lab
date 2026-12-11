import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { NextRequest } from "next/server";
import { GET as marketDataGet } from "@/app/api/market-data/route";
import { GET as marketSearchGet } from "@/app/api/market-data/search/route";
import {
  buildAdjustedCloseDatasetBars,
  resolveSymbolPlan,
} from "@/lib/data/marketProviders";
import { TooltipProvider } from "@/components/ui/tooltip";
import DatasetsPage from "@/app/datasets/page";

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

vi.mock("next/navigation", () => ({
  usePathname: () => "/datasets",
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("lightweight-charts", () => ({
  createChart: () => ({
    addCandlestickSeries: () => ({ setData: vi.fn() }),
    addHistogramSeries: () => ({ setData: vi.fn() }),
    addSeries: () => ({ setData: vi.fn(), priceScale: () => ({ applyOptions: vi.fn() }) }),
    timeScale: () => ({ fitContent: vi.fn() }),
    applyOptions: vi.fn(),
    resize: vi.fn(),
    remove: vi.fn(),
  }),
  CandlestickSeries: "CandlestickSeries",
  HistogramSeries: "HistogramSeries",
  ColorType: { Solid: "solid" },
}));

vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 240 }}>{children}</div>
    ),
  };
});

describe("Global Market Data Coverage (Phases A–D)", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("normalizes US share classes, global exchanges, crypto, forex, and indices", () => {
    const brk = resolveSymbolPlan("BRK.B", "equity");
    expect(brk.yahooSymbol).toBe("BRK-B");
    expect(brk.stooqSymbol).toBe("brk-b.us");
    expect(brk.currency).toBe("USD");

    const nse = resolveSymbolPlan("RELIANCE.NS", "equity");
    expect(nse.canonicalSymbol).toBe("RELIANCE.NS");
    expect(nse.yahooSymbol).toBe("RELIANCE.NS");
    expect(nse.stooqSymbol).toBeNull();
    expect(nse.currency).toBe("INR");
    expect(nse.preferNonStooq).toBe(true);

    const nseViaParam = resolveSymbolPlan("RELIANCE", "equity", "NS");
    expect(nseViaParam.yahooSymbol).toBe("RELIANCE.NS");
    expect(nseViaParam.currency).toBe("INR");

    const hk = resolveSymbolPlan("700", "equity", "HK");
    expect(hk.yahooSymbol).toBe("0700.HK");
    expect(hk.currency).toBe("HKD");

    const lse = resolveSymbolPlan("HSBA.L", "equity");
    expect(lse.yahooSymbol).toBe("HSBA.L");
    expect(lse.stooqSymbol).toBe("hsba.uk");
    expect(lse.currency).toBe("GBP");

    const btc = resolveSymbolPlan("BTC/USD", "crypto");
    expect(btc.yahooSymbol).toBe("BTC-USD");
    expect(btc.stooqSymbol).toBe("btc.v");

    const spx = resolveSymbolPlan("^GSPC", "index");
    expect(spx.yahooSymbol).toBe("^GSPC");
    expect(spx.stooqSymbol).toBe("^spx");

    const fx = resolveSymbolPlan("EUR/USD", "forex");
    expect(fx.yahooSymbol).toBe("EURUSD=X");
    expect(fx.stooqSymbol).toBe("eurusd");
  });

  it("falls back automatically from Stooq to Yahoo for US stocks and converts GBp pence to GBP for LSE", async () => {
    const mockYahooUs = {
      chart: {
        result: [
          {
            meta: { symbol: "BRK-B", currency: "USD", exchangeName: "NYQ" },
            timestamp: [1735776000, 1735862400],
            indicators: {
              quote: [
                {
                  open: [450, 452],
                  high: [455, 458],
                  low: [448, 451],
                  close: [453, 456],
                  volume: [2000000, 2100000],
                },
              ],
              adjclose: [{ adjclose: [453, 456] }],
            },
          },
        ],
      },
    };
    const mockYahooLse = {
      chart: {
        result: [
          {
            meta: { symbol: "HSBA.L", currency: "GBp", exchangeName: "LSE" },
            timestamp: [1735776000, 1735862400],
            indicators: {
              quote: [
                {
                  open: [780, 790],
                  high: [800, 810],
                  low: [770, 785],
                  close: [795, 805],
                  volume: [1200000, 1400000],
                },
              ],
              adjclose: [{ adjclose: [760, 770] }],
            },
          },
        ],
      },
    };

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("stooq.com")) {
        return new Response("No data", { status: 200 });
      }
      if (url.includes("finance.yahoo.com/v8/finance/chart/HSBA.L")) {
        return new Response(JSON.stringify(mockYahooLse), { status: 200 });
      }
      if (url.includes("finance.yahoo.com/v8/finance/chart/BRK-B")) {
        return new Response(JSON.stringify(mockYahooUs), { status: 200 });
      }
      return new Response("Not found", { status: 404 });
    }) as unknown as typeof fetch;

    const usReq = new NextRequest(
      "http://localhost/api/market-data?symbol=BRK.B&marketType=equity&provider=auto"
    );
    const usRes = await marketDataGet(usReq);
    expect(usRes.status).toBe(200);
    const usJson = (await usRes.json()) as {
      providerUsed: string;
      fallbackUsed: boolean;
      metadata: { currency: string };
    };
    expect(usJson.providerUsed).toBe("yahoo");
    expect(usJson.fallbackUsed).toBe(true);
    expect(usJson.metadata.currency).toBe("USD");

    const lseReq = new NextRequest(
      "http://localhost/api/market-data?symbol=HSBA.L&marketType=equity&provider=auto"
    );
    const lseRes = await marketDataGet(lseReq);
    expect(lseRes.status).toBe(200);
    const lseJson = (await lseRes.json()) as {
      providerUsed: string;
      metadata: { currency: string; adjustmentMethod: string };
      bars: Array<{ close: number; adjustedClose?: number }>;
      validationReport: { warnings: string[] };
    };
    expect(lseJson.providerUsed).toBe("yahoo");
    expect(lseJson.metadata.currency).toBe("GBP");
    expect(lseJson.metadata.adjustmentMethod).toBe("total-return-adjusted");
    expect(lseJson.bars[0]?.close).toBeCloseTo(7.95, 4);
    expect(lseJson.bars[0]?.adjustedClose).toBeCloseTo(7.6, 4);
    expect(lseJson.validationReport.warnings.some((w) => w.includes("GBp"))).toBe(true);
  });

  it("supports NSE stocks via Yahoo auto-routing and preserves INR currency", async () => {
    const mockYahooIndia = {
      chart: {
        result: [
          {
            meta: { symbol: "TCS.NS", currency: "INR", exchangeName: "NSI" },
            timestamp: [1735776000, 1735862400],
            indicators: {
              quote: [
                {
                  open: [4000, 4050],
                  high: [4080, 4120],
                  low: [3980, 4030],
                  close: [4055, 4100],
                  volume: [900000, 950000],
                },
              ],
              adjclose: [{ adjclose: [4010, 4055] }],
            },
          },
        ],
      },
    };

    const fetchSpy = vi.fn(async (_input: RequestInfo | URL) => {
      void _input;
      return new Response(JSON.stringify(mockYahooIndia), { status: 200 });
    });
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const req = new NextRequest(
      "http://localhost/api/market-data?symbol=TCS&exchange=NS&marketType=equity"
    );
    const res = await marketDataGet(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      providerUsed: string;
      metadata: { symbol: string; currency: string };
    };
    expect(json.providerUsed).toBe("yahoo");
    expect(json.metadata.symbol).toBe("TCS.NS");
    expect(json.metadata.currency).toBe("INR");
    // Stooq should not have been called for .NS
    expect(
      fetchSpy.mock.calls.every((call) => !String(call[0]).includes("stooq.com"))
    ).toBe(true);
  });

  it("returns search results from /api/market-data/search including fallback catalog", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;

    const req = new NextRequest("http://localhost/api/market-data/search?q=RELIANCE");
    const res = await marketSearchGet(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      results: Array<{ symbol: string; currency: string }>;
    };
    expect(body.results.some((r) => r.symbol === "RELIANCE.NS")).toBe(true);
    expect(body.results.find((r) => r.symbol === "RELIANCE.NS")?.currency).toBe("INR");
  });

  it("rescales OHLC bars proportionally for total-return adjusted copies without breaking OHLC bounds", () => {
    const { bars, convertedCount } = buildAdjustedCloseDatasetBars([
      {
        timestamp: 1,
        date: "2025-01-02",
        open: 100,
        high: 105,
        low: 98,
        close: 102,
        volume: 1000,
        adjustedClose: 51,
      },
    ]);
    expect(convertedCount).toBe(1);
    expect(bars[0]!.close).toBe(51);
    expect(bars[0]!.open).toBe(50);
    expect(bars[0]!.high).toBeGreaterThanOrEqual(Math.max(bars[0]!.open, bars[0]!.close));
    expect(bars[0]!.low).toBeLessThanOrEqual(Math.min(bars[0]!.open, bars[0]!.close));
  });

  it("renders Exchange & Market Type selectors on DatasetsPage and submits selected params", async () => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/market-data?")) {
        return new Response(
          JSON.stringify({
            providerUsed: "yahoo",
            delayedNotice: "End-of-day historical daily bars.",
            metadata: {
              id: "api_infy_ns_1234",
              name: "INFY.NS (NSI EOD)",
              symbol: "INFY.NS",
              currency: "INR",
              marketType: "equity",
              frequency: "1d",
              source: "api-fetch",
              isSynthetic: false,
              adjustmentMethod: "total-return-adjusted",
              contentHash: "abc12345",
              rowCount: 2,
              startDate: "2025-01-02",
              endDate: "2025-01-03",
              createdAt: "2025-01-03T00:00:00.000Z",
              updatedAt: "2025-01-03T00:00:00.000Z",
            },
            bars: [
              {
                timestamp: 1735776000000,
                date: "2025-01-02",
                open: 1800,
                high: 1850,
                low: 1790,
                close: 1840,
                volume: 500000,
                adjustedClose: 1820,
              },
              {
                timestamp: 1735862400000,
                date: "2025-01-03",
                open: 1840,
                high: 1870,
                low: 1830,
                close: 1860,
                volume: 550000,
                adjustedClose: 1840,
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ results: [] }), { status: 200 });
    }) as unknown as typeof fetch;

    render(
      <TooltipProvider>
        <DatasetsPage />
      </TooltipProvider>
    );

    const tickerInput = screen.getByLabelText("Stock ticker symbol");
    fireEvent.change(tickerInput, { target: { value: "INFY" } });
    fireEvent.change(screen.getByLabelText("Exchange suffix"), {
      target: { value: "NS" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Fetch EOD Stock/i }));

    await waitFor(() => {
      expect(screen.getByText(/Loaded INFY\.NS/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Total-Return Copy/i })).toBeInTheDocument();
  });
});
