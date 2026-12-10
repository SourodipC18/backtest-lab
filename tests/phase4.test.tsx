import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { BacktestConfig, BacktestResult, EquityPoint, TradeRecord } from "@/types/quant";
import {
  computeMonthlyReturnsMatrix,
  computePerformanceAnalytics,
} from "@/lib/quant/metrics";
import { analyzeDrawdowns, historicalVarCvar } from "@/lib/quant/risk";
import { correlation, covariance, excessKurtosis, mean, sampleStdDev, skewness } from "@/lib/quant/statistics";
import { serializeTradesToCsv } from "@/components/analytics/TradeLedgerTable";
import { useBacktestStore } from "@/stores/backtestStore";
import { TooltipProvider } from "@/components/ui/tooltip";
import AnalyticsPage from "@/app/analytics/page";
import RiskPage from "@/app/risk/page";

vi.mock("next/navigation", () => ({
  usePathname: () => "/analytics",
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("lightweight-charts", () => ({
  ColorType: { Solid: "solid" },
  PriceScaleMode: { Normal: 0, Logarithmic: 1 },
  LineSeries: "Line",
  createSeriesMarkers: vi.fn(),
  createChart: () => ({
    addSeries: () => ({
      setData: vi.fn(),
    }),
    timeScale: () => ({ fitContent: vi.fn() }),
    applyOptions: vi.fn(),
    remove: vi.fn(),
  }),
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

class ResizeObserverMock {
  observe() {}
  disconnect() {}
  unobserve() {}
}
globalThis.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

function makeMockResult(
  equities: Array<{ date: string; eq: number; bench: number; qty?: number }>,
  trades: TradeRecord[],
  overrides?: Partial<BacktestConfig>
): BacktestResult {
  const config: BacktestConfig = {
    initialCapital: equities[0]!.eq,
    executionTiming: "next-open",
    positionSizing: { mode: "full-equity", value: 1, allowFractional: true },
    transactionCosts: {
      commissionMode: "none",
      commissionValue: 0,
      minCommission: 0,
      slippageBps: 0,
    },
    riskControls: {
      stopLossPct: null,
      takeProfitPct: null,
      trailingStopPct: null,
      maxPositionSizePct: null,
      maxPortfolioExposurePct: null,
      maxHoldingBars: null,
      maxPortfolioDrawdownHaltPct: null,
      conservativeSameBarPolicy: "stop-first",
    },
    closeOpenPositionAtEnd: true,
    annualizationFactor: 252,
    riskFreeRate: 0,
    benchmark: "buy-and-hold",
    ...overrides,
  };

  let peak = -Infinity;
  const equityCurve: EquityPoint[] = equities.map((row, idx) => {
    if (row.eq > peak) peak = row.eq;
    return {
      barIndex: idx,
      date: row.date,
      timestamp: Date.parse(`${row.date}T00:00:00.000Z`),
      cash: row.qty ? 0 : row.eq,
      investedCapital: row.qty ? row.eq : 0,
      positionQty: row.qty ?? 0,
      avgEntryPrice: 100,
      closePrice: 100,
      realizedPnl: 0,
      unrealizedPnl: 0,
      totalTransactionCosts: 0,
      equity: row.eq,
      netExposure: row.qty ? 1 : 0,
      grossExposure: row.qty ? 1 : 0,
      drawdown: peak > 0 ? row.eq / peak - 1 : 0,
      benchmarkEquity: row.bench,
    };
  });

  return {
    engineVersion: "0.2.0",
    config,
    equityCurve,
    benchmarkCurve: [],
    trades,
    warnings: [],
    haltTriggeredAtBar: null,
    summary: {
      initialCapital: config.initialCapital,
      finalEquity: equities[equities.length - 1]!.eq,
      totalReturn: equities[equities.length - 1]!.eq / config.initialCapital - 1,
      benchmarkFinalEquity: equities[equities.length - 1]!.bench,
      benchmarkTotalReturn:
        equities[equities.length - 1]!.bench / config.initialCapital - 1,
      excessReturn: 0,
      maxDrawdown: 0,
      totalTrades: trades.length,
      winningTrades: trades.filter((t) => t.netPnl > 0).length,
      losingTrades: trades.filter((t) => t.netPnl < 0).length,
      breakevenTrades: trades.filter((t) => t.netPnl === 0).length,
      winRate: null,
      totalCommission: 0,
      totalSlippageCost: 0,
      totalTransactionCosts: 0,
      barsEvaluated: equities.length,
    },
  };
}

describe("Phase 4 — Financial Reference Formulas & Statistics", () => {
  it("computes descriptive statistics and risk moments accurately", () => {
    const xs = [0.02, -0.01, 0.03, -0.02, 0.01];
    const ys = [0.01, -0.005, 0.015, -0.01, 0.005];
    expect(mean(xs)).toBeCloseTo(0.006, 8);
    expect(sampleStdDev(xs)).toBeCloseTo(0.02073644135, 8);
    expect(covariance(xs, ys)).toBeCloseTo(0.000215, 8);
    expect(correlation(xs, ys)).toBeCloseTo(1, 8);
    expect(skewness(xs)).not.toBeNull();
    expect(excessKurtosis(xs)).not.toBeNull();

    const varRes = historicalVarCvar([-0.05, -0.03, -0.01, 0.01, 0.02, 0.04], 0.8);
    expect(varRes.varReturn).toBeLessThan(0);
    expect(varRes.cvarReturn).toBeLessThanOrEqual(varRes.varReturn!);
  });

  it("compounds monthly and annual returns accurately and marks missing months as null", () => {
    const res = makeMockResult(
      [
        { date: "2025-01-01", eq: 100, bench: 100 },
        { date: "2025-01-15", eq: 110, bench: 105 }, // +10% in Jan
        { date: "2025-01-31", eq: 121, bench: 110 }, // +10% -> Jan = +21%
        { date: "2025-03-10", eq: 108.9, bench: 100 }, // -10% in Mar (Feb missing -> null)
      ],
      []
    );

    const matrix = computeMonthlyReturnsMatrix(res.equityCurve);
    expect(matrix).toHaveLength(1);
    const row = matrix[0]!;
    expect(row.year).toBe(2025);
    expect(row.months[0]).toBeCloseTo(0.21, 8); // Jan
    expect(row.months[1]).toBeNull(); // Feb missing
    expect(row.months[2]).toBeCloseTo(-0.1, 8); // Mar
    // Annual compounded = 1.21 * 0.9 - 1 = 1.089 - 1 = 0.089
    expect(row.annualReturn).toBeCloseTo(0.089, 8);
  });

  it("handles recovered and unrecovered drawdowns and undefined ratios cleanly as null", () => {
    const res = makeMockResult(
      [
        { date: "2025-01-01", eq: 100, bench: 100 },
        { date: "2025-01-02", eq: 120, bench: 100 },
        { date: "2025-01-03", eq: 90, bench: 100 }, // -25% DD from 120
        { date: "2025-01-04", eq: 108, bench: 100 }, // still underwater
      ],
      []
    );
    const dd = analyzeDrawdowns(res.equityCurve);
    expect(dd.maxDrawdown).toBeCloseTo(-0.25, 8);
    expect(dd.maxDrawdownStartDate).toBe("2025-01-02");
    expect(dd.maxDrawdownTroughDate).toBe("2025-01-03");
    expect(dd.maxDrawdownRecoveryDate).toBeNull();
    expect(dd.isRecovered).toBe(false);

    // Zero volatility -> Sharpe, Sortino, Beta, Profit Factor must be null (never NaN/Infinity)
    const flatRes = makeMockResult(
      [
        { date: "2025-01-01", eq: 100, bench: 100 },
        { date: "2025-01-02", eq: 100, bench: 100 },
        { date: "2025-01-03", eq: 100, bench: 100 },
      ],
      []
    );
    const flatAnalytics = computePerformanceAnalytics(flatRes);
    expect(flatAnalytics.sharpeRatio).toBeNull();
    expect(flatAnalytics.sortinoRatio).toBeNull();
    expect(flatAnalytics.calmarRatio).toBeNull();
    expect(flatAnalytics.beta).toBeNull();
    expect(flatAnalytics.profitFactor).toBeNull();
  });

  it("computes trade Profit Factor, Expectancy, Payoff Ratio, Streaks, and formula-safe CSV", () => {
    const trades: TradeRecord[] = [
      {
        id: 1,
        entryBarIndex: 0,
        exitBarIndex: 1,
        entryDate: "2025-01-02",
        exitDate: "2025-01-03",
        entryPrice: 100,
        exitPrice: 120,
        quantity: 10,
        grossPnl: 200,
        entryCommission: 0,
        exitCommission: 0,
        totalCommission: 0,
        slippageCost: 0,
        netPnl: 200,
        returnPct: 0.2,
        holdingBars: 1,
        entryReason: "=HYPERLINK()",
        exitReason: "TP",
        isOpen: false,
      },
      {
        id: 2,
        entryBarIndex: 2,
        exitBarIndex: 3,
        entryDate: "2025-01-06",
        exitDate: "2025-01-07",
        entryPrice: 100,
        exitPrice: 90,
        quantity: 10,
        grossPnl: -100,
        entryCommission: 0,
        exitCommission: 0,
        totalCommission: 0,
        slippageCost: 0,
        netPnl: -100,
        returnPct: -0.1,
        holdingBars: 1,
        entryReason: "Signal",
        exitReason: "SL",
        isOpen: false,
      },
    ];

    const res = makeMockResult(
      [
        { date: "2025-01-02", eq: 1000, bench: 1000, qty: 10 },
        { date: "2025-01-03", eq: 1200, bench: 1050, qty: 0 },
        { date: "2025-01-06", eq: 1200, bench: 1060, qty: 10 },
        { date: "2025-01-07", eq: 1100, bench: 1040, qty: 0 },
      ],
      trades
    );

    const analytics = computePerformanceAnalytics(res);
    expect(analytics.profitFactor).toBeCloseTo(2, 8);
    expect(analytics.payoffRatio).toBeCloseTo(2, 8);
    expect(analytics.winRate).toBeCloseTo(0.5, 8);
    expect(analytics.expectancy).toBeCloseTo(50, 8); // 0.5 * 200 - 0.5 * 100 = 50
    expect(analytics.marketExposure).toBeCloseTo(0.5, 8);

    const csv = serializeTradesToCsv(trades);
    expect(csv).toContain("'=HYPERLINK()");
  });
});

describe("Phase 4 — Analytics & Risk UI Integration", () => {
  beforeEach(() => {
    useBacktestStore.setState({
      latestResult: null,
      latestAnalytics: null,
      latestMeta: null,
      selectedTradeId: null,
    });
  });

  it("runs active strategy from AnalyticsPage and displays RiskPage metrics", async () => {
    render(
      <TooltipProvider>
        <AnalyticsPage />
      </TooltipProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("No Backtest Run Loaded")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Run Active Strategy Now/i }));

    expect(screen.getByText("Equity Curve & Trade Markers")).toBeInTheDocument();
    expect(screen.getByText("Compounded Monthly Returns Heatmap")).toBeInTheDocument();
    expect(screen.getByText("Synchronized Trade Ledger")).toBeInTheDocument();

    render(
      <TooltipProvider>
        <RiskPage />
      </TooltipProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Underwater Drawdown Curve")).toBeInTheDocument();
    });
    expect(screen.getByText(/Daily VaR \/ CVaR \(95%\)/i)).toBeInTheDocument();
  });
});
