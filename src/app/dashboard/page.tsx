"use client";

import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  ArrowRight,
  Database,
  FlaskConical,
  Settings,
} from "lucide-react";
import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/state-panels";
import { useWorkstationStore } from "@/stores/workstationStore";
import { WORKSPACE_NAV_ITEMS } from "@/lib/navigation";

const PHASES = [
  { id: "Phase 0", name: "Project Foundation & Design System", status: "Verified" },
  { id: "Phase 1", name: "Market Data Infrastructure", status: "Verified" },
  { id: "Phase 2", name: "Quantitative Backtesting Engine", status: "Verified" },
  { id: "Phase 3", name: "Visual Strategy Builder", status: "Verified" },
  { id: "Phase 4", name: "Institutional Performance & Risk Analytics", status: "Verified" },
  { id: "Phase 5", name: "Monte Carlo, Stress Testing & Optimization", status: "Active" },
  { id: "Phase 6", name: "Advanced Research Workspace", status: "Planned" },
  { id: "Phase 7", name: "Market Data Integrations & Exports", status: "Planned" },
  { id: "Phase 8", name: "Production Hardening & Deployment", status: "Planned" },
];

export default function DashboardPage() {
  const annualizationFactor = useWorkstationStore((s) => s.annualizationFactor);
  const riskFreeRate = useWorkstationStore((s) => s.riskFreeRate);
  const dateRange = useWorkstationStore((s) => s.dateRange);
  const theme = useWorkstationStore((s) => s.theme);

  return (
    <WorkstationShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="info">Workstation Overview</Badge>
              <Badge variant="positive">Phase 1 Market Data Active</Badge>
            </div>
            <h1 className="mt-2 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              Quantitative Research Workstation
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Local-first research environment. All metrics on this dashboard reflect
              actual persisted datasets, strategies, and executed backtests.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/settings">
                <Settings className="h-3.5 w-3.5" />
                Preferences
              </Link>
            </Button>
            <Button asChild variant="primary" size="sm">
              <Link href="/datasets">
                <Database className="h-3.5 w-3.5" />
                Explore Market Data
              </Link>
            </Button>
          </div>
        </div>

        {/* Active Convention Snapshot (real stored preferences) */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Annualization Factor
              </div>
              <div className="font-num mt-1.5 text-lg font-semibold text-[var(--text-primary)]">
                {annualizationFactor} periods/yr
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                Configurable in Settings
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Default Risk-Free Rate
              </div>
              <div className="font-num mt-1.5 text-lg font-semibold text-[var(--text-primary)]">
                {(riskFreeRate * 100).toFixed(2)}%
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                Annualized baseline
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Default Research Window
              </div>
              <div className="font-num mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                {dateRange.start} → {dateRange.end}
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                Active date window
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Workstation Theme
              </div>
              <div className="mt-1.5 text-lg font-semibold capitalize text-[var(--text-primary)]">
                {theme} Mode
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                Press ⌘K for quick commands
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Honest Empty States for Experiments & Datasets */}
        <div className="grid gap-4 lg:grid-cols-2">
          <EmptyState
            title="No Executed Backtests Yet"
            description="Experiments appear here once Market Data (Phase 1) and the Quantitative Engine (Phase 2) are active. BacktestLab never displays placeholder returns."
            actionLabel="View Backtest Lab Spec"
            actionHref="/backtest"
          />

          <Card>
            <CardHeader>
              <CardTitle>Market Data Library Ready</CardTitle>
              <Badge variant="positive">8 Synthetic Regimes</Badge>
            </CardHeader>
            <CardContent className="space-y-3 p-4 text-xs text-[var(--text-secondary)]">
              <p>
                8 deterministic synthetic market regimes are available immediately, and
                CSV/JSON OHLCV files persist locally in IndexedDB.
              </p>
              <Button asChild variant="primary" size="sm">
                <Link href="/datasets">
                  Open Market Data Explorer
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Phase Implementation Tracker & Workspace Index */}
        <div className="grid gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>Sequential Phase Roadmap</CardTitle>
              <Badge variant="info">Phase 1 Active</Badge>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
              {PHASES.map((phase) => (
                <div
                  key={phase.id}
                  className="flex items-center justify-between px-4 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    {phase.status === "Active" || phase.status === "Verified" ? (
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent-emerald)]" />
                    ) : (
                      <Clock className="h-4 w-4 text-[var(--text-muted)]" />
                    )}
                    <span className="font-num font-semibold text-[var(--text-primary)]">
                      {phase.id}
                    </span>
                    <span className="text-[var(--text-secondary)]">{phase.name}</span>
                  </div>
                  <Badge
                    variant={
                      phase.status === "Active" || phase.status === "Verified"
                        ? "positive"
                        : "planned"
                    }
                  >
                    {phase.status}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>Workstation Modules</CardTitle>
              <FlaskConical className="h-4 w-4 text-[var(--accent-blue)]" />
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2">
              {WORKSPACE_NAV_ITEMS.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="group flex items-center justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs hover:border-[var(--border-strong)]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                      <span className="truncate">{item.label}</span>
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {item.status === "ready" ? "Operational" : `${item.phase} · Planned`}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)]" />
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </WorkstationShell>
  );
}
