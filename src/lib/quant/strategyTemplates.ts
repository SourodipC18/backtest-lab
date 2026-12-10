import type { BacktestConfig } from "@/types/quant";
import type { StrategyDefinition } from "@/types/strategy";

export function createDefaultBacktestConfig(
  overrides?: Partial<BacktestConfig>
): BacktestConfig {
  return {
    initialCapital: 10_000,
    executionTiming: "next-open",
    positionSizing: {
      mode: "percent-equity",
      value: 0.95,
      allowFractional: true,
      atrPeriod: 14,
      atrMultiplier: 2,
    },
    transactionCosts: {
      commissionMode: "bps",
      commissionValue: 5,
      minCommission: 0,
      slippageBps: 5,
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
    riskFreeRate: 0.04,
    benchmark: "buy-and-hold",
    ...overrides,
  };
}

export function buildTemplateWithParams(
  templateId: string,
  params: Record<string, number>,
  baseConfig?: BacktestConfig
): StrategyDefinition | null {
  const base = getStarterStrategyTemplates().find((t) => t.id === templateId);
  if (!base) return null;

  const updatedParams = base.parameters.map((p) => ({
    ...p,
    value: params[p.key] ?? p.value,
  }));
  const val = (key: string, fallback: number) =>
    updatedParams.find((p) => p.key === key)?.value ?? fallback;

  const config = baseConfig ?? base.backtestConfig;

  switch (templateId) {
    case "tpl-sma-cross": {
      const fast = Math.round(val("fast", 20));
      const slow = Math.round(val("slow", 50));
      return {
        ...base,
        parameters: updatedParams,
        backtestConfig: config,
        entryRule: {
          id: "entry-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c1",
              type: "condition",
              left: { kind: "indicator", indicator: "SMA", period: fast },
              operator: "crosses_above",
              right: { kind: "indicator", indicator: "SMA", period: slow },
            },
          ],
        },
        exitRule: {
          id: "exit-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c2",
              type: "condition",
              left: { kind: "indicator", indicator: "SMA", period: fast },
              operator: "crosses_below",
              right: { kind: "indicator", indicator: "SMA", period: slow },
            },
          ],
        },
      };
    }

    case "tpl-ema-cross": {
      const fast = Math.round(val("fast", 12));
      const slow = Math.round(val("slow", 26));
      return {
        ...base,
        parameters: updatedParams,
        backtestConfig: config,
        entryRule: {
          id: "entry-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c1",
              type: "condition",
              left: { kind: "indicator", indicator: "EMA", period: fast },
              operator: "crosses_above",
              right: { kind: "indicator", indicator: "EMA", period: slow },
            },
          ],
        },
        exitRule: {
          id: "exit-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c2",
              type: "condition",
              left: { kind: "indicator", indicator: "EMA", period: fast },
              operator: "crosses_below",
              right: { kind: "indicator", indicator: "EMA", period: slow },
            },
          ],
        },
      };
    }

    case "tpl-rsi-reversion": {
      const period = Math.round(val("period", 14));
      const oversold = val("oversold", 30);
      const overbought = val("overbought", 70);
      return {
        ...base,
        parameters: updatedParams,
        backtestConfig: config,
        entryRule: {
          id: "entry-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c1",
              type: "condition",
              left: { kind: "indicator", indicator: "RSI", period },
              operator: "lt",
              right: { kind: "constant", value: oversold },
            },
          ],
        },
        exitRule: {
          id: "exit-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c2",
              type: "condition",
              left: { kind: "indicator", indicator: "RSI", period },
              operator: "gt",
              right: { kind: "constant", value: overbought },
            },
          ],
        },
      };
    }

    case "tpl-bb-breakout": {
      const period = Math.round(val("period", 20));
      const stdDev = val("stdDev", 2);
      return {
        ...base,
        parameters: updatedParams,
        backtestConfig: config,
        entryRule: {
          id: "entry-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c1",
              type: "condition",
              left: { kind: "price", field: "close" },
              operator: "crosses_above",
              right: { kind: "indicator", indicator: "BB_UPPER", period, stdDev },
            },
          ],
        },
        exitRule: {
          id: "exit-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c2",
              type: "condition",
              left: { kind: "price", field: "close" },
              operator: "crosses_below",
              right: { kind: "indicator", indicator: "BB_MIDDLE", period, stdDev },
            },
          ],
        },
      };
    }

    case "tpl-bb-reversion": {
      const period = Math.round(val("period", 20));
      const stdDev = val("stdDev", 2);
      return {
        ...base,
        parameters: updatedParams,
        backtestConfig: config,
        entryRule: {
          id: "entry-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c1",
              type: "condition",
              left: { kind: "price", field: "close" },
              operator: "lt",
              right: { kind: "indicator", indicator: "BB_LOWER", period, stdDev },
            },
          ],
        },
        exitRule: {
          id: "exit-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c2",
              type: "condition",
              left: { kind: "price", field: "close" },
              operator: "gt",
              right: { kind: "indicator", indicator: "BB_MIDDLE", period, stdDev },
            },
          ],
        },
      };
    }

    case "tpl-macd-momentum": {
      const fast = Math.round(val("fast", 12));
      const slow = Math.round(val("slow", 26));
      const signal = Math.round(val("signal", 9));
      return {
        ...base,
        parameters: updatedParams,
        backtestConfig: config,
        entryRule: {
          id: "entry-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c1",
              type: "condition",
              left: {
                kind: "indicator",
                indicator: "MACD_LINE",
                period: fast,
                secondaryPeriod: slow,
                signalPeriod: signal,
              },
              operator: "crosses_above",
              right: {
                kind: "indicator",
                indicator: "MACD_SIGNAL",
                period: fast,
                secondaryPeriod: slow,
                signalPeriod: signal,
              },
            },
          ],
        },
        exitRule: {
          id: "exit-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c2",
              type: "condition",
              left: {
                kind: "indicator",
                indicator: "MACD_LINE",
                period: fast,
                secondaryPeriod: slow,
                signalPeriod: signal,
              },
              operator: "crosses_below",
              right: {
                kind: "indicator",
                indicator: "MACD_SIGNAL",
                period: fast,
                secondaryPeriod: slow,
                signalPeriod: signal,
              },
            },
          ],
        },
      };
    }

    case "tpl-trend-momentum": {
      const trendPeriod = Math.round(val("trendPeriod", 200));
      const rsiPeriod = Math.round(val("rsiPeriod", 14));
      const rsiEntry = val("rsiEntry", 40);
      const rsiExit = val("rsiExit", 75);
      return {
        ...base,
        parameters: updatedParams,
        backtestConfig: config,
        entryRule: {
          id: "entry-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c1",
              type: "condition",
              left: { kind: "price", field: "close" },
              operator: "gt",
              right: { kind: "indicator", indicator: "SMA", period: trendPeriod },
            },
            {
              id: "c2",
              type: "condition",
              left: { kind: "indicator", indicator: "RSI", period: rsiPeriod },
              operator: "lt",
              right: { kind: "constant", value: rsiEntry },
            },
          ],
        },
        exitRule: {
          id: "exit-grp",
          type: "group",
          combinator: "OR",
          children: [
            {
              id: "c3",
              type: "condition",
              left: { kind: "indicator", indicator: "RSI", period: rsiPeriod },
              operator: "gt",
              right: { kind: "constant", value: rsiExit },
            },
            {
              id: "c4",
              type: "condition",
              left: { kind: "price", field: "close" },
              operator: "lt",
              right: { kind: "indicator", indicator: "SMA", period: trendPeriod },
            },
          ],
        },
      };
    }

    case "tpl-donchian-breakout": {
      const entryChannel = Math.round(val("entryChannel", 20));
      const exitChannel = Math.round(val("exitChannel", 10));
      return {
        ...base,
        parameters: updatedParams,
        backtestConfig: config,
        entryRule: {
          id: "entry-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c1",
              type: "condition",
              left: { kind: "price", field: "close" },
              operator: "gt",
              right: {
                kind: "indicator",
                indicator: "SMA",
                period: entryChannel,
              },
            },
            {
              id: "c1b",
              type: "condition",
              left: { kind: "price", field: "high" },
              operator: "eq",
              right: {
                kind: "indicator",
                indicator: "HIGHEST_HIGH",
                period: entryChannel,
              },
            },
          ],
        },
        exitRule: {
          id: "exit-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c2",
              type: "condition",
              left: { kind: "price", field: "low" },
              operator: "eq",
              right: {
                kind: "indicator",
                indicator: "LOWEST_LOW",
                period: exitChannel,
              },
            },
          ],
        },
      };
    }

    case "tpl-price-momentum": {
      const lookback = Math.round(val("lookback", 20));
      const entryRocPct = val("entryRocPct", 5) / 100;
      const exitRocPct = val("exitRocPct", -2) / 100;
      return {
        ...base,
        parameters: updatedParams,
        backtestConfig: config,
        entryRule: {
          id: "entry-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c1",
              type: "condition",
              left: { kind: "indicator", indicator: "ROC", period: lookback },
              operator: "gt",
              right: { kind: "constant", value: entryRocPct },
            },
          ],
        },
        exitRule: {
          id: "exit-grp",
          type: "group",
          combinator: "AND",
          children: [
            {
              id: "c2",
              type: "condition",
              left: { kind: "indicator", indicator: "ROC", period: lookback },
              operator: "lt",
              right: { kind: "constant", value: exitRocPct },
            },
          ],
        },
      };
    }

    case "tpl-buy-and-hold":
    default:
      return { ...base, parameters: updatedParams, backtestConfig: config };
  }
}

