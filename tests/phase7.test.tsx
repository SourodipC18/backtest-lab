import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { NextRequest } from "next/server";
import { GET as marketDataGet } from "@/app/api/market-data/route";
import {
  serializeDailyReturnsToCsv,
  serializeEquityHistoryToCsv,
  serializeMonteCarloSummaryToCsv,
  serializeMonthlyReturnsToCsv,
} from "@/lib/data/exporters";
import { getSyntheticPresetDatasets } from "@/lib/data/sampleDatasets";
import { runBacktest } from "@/lib/quant/engine";
import { computePerformanceAnalytics } from "@/lib/quant/metrics";
import { runMonteCarloSimulation } from "@/lib/quant/monteCarlo";
import { compileStrategy } from "@/lib/quant/ruleCompiler";
import { getStarterStrategyTemplates } from "@/lib/quant/strategyTemplates";
import { useBacktestStore } from "@/stores/backtestStore";
import { TooltipProvider } from "@/components/ui/tooltip";
import ReportsPage from "@/app/reports/page";

vi.mock("next/navigation", () => ({
  usePathname: () => "/reports",
  useRouter: () => ({ push: vi.fn() }),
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

describe("Phase 7 — /api/market-data Route & Exporters", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("validates query parameters and rejects unconfigured keyed providers cleanly", async () => {
    const badReq = new NextRequest("http://localhost/api/market-data?symbol=INVALID!");
    const badRes = await marketDataGet(badReq);
    expect(badRes.status).toBe(400);

    const noKeyReq = new NextRequest(
      "http://localhost/api/market-data?symbol=AAPL&provider=twelvedata"
    );
    const noKeyRes = await marketDataGet(noKeyReq);
    expect(noKeyRes.status).toBe(400);
    const body = (await noKeyRes.json()) as { error: string };
    expect(body.error).toContain("TWELVEDATA_API_KEY");
  });

  it("normalizes Stooq historical CSV responses and labels EOD delayed notice", async () => {
    const sampleCsv = [
      "Date,Open,High,Low,Close,Volume",
      "2025-01-02,100,104,99,103,100000",
      "2025-01-03,103,106,102,105,120000",
    ].join("\n");

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(sampleCsv, { status: 200 })
    ) as unknown as typeof fetch;

    const req = new NextRequest(
      "http://localhost/api/market-data?symbol=TST&provider=stooq"
    );
    const res = await marketDataGet(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      providerUsed: string;
      delayedNotice: string;
      bars: unknown[];
    };
    expect(json.providerUsed).toBe("stooq");
    expect(json.delayedNotice).toContain("End-of-day");
    expect(json.bars).toHaveLength(2);
  });

  it("serializes equity, daily returns, monthly returns, and Monte Carlo CSVs accurately", () => {
    const bars = getSyntheticPresetDatasets()[0]!.bars.slice(0, 120);
    const tpl = getStarterStrategyTemplates()[0]!;
    const bt = runBacktest(bars, compileStrategy(tpl, bars).evaluator, tpl.backtestConfig);
    const analytics = computePerformanceAnalytics(bt);
    const mc = runMonteCarloSimulation(bt, {
      method: "trade-bootstrap",
      numPaths: 100,
      seed: 42,
      blockLength: 5,
      initialCapital: 10_000,
      confidenceLevel: 0.95,
      capitalLossThresholdPct: 0.2,
    });

    const eqCsv = serializeEquityHistoryToCsv(bt);
    expect(eqCsv.split("\n")).toHaveLength(bars.length + 1);
    expect(eqCsv).toContain("date,close_price,cash,invested_capital");

    const retCsv = serializeDailyReturnsToCsv(bt);
    expect(retCsv.split("\n")).toHaveLength(bars.length);

    const monCsv = serializeMonthlyReturnsToCsv(analytics.monthlyReturns);
    expect(monCsv).toContain("year,jan,feb");

    const mcCsv = serializeMonteCarloSummaryToCsv(mc);
    expect(mcCsv).toContain("method,trade-bootstrap");
    expect(mcCsv).toContain("num_paths,100");
  });
});

describe("Phase 7 — Institutional Reports & Tear Sheet UI", () => {
  beforeEach(() => {
    useBacktestStore.setState({
      latestResult: null,
      latestAnalytics: null,
      latestMeta: null,
      selectedTradeId: null,
    });
  });

  it("renders 2-page PDF tear sheet and export buttons after running backtest", async () => {
    render(
      <TooltipProvider>
        <ReportsPage />
      </TooltipProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("No Backtest Loaded for Reporting")).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Run Active Strategy Now/i })
    );

    expect(
      screen.getByText(/Quantitative Performance Tear Sheet \(Page 1 of 2\)/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Risk & Methodology Disclosure \(Page 2 of 2\)/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Export PDF Tear Sheet/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Hypothetical Performance Disclaimer/i)).toBeInTheDocument();
  });
});
