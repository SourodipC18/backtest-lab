/// <reference lib="webworker" />

import { runMonteCarloSimulation } from "@/lib/quant/monteCarlo";
import { runGridOptimization } from "@/lib/quant/optimization";
import { runWalkForwardAnalysis } from "@/lib/quant/walkForward";
import type { OHLCVBar } from "@/types/market";
import type { BacktestResult } from "@/types/quant";
import type { StrategyDefinition } from "@/types/strategy";
import type {
  MonteCarloParams,
  OptimizationObjective,
  ParameterAxisSpec,
} from "@/types/phase5";

export type QuantWorkerRequest =
  | {
      type: "monte-carlo";
      backtest: BacktestResult;
      params: MonteCarloParams;
    }
  | {
      type: "grid-optimization";
      bars: OHLCVBar[];
      strategy: StrategyDefinition;
      xAxis: ParameterAxisSpec;
      yAxis: ParameterAxisSpec;
      objective: OptimizationObjective;
      minTrades: number;
      maxDrawdownLimit: number;
    }
  | {
      type: "walk-forward";
      bars: OHLCVBar[];
      strategy: StrategyDefinition;
      xAxis: ParameterAxisSpec;
      yAxis: ParameterAxisSpec;
      objective: OptimizationObjective;
      mode: "rolling" | "expanding";
      numFolds: number;
      trainBars: number;
      testBars: number;
      holdoutPct: number;
      minTrades: number;
    };

export type QuantWorkerResponse =
  | { type: "progress"; progress: number }
  | { type: "result"; payload: unknown }
  | { type: "error"; error: string };

self.onmessage = (event: MessageEvent<QuantWorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === "monte-carlo") {
      const result = runMonteCarloSimulation(msg.backtest, msg.params, (pct) => {
        self.postMessage({ type: "progress", progress: pct } satisfies QuantWorkerResponse);
      });
      self.postMessage({ type: "result", payload: result } satisfies QuantWorkerResponse);
      return;
    }

    if (msg.type === "grid-optimization") {
      const result = runGridOptimization(
        {
          bars: msg.bars,
          strategy: msg.strategy,
          xAxis: msg.xAxis,
          yAxis: msg.yAxis,
          objective: msg.objective,
          minTrades: msg.minTrades,
          maxDrawdownLimit: msg.maxDrawdownLimit,
        },
        (pct) => {
          self.postMessage({ type: "progress", progress: pct } satisfies QuantWorkerResponse);
        }
      );
      self.postMessage({ type: "result", payload: result } satisfies QuantWorkerResponse);
      return;
    }

    if (msg.type === "walk-forward") {
      const result = runWalkForwardAnalysis({
        bars: msg.bars,
        strategy: msg.strategy,
        xAxis: msg.xAxis,
        yAxis: msg.yAxis,
        objective: msg.objective,
        mode: msg.mode,
        numFolds: msg.numFolds,
        trainBars: msg.trainBars,
        testBars: msg.testBars,
        holdoutPct: msg.holdoutPct,
        minTrades: msg.minTrades,
      });
      self.postMessage({ type: "result", payload: result } satisfies QuantWorkerResponse);
    }
  } catch (err) {
    self.postMessage({
      type: "error",
      error: err instanceof Error ? err.message : "Worker execution failed.",
    } satisfies QuantWorkerResponse);
  }
};
