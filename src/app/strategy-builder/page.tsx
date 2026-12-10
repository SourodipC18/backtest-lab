"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Copy,
  Download,
  Play,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  Workflow,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { RuleBuilder } from "@/components/strategy/RuleBuilder";
import { PriceOverlayChart } from "@/components/charts/PriceOverlayChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { compileStrategy, summarizeRuleNode } from "@/lib/quant/ruleCompiler";
import { buildTemplateWithParams } from "@/lib/quant/strategyTemplates";
import { useMarketDataStore } from "@/stores/marketDataStore";
import { useStrategyStore } from "@/stores/strategyStore";
import { useWorkstationStore } from "@/stores/workstationStore";
import type { BenchmarkMode, CommissionMode, ExecutionTiming, PositionSizingMode } from "@/types/quant";
import type { StrategyDefinition } from "@/types/strategy";

export default function StrategyBuilderPage() {
  const strategies = useStrategyStore((s) => s.strategies);
  const initStrategies = useStrategyStore((s) => s.initStrategies);
  const selectStrategy = useStrategyStore((s) => s.selectStrategy);
  const saveStrategy = useStrategyStore((s) => s.saveStrategy);
  const duplicateStrategy = useStrategyStore((s) => s.duplicateStrategy);
  const deleteStrategy = useStrategyStore((s) => s.deleteStrategy);
  const resetTemplate = useStrategyStore((s) => s.resetTemplate);
  const importStrategyJson = useStrategyStore((s) => s.importStrategyJson);

  const datasets = useMarketDataStore((s) => s.datasets);
  const initDatasets = useMarketDataStore((s) => s.initDatasets);

  const activeStrategyId = useWorkstationStore((s) => s.activeStrategyId);
  const activeDatasetId = useWorkstationStore((s) => s.activeDatasetId);
  const dateRange = useWorkstationStore((s) => s.dateRange);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [draftState, setDraftState] = useState<{
    sourceId: string;
    data: StrategyDefinition;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    void initStrategies();
    void initDatasets();
  }, [initStrategies, initDatasets]);

  const activeStrategy = useMemo(
    () => strategies.find((s) => s.id === activeStrategyId) ?? strategies[0] ?? null,
    [strategies, activeStrategyId]
  );

  const draft = useMemo(() => {
    if (!activeStrategy) return null;
    if (draftState && draftState.sourceId === activeStrategy.id) {
      return draftState.data;
    }
    return activeStrategy;
  }, [activeStrategy, draftState]);

  const setDraft = (next: StrategyDefinition) => {
    setDraftState({ sourceId: next.id, data: next });
  };

  const activeDataset = useMemo(
    () => datasets.find((d) => d.metadata.id === activeDatasetId) ?? datasets[0] ?? null,
    [datasets, activeDatasetId]
  );

  const filteredBars = useMemo(() => {
    if (!activeDataset) return [];
    return activeDataset.bars.filter(
      (b) => b.date >= dateRange.start && b.date <= dateRange.end
    );
  }, [activeDataset, dateRange]);

  const compiledPreview = useMemo(() => {
    if (!draft || filteredBars.length === 0) return null;
    return compileStrategy(draft, filteredBars);
  }, [draft, filteredBars]);

  const handleParamChange = (key: string, value: number) => {
    if (!draft) return;
    const nextParams: Record<string, number> = {};
    for (const p of draft.parameters) {
      nextParams[p.key] = p.key === key ? value : p.value;
    }

    if (draft.metadata.templateId) {
      const rebuilt = buildTemplateWithParams(
        draft.metadata.templateId,
        nextParams,
        draft.backtestConfig
      );
      if (rebuilt) {
        setDraft({
          ...rebuilt,
          id: draft.id,
          metadata: {
            ...draft.metadata,
          },
        });
        return;
      }
    }

    setDraft({
      ...draft,
      parameters: draft.parameters.map((p) =>
        p.key === key ? { ...p, value } : p
      ),
    });
  };

  const handleSave = async () => {
    if (!draft) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await saveStrategy(draft);
      setStatusMsg("Strategy saved to IndexedDB.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save strategy.");
    }
  };

  const handleExportJson = () => {
    if (!draft) return;
    const json = JSON.stringify(draft, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${draft.metadata.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (file: File) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const text = await file.text();
      const imported = await importStrategyJson(text);
      setStatusMsg(`Imported "${imported.metadata.name}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to import JSON.");
    }
  };

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="positive">Phase 3 Active</Badge>
              <Badge variant="default">10 Templates + Declarative Rule AST</Badge>
            </div>
            <h1 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
              Visual Strategy Builder
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Configure starter templates or compose nested AND/OR/NOT trading rules
              with indicator chart overlays and IndexedDB persistence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={importInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportFile(file);
              }}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => importInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              Import JSON
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportJson} disabled={!draft}>
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!draft}
              onClick={() => draft && void duplicateStrategy(draft.id)}
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicate
            </Button>
            <Button variant="primary" size="sm" disabled={!draft} onClick={() => void handleSave()}>
              <Save className="h-3.5 w-3.5" />
              Save Strategy
            </Button>
            <Button asChild variant="primary" size="sm">
              <Link href="/backtest">
                <Play className="h-3.5 w-3.5" />
                Backtest
              </Link>
            </Button>
          </div>
        </div>

        {statusMsg ? (
          <div className="flex items-center gap-2 rounded-md border border-[var(--accent-emerald)]/40 bg-[var(--accent-emerald)]/10 px-3 py-2 text-xs text-[var(--accent-emerald)]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{statusMsg}</span>
          </div>
        ) : null}

        {errorMsg ? (
          <div className="flex items-center gap-2 rounded-md border border-[var(--accent-red)]/40 bg-[var(--accent-red)]/10 px-3 py-2 text-xs text-[var(--accent-red)]">
            <AlertTriangle className="h-4 w-4" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Strategy Library */}
          <Card className="lg:col-span-3">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Workflow className="h-4 w-4 text-[var(--accent-blue)]" />
                <CardTitle>Strategies ({strategies.length})</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="max-h-[780px] space-y-1.5 overflow-y-auto p-2.5">
              {strategies.map((s) => {
                const selected = draft?.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => selectStrategy(s.id)}
                    className={`w-full rounded-md border px-3 py-2 text-left transition-colors cursor-pointer ${
                      selected
                        ? "border-[var(--accent-blue)]/50 bg-[var(--accent-blue)]/10"
                        : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {s.metadata.name}
                      </span>
                      <Badge
                        variant={s.metadata.isTemplate ? "info" : "positive"}
                        className="shrink-0 text-[9px] px-1 py-0"
                      >
                        {s.metadata.isTemplate ? "Template" : "Custom"}
                      </Badge>
                    </div>
                    <div className="mt-1 truncate text-[10px] capitalize text-[var(--text-muted)]">
                      {s.metadata.category.replace("-", " ")}
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* Main Strategy Workspace */}
          {draft ? (
            <div className="space-y-4 lg:col-span-9">
              {/* Metadata & Template Controls */}
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      aria-label="Strategy name"
                      value={draft.metadata.name}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          metadata: { ...draft.metadata, name: e.target.value },
                        })
                      }
                      className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-sm font-semibold text-[var(--text-primary)] focus:border-[var(--accent-blue)] focus:outline-none"
                    />
                    <Badge variant="default" className="capitalize">
                      {draft.metadata.category}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {draft.metadata.isTemplate ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void resetTemplate(draft.id)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset Defaults
                      </Button>
                    ) : (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => void deleteStrategy(draft.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 p-4 text-xs">
                  <p className="text-[var(--text-secondary)]">
                    {draft.metadata.description}
                  </p>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Market Assumptions
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                        {draft.metadata.marketAssumptions}
                      </p>
                    </div>
                    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-amber)]">
                        Known Limitations
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                        {draft.metadata.knownLimitations}
                      </p>
                    </div>
                  </div>

                  {draft.parameters.length > 0 ? (
                    <div className="border-t border-[var(--border-subtle)] pt-3">
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Template Parameters
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {draft.parameters.map((param) => (
                          <div key={param.key}>
                            <label className="block text-[11px] text-[var(--text-secondary)]">
                              {param.label}
                            </label>
                            <input
                              type="number"
                              min={param.min}
                              max={param.max}
                              step={param.step}
                              value={param.value}
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                if (Number.isFinite(v)) {
                                  handleParamChange(param.key, v);
                                }
                              }}
                              className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              {/* Entry & Exit Visual Rule Composers */}
              <Card>
                <CardHeader>
                  <CardTitle>Rule Composer & Human-Readable Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5 p-4">
                  <RuleBuilder
                    title="Entry Logic (Long)"
                    rule={draft.entryRule}
                    onChange={(entryRule) => setDraft({ ...draft, entryRule })}
                  />
                  <RuleBuilder
                    title="Exit Logic"
                    rule={draft.exitRule}
                    onChange={(exitRule) => setDraft({ ...draft, exitRule })}
                  />
                  <div className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 text-xs">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Complete Strategy Summary
                    </div>
                    <div className="font-num mt-1 text-[var(--text-primary)]">
                      ENTER LONG when [{summarizeRuleNode(draft.entryRule)}] · EXIT when [
                      {summarizeRuleNode(draft.exitRule)}]
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Execution & Risk Configuration Panel */}
              <Card>
                <CardHeader>
                  <CardTitle>Execution, Sizing & Risk Parameters</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 p-4 text-xs sm:grid-cols-3 lg:grid-cols-4">
                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Initial Capital ($)
                    </label>
                    <input
                      type="number"
                      min={100}
                      step={1000}
                      value={draft.backtestConfig.initialCapital}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          backtestConfig: {
                            ...draft.backtestConfig,
                            initialCapital: Math.max(100, Number(e.target.value) || 10000),
                          },
                        })
                      }
                      className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Execution Timing
                    </label>
                    <select
                      value={draft.backtestConfig.executionTiming}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          backtestConfig: {
                            ...draft.backtestConfig,
                            executionTiming: e.target.value as ExecutionTiming,
                          },
                        })
                      }
                      className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    >
                      <option value="next-open">Next Bar Open (Default)</option>
                      <option value="same-close">Same Bar Close (Bias Warning)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Position Sizing
                    </label>
                    <select
                      value={draft.backtestConfig.positionSizing.mode}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          backtestConfig: {
                            ...draft.backtestConfig,
                            positionSizing: {
                              ...draft.backtestConfig.positionSizing,
                              mode: e.target.value as PositionSizingMode,
                            },
                          },
                        })
                      }
                      className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    >
                      <option value="percent-equity">% of Equity</option>
                      <option value="full-equity">Full Portfolio</option>
                      <option value="fixed-dollar">Fixed Dollar</option>
                      <option value="fixed-quantity">Fixed Shares</option>
                      <option value="atr-volatility">ATR Volatility Sizing</option>
                      <option value="risk-percent">Risk % to Stop Loss</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Sizing Value (frac or $)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min={0.01}
                      value={draft.backtestConfig.positionSizing.value}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          backtestConfig: {
                            ...draft.backtestConfig,
                            positionSizing: {
                              ...draft.backtestConfig.positionSizing,
                              value: Math.max(0.01, Number(e.target.value) || 0.95),
                            },
                          },
                        })
                      }
                      className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Commission Mode
                    </label>
                    <select
                      value={draft.backtestConfig.transactionCosts.commissionMode}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          backtestConfig: {
                            ...draft.backtestConfig,
                            transactionCosts: {
                              ...draft.backtestConfig.transactionCosts,
                              commissionMode: e.target.value as CommissionMode,
                            },
                          },
                        })
                      }
                      className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    >
                      <option value="bps">Basis Points (bps)</option>
                      <option value="percent">Percent (%)</option>
                      <option value="fixed">Fixed ($/order)</option>
                      <option value="none">None</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Commission Value
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={draft.backtestConfig.transactionCosts.commissionValue}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          backtestConfig: {
                            ...draft.backtestConfig,
                            transactionCosts: {
                              ...draft.backtestConfig.transactionCosts,
                              commissionValue: Math.max(0, Number(e.target.value) || 0),
                            },
                          },
                        })
                      }
                      className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Slippage (bps)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={draft.backtestConfig.transactionCosts.slippageBps}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          backtestConfig: {
                            ...draft.backtestConfig,
                            transactionCosts: {
                              ...draft.backtestConfig.transactionCosts,
                              slippageBps: Math.max(0, Number(e.target.value) || 0),
                            },
                          },
                        })
                      }
                      className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Benchmark
                    </label>
                    <select
                      value={draft.backtestConfig.benchmark}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          backtestConfig: {
                            ...draft.backtestConfig,
                            benchmark: e.target.value as BenchmarkMode,
                          },
                        })
                      }
                      className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    >
                      <option value="buy-and-hold">Buy and Hold</option>
                      <option value="cash">Cash (Risk-Free)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Stop Loss % (0 = off)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={95}
                      step={0.5}
                      value={
                        draft.backtestConfig.riskControls.stopLossPct !== null
                          ? draft.backtestConfig.riskControls.stopLossPct * 100
                          : 0
                      }
                      onChange={(e) => {
                        const pct = Number(e.target.value) || 0;
                        setDraft({
                          ...draft,
                          backtestConfig: {
                            ...draft.backtestConfig,
                            riskControls: {
                              ...draft.backtestConfig.riskControls,
                              stopLossPct: pct > 0 ? pct / 100 : null,
                            },
                          },
                        });
                      }}
                      className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Take Profit % (0 = off)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      step={0.5}
                      value={
                        draft.backtestConfig.riskControls.takeProfitPct !== null
                          ? draft.backtestConfig.riskControls.takeProfitPct * 100
                          : 0
                      }
                      onChange={(e) => {
                        const pct = Number(e.target.value) || 0;
                        setDraft({
                          ...draft,
                          backtestConfig: {
                            ...draft.backtestConfig,
                            riskControls: {
                              ...draft.backtestConfig.riskControls,
                              takeProfitPct: pct > 0 ? pct / 100 : null,
                            },
                          },
                        });
                      }}
                      className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Trailing Stop % (0 = off)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={95}
                      step={0.5}
                      value={
                        draft.backtestConfig.riskControls.trailingStopPct !== null
                          ? draft.backtestConfig.riskControls.trailingStopPct * 100
                          : 0
                      }
                      onChange={(e) => {
                        const pct = Number(e.target.value) || 0;
                        setDraft({
                          ...draft,
                          backtestConfig: {
                            ...draft.backtestConfig,
                            riskControls: {
                              ...draft.backtestConfig.riskControls,
                              trailingStopPct: pct > 0 ? pct / 100 : null,
                            },
                          },
                        });
                      }}
                      className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      Max Holding Bars (0 = off)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={2000}
                      value={draft.backtestConfig.riskControls.maxHoldingBars ?? 0}
                      onChange={(e) => {
                        const barsMax = Math.round(Number(e.target.value) || 0);
                        setDraft({
                          ...draft,
                          backtestConfig: {
                            ...draft.backtestConfig,
                            riskControls: {
                              ...draft.backtestConfig.riskControls,
                              maxHoldingBars: barsMax > 0 ? barsMax : null,
                            },
                          },
                        });
                      }}
                      className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Price & Indicator Overlay Preview */}
              <Card>
                <CardHeader>
                  <CardTitle>
                    Price & Indicator Overlays ({activeDataset?.metadata.symbol ?? "Dataset"})
                  </CardTitle>
                  <div className="flex flex-wrap gap-1.5">
                    {compiledPreview?.overlays.map((o) => (
                      <Badge key={o.key} variant="info">
                        {o.label}
                      </Badge>
                    ))}
                    {compiledPreview?.overlays.length === 0 ? (
                      <Badge variant="default">No Price-Scale Overlays</Badge>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="p-3">
                  <PriceOverlayChart
                    bars={filteredBars}
                    overlays={compiledPreview?.overlays ?? []}
                    height={330}
                  />
                </CardContent>
              </Card>
            </div>
          ) : null}
        </div>
      </div>
    </WorkstationShell>
  );
}
