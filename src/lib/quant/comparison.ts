import { correlation } from "@/lib/quant/statistics";
import type { ExperimentRecord } from "@/types/experiment";

export interface ComparisonCompatibilityReport {
  compatible: boolean;
  warnings: string[];
  alignedDates: string[];
}

export interface AlignedComparisonSeriesPoint {
  date: string;
  [experimentKey: string]: string | number;
}

export function checkExperimentCompatibility(
  experiments: ExperimentRecord[]
): ComparisonCompatibilityReport {
  if (experiments.length < 2) {
    return {
      compatible: true,
      warnings: [],
      alignedDates:
        experiments[0]?.result.equityCurve.map((pt) => pt.date) ?? [],
    };
  }

  const warnings: string[] = [];
  const base = experiments[0]!;

  const currencies = new Set(experiments.map((e) => e.currency));
  if (currencies.size > 1) {
    warnings.push(
      `Incompatible currencies detected (${Array.from(currencies).join(", ")}). Monetary totals are not directly comparable.`
    );
  }

  const frequencies = new Set(experiments.map((e) => e.frequency));
  if (frequencies.size > 1) {
    warnings.push(
      `Mixed data frequencies detected (${Array.from(frequencies).join(", ")}). Annualized ratios may differ.`
    );
  }

  const datasetHashes = new Set(experiments.map((e) => e.datasetHash));
  if (datasetHashes.size > 1) {
    warnings.push(
      "Strategies were tested on different datasets or date ranges; equity curves are normalized over overlapping dates."
    );
  }

  // Compute exact date intersection
  const dateSets = experiments.map(
    (e) => new Set(e.result.equityCurve.map((pt) => pt.date))
  );
  const alignedDates = base.result.equityCurve
    .map((pt) => pt.date)
    .filter((d) => dateSets.every((s) => s.has(d)));

  if (alignedDates.length < 2) {
    warnings.push(
      "Fewer than 2 overlapping trading dates exist across the selected experiments."
    );
  }

  return {
    compatible: currencies.size === 1 && frequencies.size === 1 && alignedDates.length >= 2,
    warnings,
    alignedDates,
  };
}

export function buildAlignedComparisonData(experiments: ExperimentRecord[]): {
  compatibility: ComparisonCompatibilityReport;
  normalizedCurves: AlignedComparisonSeriesPoint[];
  drawdownCurves: AlignedComparisonSeriesPoint[];
  correlationMatrix: Array<{
    rowId: string;
    rowName: string;
    values: Array<number | null>;
  }>;
} {
  const compatibility = checkExperimentCompatibility(experiments);
  const dates = compatibility.alignedDates;

  if (experiments.length === 0 || dates.length === 0) {
    return {
      compatibility,
      normalizedCurves: [],
      drawdownCurves: [],
      correlationMatrix: [],
    };
  }

  const dateIndexMaps = experiments.map((exp) => {
    const map = new Map<string, { equity: number; drawdown: number }>();
    for (const pt of exp.result.equityCurve) {
      map.set(pt.date, { equity: pt.equity, drawdown: pt.drawdown });
    }
    return map;
  });

  const baseEquities = experiments.map((_, i) => {
    const first = dateIndexMaps[i]!.get(dates[0]!);
    return first && first.equity > 0 ? first.equity : 1;
  });

  const normalizedCurves: AlignedComparisonSeriesPoint[] = [];
  const drawdownCurves: AlignedComparisonSeriesPoint[] = [];
  const alignedReturnSeries: number[][] = experiments.map(() => []);

  for (let dIdx = 0; dIdx < dates.length; dIdx += 1) {
    const date = dates[dIdx]!;
    const eqRow: AlignedComparisonSeriesPoint = { date };
    const ddRow: AlignedComparisonSeriesPoint = { date };

    for (let eIdx = 0; eIdx < experiments.length; eIdx += 1) {
      const exp = experiments[eIdx]!;
      const pt = dateIndexMaps[eIdx]!.get(date)!;
      const baseEq = baseEquities[eIdx]!;
      eqRow[exp.id] = Number(((pt.equity / baseEq) * 100).toFixed(2));
      ddRow[exp.id] = Number((pt.drawdown * 100).toFixed(2));

      if (dIdx > 0) {
        const prevPt = dateIndexMaps[eIdx]!.get(dates[dIdx - 1]!)!;
        alignedReturnSeries[eIdx]!.push(
          prevPt.equity > 0 ? pt.equity / prevPt.equity - 1 : 0
        );
      }
    }

    normalizedCurves.push(eqRow);
    drawdownCurves.push(ddRow);
  }

  const correlationMatrix = experiments.map((rowExp, i) => ({
    rowId: rowExp.id,
    rowName: rowExp.name,
    values: experiments.map((_, j) =>
      i === j
        ? 1
        : correlation(alignedReturnSeries[i]!, alignedReturnSeries[j]!)
    ),
  }));

  return {
    compatibility,
    normalizedCurves,
    drawdownCurves,
    correlationMatrix,
  };
}
