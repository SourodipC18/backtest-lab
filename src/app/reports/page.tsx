"use client";

import { useEffect, useMemo } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { Download, FileText, Play, Printer } from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { MonthlyReturnsHeatmap } from "@/components/analytics/MonthlyReturnsHeatmap";
import { serializeTradesToCsv } from "@/components/analytics/TradeLedgerTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  serializeDailyReturnsToCsv,
  serializeEquityHistoryToCsv,
  serializeMonteCarloSummaryToCsv,
  serializeMonthlyReturnsToCsv,
} from "@/lib/data/exporters";
import { runMonteCarloSimulation } from "@/lib/quant/monteCarlo";
import { formatCurrency, formatPercent, formatRatio } from "@/lib/utils/format";
import { useBacktestStore } from "@/stores/backtestStore";
import { useMarketDataStore } from "@/stores/marketDataStore";
import { useStrategyStore } from "@/stores/strategyStore";

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const initDatasets = useMarketDataStore((s) => s.initDatasets);
  const initStrategies = useStrategyStore((s) => s.initStrategies);
  const strategies = useStrategyStore((s) => s.strategies);

  const latestResult = useBacktestStore((s) => s.latestResult);
  const latestAnalytics = useBacktestStore((s) => s.latestAnalytics);
  const latestMeta = useBacktestStore((s) => s.latestMeta);
  const runActiveBacktest = useBacktestStore((s) => s.runActiveBacktest);

  useEffect(() => {
    void initDatasets();
    void initStrategies();
  }, [initDatasets, initStrategies]);

  const activeStrategy = useMemo(
    () => strategies.find((s) => s.id === latestMeta?.strategyId) ?? strategies[0] ?? null,
    [strategies, latestMeta]
  );

  const mcSummary = useMemo(() => {
    if (!latestResult) return null;
    return runMonteCarloSimulation(latestResult, {
      method: "trade-bootstrap",
      numPaths: 500,
      seed: 42,
      blockLength: 10,
      initialCapital: latestResult.config.initialCapital,
      confidenceLevel: 0.95,
      capitalLossThresholdPct: 0.2,
    });
  }, [latestResult]);

  const chartData = useMemo(() => {
    if (!latestResult) return [];
    const stride = Math.max(1, Math.floor(latestResult.equityCurve.length / 200));
    return latestResult.equityCurve
      .filter((_, i) => i % stride === 0 || i === latestResult.equityCurve.length - 1)
      .map((pt) => ({
        date: pt.date,
        equity: Number(pt.equity.toFixed(2)),
        benchmark: Number(pt.benchmarkEquity.toFixed(2)),
        ddPct: Number((pt.drawdown * 100).toFixed(2)),
      }));
  }, [latestResult]);

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Controls Toolbar (Hidden on Print) */}
        <div className="no-print flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="positive">Phase 7 Active</Badge>
              <Badge variant="default">Print PDF + Formula-Safe Exports</Badge>
            </div>
            <h1 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
              Institutional Reports & Exports
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Export print-ready 2-page PDF quantitative tear sheets and complete
              numerical CSV/JSON bundles.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => runActiveBacktest()}>
              <Play className="h-3.5 w-3.5" />
              {latestResult ? "Refresh Run" : "Run Active Strategy"}
            </Button>
            {latestResult ? (
              <Button variant="primary" size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" />
                Export PDF Tear Sheet
              </Button>
            ) : null}
          </div>
        </div>

        {!latestResult || !latestAnalytics || !latestMeta ? (
          <Card className="no-print">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <FileText className="h-7 w-7 text-[var(--accent-blue)]" />
              <h2 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                No Backtest Loaded for Reporting
              </h2>
              <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">
                Run a strategy backtest first to generate the 2-page institutional tear
                sheet and numerical CSV/JSON exports.
              </p>
              <Button
                variant="primary"
                size="sm"
                className="mt-4"
                onClick={() => runActiveBacktest()}
              >
                <Play className="h-3.5 w-3.5" />
                Run Active Strategy Now
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Export Buttons Strip (Hidden on Print) */}
            <Card className="no-print">
              <CardContent className="flex flex-wrap items-center gap-2 p-3 text-xs">
                <span className="mr-1 font-semibold text-[var(--text-muted)]">
                  Data Exports:
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadTextFile(
                      `${latestMeta.datasetSymbol}_trades.csv`,
                      serializeTradesToCsv(latestResult.trades),
                      "text/csv;charset=utf-8;"
                    )
                  }
                >
                  <Download className="h-3 w-3" />
                  Trades CSV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadTextFile(
                      `${latestMeta.datasetSymbol}_equity.csv`,
                      serializeEquityHistoryToCsv(latestResult),
                      "text/csv;charset=utf-8;"
                    )
                  }
                >
                  <Download className="h-3 w-3" />
                  Equity CSV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadTextFile(
                      `${latestMeta.datasetSymbol}_daily_returns.csv`,
                      serializeDailyReturnsToCsv(latestResult),
                      "text/csv;charset=utf-8;"
                    )
                  }
                >
                  <Download className="h-3 w-3" />
                  Daily Returns CSV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadTextFile(
                      `${latestMeta.datasetSymbol}_monthly_returns.csv`,
                      serializeMonthlyReturnsToCsv(latestAnalytics.monthlyReturns),
                      "text/csv;charset=utf-8;"
                    )
                  }
                >
                  <Download className="h-3 w-3" />
                  Monthly Returns CSV
                </Button>
                {mcSummary ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      downloadTextFile(
                        `${latestMeta.datasetSymbol}_montecarlo.csv`,
                        serializeMonteCarloSummaryToCsv(mcSummary),
                        "text/csv;charset=utf-8;"
                      )
                    }
                  >
                    <Download className="h-3 w-3" />
                    Monte Carlo CSV
                  </Button>
                ) : null}
                {activeStrategy ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      downloadTextFile(
                        `${latestMeta.strategyName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}_strategy.json`,
                        JSON.stringify(activeStrategy, null, 2),
                        "application/json"
                      )
                    }
                  >
                    <Download className="h-3 w-3" />
                    Strategy JSON
                  </Button>
                ) : null}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadTextFile(
                      `${latestMeta.datasetSymbol}_experiment.json`,
                      JSON.stringify(
                        {
                          meta: latestMeta,
                          analytics: latestAnalytics,
                          result: latestResult,
                        },
                        null,
                        2
                      ),
                      "application/json"
                    )
                  }
                >
                  <Download className="h-3 w-3" />
                  Experiment JSON
                </Button>
              </CardContent>
            </Card>

            {/* TEAR SHEET PAGE 1 — PERFORMANCE OVERVIEW */}
            <div className="print-page-break space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-[var(--accent-blue)]">
                    BacktestLab · Quantitative Performance Tear Sheet (Page 1 of 2)
                  </div>
                  <h2 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
                    {latestMeta.strategyName} on {latestMeta.datasetSymbol}
                  </h2>
                  <div className="font-num mt-1 text-xs text-[var(--text-secondary)]">
                    Period: {latestResult.equityCurve[0]?.date} →{" "}
                    {latestResult.equityCurve[latestResult.equityCurve.length - 1]?.date} ·
                    Dataset Hash: {latestMeta.datasetHash}
                    {latestMeta.isSynthetic ? " · SYNTHETIC DATA" : ""}
                  </div>
                </div>
                <div className="font-num text-right text-xs">
                  <div className="text-[var(--text-muted)]">Initial → Final Capital</div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    {formatCurrency(latestResult.config.initialCapital)} →{" "}
                    {formatCurrency(latestResult.summary.finalEquity)}
                  </div>
                </div>
              </div>

              {/* Core KPI Table */}
              <div className="print-avoid-break grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                {[
                  ["Total Return", formatPercent(latestAnalytics.totalReturn)],
                  ["CAGR", formatPercent(latestAnalytics.cagr)],
                  ["Sharpe Ratio", formatRatio(latestAnalytics.sharpeRatio)],
                  ["Sortino Ratio", formatRatio(latestAnalytics.sortinoRatio)],
                  ["Calmar Ratio", formatRatio(latestAnalytics.calmarRatio)],
                  ["Max Drawdown", formatPercent(latestAnalytics.drawdown.maxDrawdown)],
                  ["Ann. Volatility", formatPercent(latestAnalytics.annualizedVolatility, 2, false)],
                  ["Win Rate", formatPercent(latestAnalytics.winRate, 1, false)],
                  ["Profit Factor", formatRatio(latestAnalytics.profitFactor)],
                  ["Benchmark Return", formatPercent(latestAnalytics.benchmarkReturn)],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5"
                  >
                    <div className="text-[10px] text-[var(--text-muted)]">{label}</div>
                    <div className="font-num mt-0.5 font-semibold text-[var(--text-primary)]">
                      {val}
                    </div>
                  </div>
                ))}
              </div>

              {/* Equity & Drawdown SVG Charts */}
              <div className="print-avoid-break grid gap-4 sm:grid-cols-2">
                <div className="rounded border border-[var(--border-subtle)] p-3">
                  <div className="mb-2 text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                    Equity Curve vs. Benchmark
                  </div>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid stroke="#222938" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="date" tick={{ fontSize: 9 }} minTickGap={35} />
                        <YAxis tick={{ fontSize: 9 }} width={48} />
                        <Line type="monotone" dataKey="equity" stroke="#3b82f6" dot={false} strokeWidth={1.75} />
                        <Line type="monotone" dataKey="benchmark" stroke="#94a3b8" dot={false} strokeDasharray="3 3" strokeWidth={1.25} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded border border-[var(--border-subtle)] p-3">
                  <div className="mb-2 text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                    Underwater Drawdown (%)
                  </div>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <CartesianGrid stroke="#222938" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="date" tick={{ fontSize: 9 }} minTickGap={35} />
                        <YAxis tick={{ fontSize: 9 }} width={40} tickFormatter={(v) => `${v}%`} />
                        <Area type="monotone" dataKey="ddPct" stroke="#ef4444" fill="#ef4444" fillOpacity={0.2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Monthly Returns Heatmap */}
              <div className="print-avoid-break rounded border border-[var(--border-subtle)] p-3">
                <div className="mb-2 text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  Monthly & Annual Compounded Returns
                </div>
                <MonthlyReturnsHeatmap rows={latestAnalytics.monthlyReturns} />
              </div>
            </div>

            {/* TEAR SHEET PAGE 2 — RISK & METHODOLOGY */}
            <div className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <div className="border-b border-[var(--border-subtle)] pb-3">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-[var(--accent-blue)]">
                  BacktestLab · Risk & Methodology Disclosure (Page 2 of 2)
                </div>
                <h2 className="mt-1 text-base font-semibold text-[var(--text-primary)]">
                  Risk Diagnostics, Monte Carlo Summary & Execution Assumptions
                </h2>
              </div>

              <div className="print-avoid-break grid gap-4 sm:grid-cols-2 text-xs">
                <div className="rounded border border-[var(--border-subtle)] p-3 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                    Tail Risk & Benchmark Attribution
                  </div>
                  <div className="font-num flex justify-between">
                    <span>Historical VaR / CVaR (95%):</span>
                    <span>
                      {formatPercent(latestAnalytics.var95)} /{" "}
                      {formatPercent(latestAnalytics.cvar95)}
                    </span>
                  </div>
                  <div className="font-num flex justify-between">
                    <span>Downside Deviation (Ann.):</span>
                    <span>{formatPercent(latestAnalytics.downsideDeviation, 2, false)}</span>
                  </div>
                  <div className="font-num flex justify-between">
                    <span>Skewness / Excess Kurtosis:</span>
                    <span>
                      {formatRatio(latestAnalytics.skewness)} /{" "}
                      {formatRatio(latestAnalytics.excessKurtosis)}
                    </span>
                  </div>
                  <div className="font-num flex justify-between">
                    <span>Beta / Jensen&apos;s Alpha:</span>
                    <span>
                      {formatRatio(latestAnalytics.beta)} /{" "}
                      {formatPercent(latestAnalytics.jensensAlpha)}
                    </span>
                  </div>
                  <div className="font-num flex justify-between">
                    <span>Market Exposure / Turnover:</span>
                    <span>
                      {formatPercent(latestAnalytics.marketExposure, 1, false)} /{" "}
                      {latestAnalytics.portfolioTurnover.toFixed(2)}x
                    </span>
                  </div>
                </div>

                <div className="rounded border border-[var(--border-subtle)] p-3 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                    Monte Carlo Summary (500 Trade-Bootstrap Paths, Seed 42)
                  </div>
                  {mcSummary ? (
                    <>
                      <div className="font-num flex justify-between">
                        <span>Median Terminal Equity:</span>
                        <span>{formatCurrency(mcSummary.summary.medianTerminalEquity)}</span>
                      </div>
                      <div className="font-num flex justify-between">
                        <span>Prob. Negative Return:</span>
                        <span>
                          {formatPercent(mcSummary.summary.probNegativeTerminalReturn, 1, false)}
                        </span>
                      </div>
                      <div className="font-num flex justify-between">
                        <span>Prob. Drawdown &gt; 20%:</span>
                        <span>
                          {formatPercent(mcSummary.summary.probDrawdownExceeds20, 1, false)}
                        </span>
                      </div>
                      <div className="font-num flex justify-between">
                        <span>95th Pct Worst Drawdown:</span>
                        <span>
                          -{formatPercent(mcSummary.summary.drawdown95PercentileLossPct, 2, false)}
                        </span>
                      </div>
                      <div className="font-num flex justify-between">
                        <span>Terminal VaR / CVaR (95%):</span>
                        <span>
                          {formatPercent(mcSummary.summary.terminalVarReturn)} /{" "}
                          {formatPercent(mcSummary.summary.terminalCvarReturn)}
                        </span>
                      </div>
                    </>
                  ) : null}
                </div>
              </div>

              <div className="print-avoid-break rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs space-y-2">
                <div className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  Strategy Rules, Costs & Execution Methodology
                </div>
                <div className="font-num">
                  <strong>Entry:</strong> {latestMeta.entrySummary}
                </div>
                <div className="font-num">
                  <strong>Exit:</strong> {latestMeta.exitSummary}
                </div>
                <div className="font-num text-[11px] text-[var(--text-secondary)]">
                  Execution Timing: {latestResult.config.executionTiming} · Sizing:{" "}
                  {latestResult.config.positionSizing.mode} · Commission:{" "}
                  {latestResult.config.transactionCosts.commissionMode} (
                  {latestResult.config.transactionCosts.commissionValue}) · Slippage:{" "}
                  {latestResult.config.transactionCosts.slippageBps} bps · Total Tx
                  Costs: {formatCurrency(latestAnalytics.totalTransactionCosts)} ·
                  Annualization: {latestResult.config.annualizationFactor} periods/yr
                </div>
              </div>

              <div className="rounded border border-[var(--accent-amber)]/35 bg-[var(--accent-amber)]/10 p-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                <strong>Hypothetical Performance Disclaimer:</strong> All backtest
                statistics, synthetic regime series, and Monte Carlo simulations are
                hypothetical analytical estimates constructed under simplified execution
                assumptions. Historical or simulated performance does not guarantee
                future results.
              </div>
            </div>
          </>
        )}
      </div>
    </WorkstationShell>
  );
}
