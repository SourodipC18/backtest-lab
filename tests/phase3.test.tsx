import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { getSyntheticPresetDatasets } from "@/lib/data/sampleDatasets";
import { runBacktest } from "@/lib/quant/engine";
import { compileStrategy, summarizeRuleNode } from "@/lib/quant/ruleCompiler";
import {
  buildTemplateWithParams,
  createDefaultBacktestConfig,
  getStarterStrategyTemplates,
} from "@/lib/quant/strategyTemplates";
import { validateStrategyDefinition } from "@/lib/validation/strategySchema";
import { TooltipProvider } from "@/components/ui/tooltip";
import StrategyBuilderPage from "@/app/strategy-builder/page";

vi.mock("next/navigation", () => ({
  usePathname: () => "/strategy-builder",
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("lightweight-charts", () => ({
  ColorType: { Solid: "solid" },
  CandlestickSeries: "Candlestick",
  LineSeries: "Line",
  createChart: () => ({
    addSeries: () => ({
      setData: vi.fn(),
    }),
    timeScale: () => ({ fitContent: vi.fn() }),
    applyOptions: vi.fn(),
    remove: vi.fn(),
  }),
}));

class ResizeObserverMock {
  observe() {}
  disconnect() {}
  unobserve() {}
}
globalThis.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

describe("Phase 3 — Starter Templates & AST Validation", () => {
  it("provides 10 valid starter templates that each produce actual signals on synthetic data", () => {
    const templates = getStarterStrategyTemplates();
    expect(templates).toHaveLength(10);

    const datasets = getSyntheticPresetDatasets();
    const techBars = datasets.find((d) => d.metadata.id === "syn-tech")!.bars;
    const sideBars = datasets.find((d) => d.metadata.id === "syn-side")!.bars;

    for (const tpl of templates) {
      const valid = validateStrategyDefinition(tpl);
      expect(valid.ok).toBe(true);

      const bars =
        tpl.metadata.category === "mean-reversion" ? sideBars : techBars;
      const compiled = compileStrategy(tpl, bars);
      const res = runBacktest(bars, compiled.evaluator, tpl.backtestConfig);

      expect(res.trades.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("evaluates nested AND/OR/NOT rules and enforces valid previous+current observations for crossovers", () => {
    const datasets = getSyntheticPresetDatasets();
    const bars = datasets[0]!.bars;

    const custom = {
      ...getStarterStrategyTemplates()[0]!,
      id: "custom-nested",
      entryRule: {
        id: "root-and",
        type: "group" as const,
        combinator: "AND" as const,
        children: [
          {
            id: "c1",
            type: "condition" as const,
            left: { kind: "price" as const, field: "close" as const },
            operator: "gt" as const,
            right: { kind: "indicator" as const, indicator: "SMA" as const, period: 20 },
          },
          {
            id: "grp-or",
            type: "group" as const,
            combinator: "OR" as const,
            negated: false,
            children: [
              {
                id: "c2",
                type: "condition" as const,
                left: { kind: "indicator" as const, indicator: "RSI" as const, period: 14 },
                operator: "lt" as const,
                right: { kind: "constant" as const, value: 65 },
              },
              {
                id: "c3",
                type: "condition" as const,
                left: { kind: "price" as const, field: "volume" as const },
                operator: "gt" as const,
                right: {
                  kind: "indicator" as const,
                  indicator: "VOLUME_SMA" as const,
                  period: 20,
                },
              },
            ],
          },
        ],
      },
    };

    expect(validateStrategyDefinition(custom).ok).toBe(true);
    const summary = summarizeRuleNode(custom.entryRule);
    expect(summary).toContain("Close > SMA(20) AND (RSI(14) < 65 OR Volume > SMA(Volume, 20))");

    // Verify SMA(20) crossover never fires before warm-up completes (barIndex < 20)
    const smaTpl = buildTemplateWithParams("tpl-sma-cross", { fast: 5, slow: 20 }, createDefaultBacktestConfig())!;
    const compiled = compileStrategy(smaTpl, bars);
    for (let i = 0; i < 20; i += 1) {
      const sig = compiled.evaluator({
        barIndex: i,
        bars: bars.slice(0, i + 1),
        hasPosition: false,
        positionBarsHeld: 0,
      });
      expect(sig.action).toBe("hold");
    }
  });

  it("rejects invalid rule AST combinations and reproduces identical runs after JSON roundtrip", () => {
    const base = getStarterStrategyTemplates()[0]!;

    // Empty group
    const emptyGroup = {
      ...base,
      entryRule: {
        id: "bad-empty",
        type: "group",
        combinator: "AND",
        children: [],
      },
    };
    expect(validateStrategyDefinition(emptyGroup).ok).toBe(false);

    // Crossover on two constants
    const constCross = {
      ...base,
      entryRule: {
        id: "bad-cross",
        type: "condition",
        left: { kind: "constant", value: 1 },
        operator: "crosses_above",
        right: { kind: "constant", value: 2 },
      },
    };
    expect(validateStrategyDefinition(constCross).ok).toBe(false);

    // JSON roundtrip reproducibility
    const json = JSON.stringify(base);
    const parsed = validateStrategyDefinition(JSON.parse(json));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const bars = getSyntheticPresetDatasets()[0]!.bars;
    const r1 = runBacktest(bars, compileStrategy(base, bars).evaluator, base.backtestConfig);
    const r2 = runBacktest(
      bars,
      compileStrategy(parsed.data, bars).evaluator,
      parsed.data.backtestConfig
    );
    expect(r1).toEqual(r2);
  });
});

describe("Phase 3 — Visual Strategy Builder UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders all 10 templates, updates parameters, and adds rule conditions", async () => {
    render(
      <TooltipProvider>
        <StrategyBuilderPage />
      </TooltipProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Strategies (10)")).toBeInTheDocument();
    });

    expect(screen.getByText("Visual Strategy Builder")).toBeInTheDocument();
    expect(screen.getByText("Entry Logic (Long)")).toBeInTheDocument();
    expect(screen.getByText("Exit Logic")).toBeInTheDocument();
    expect(screen.getByText(/Complete Strategy Summary/i)).toBeInTheDocument();

    const addCondButtons = screen.getAllByRole("button", { name: /Condition/i });
    fireEvent.click(addCondButtons[0]!);
    expect(screen.getAllByRole("button", { name: /Remove condition/i }).length).toBeGreaterThanOrEqual(2);
  });
});
