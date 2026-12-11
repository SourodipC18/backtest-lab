"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Database,
  Download,
  Trash2,
  Upload,
  AlertCircle,
  Calendar,
  CheckCircle2,
} from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { CandlestickVolumeChart } from "@/components/charts/CandlestickVolumeChart";
import { DailyReturnsHistogram } from "@/components/charts/DailyReturnsHistogram";
import { DatasetImporter } from "@/components/datasets/DatasetImporter";
import { GlobalTickerFetcher } from "@/components/datasets/GlobalTickerFetcher";
import { OhlcvTable } from "@/components/datasets/OhlcvTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/state-panels";
import { buildAdjustedCloseDatasetBars } from "@/lib/data/marketProviders";
import { serializeBarsToCsv } from "@/lib/data/importers";
import {
  computeDatasetContentHash,
  computeDatasetStatistics,
} from "@/lib/validation/ohlcvValidator";
import { formatCurrency, formatPercent } from "@/lib/utils/format";
import { useMarketDataStore } from "@/stores/marketDataStore";
import { useWorkstationStore } from "@/stores/workstationStore";

export default function DatasetsPage() {
  const datasets = useMarketDataStore((s) => s.datasets);
  const initialized = useMarketDataStore((s) => s.initialized);
  const error = useMarketDataStore((s) => s.error);
  const initDatasets = useMarketDataStore((s) => s.initDatasets);
  const selectDataset = useMarketDataStore((s) => s.selectDataset);
  const addDataset = useMarketDataStore((s) => s.addDataset);
  const removeDataset = useMarketDataStore((s) => s.removeDataset);

  const activeDatasetId = useWorkstationStore((s) => s.activeDatasetId);
  const annualizationFactor = useWorkstationStore((s) => s.annualizationFactor);
  const dateRange = useWorkstationStore((s) => s.dateRange);
  const setDateRange = useWorkstationStore((s) => s.setDateRange);

  const [showImporter, setShowImporter] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [fetchNotice, setFetchNotice] = useState<string | null>(null);

  useEffect(() => {
    void initDatasets();
  }, [initDatasets]);

  const activeDataset = useMemo(() => {
    return (
      datasets.find((d) => d.metadata.id === activeDatasetId) ??
      datasets[0] ??
      null
    );
  }, [datasets, activeDatasetId]);

  const filteredBars = useMemo(() => {
    if (!activeDataset) return [];
    return activeDataset.bars.filter(
      (b) => b.date >= dateRange.start && b.date <= dateRange.end
    );
  }, [activeDataset, dateRange]);

  const stats = useMemo(() => {
    if (!activeDataset) return null;
    const isContinuous = activeDataset.metadata.id === "syn-btc" || activeDataset.metadata.marketType === "crypto";
    return computeDatasetStatistics(
      filteredBars,
      isContinuous ? 365 : annualizationFactor,
      isContinuous
    );
  }, [activeDataset, filteredBars, annualizationFactor]);

  const handleExportCsv = () => {
    if (!activeDataset || filteredBars.length === 0) return;
    const csv = serializeBarsToCsv(filteredBars);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeDataset.metadata.symbol.toLowerCase()}_${stats?.startDate ?? "data"}_${stats?.endDate ?? "export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateAdjustedCopy = async () => {
    if (!activeDataset) return;
    const { bars: scaledBars, convertedCount } = buildAdjustedCloseDatasetBars(
      activeDataset.bars
    );
    if (convertedCount === 0 || scaledBars.length === 0) return;
    const contentHash = computeDatasetContentHash(scaledBars);
    const now = new Date().toISOString();
    await addDataset({
      metadata: {
        ...activeDataset.metadata,
        id: `${activeDataset.metadata.id}_tr`,
        name: `${activeDataset.metadata.symbol} (Total-Return Adjusted)`,
        adjustmentMethod: "total-return-adjusted",
        contentHash,
        createdAt: now,
        updatedAt: now,
        description: `Proportional OHLC series rescaled by adjustedClose / close (${convertedCount} bars) for split + dividend backtesting.`,
      },
      bars: scaledBars,
      validationReport: activeDataset.validationReport,
    });
    setFetchNotice(
      `Created total-return adjusted copy for ${activeDataset.metadata.symbol} (${convertedCount} bars rescaled).`
    );
  };

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="positive">Phase 1 Active</Badge>
              <Badge variant="default">IndexedDB Local Persistence</Badge>
            </div>
            <h1 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
              Market Data Explorer
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Fetch global EOD stocks, ETFs, crypto, FX &amp; indices, inspect 8
              deterministic synthetic regimes, or import validated CSV/JSON datasets.
            </p>
          </div>

          <div className="flex flex-wrap items-start gap-2">
            <GlobalTickerFetcher
              onLoaded={async (ds, info) => {
                await addDataset(ds);
                setFetchNotice(info);
              }}
              onError={(err) => setFetchError(err)}
            />
            <Button
              variant={showImporter ? "outline" : "primary"}
              size="sm"
              onClick={() => setShowImporter((v) => !v)}
            >
              <Upload className="h-3.5 w-3.5" />
              {showImporter ? "Hide Importer" : "Import CSV / JSON"}
            </Button>
          </div>
        </div>

        {fetchNotice ? (
          <div className="rounded-md border border-[var(--accent-emerald)]/40 bg-[var(--accent-emerald)]/10 px-3 py-2 text-xs text-[var(--accent-emerald)]">
            {fetchNotice}
          </div>
        ) : null}

        {fetchError ? (
          <ErrorState title="Ticker Fetch Failed" message={fetchError} />
        ) : null}

        {error ? <ErrorState title="Dataset Storage Error" message={error} /> : null}

        {showImporter ? (
          <DatasetImporter
            onImported={async (ds) => {
              await addDataset(ds);
              setShowImporter(false);
            }}
            onCancel={() => setShowImporter(false)}
          />
        ) : null}

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Dataset Library */}
          <Card className="lg:col-span-3">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-[var(--accent-blue)]" />
                <CardTitle>Dataset Library ({datasets.length})</CardTitle>
              </div>
              {!initialized ? (
                <Badge variant="default">Loading</Badge>
              ) : null}
            </CardHeader>
            <CardContent className="max-h-[720px] space-y-1.5 overflow-y-auto p-2.5">
              {datasets.map((ds) => {
                const isSelected = activeDataset?.metadata.id === ds.metadata.id;
                return (
                  <button
                    key={ds.metadata.id}
                    type="button"
                    onClick={() => selectDataset(ds.metadata.id)}
                    className={`w-full rounded-md border px-3 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[var(--accent-blue)]/50 bg-[var(--accent-blue)]/10"
                        : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-num text-xs font-semibold text-[var(--text-primary)]">
                        {ds.metadata.symbol}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="font-num text-[9px] text-[var(--text-muted)]">
                          {ds.metadata.currency}
                        </span>
                        <Badge
                          variant={ds.metadata.isSynthetic ? "warning" : "info"}
                          className="text-[9px] px-1 py-0"
                        >
                          {ds.metadata.isSynthetic
                            ? "Synthetic"
                            : ds.metadata.source === "api-fetch"
                            ? "API"
                            : ds.metadata.source === "json-upload"
                            ? "JSON"
                            : "CSV"}
                        </Badge>
                      </div>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">
                      {ds.metadata.name}
                    </div>
                    <div className="font-num mt-1 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                      <span>{ds.metadata.rowCount.toLocaleString("en-US")} bars</span>
                      <span>
                        {ds.metadata.startDate} → {ds.metadata.endDate}
                      </span>
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* Right Explorer Workspace */}
          <div className="space-y-4 lg:col-span-9">
            {activeDataset && stats ? (
              <>
                {/* Active Dataset Header & Controls */}
                <Card>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-num text-base font-semibold text-[var(--text-primary)]">
                            {activeDataset.metadata.symbol}
                          </span>
                          <span className="text-sm text-[var(--text-secondary)]">
                            {activeDataset.metadata.name}
                          </span>
                          {activeDataset.metadata.isSynthetic ? (
                            <Badge variant="warning">Synthetic Regime Dataset</Badge>
                          ) : (
                            <Badge variant="positive">
                              <CheckCircle2 className="h-3 w-3" />
                              Validated Import
                            </Badge>
                          )}
                        </div>
                        {activeDataset.metadata.description ? (
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            {activeDataset.metadata.description}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleExportCsv}
                          disabled={filteredBars.length === 0}
                        >
                          <Download className="h-3.5 w-3.5" />
                          Export CSV
                        </Button>
                        {!activeDataset.metadata.id.endsWith("_tr") &&
                        activeDataset.bars.some((b) => b.adjustedClose !== undefined) ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void handleCreateAdjustedCopy()}
                          >
                            Total-Return Copy
                          </Button>
                        ) : null}
                        {activeDataset.metadata.source !== "synthetic-preset" ? (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => void removeDataset(activeDataset.metadata.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {/* Date Range Controls */}
                    <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs">
                      <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>Window:</span>
                      </div>
                      <input
                        type="date"
                        aria-label="Filter start date"
                        value={dateRange.start}
                        min={activeDataset.metadata.startDate}
                        max={dateRange.end}
                        onChange={(e) =>
                          setDateRange({ ...dateRange, start: e.target.value })
                        }
                        className="font-num rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-primary)]"
                      />
                      <span className="text-[var(--text-muted)]">to</span>
                      <input
                        type="date"
                        aria-label="Filter end date"
                        value={dateRange.end}
                        min={dateRange.start}
                        max={activeDataset.metadata.endDate}
                        onChange={(e) =>
                          setDateRange({ ...dateRange, end: e.target.value })
                        }
                        className="font-num rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-primary)]"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setDateRange({
                            start: activeDataset.metadata.startDate,
                            end: activeDataset.metadata.endDate,
                          })
                        }
                      >
                        Full Range
                      </Button>
                      <span className="font-num ml-auto text-[11px] text-[var(--text-muted)]">
                        Hash: {activeDataset.metadata.contentHash}
                      </span>
                    </div>
                  </CardContent>
                </Card>

                {/* Statistics Grid */}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Card>
                    <CardContent className="p-3.5">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Observations & Window
                      </div>
                      <div className="font-num mt-1 text-base font-semibold text-[var(--text-primary)]">
                        {stats.observations.toLocaleString("en-US")} bars
                      </div>
                      <div className="font-num mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        {stats.startDate} → {stats.endDate}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-3.5">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Price Range ({activeDataset.metadata.currency})
                      </div>
                      <div className="font-num mt-1 text-base font-semibold text-[var(--text-primary)]">
                        {formatCurrency(stats.minPrice, activeDataset.metadata.currency)} –{" "}
                        {formatCurrency(stats.maxPrice, activeDataset.metadata.currency)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        Low / High bounds
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-3.5">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Avg Daily Return
                      </div>
                      <div
                        className={`font-num mt-1 text-base font-semibold ${
                          (stats.avgDailyReturn ?? 0) >= 0
                            ? "text-[var(--accent-emerald)]"
                            : "text-[var(--accent-red)]"
                        }`}
                      >
                        {formatPercent(stats.avgDailyReturn, 3)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        Ann. Vol:{" "}
                        <span className="font-num text-[var(--text-primary)]">
                          {formatPercent(stats.annualizedVolatility, 2, false)}
                        </span>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-3.5">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Source & Methodology
                      </div>
                      <div className="mt-1 text-sm font-semibold capitalize text-[var(--text-primary)]">
                        {activeDataset.metadata.source.replace("-", " ")}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        {activeDataset.metadata.frequency} · {activeDataset.metadata.currency} ·{" "}
                        {activeDataset.metadata.adjustmentMethod}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Candlestick & Volume Chart */}
                <Card>
                  <CardHeader>
                    <CardTitle>OHLCV Price & Volume Chart</CardTitle>
                    <span className="font-num text-[11px] text-[var(--text-muted)]">
                      {filteredBars.length.toLocaleString("en-US")} bars rendered
                    </span>
                  </CardHeader>
                  <CardContent className="p-3">
                    <CandlestickVolumeChart bars={filteredBars} height={380} />
                  </CardContent>
                </Card>

                {/* Daily Returns Distribution + Missing Data Report */}
                <div className="grid gap-4 lg:grid-cols-12">
                  <Card className="lg:col-span-7">
                    <CardHeader>
                      <CardTitle>Daily Returns Distribution</CardTitle>
                      <Badge variant="default">24 Bins · Mean Line</Badge>
                    </CardHeader>
                    <CardContent className="p-3">
                      <DailyReturnsHistogram bars={filteredBars} height={240} />
                    </CardContent>
                  </Card>

                  <Card className="lg:col-span-5">
                    <CardHeader>
                      <CardTitle>Data Integrity & Gap Report</CardTitle>
                      <Badge variant={stats.gaps.length > 0 ? "warning" : "positive"}>
                        {stats.gaps.length} gap(s)
                      </Badge>
                    </CardHeader>
                    <CardContent className="space-y-3 p-4 text-xs">
                      {activeDataset.validationReport ? (
                        <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-[11px]">
                          <div className="font-medium text-[var(--text-primary)]">
                            Ingestion Validation Summary
                          </div>
                          <div className="font-num mt-1 text-[var(--text-secondary)]">
                            Accepted {activeDataset.validationReport.acceptedRows} /{" "}
                            {activeDataset.validationReport.totalRows} rows (Rejected:{" "}
                            {activeDataset.validationReport.rejectedRows})
                          </div>
                        </div>
                      ) : null}

                      {stats.gaps.length === 0 ? (
                        <div className="flex items-start gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-[11px] text-[var(--text-secondary)]">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]" />
                          <span>
                            No unusual multi-day calendar gaps detected in the selected
                            date range. Missing market days are never forward-filled.
                          </span>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5 text-[11px] text-[var(--accent-amber)]">
                            <AlertCircle className="h-3.5 w-3.5" />
                            <span>
                              Detected {stats.gaps.length} calendar gap(s) preserved
                              without invented bars:
                            </span>
                          </div>
                          <div className="max-h-36 space-y-1 overflow-y-auto">
                            {stats.gaps.slice(0, 12).map((gap) => (
                              <div
                                key={`${gap.fromDate}-${gap.toDate}`}
                                className="font-num flex justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px]"
                              >
                                <span>
                                  {gap.fromDate} → {gap.toDate}
                                </span>
                                <span className="text-[var(--accent-amber)]">
                                  {gap.calendarDays}d
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Searchable OHLCV Table */}
                <Card>
                  <CardHeader>
                    <CardTitle>OHLCV Bar Ledger</CardTitle>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Most recent bar first
                    </span>
                  </CardHeader>
                  <CardContent className="p-4">
                    <OhlcvTable bars={filteredBars} />
                  </CardContent>
                </Card>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </WorkstationShell>
  );
}