let cachedTemplates: StrategyDefinition[] | null = null;

export function getStarterStrategyTemplates(): StrategyDefinition[] {
  if (cachedTemplates) return cachedTemplates;
  const now = "2026-01-01T00:00:00.000Z";
  const cfg = createDefaultBacktestConfig();

  cachedTemplates = [
    {
      id: "tpl-sma-cross",
      metadata: {
        id: "tpl-sma-cross",
        name: "SMA Crossover",
        description:
          "Classic dual Simple Moving Average trend-following strategy buying golden crosses and exiting on death crosses.",
        category: "trend",
        isTemplate: true,
        templateId: "tpl-sma-cross",
        marketAssumptions: "Performs best in sustained directional trends with low noise.",
        knownLimitations: "Suffers whipsaw losses during sideways or range-bound markets; lagging entry/exit.",
        createdAt: now,
        updatedAt: now,
      },
      parameters: [
        { key: "fast", label: "Fast SMA Period", type: "number", min: 2, max: 150, step: 1, value: 20 },
        { key: "slow", label: "Slow SMA Period", type: "number", min: 5, max: 300, step: 1, value: 50 },
      ],
      entryRule: {
        id: "entry-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c1",
            type: "condition",
            left: { kind: "indicator", indicator: "SMA", period: 20 },
            operator: "crosses_above",
            right: { kind: "indicator", indicator: "SMA", period: 50 },
          },
        ],
      },
      exitRule: {
        id: "exit-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c2",
            type: "condition",
            left: { kind: "indicator", indicator: "SMA", period: 20 },
            operator: "crosses_below",
            right: { kind: "indicator", indicator: "SMA", period: 50 },
          },
        ],
      },
      backtestConfig: cfg,
    },
    {
      id: "tpl-ema-cross",
      metadata: {
        id: "tpl-ema-cross",
        name: "EMA Crossover",
        description:
          "Exponential Moving Average crossover reacting faster to recent price shifts than equal-weighted SMAs.",
        category: "trend",
        isTemplate: true,
        templateId: "tpl-ema-cross",
        marketAssumptions: "Works best when trends accelerate quickly.",
        knownLimitations: "Higher turnover and more false crossovers in choppy volatility regimes.",
        createdAt: now,
        updatedAt: now,
      },
      parameters: [
        { key: "fast", label: "Fast EMA Period", type: "number", min: 2, max: 100, step: 1, value: 12 },
        { key: "slow", label: "Slow EMA Period", type: "number", min: 5, max: 250, step: 1, value: 26 },
      ],
      entryRule: {
        id: "entry-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c1",
            type: "condition",
            left: { kind: "indicator", indicator: "EMA", period: 12 },
            operator: "crosses_above",
            right: { kind: "indicator", indicator: "EMA", period: 26 },
          },
        ],
      },
      exitRule: {
        id: "exit-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c2",
            type: "condition",
            left: { kind: "indicator", indicator: "EMA", period: 12 },
            operator: "crosses_below",
            right: { kind: "indicator", indicator: "EMA", period: 26 },
          },
        ],
      },
      backtestConfig: cfg,
    },
    {
      id: "tpl-rsi-reversion",
      metadata: {
        id: "tpl-rsi-reversion",
        name: "RSI Mean Reversion",
        description:
          "Contrarian Wilder RSI strategy entering on oversold pullbacks and exiting on overbought strength.",
        category: "mean-reversion",
        isTemplate: true,
        templateId: "tpl-rsi-reversion",
        marketAssumptions: "Assumes short-term price extremes revert toward equilibrium.",
        knownLimitations: "Vulnerable to catching falling knives during prolonged bear selloffs.",
        createdAt: now,
        updatedAt: now,
      },
      parameters: [
        { key: "period", label: "RSI Period", type: "number", min: 2, max: 50, step: 1, value: 14 },
        { key: "oversold", label: "Oversold Entry (<)", type: "number", min: 5, max: 45, step: 1, value: 30 },
        { key: "overbought", label: "Overbought Exit (>)", type: "number", min: 55, max: 95, step: 1, value: 70 },
      ],
      entryRule: {
        id: "entry-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c1",
            type: "condition",
            left: { kind: "indicator", indicator: "RSI", period: 14 },
            operator: "lt",
            right: { kind: "constant", value: 30 },
          },
        ],
      },
      exitRule: {
        id: "exit-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c2",
            type: "condition",
            left: { kind: "indicator", indicator: "RSI", period: 14 },
            operator: "gt",
            right: { kind: "constant", value: 70 },
          },
        ],
      },
      backtestConfig: cfg,
    },
    {
      id: "tpl-bb-breakout",
      metadata: {
        id: "tpl-bb-breakout",
        name: "Bollinger Band Breakout",
        description:
          "Volatility expansion breakout entering when price closes above the upper Bollinger Band and exiting below the middle band.",
        category: "breakout",
        isTemplate: true,
        templateId: "tpl-bb-breakout",
        marketAssumptions: "Assumes volatility expansion signals directional trend initiation.",
        knownLimitations: "Fake breakouts in range-bound markets generate repeated small losses.",
        createdAt: now,
        updatedAt: now,
      },
      parameters: [
        { key: "period", label: "BB Period", type: "number", min: 5, max: 100, step: 1, value: 20 },
        { key: "stdDev", label: "StdDev Multiplier", type: "number", min: 1, max: 4, step: 0.25, value: 2 },
      ],
      entryRule: {
        id: "entry-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c1",
            type: "condition",
            left: { kind: "price", field: "close" },
            operator: "crosses_above",
            right: { kind: "indicator", indicator: "BB_UPPER", period: 20, stdDev: 2 },
          },
        ],
      },
      exitRule: {
        id: "exit-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c2",
            type: "condition",
            left: { kind: "price", field: "close" },
            operator: "crosses_below",
            right: { kind: "indicator", indicator: "BB_MIDDLE", period: 20, stdDev: 2 },
          },
        ],
      },
      backtestConfig: cfg,
    },
    {
      id: "tpl-bb-reversion",
      metadata: {
        id: "tpl-bb-reversion",
        name: "Bollinger Band Mean Reversion",
        description:
          "Buys oversold dips below the lower Bollinger Band and exits once price reverts above the 20-period mean.",
        category: "mean-reversion",
        isTemplate: true,
        templateId: "tpl-bb-reversion",
        marketAssumptions: "Assumes deviations beyond 2 standard deviations mean-revert.",
        knownLimitations: "Band-walking during strong downtrends can cause deep drawdowns without a stop-loss.",
        createdAt: now,
        updatedAt: now,
      },
      parameters: [
        { key: "period", label: "BB Period", type: "number", min: 5, max: 100, step: 1, value: 20 },
        { key: "stdDev", label: "StdDev Multiplier", type: "number", min: 1, max: 4, step: 0.25, value: 2 },
      ],
      entryRule: {
        id: "entry-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c1",
            type: "condition",
            left: { kind: "price", field: "close" },
            operator: "lt",
            right: { kind: "indicator", indicator: "BB_LOWER", period: 20, stdDev: 2 },
          },
        ],
      },
      exitRule: {
        id: "exit-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c2",
            type: "condition",
            left: { kind: "price", field: "close" },
            operator: "gt",
            right: { kind: "indicator", indicator: "BB_MIDDLE", period: 20, stdDev: 2 },
          },
        ],
      },
      backtestConfig: cfg,
    },
    {
      id: "tpl-macd-momentum",
      metadata: {
        id: "tpl-macd-momentum",
        name: "MACD Momentum",
        description:
          "Enters when the MACD line crosses above its signal line and exits on bearish signal crossovers.",
        category: "momentum",
        isTemplate: true,
        templateId: "tpl-macd-momentum",
        marketAssumptions: "Captures medium-term momentum shifts across multi-week swings.",
        knownLimitations: "Warm-up requires slow + signal periods (~34 bars); whipsaws in flat markets.",
        createdAt: now,
        updatedAt: now,
      },
      parameters: [
        { key: "fast", label: "Fast EMA", type: "number", min: 3, max: 50, step: 1, value: 12 },
        { key: "slow", label: "Slow EMA", type: "number", min: 10, max: 100, step: 1, value: 26 },
        { key: "signal", label: "Signal EMA", type: "number", min: 3, max: 30, step: 1, value: 9 },
      ],
      entryRule: {
        id: "entry-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c1",
            type: "condition",
            left: {
              kind: "indicator",
              indicator: "MACD_LINE",
              period: 12,
              secondaryPeriod: 26,
              signalPeriod: 9,
            },
            operator: "crosses_above",
            right: {
              kind: "indicator",
              indicator: "MACD_SIGNAL",
              period: 12,
              secondaryPeriod: 26,
              signalPeriod: 9,
            },
          },
        ],
      },
      exitRule: {
        id: "exit-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c2",
            type: "condition",
            left: {
              kind: "indicator",
              indicator: "MACD_LINE",
              period: 12,
              secondaryPeriod: 26,
              signalPeriod: 9,
            },
            operator: "crosses_below",
            right: {
              kind: "indicator",
              indicator: "MACD_SIGNAL",
              period: 12,
              secondaryPeriod: 26,
              signalPeriod: 9,
            },
          },
        ],
      },
      backtestConfig: cfg,
    },
    {
      id: "tpl-trend-momentum",
      metadata: {
        id: "tpl-trend-momentum",
        name: "Trend Filter with Momentum",
        description:
          "Buys pullbacks (RSI < 40) only when price is in a long-term uptrend (Close > SMA(200)); exits when overbought or trend breaks.",
        category: "trend",
        isTemplate: true,
        templateId: "tpl-trend-momentum",
        marketAssumptions: "Combines macro trend confirmation with tactical dip buying.",
        knownLimitations: "Requires at least 200 warm-up bars before generating signals.",
        createdAt: now,
        updatedAt: now,
      },
      parameters: [
        { key: "trendPeriod", label: "Trend SMA Period", type: "number", min: 50, max: 300, step: 10, value: 200 },
        { key: "rsiPeriod", label: "RSI Period", type: "number", min: 2, max: 30, step: 1, value: 14 },
        { key: "rsiEntry", label: "RSI Dip Threshold (<)", type: "number", min: 15, max: 55, step: 1, value: 40 },
        { key: "rsiExit", label: "RSI Take-Profit (>)", type: "number", min: 60, max: 90, step: 1, value: 75 },
      ],
      entryRule: {
        id: "entry-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c1",
            type: "condition",
            left: { kind: "price", field: "close" },
            operator: "gt",
            right: { kind: "indicator", indicator: "SMA", period: 200 },
          },
          {
            id: "c2",
            type: "condition",
            left: { kind: "indicator", indicator: "RSI", period: 14 },
            operator: "lt",
            right: { kind: "constant", value: 40 },
          },
        ],
      },
      exitRule: {
        id: "exit-grp",
        type: "group",
        combinator: "OR",
        children: [
          {
            id: "c3",
            type: "condition",
            left: { kind: "indicator", indicator: "RSI", period: 14 },
            operator: "gt",
            right: { kind: "constant", value: 75 },
          },
          {
            id: "c4",
            type: "condition",
            left: { kind: "price", field: "close" },
            operator: "lt",
            right: { kind: "indicator", indicator: "SMA", period: 200 },
          },
        ],
      },
      backtestConfig: cfg,
    },
    {
      id: "tpl-donchian-breakout",
      metadata: {
        id: "tpl-donchian-breakout",
        name: "Donchian Channel Breakout",
        description:
          "Turtle-style breakout entering when Close exceeds the N-bar Highest High and exiting below the M-bar Lowest Low.",
        category: "breakout",
        isTemplate: true,
        templateId: "tpl-donchian-breakout",
        marketAssumptions: "Captures large tail trends while cutting losing breakouts systematically.",
        knownLimitations: "Note: HighestHigh/LowestLow include current bar, so Close > HighestHigh(N) triggers only when Close equals/exceeds channel; classic channel breakouts can have low win rate (~35-45%).",
        createdAt: now,
        updatedAt: now,
      },
      parameters: [
        { key: "entryChannel", label: "Entry Channel Bars", type: "number", min: 5, max: 120, step: 1, value: 20 },
        { key: "exitChannel", label: "Exit Channel Bars", type: "number", min: 3, max: 60, step: 1, value: 10 },
      ],
      entryRule: {
        id: "entry-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c1",
            type: "condition",
            left: { kind: "price", field: "close" },
            operator: "gt",
            right: { kind: "indicator", indicator: "SMA", period: 20 },
          },
          {
            id: "c1b",
            type: "condition",
            left: { kind: "price", field: "high" },
            operator: "eq",
            right: { kind: "indicator", indicator: "HIGHEST_HIGH", period: 20 },
          },
        ],
      },
      exitRule: {
        id: "exit-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c2",
            type: "condition",
            left: { kind: "price", field: "low" },
            operator: "eq",
            right: { kind: "indicator", indicator: "LOWEST_LOW", period: 10 },
          },
        ],
      },
      backtestConfig: cfg,
    },
    {
      id: "tpl-price-momentum",
      metadata: {
        id: "tpl-price-momentum",
        name: "Price Momentum (ROC)",
        description:
          "Enters when N-bar Rate of Change exceeds a positive momentum threshold and exits when momentum turns negative.",
        category: "momentum",
        isTemplate: true,
        templateId: "tpl-price-momentum",
        marketAssumptions: "Assumes positive medium-term price momentum persists.",
        knownLimitations: "Sensitive to sharp momentum reversals.",
        createdAt: now,
        updatedAt: now,
      },
      parameters: [
        { key: "lookback", label: "ROC Lookback", type: "number", min: 2, max: 120, step: 1, value: 20 },
        { key: "entryRocPct", label: "Entry ROC (%)", type: "number", min: 0, max: 30, step: 0.5, value: 5 },
        { key: "exitRocPct", label: "Exit ROC (%)", type: "number", min: -20, max: 10, step: 0.5, value: -2 },
      ],
      entryRule: {
        id: "entry-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c1",
            type: "condition",
            left: { kind: "indicator", indicator: "ROC", period: 20 },
            operator: "gt",
            right: { kind: "constant", value: 0.05 },
          },
        ],
      },
      exitRule: {
        id: "exit-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c2",
            type: "condition",
            left: { kind: "indicator", indicator: "ROC", period: 20 },
            operator: "lt",
            right: { kind: "constant", value: -0.02 },
          },
        ],
      },
      backtestConfig: cfg,
    },
    {
      id: "tpl-buy-and-hold",
      metadata: {
        id: "tpl-buy-and-hold",
        name: "Buy and Hold",
        description:
          "Passive benchmark strategy entering on the first eligible bar and holding continuously until the end of the evaluation window.",
        category: "benchmark",
        isTemplate: true,
        templateId: "tpl-buy-and-hold",
        marketAssumptions: "Assumes long-term positive asset drift.",
        knownLimitations: "Full exposure to market drawdowns with no downside risk management.",
        createdAt: now,
        updatedAt: now,
      },
      parameters: [],
      entryRule: {
        id: "entry-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c1",
            type: "condition",
            left: { kind: "price", field: "close" },
            operator: "gt",
            right: { kind: "constant", value: 0 },
          },
        ],
      },
      exitRule: {
        id: "exit-grp",
        type: "group",
        combinator: "AND",
        children: [
          {
            id: "c2",
            type: "condition",
            left: { kind: "price", field: "close" },
            operator: "lt",
            right: { kind: "constant", value: 0 },
          },
        ],
      },
      backtestConfig: createDefaultBacktestConfig({
        positionSizing: {
          mode: "full-equity",
          value: 1,
          allowFractional: true,
        },
      }),
    },
  ];

  return cachedTemplates;
}
