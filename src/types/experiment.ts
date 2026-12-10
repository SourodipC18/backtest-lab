import type { PerformanceAnalytics } from "@/types/analytics";
import type { DataFrequency } from "@/types/market";
import type { BacktestResult } from "@/types/quant";
import type { StrategyDefinition } from "@/types/strategy";

export interface ExperimentRecord {
  id: string;
  name: string;
  createdAt: string;
  datasetId: string;
  datasetSymbol: string;
  datasetName: string;
  datasetHash: string;
  currency: string;
  frequency: DataFrequency;
  isSynthetic: boolean;
  startDate: string;
  endDate: string;
  strategyId: string;
  strategyName: string;
  strategySnapshot: StrategyDefinition;
  engineVersion: string;
  analytics: PerformanceAnalytics;
  result: BacktestResult;
  notes: string;
  tags: string[];
  randomSeed?: number;
}
