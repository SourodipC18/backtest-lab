"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ScatterChart,
  Scatter,
} from "recharts";
import { GitCompare, AlertTriangle, History } from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildAlignedComparisonData } from "@/lib/quant/comparison";
import { formatCurrency, formatPercent, formatRatio } from "@/lib/utils/format";
import { useExperimentStore } from "@/stores/experimentStore";

const COMPARE_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#a855f7", "#ef4444"];

export default function ComparisonPage() {
  const experiments = useExperimentStore((s) => s.experiments);
  const selectedIds = useExperimentStore((s) => s.selectedForComparisonIds);
  const initExperiments = useExperimentStore((s) => s.initExperiments);
  const toggleComparisonId = useExperimentStore((s) => s.toggleComparisonId);

  useEffect(() => {
    void initExperiments();
  }, [initExperiments]);

  const selectedExperiments = useMemo(
    () => experiments.filter((e) => selectedIds.includes(e.id)),
    [experiments, selectedIds]
  );

  const aligned = useMemo(
    () => buildAlignedComparisonData(selectedExperiments),
    [selectedExperiments]
  );

  const riskReturnPoints = useMemo(
    () =>
      selectedExperiments.map((e, idx) => ({
        name: e.name,
        volPct: Number(((e.analytics.annualizedVolatility ?? 0) * 100).toFixed(2)),
        cagrPct: Number(((e.analytics.cagr ?? 0) * 100).toFixed(2)),
        color: COMPARE_COLORS[idx % COMPARE_COLORS.length],
      })),
    [selectedExperiments]
  );

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="positive">Phase 6 Active</Badge>
              <Badge variant="default">Aligned Period Comparison</Badge>
            </div>
            <h1 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
              Strategy Comparison
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Compare saved experiments side-by-side over aligned evaluation windows
              with automatic compatibility diagnostics.
            </p>
          </div>

          <Button asChild variant="outline" size="sm">
            <Link href="/experiments">
              <History className="h-3.5 w-3.5" />
              Manage Experiments
            </Link>
          </Button>
        </div>

        {experiments.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <GitCompare className="h-7 w-7 text-[var(--accent-blue)]" />
              <h2 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                Save 2+ Experiments to Compare
              </h2>
              <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">
                Save runs in Experiment History or Backtest Lab, then select them here
                for normalized equity, drawdown, and correlation analysis.
              </p>
              <Button asChild variant="primary" size="sm" className="mt-4">
                <Link href="/experiments">Go to Experiment History</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Experiment Selector */}
            <Card>
              <CardHeader>
                <CardTitle>
                  Select Experiments to Compare ({selectedExperiments.length} selected)
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2 p-3">
                {experiments.map((exp) => {
                  const active = selectedIds.includes(exp.id);
                  return (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => toggleComparisonId(exp.id)}
                      className={`rounded-md border px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                        active
                          ? "border-[var(--accent-blue)] bg-[var(--accent-blue)]/15 text-[var(--text-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {exp.name} ({exp.datasetSymbol})
                    </button>
                  );
                })}
              </CardContent>
            </Card>

            {aligned.compatibility.warnings.length > 0 ? (
              <div className="space-y-1.5">
                {aligned.compatibility.warnings.map((w) => (
                  <div
                    key={w}
                    className="flex items-start gap-2 rounded-md border border-[var(--accent-amber)]/40 bg-[var(--accent-amber)]/10 px-3 py-2 text-xs text-[var(--accent-amber)]"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {selectedExperiments.length >= 1 && aligned.normalizedCurves.length > 0 ? (
              <>
                <div className="grid gap-4 lg:grid-cols-12">
                  <Card className="lg:col-span-6">
                    <CardHeader>
                      <CardTitle>Normalized Equity Curves (Base = 100)</CardTitle>
                      <Badge variant="default">
                        {aligned.compatibility.alignedDates.length} aligned bars
                      </Badge>
                    </CardHeader>
                    <CardContent className="h-[280px] p-3">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={aligned.normalizedCurves}>
                          <CartesianGrid stroke="#222938" strokeDasharray="3 3" vertical={false} />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 10, fill: "#64748b" }}
                            minTickGap={40}
                          />
                          <YAxis tick={{ fontSize: 10, fill: "#64748b" }} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#0f131a",
                              borderColor: "#2f394e",
                              fontSize: "11px",
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: "11px" }} />
                          {selectedExperiments.map((exp, i) => (
                            <Line
                              key={exp.id}
                              type="monotone"
                              dataKey={exp.id}
                              name={exp.name}
                              stroke={COMPARE_COLORS[i % COMPARE_COLORS.length]}
                              dot={false}
                              strokeWidth={2}
                            />
                          ))}
                        </LineChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  <Card className="lg:col-span-6">
                    <CardHeader>
                      <CardTitle>Comparative Drawdown (%)</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[280px] p-3">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={aligned.drawdownCurves}>
                          <CartesianGrid stroke="#222938" strokeDasharray="3 3" vertical={false} />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 10, fill: "#64748b" }}
                            minTickGap={40}
                          />
                          <YAxis
                            tick={{ fontSize: 10, fill: "#64748b" }}
                            tickFormatter={(v) => `${v}%`}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#0f131a",
                              borderColor: "#2f394e",
                              fontSize: "11px",
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: "11px" }} />
                          {selectedExperiments.map((exp, i) => (
                            <Line
                              key={exp.id}
                              type="monotone"
                              dataKey={exp.id}
                              name={exp.name}
                              stroke={COMPARE_COLORS[i % COMPARE_COLORS.length]}
                              dot={false}
                              strokeWidth={1.75}
                            />
                          ))}
                        </LineChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>

                {/* Comparison Table */}
                <Card>
                  <CardHeader>
                    <CardTitle>Side-by-Side Metric, Cost & Exposure Matrix</CardTitle>
                  </CardHeader>
                  <CardContent className="overflow-x-auto p-0">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[10px] uppercase text-[var(--text-muted)]">
                        <tr>
                          <th className="px-3 py-2">Experiment</th>
                          <th className="px-3 py-2">Return</th>
                          <th className="px-3 py-2">CAGR</th>
                          <th className="px-3 py-2">Sharpe</th>
                          <th className="px-3 py-2">Sortino</th>
                          <th className="px-3 py-2">Max DD</th>
                          <th className="px-3 py-2">Exposure</th>
                          <th className="px-3 py-2">Tx Costs</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {selectedExperiments.map((exp) => (
                          <tr key={exp.id}>
                            <td className="px-3 py-2 font-medium text-[var(--text-primary)]">
                              {exp.name}
                            </td>
                            <td className="font-num px-3 py-2">
                              {formatPercent(exp.analytics.totalReturn)}
                            </td>
                            <td className="font-num px-3 py-2">
                              {formatPercent(exp.analytics.cagr)}
                            </td>
                            <td className="font-num px-3 py-2">
                              {formatRatio(exp.analytics.sharpeRatio)}
                            </td>
                            <td className="font-num px-3 py-2">
                              {formatRatio(exp.analytics.sortinoRatio)}
                            </td>
                            <td className="font-num px-3 py-2 text-[var(--accent-red)]">
                              {formatPercent(exp.analytics.drawdown.maxDrawdown)}
                            </td>
                            <td className="font-num px-3 py-2">
                              {formatPercent(exp.analytics.marketExposure, 1, false)}
                            </td>
                            <td className="font-num px-3 py-2">
                              {formatCurrency(exp.analytics.totalTransactionCosts)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>

                {/* Risk-Return Scatter & Correlation Matrix */}
                <div className="grid gap-4 lg:grid-cols-12">
                  <Card className="lg:col-span-6">
                    <CardHeader>
                      <CardTitle>Risk–Return Scatter (Volatility vs. CAGR)</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[240px] p-3">
                      <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart>
                          <CartesianGrid stroke="#222938" strokeDasharray="3 3" />
                          <XAxis
                            type="number"
                            dataKey="volPct"
                            name="Ann. Vol %"
                            tick={{ fontSize: 10, fill: "#64748b" }}
                            tickFormatter={(v) => `${v}%`}
                          />
                          <YAxis
                            type="number"
                            dataKey="cagrPct"
                            name="CAGR %"
                            tick={{ fontSize: 10, fill: "#64748b" }}
                            tickFormatter={(v) => `${v}%`}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#0f131a",
                              borderColor: "#2f394e",
                              fontSize: "11px",
                            }}
                          />
                          <Scatter data={riskReturnPoints} fill="#3b82f6" />
                        </ScatterChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  <Card className="lg:col-span-6">
                    <CardHeader>
                      <CardTitle>Aligned Return Correlation Matrix</CardTitle>
                    </CardHeader>
                    <CardContent className="overflow-x-auto p-3">
                      <table className="w-full border-collapse text-center text-xs">
                        <thead>
                          <tr className="border-b border-[var(--border-subtle)] text-[10px] text-[var(--text-muted)]">
                            <th className="px-2 py-1.5 text-left">Strategy</th>
                            {selectedExperiments.map((exp) => (
                              <th key={exp.id} className="px-2 py-1.5 truncate max-w-[90px]">
                                {exp.name}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)]">
                          {aligned.correlationMatrix.map((row) => (
                            <tr key={row.rowId}>
                              <td className="px-2 py-1.5 text-left font-medium text-[var(--text-primary)] truncate max-w-[120px]">
                                {row.rowName}
                              </td>
                              {row.values.map((v, idx) => (
                                <td key={idx} className="font-num px-2 py-1.5">
                                  {formatRatio(v)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </CardContent>
                  </Card>
                </div>
              </>
            ) : null}
          </>
        )}
      </div>
    </WorkstationShell>
  );
}
