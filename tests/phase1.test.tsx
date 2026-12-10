import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  computeDatasetStatistics,
  detectColumnMapping,
  parseDateToUtcBarDate,
  validateAndNormalizeOHLCV,
} from "@/lib/validation/ohlcvValidator";
import { getSyntheticPresetDatasets } from "@/lib/data/sampleDatasets";
import {
  buildValidatedDataset,
  sanitizeCsvCell,
  serializeBarsToCsv,
} from "@/lib/data/importers";
import { TooltipProvider } from "@/components/ui/tooltip";
import DatasetsPage from "@/app/datasets/page";

vi.mock("next/navigation", () => ({
  usePathname: () => "/datasets",
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("lightweight-charts", () => ({
  ColorType: { Solid: "solid" },
  CandlestickSeries: "Candlestick",
  HistogramSeries: "Histogram",
  createChart: () => ({
    addSeries: () => ({
      setData: vi.fn(),
      priceScale: () => ({ applyOptions: vi.fn() }),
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

describe("Phase 1 — Synthetic Sample Datasets", () => {
  it("provides 8 deterministic synthetic market-regime presets passing all OHLCV invariants", () => {
    const presetsA = getSyntheticPresetDatasets();
    const presetsB = getSyntheticPresetDatasets();
    expect(presetsA).toHaveLength(8);

    presetsA.forEach((ds, idx) => {
      expect(ds.metadata.isSynthetic).toBe(true);
      expect(ds.metadata.source).toBe("synthetic-preset");
      expect(ds.bars.length).toBeGreaterThan(900);
      expect(ds.validationReport?.rejectedRows).toBe(0);
      expect(ds.metadata.contentHash).toBe(presetsB[idx]?.metadata.contentHash);

      for (let i = 0; i < ds.bars.length; i += 1) {
        const b = ds.bars[i]!;
        expect(b.open).toBeGreaterThan(0);
        expect(b.high).toBeGreaterThanOrEqual(Math.max(b.open, b.close));
        expect(b.low).toBeLessThanOrEqual(Math.min(b.open, b.close));
        expect(b.volume).toBeGreaterThanOrEqual(0);
        if (i > 0) {
          expect(b.timestamp).toBeGreaterThan(ds.bars[i - 1]!.timestamp);
        }
      }
    });
  });
});

describe("Phase 1 — OHLCV Validation, Mapping & Statistics", () => {
  it("auto-detects common CSV/JSON column aliases", () => {
    const mapping = detectColumnMapping([
      "Timestamp",
      "Open",
      "High",
      "Low",
      "Close",
      "Adj Close",
      "Vol",
    ]);
    expect(mapping).toEqual({
      date: "Timestamp",
      open: "Open",
      high: "High",
      low: "Low",
      close: "Close",
      adjustedClose: "Adj Close",
      volume: "Vol",
    });
  });

  it("parses ISO, US slash, and Unix epoch dates accurately", () => {
    expect(parseDateToUtcBarDate("2025-02-14")?.date).toBe("2025-02-14");
    expect(parseDateToUtcBarDate("02/14/2025")?.date).toBe("2025-02-14");
    expect(parseDateToUtcBarDate(1739491200)?.date).toBe("2025-02-14");
    expect(parseDateToUtcBarDate("not-a-date")).toBeNull();
  });

  it("rejects invalid OHLC bounds, duplicate timestamps, and missing prices while sorting out-of-order rows", () => {
    const rows = [
      { Date: "2025-01-03", Open: 102, High: 105, Low: 101, Close: 104, Volume: 1000 },
      // Out of order valid row
      { Date: "2025-01-02", Open: 100, High: 103, Low: 99, Close: 102, Volume: 900 },
      // Duplicate date (rejected)
      { Date: "2025-01-02", Open: 100, High: 103, Low: 99, Close: 102, Volume: 900 },
      // High < Close (rejected)
      { Date: "2025-01-04", Open: 104, High: 104, Low: 100, Close: 106, Volume: 500 },
      // Non-positive price (rejected)
      { Date: "2025-01-05", Open: -5, High: 10, Low: -6, Close: 8, Volume: 500 },
      // Missing close (rejected)
      { Date: "2025-01-06", Open: 105, High: 108, Low: 104, Close: "", Volume: 500 },
    ];

    const { bars, report } = validateAndNormalizeOHLCV(rows, {
      date: "Date",
      open: "Open",
      high: "High",
      low: "Low",
      close: "Close",
      volume: "Volume",
    });

    expect(bars).toHaveLength(2);
    expect(bars[0]?.date).toBe("2025-01-02");
    expect(bars[1]?.date).toBe("2025-01-03");
    expect(report.acceptedRows).toBe(2);
    expect(report.rejectedRows).toBe(4);
    expect(report.duplicateTimestamps).toEqual(["2025-01-02"]);
    expect(report.nonChronologicalCount).toBe(1);
    expect(report.warnings.length).toBeGreaterThanOrEqual(2);
    expect(report.correctiveActions.length).toBeGreaterThanOrEqual(2);
  });

  it("computes dataset statistics and detects multi-day gaps without filling bars", () => {
    const dataset = buildValidatedDataset({
      name: "Test Equity",
      symbol: "TST",
      currency: "USD",
      marketType: "equity",
      adjustmentMethod: "split-adjusted",
      source: "csv-upload",
      rows: [
        { Date: "2025-01-02", Open: 100, High: 102, Low: 99, Close: 100, Volume: 100 },
        { Date: "2025-01-03", Open: 100, High: 112, Low: 99, Close: 110, Volume: 200 },
        // 7-day gap
        { Date: "2025-01-10", Open: 110, High: 111, Low: 98, Close: 99, Volume: 150 },
      ],
      mapping: {
        date: "Date",
        open: "Open",
        high: "High",
        low: "Low",
        close: "Close",
        volume: "Volume",
      },
    });

    const stats = computeDatasetStatistics(dataset.bars, 252, false);
    expect(stats.observations).toBe(3);
    expect(stats.minPrice).toBe(98);
    expect(stats.maxPrice).toBe(112);
    expect(stats.totalVolume).toBe(450);
    // Day 1->2: +10% (+0.10), Day 2->3: -10% (-0.10), mean = 0
    expect(stats.avgDailyReturn).toBeCloseTo(0, 6);
    expect(stats.annualizedVolatility).not.toBeNull();
    expect(stats.gaps).toHaveLength(1);
    expect(stats.gaps[0]?.calendarDays).toBe(7);
  });

  it("protects CSV exports against spreadsheet formula injection", () => {
    expect(sanitizeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(sanitizeCsvCell("+1+1")).toBe("'+1+1");
    expect(sanitizeCsvCell("2025-01-02")).toBe("2025-01-02");

    const csv = serializeBarsToCsv([
      {
        timestamp: Date.UTC(2025, 0, 2),
        date: "2025-01-02",
        open: 100,
        high: 105,
        low: 99,
        close: 104,
        volume: 1200,
      },
    ]);
    expect(csv).toContain("date,open,high,low,close,volume,adjusted_close");
    expect(csv).toContain("2025-01-02,100,105,99,104,1200,");
  });
});

describe("Phase 1 — Market Data Explorer UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders synthetic preset library, statistics, gap report, and toggles importer", async () => {
    render(
      <TooltipProvider>
        <DatasetsPage />
      </TooltipProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Dataset Library (8)")).toBeInTheDocument();
    });

    expect(screen.getByText("Market Data Explorer")).toBeInTheDocument();
    expect(screen.getAllByText("SYN-SPY").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Synthetic Regime Dataset")).toBeInTheDocument();
    expect(screen.getByText("OHLCV Price & Volume Chart")).toBeInTheDocument();
    expect(screen.getByText("OHLCV Bar Ledger")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Import CSV \/ JSON/i }));
    expect(screen.getByText("Import CSV or JSON Market Data")).toBeInTheDocument();
  });
});
