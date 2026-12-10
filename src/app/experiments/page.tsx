"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  History,
  Play,
  Save,
  Trash2,
  GitCompare,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatPercent, formatRatio } from "@/lib/utils/format";
import { useBacktestStore } from "@/stores/backtestStore";
import { useExperimentStore } from "@/stores/experimentStore";
import { useMarketDataStore } from "@/stores/marketDataStore";
import { useStrategyStore } from "@/stores/strategyStore";

export default function ExperimentsPage() {
  const initDatasets = useMarketDataStore((s) => s.initDatasets);
  const initStrategies = useStrategyStore((s) => s.initStrategies);

  const latestResult = useBacktestStore((s) => s.latestResult);
  const runActiveBacktest = useBacktestStore((s) => s.runActiveBacktest);

  const experiments = useExperimentStore((s) => s.experiments);
  const selectedForComparisonIds = useExperimentStore(
    (s) => s.selectedForComparisonIds
  );
  const initExperiments = useExperimentStore((s) => s.initExperiments);
  const saveCurrentRunAsExperiment = useExperimentStore(
    (s) => s.saveCurrentRunAsExperiment
  );
  const updateExperimentMeta = useExperimentStore((s) => s.updateExperimentMeta);
  const rerunExperiment = useExperimentStore((s) => s.rerunExperiment);
  const deleteExperiment = useExperimentStore((s) => s.deleteExperiment);
  const toggleComparisonId = useExperimentStore((s) => s.toggleComparisonId);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [selectedExpId, setSelectedExpId] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState("");

  useEffect(() => {
    void initDatasets();
    void initStrategies();
    void initExperiments();
  }, [initDatasets, initStrategies, initExperiments]);

  const activeExp =
    experiments.find((e) => e.id === selectedExpId) ?? experiments[0] ?? null;

  const handleSaveCurrent = async () => {
    if (!latestResult) {
      runActiveBacktest();
    }
    const saved = await saveCurrentRunAsExperiment();
    if (saved) {
      setSelectedExpId(saved.id);
      setStatusMsg(`Saved immutable experiment "${saved.name}".`);
    }
  };

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="positive">Phase 6 Active</Badge>
              <Badge variant="default">Immutable IndexedDB Ledger</Badge>
            </div>
            <h1 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
              Experiment History
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Every saved experiment preserves its dataset hash, strategy snapshot,
              execution assumptions, and exact trade/equity history for reproducibility.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/comparison">
                <GitCompare className="h-3.5 w-3.5" />
                Compare ({selectedForComparisonIds.length})
              </Link>
            </Button>
            <Button variant="primary" size="sm" onClick={() => void handleSaveCurrent()}>
              <Save className="h-3.5 w-3.5" />
              {latestResult ? "Save Current Backtest" : "Run & Save Active Strategy"}
            </Button>
          </div>
        </div>

        {statusMsg ? (
          <div className="flex items-center gap-2 rounded-md border border-[var(--accent-emerald)]/40 bg-[var(--accent-emerald)]/10 px-3 py-2 text-xs text-[var(--accent-emerald)]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{statusMsg}</span>
          </div>
        ) : null}

        {experiments.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <History className="h-7 w-7 text-[var(--accent-blue)]" />
              <h2 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                No Saved Experiments Yet
              </h2>
              <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">
                Run a backtest and save it to create a reproducible experiment record
                with dataset hash, strategy configuration, and performance metrics.
              </p>
              <Button
                variant="primary"
                size="sm"
                className="mt-4"
                onClick={() => void handleSaveCurrent()}
              >
                <Play className="h-3.5 w-3.5" />
                Run & Save Active Strategy
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Left Experiment List */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Saved Experiments ({experiments.length})</CardTitle>
              </CardHeader>
              <CardContent className="max-h-[640px] space-y-2 overflow-y-auto p-3">
                {experiments.map((exp) => {
                  const isSelected = activeExp?.id === exp.id;
                  const inCompare = selectedForComparisonIds.includes(exp.id);
                  return (
                    <div
                      key={exp.id}
                      onClick={() => setSelectedExpId(exp.id)}
                      className={`cursor-pointer rounded-md border p-3 transition-colors ${
                        isSelected
                          ? "border-[var(--accent-blue)]/50 bg-[var(--accent-blue)]/10"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {exp.name}
                          </div>
                          <div className="font-num mt-0.5 text-[10px] text-[var(--text-muted)]">
                            {exp.datasetSymbol} · {exp.startDate} → {exp.endDate}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleComparisonId(exp.id);
                          }}
                          className={`rounded border px-2 py-0.5 text-[10px] cursor-pointer ${
                            inCompare
                              ? "border-[var(--accent-blue)] bg-[var(--accent-blue)]/20 text-[var(--accent-blue)]"
                              : "border-[var(--border-subtle)] text-[var(--text-muted)]"
                          }`}
                        >
                          {inCompare ? "Comparing" : "+ Compare"}
                        </button>
                      </div>

                      <div className="font-num mt-2 flex flex-wrap items-center gap-3 text-[11px]">
                        <span
                          className={
                            (exp.analytics.totalReturn ?? 0) >= 0
                              ? "text-[var(--accent-emerald)]"
                              : "text-[var(--accent-red)]"
                          }
                        >
                          Ret: {formatPercent(exp.analytics.totalReturn)}
                        </span>
                        <span className="text-[var(--text-secondary)]">
                          Sharpe: {formatRatio(exp.analytics.sharpeRatio)}
                        </span>
                        <span className="text-[var(--accent-red)]">
                          DD: {formatPercent(exp.analytics.drawdown.maxDrawdown)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {/* Right Experiment Details */}
            {activeExp ? (
              <Card className="lg:col-span-7">
                <CardHeader>
                  <div className="min-w-0 flex-1">
                    <input
                      type="text"
                      aria-label="Experiment name"
                      value={activeExp.name}
                      onChange={(e) =>
                        void updateExperimentMeta(activeExp.id, {
                          name: e.target.value,
                        })
                      }
                      className="w-full max-w-md rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-sm font-semibold text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        const rerun = await rerunExperiment(activeExp.id);
                        if (rerun) {
                          setStatusMsg(
                            `Re-executed "${activeExp.name}" and loaded into Analytics.`
                          );
                        }
                      }}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Re-Run
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => void deleteExperiment(activeExp.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 p-4 text-xs">
                  <div className="grid gap-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 sm:grid-cols-3">
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)]">Run ID</div>
                      <div className="font-num truncate">{activeExp.id}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        Dataset Hash
                      </div>
                      <div className="font-num">{activeExp.datasetHash}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        Engine & Execution
                      </div>
                      <div className="font-num">
                        v{activeExp.engineVersion} ·{" "}
                        {activeExp.result.config.executionTiming}
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-4">
                    <div className="rounded border border-[var(--border-subtle)] p-2.5">
                      <div className="text-[10px] text-[var(--text-muted)]">Final Equity</div>
                      <div className="font-num mt-0.5 font-semibold">
                        {formatCurrency(activeExp.result.summary.finalEquity)}
                      </div>
                    </div>
                    <div className="rounded border border-[var(--border-subtle)] p-2.5">
                      <div className="text-[10px] text-[var(--text-muted)]">CAGR</div>
                      <div className="font-num mt-0.5 font-semibold">
                        {formatPercent(activeExp.analytics.cagr)}
                      </div>
                    </div>
                    <div className="rounded border border-[var(--border-subtle)] p-2.5">
                      <div className="text-[10px] text-[var(--text-muted)]">
                        Sharpe / Sortino
                      </div>
                      <div className="font-num mt-0.5 font-semibold">
                        {formatRatio(activeExp.analytics.sharpeRatio)} /{" "}
                        {formatRatio(activeExp.analytics.sortinoRatio)}
                      </div>
                    </div>
                    <div className="rounded border border-[var(--border-subtle)] p-2.5">
                      <div className="text-[10px] text-[var(--text-muted)]">
                        Trades & Win Rate
                      </div>
                      <div className="font-num mt-0.5 font-semibold">
                        {activeExp.analytics.totalClosedTrades} (
                        {formatPercent(activeExp.analytics.winRate, 1, false)})
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                      Tags
                    </label>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {activeExp.tags.map((tag) => (
                        <Badge key={tag} variant="info">
                          {tag}
                          <button
                            type="button"
                            className="ml-1 text-[10px] opacity-75 hover:opacity-100 cursor-pointer"
                            onClick={() =>
                              void updateExperimentMeta(activeExp.id, {
                                tags: activeExp.tags.filter((t) => t !== tag),
                              })
                            }
                          >
                            ×
                          </button>
                        </Badge>
                      ))}
                      <input
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && tagInput.trim()) {
                            e.preventDefault();
                            const next = Array.from(
                              new Set([...activeExp.tags, tagInput.trim()])
                            );
                            void updateExperimentMeta(activeExp.id, { tags: next });
                            setTagInput("");
                          }
                        }}
                        placeholder="Add tag + Enter..."
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                      Research Notes
                    </label>
                    <textarea
                      rows={4}
                      value={activeExp.notes}
                      onChange={(e) =>
                        void updateExperimentMeta(activeExp.id, {
                          notes: e.target.value,
                        })
                      }
                      placeholder="Record hypothesis, regime observations, and parameter rationale..."
                      className="mt-1.5 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>
        )}
      </div>
    </WorkstationShell>
  );
}
