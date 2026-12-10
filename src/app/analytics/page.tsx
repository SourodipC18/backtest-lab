"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Play, TrendingUp, Sliders } from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { EquityBenchmarkChart } from "@/components/charts/EquityBenchmarkChart";
import { MonthlyReturnsHeatmap } from "@/components/analytics/MonthlyReturnsHeatmap";
import { RollingAnalyticsChart } from "@/components/analytics/RollingAnalyticsChart";
import {
  CashVsInvestedChart,
  CumulativeCostsChart,
  TradeReturnsHistogram,
} from "@/components/analytics/DistributionAndCapitalCharts";
import { TradeLedgerTable } from "@/components/analytics/TradeLedgerTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatPercent, formatRatio } from "@/lib/utils/format";
import { useBacktestStore } from "@/stores/backtestStore";
import { useMarketDataStore } from "@/stores/marketDataStore";
import { useStrategyStore } from "@/stores/strategyStore";

export default function AnalyticsPage() {
  const initDatasets = useMarketDataStore((s) => s.initDatasets);
  const initStrategies = useStrategyStore((s) => s.initStrategies);

  const latestResult = useBacktestStore((s) => s.latestResult);
  const latestAnalytics = useBacktestStore((s) => s.latestAnalytics);
  const latestMeta = useBacktestStore((s) => s.latestMeta);
  const selectedTradeId = useBacktestStore((s) => s.selectedTradeId);
  const setSelectedTradeId = useBacktestStore((s) => s.setSelectedTradeId);
  const runActiveBacktest = useBacktestStore((s) => s.runActiveBacktest);

  const [displayMode, setDisplayMode] = useState<"currency" | "percent">("currency");
  const [logScale, setLogScale] = useState(false);

  useEffect(() => {
    void initDatasets();
    void initStrategies();
  }, [initDatasets, initStrategies]);

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="positive">Phase 4 Active</Badge>
              {latestMeta ? (
                <Badge variant={latestMeta.isSynthetic ? "warning" : "info"}>
                  {latestMeta.datasetSymbol} · {latestMeta.strategyName}
                </Badge>
              ) : null}
            </div>
            <h1 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
              Performance Analytics
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Institutional return attribution, compounded monthly matrix, rolling
              ratios, capital allocation, and synchronized trade ledger.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/risk">Risk Analytics</Link>
            </Button>
            <Button variant="primary" size="sm" onClick={() => runActiveBacktest()}>
              <Play className="h-3.5 w-3.5" />
              {latestResult ? "Re-Run Active Strategy" : "Run Active Strategy"}
            </Button>
          </div>
        </div>

        {!latestResult || !latestAnalytics ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <TrendingUp className="h-7 w-7 text-[var(--accent-blue)]" />
              <h2 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                No Backtest Run Loaded
              </h2>
              <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">
                Every statistic here is computed directly from an actual backtest run.
                Click below to run the active strategy on the active dataset.
              </p>
              <div className="mt-4 flex gap-2">
                <Button variant="primary" size="sm" onClick={() => runActiveBacktest()}>
                  <Play className="h-3.5 w-3.5" />
                  Run Active Strategy Now
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/backtest">
                    <Sliders className="h-3.5 w-3.5" />
                    Open Backtest Lab
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* KPI Grid */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Total Return / CAGR
                  </div>
                  <div
                    className={`font-num mt-1 text-base font-semibold ${
                      (latestAnalytics.totalReturn ?? 0) >= 0
                        ? "text-[var(--accent-emerald)]"
                        : "text-[var(--accent-red)]"
                    }`}
                  >
                    {formatPercent(latestAnalytics.totalReturn)}
                  </div>
                  <div className="font-num mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    CAGR: {formatPercent(latestAnalytics.cagr)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Sharpe / Sortino
                  </div>
                  <div className="font-num mt-1 text-base font-semibold text-[var(--text-primary)]">
                    {formatRatio(latestAnalytics.sharpeRatio)} /{" "}
                    {formatRatio(latestAnalytics.sortinoRatio)}
                  </div>
                  <div className="font-num mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Calmar: {formatRatio(latestAnalytics.calmarRatio)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Excess Return / IR
                  </div>
                  <div
                    className={`font-num mt-1 text-base font-semibold ${
                      (latestAnalytics.excessReturn ?? 0) >= 0
                        ? "text-[var(--accent-emerald)]"
                        : "text-[var(--accent-red)]"
                    }`}
                  >
                    {formatPercent(latestAnalytics.excessReturn)}
                  </div>
                  <div className="font-num mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    IR: {formatRatio(latestAnalytics.informationRatio)} · Bench:{" "}
                    {formatPercent(latestAnalytics.benchmarkReturn)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Profit Factor / Win Rate
                  </div>
                  <div className="font-num mt-1 text-base font-semibold text-[var(--text-primary)]">
                    {formatRatio(latestAnalytics.profitFactor)} ·{" "}
                    {formatPercent(latestAnalytics.winRate, 1, false)}
                  </div>
                  <div className="font-num mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Expectancy: {formatCurrency(latestAnalytics.expectancy)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Exposure & Turnover
                  </div>
                  <div className="font-num mt-1 text-base font-semibold text-[var(--text-primary)]">
                    {formatPercent(latestAnalytics.marketExposure, 1, false)}
                  </div>
                  <div className="font-num mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Turnover: {latestAnalytics.portfolioTurnover.toFixed(2)}x · Costs:{" "}
                    {formatCurrency(latestAnalytics.totalTransactionCosts)}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Equity Curve */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CardTitle>Equity Curve & Trade Markers</CardTitle>
                  {selectedTradeId !== null ? (
                    <Badge variant="warning">Highlighting Trade #{selectedTradeId}</Badge>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setDisplayMode((m) => (m === "currency" ? "percent" : "currency"))
                    }
                  >
                    View: {displayMode === "currency" ? "$" : "%"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={displayMode === "percent"}
                    onClick={() => setLogScale((v) => !v)}
                  >
                    Scale: {logScale ? "Log" : "Linear"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-3">
                <EquityBenchmarkChart
                  equityCurve={latestResult.equityCurve}
                  trades={latestResult.trades}
                  selectedTradeId={selectedTradeId}
                  displayMode={displayMode}
                  logScale={logScale}
                  height={330}
                />
              </CardContent>
            </Card>

            {/* Monthly Returns Heatmap */}
            <Card>
              <CardHeader>
                <CardTitle>Compounded Monthly Returns Heatmap</CardTitle>
                <Badge variant="default">Calendar Aggregation</Badge>
              </CardHeader>
              <CardContent className="p-4">
                <MonthlyReturnsHeatmap rows={latestAnalytics.monthlyReturns} />
              </CardContent>
            </Card>

            {/* Rolling Metrics + Trade Distribution */}
            <div className="grid gap-4 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle>Rolling Performance Analytics</CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  <RollingAnalyticsChart
                    equityCurve={latestResult.equityCurve}
                    annualizationFactor={latestResult.config.annualizationFactor}
                    riskFreeRate={latestResult.config.riskFreeRate}
                    height={250}
                  />
                </CardContent>
              </Card>

              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Trade Return Distribution</CardTitle>
                  <Badge variant="default">Mean (Blue) · Median (Amber)</Badge>
                </CardHeader>
                <CardContent className="p-4">
                  <TradeReturnsHistogram trades={latestResult.trades} height={250} />
                </CardContent>
              </Card>
            </div>

            {/* Capital & Cost Charts */}
            <div className="grid gap-4 lg:grid-cols-12">
              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle>Cash vs. Invested Capital</CardTitle>
                </CardHeader>
                <CardContent className="p-3">
                  <CashVsInvestedChart
                    equityCurve={latestResult.equityCurve}
                    height={220}
                  />
                </CardContent>
              </Card>

              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle>Cumulative Transaction Costs</CardTitle>
                </CardHeader>
                <CardContent className="p-3">
                  <CumulativeCostsChart
                    equityCurve={latestResult.equityCurve}
                    height={220}
                  />
                </CardContent>
              </Card>
            </div>

            {/* Trade Statistics Summary */}
            <Card>
              <CardHeader>
                <CardTitle>Trade Execution Summary</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 p-4 text-xs sm:grid-cols-3 lg:grid-cols-6">
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Closed / W / L / BE</div>
                  <div className="font-num mt-0.5 font-semibold">
                    {latestAnalytics.totalClosedTrades} / {latestAnalytics.winningTrades} /{" "}
                    {latestAnalytics.losingTrades} / {latestAnalytics.breakevenTrades}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Gross Profit / Loss</div>
                  <div className="font-num mt-0.5 font-semibold">
                    {formatCurrency(latestAnalytics.grossProfit)} /{" "}
                    {formatCurrency(latestAnalytics.grossLoss)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Avg Win / Avg Loss</div>
                  <div className="font-num mt-0.5 font-semibold">
                    {formatCurrency(latestAnalytics.averageWin)} /{" "}
                    {formatCurrency(latestAnalytics.averageLoss)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Payoff Ratio</div>
                  <div className="font-num mt-0.5 font-semibold">
                    {formatRatio(latestAnalytics.payoffRatio)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Avg Holding Bars</div>
                  <div className="font-num mt-0.5 font-semibold">
                    {formatRatio(latestAnalytics.averageHoldingPeriod, 1)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Max Consec. W / L</div>
                  <div className="font-num mt-0.5 font-semibold">
                    {latestAnalytics.maxConsecutiveWins} /{" "}
                    {latestAnalytics.maxConsecutiveLosses}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Synchronized Trade Ledger */}
            <Card>
              <CardHeader>
                <CardTitle>Synchronized Trade Ledger</CardTitle>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Click a row to highlight entry/exit on the equity chart
                </span>
              </CardHeader>
              <CardContent className="p-4">
                <TradeLedgerTable
                  trades={latestResult.trades}
                  selectedTradeId={selectedTradeId}
                  onSelectTrade={setSelectedTradeId}
                />
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </WorkstationShell>
  );
}
