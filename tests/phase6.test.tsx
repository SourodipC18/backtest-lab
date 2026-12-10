import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { getSyntheticPresetDatasets } from "@/lib/data/sampleDatasets";
import { buildAlignedComparisonData, checkExperimentCompatibility } from "@/lib/quant/comparison";
import { runBacktest } from "@/lib/quant/engine";
import { computePerformanceAnalytics } from "@/lib/quant/metrics";
import { runMultiAssetPortfolio } from "@/lib/quant/portfolioMultiAsset";
import { compileStrategy } from "@/lib/quant/ruleCompiler";
import { getStarterStrategyTemplates } from "@/lib/quant/strategyTemplates";
import { useBacktestStore } from "@/stores/backtestStore";
import { useExperimentStore } from "@/stores/experimentStore";
import { TooltipProvider } from "@/components/ui/tooltip";
import ExperimentsPage from "@/app/experiments/page";
import ComparisonPage from "@/app/comparison/page";
import type { ExperimentRecord } from "@/types/experiment";

vi.mock("next/navigation", () => ({
  usePathname: () => "/experiments",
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

describe("Phase 6 — Comparison, Compatibility, Reproducibility & Multi-Asset Module", () => {
  const presets = getSyntheticPresetDatasets();
  const spy = presets.find((d) => d.metadata.id === "syn-spy")!;
  const btc = presets.find((d) => d.metadata.id === "syn-btc")!;
  const templates = getStarterStrategyTemplates();

  function buildExp(id: string, name: string, ds = spy, tplIdx = 0): ExperimentRecord {
    const tpl = templates[tplIdx]!;
    const bars = ds.bars.slice(0, 300);
    const bt = runBacktest(bars, compileStrategy(tpl, bars).evaluator, tpl.backtestConfig);
    return {
      id,
      name,
      createdAt: "2026-01-01T00:00:00.000Z",
      datasetId: ds.metadata.id,
      datasetSymbol: ds.metadata.symbol,
      datasetName: ds.metadata.name,
      datasetHash: ds.metadata.contentHash,
      currency: ds.metadata.currency,
      frequency: ds.metadata.frequency,
      isSynthetic: ds.metadata.isSynthetic,
      startDate: bars[0]!.date,
      endDate: bars[bars.length - 1]!.date,
      strategyId: tpl.id,
      strategyName: tpl.metadata.name,
      strategySnapshot: tpl,
      engineVersion: bt.engineVersion,
      analytics: computePerformanceAnalytics(bt),
      result: bt,
      notes: "",
      tags: [],
    };
  }

  it("aligns overlapping periods and warns on mismatched datasets/currencies", () => {
    const exp1 = buildExp("e1", "SMA on SPY", spy, 0);
    const exp2 = buildExp("e2", "RSI on SPY", spy, 2);
    const expBtcEur = {
      ...buildExp("e3", "SMA on BTC", btc, 0),
      currency: "EUR",
    };

    const compatSame = checkExperimentCompatibility([exp1, exp2]);
    expect(compatSame.compatible).toBe(true);
    expect(compatSame.warnings).toHaveLength(0);

    const compatDiff = checkExperimentCompatibility([exp1, expBtcEur]);
    expect(compatDiff.compatible).toBe(false);
    expect(compatDiff.warnings.length).toBeGreaterThanOrEqual(2);

    const aligned = buildAlignedComparisonData([exp1, exp2]);
    expect(aligned.normalizedCurves[0]?.e1).toBe(100);
    expect(aligned.normalizedCurves[0]?.e2).toBe(100);
    expect(aligned.correlationMatrix).toHaveLength(2);
    expect(aligned.correlationMatrix[0]?.values[0]).toBe(1);
  });

  it("computes multi-asset equal-weight, inverse-volatility, rebalancing, and risk contributions", () => {
    const eqRes = runMultiAssetPortfolio({
      assets: [
        { symbol: "SYN-SPY", bars: spy.bars.slice(0, 250) },
        { symbol: "SYN-DEF", bars: presets[3]!.bars.slice(0, 250) },
      ],
      initialCapital: 10_000,
      rebalance: "monthly",
      weightingScheme: "equal",
    });

    expect(eqRes.weightsUsed).toEqual([0.5, 0.5]);
    expect(eqRes.portfolioEquity.length).toBeGreaterThan(100);
    expect(eqRes.correlationMatrix[0]?.[0]).toBe(1);

    const rpRes = runMultiAssetPortfolio({
      assets: [
        { symbol: "SYN-SPY", bars: spy.bars.slice(0, 250) },
        { symbol: "SYN-TECH", bars: presets[1]!.bars.slice(0, 250) },
      ],
      initialCapital: 10_000,
      rebalance: "quarterly",
      weightingScheme: "inverse-volatility",
    });
    // Lower-volatility SPY receives higher weight than higher-volatility TECH
    expect(rpRes.weightsUsed[0]!).toBeGreaterThan(rpRes.weightsUsed[1]!);
    const sumRisk = rpRes.riskContributionPct.reduce((a, b) => a + b, 0);
    expect(sumRisk).toBeCloseTo(1, 5);
  });
});

describe("Phase 6 — Experiments & Comparison UI", () => {
  beforeEach(() => {
    useBacktestStore.setState({
      latestResult: null,
      latestAnalytics: null,
      latestMeta: null,
      selectedTradeId: null,
    });
    useExperimentStore.setState({
      experiments: [],
      selectedForComparisonIds: [],
      initialized: true,
      error: null,
    });
  });

  it("saves an experiment from ExperimentsPage and displays it in ComparisonPage", async () => {
    render(
      <TooltipProvider>
        <ExperimentsPage />
      </TooltipProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("No Saved Experiments Yet")).toBeInTheDocument();
    });
    const runSaveBtns = screen.getAllByRole("button", {
      name: /Run & Save Active Strategy/i,
    });
    fireEvent.click(runSaveBtns[0]!);

    await waitFor(() => {
      expect(screen.getByText("Saved Experiments (1)")).toBeInTheDocument();
    });

    render(
      <TooltipProvider>
        <ComparisonPage />
      </TooltipProvider>
    );

    expect(
      screen.getByText(/Select Experiments to Compare \(1 selected\)/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText("Normalized Equity Curves (Base = 100)")
    ).toBeInTheDocument();
  });
});
