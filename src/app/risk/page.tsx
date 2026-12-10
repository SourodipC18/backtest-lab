"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Play, ShieldAlert } from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { UnderwaterChart } from "@/components/analytics/UnderwaterChart";
import { StrategyBenchmarkScatter } from "@/components/analytics/DistributionAndCapitalCharts";
import { DailyReturnsHistogram } from "@/components/charts/DailyReturnsHistogram";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPercent, formatRatio } from "@/lib/utils/format";
import { useBacktestStore } from "@/stores/backtestStore";
import { useMarketDataStore } from "@/stores/marketDataStore";
import { useStrategyStore } from "@/stores/strategyStore";
import type { OHLCVBar } from "@/types/market";

export default function RiskPage() {
  const initDatasets = useMarketDataStore((s) => s.initDatasets);
  const initStrategies = useStrategyStore((s) => s.initStrategies);

  const latestResult = useBacktestStore((s) => s.latestResult);
  const latestAnalytics = useBacktestStore((s) => s.latestAnalytics);
  const latestMeta = useBacktestStore((s) => s.latestMeta);
  const runActiveBacktest = useBacktestStore((s) => s.runActiveBacktest);

  useEffect(() => {
    void initDatasets();
    void initStrategies();
  }, [initDatasets, initStrategies]);

  // Convert equity curve into bar-like close series for DailyReturnsHistogram reuse
  const equityAsBars: OHLCVBar[] = latestResult
    ? latestResult.equityCurve.map((pt) => ({
        timestamp: pt.timestamp,
        date: pt.date,
        open: pt.equity,
        high: pt.equity,
        low: pt.equity,
        close: pt.equity,
        volume: 0,
      }))
    : [];

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="positive">Phase 4 Risk Active</Badge>
              {latestMeta ? (
                <Badge variant="info">
                  {latestMeta.datasetSymbol} · {latestMeta.strategyName}
                </Badge>
              ) : null}
            </div>
            <h1 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
              Risk Analytics
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Underwater drawdown anatomy, Historical VaR/CVaR tail risk, higher-moment
              return diagnostics, and benchmark attribution.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/analytics">Performance Analytics</Link>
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
              <ShieldAlert className="h-7 w-7 text-[var(--accent-amber)]" />
              <h2 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                No Backtest Run Loaded
              </h2>
              <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">
                Execute a backtest to inspect underwater drawdowns, Value-at-Risk,
                skewness, kurtosis, and benchmark beta.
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
            {/* Tail Risk & Volatility KPIs */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Max / Avg Drawdown
                  </div>
                  <div className="font-num mt-1 text-base font-semibold text-[var(--accent-red)]">
                    {formatPercent(latestAnalytics.drawdown.maxDrawdown)}
                  </div>
                  <div className="font-num mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Avg DD: {formatPercent(latestAnalytics.drawdown.averageDrawdown)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Annualized Vol & Downside Dev
                  </div>
                  <div className="font-num mt-1 text-base font-semibold text-[var(--text-primary)]">
                    {formatPercent(latestAnalytics.annualizedVolatility, 2, false)}
                  </div>
                  <div className="font-num mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Downside Dev:{" "}
                    {formatPercent(latestAnalytics.downsideDeviation, 2, false)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Daily VaR / CVaR (95%)
                  </div>
                  <div className="font-num mt-1 text-base font-semibold text-[var(--accent-red)]">
                    {formatPercent(latestAnalytics.var95)} /{" "}
                    {formatPercent(latestAnalytics.cvar95)}
                  </div>
                  <div className="font-num mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    99% VaR: {formatPercent(latestAnalytics.var99)} · CVaR:{" "}
                    {formatPercent(latestAnalytics.cvar99)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Beta & Jensen&apos;s Alpha
                  </div>
                  <div className="font-num mt-1 text-base font-semibold text-[var(--text-primary)]">
                    β {formatRatio(latestAnalytics.beta)} · α{" "}
                    {formatPercent(latestAnalytics.jensensAlpha)}
                  </div>
                  <div className="font-num mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Skew: {formatRatio(latestAnalytics.skewness)} · Kurt:{" "}
                    {formatRatio(latestAnalytics.excessKurtosis)}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Underwater Chart & Drawdown Metadata */}
            <Card>
              <CardHeader>
                <CardTitle>Underwater Drawdown Curve</CardTitle>
                <div className="flex flex-wrap gap-2">
                  <Badge variant={latestAnalytics.drawdown.isRecovered ? "positive" : "warning"}>
                    {latestAnalytics.drawdown.isRecovered
                      ? "Recovered"
                      : "Unrecovered Drawdown"}
                  </Badge>
                  <Badge variant="default">
                    Max Duration: {latestAnalytics.drawdown.maxDrawdownDurationBars} bars
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 p-4">
                <UnderwaterChart equityCurve={latestResult.equityCurve} height={260} />

                <div className="grid gap-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs sm:grid-cols-5">
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">DD Peak Start</div>
                    <div className="font-num font-medium">
                      {latestAnalytics.drawdown.maxDrawdownStartDate ?? "N/A"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">DD Trough</div>
                    <div className="font-num font-medium text-[var(--accent-red)]">
                      {latestAnalytics.drawdown.maxDrawdownTroughDate ?? "N/A"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">Recovery Date</div>
                    <div className="font-num font-medium">
                      {latestAnalytics.drawdown.maxDrawdownRecoveryDate ?? "Unrecovered"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">Best Day</div>
                    <div className="font-num font-medium text-[var(--accent-emerald)]">
                      {formatPercent(latestAnalytics.bestDailyReturn)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">Worst Day</div>
                    <div className="font-num font-medium text-[var(--accent-red)]">
                      {formatPercent(latestAnalytics.worstDailyReturn)}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Daily Returns Histogram & Benchmark Scatter */}
            <div className="grid gap-4 lg:grid-cols-12">
              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle>Strategy Daily Returns Distribution</CardTitle>
                </CardHeader>
                <CardContent className="p-3">
                  <DailyReturnsHistogram bars={equityAsBars} height={240} />
                </CardContent>
              </Card>

              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle>Strategy vs. Benchmark Daily Return Scatter</CardTitle>
                </CardHeader>
                <CardContent className="p-3">
                  <StrategyBenchmarkScatter
                    equityCurve={latestResult.equityCurve}
                    height={240}
                  />
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </WorkstationShell>
  );
}
