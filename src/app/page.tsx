import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Cpu,
  Database,
  Dices,
  FileSpreadsheet,
  GitBranch,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const CORE_CAPABILITIES = [
  {
    icon: Database,
    title: "Validated Market Data",
    phase: "Phase 1",
    description:
      "Ingest CSV/JSON OHLCV files or load deterministic synthetic market regimes with strict integrity checks and IndexedDB persistence.",
  },
  {
    icon: Cpu,
    title: "Causal Bar-by-Bar Engine",
    phase: "Phase 2",
    description:
      "Pure TypeScript execution model enforcing next-bar-open fills by default, realistic slippage, commissions, and gap-aware risk stops.",
  },
  {
    icon: Layers,
    title: "Visual Strategy Composer",
    phase: "Phase 3",
    description:
      "Configure 10 quantitative templates or compose nested AND/OR indicator rules via a declarative, validated rule AST without arbitrary eval.",
  },
  {
    icon: BarChart3,
    title: "Institutional Risk Tear Sheets",
    phase: "Phase 4",
    description:
      "Compute CAGR, Sharpe, Sortino, Calmar, historical VaR/CVaR, drawdown duration, monthly heatmaps, and synchronized trade ledgers.",
  },
  {
    icon: Dices,
    title: "Monte Carlo & Walk-Forward",
    phase: "Phase 5",
    description:
      "Stress-test strategies in Web Workers with trade permutation, block bootstrap, 2D parameter heatmaps, and strict out-of-sample windows.",
  },
  {
    icon: FileSpreadsheet,
    title: "Reproducible Exports",
    phase: "Phase 7",
    description:
      "Export print-ready PDF tear sheets, formula-safe CSV ledgers, and immutable JSON experiment records with dataset hashes and seeds.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Load & Validate Data",
    detail: "Inspect OHLCV integrity, missing bars, and daily return distributions.",
  },
  {
    step: "02",
    title: "Compose Rules & Costs",
    detail: "Set indicator signals, commissions, slippage bps, and position sizing.",
  },
  {
    step: "03",
    title: "Simulate Causally",
    detail: "Execute bar-by-bar signals at t+1 open with full portfolio accounting.",
  },
  {
    step: "04",
    title: "Stress-Test & Export",
    detail: "Evaluate tail risk via Monte Carlo and export verifiable tear sheets.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--accent-blue)]/40 bg-[var(--accent-blue)]/15 text-[var(--accent-blue)]">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-tight">BacktestLab</span>
              <span className="ml-2 hidden text-xs text-[var(--text-muted)] sm:inline">
                Quantitative Research Workstation
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href="/settings">Settings</Link>
            </Button>
            <Button asChild variant="primary" size="sm">
              <Link href="/dashboard">
                Launch Research Terminal
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-terminal-grid border-b border-[var(--border-subtle)]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info">Local-First Quantitative Workstation</Badge>
              <Badge variant="default">Zero API Keys Required</Badge>
              <Badge variant="warning">Phase 0 Foundation Active</Badge>
            </div>

            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-5xl sm:leading-[1.12]">
              Research Smarter. Backtest Deeper. Quantify Everything.
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
              Design systematic trading strategies, evaluate historical performance,
              analyze risk and stress-test investment hypotheses in a professional
              quantitative research workspace.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild variant="primary" size="lg">
                <Link href="/dashboard">
                  Launch Research Terminal
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/backtest">Explore Sample Backtest</Link>
              </Button>
            </div>
          </div>

          {/* Workstation Architecture Preview */}
          <div className="mt-12 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                <span className="h-2 w-2 rounded-full bg-[var(--accent-emerald)]" />
                <span className="font-medium text-[var(--text-primary)]">
                  Workstation Architecture Preview
                </span>
                <span className="text-[var(--text-muted)]">·</span>
                <span className="font-num text-[var(--text-muted)]">
                  Causal Execution: Bar(t) Close → Bar(t+1) Open
                </span>
              </div>
              <Badge variant="default">No Fabricated Metrics</Badge>
            </div>

            <div className="grid gap-px bg-[var(--border-subtle)] lg:grid-cols-12">
              <div className="bg-[var(--bg-surface)] p-4 lg:col-span-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
                  Strategy Configuration
                </div>
                <div className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
                  <div className="flex justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5">
                    <span>Execution Model</span>
                    <span className="font-num text-[var(--text-primary)]">Next Open</span>
                  </div>
                  <div className="flex justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5">
                    <span>Annualization</span>
                    <span className="font-num text-[var(--text-primary)]">252 / 365</span>
                  </div>
                  <div className="flex justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5">
                    <span>Costs & Slippage</span>
                    <span className="font-num text-[var(--text-primary)]">bps + Fixed</span>
                  </div>
                </div>
              </div>

              <div className="bg-[var(--bg-surface)] p-4 lg:col-span-6">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <span>Research Terminal Viewport</span>
                  <span className="font-num text-[var(--text-muted)]">
                    Lightweight Charts + Recharts
                  </span>
                </div>
                <div className="mt-3 flex h-36 flex-col items-center justify-center rounded border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/60 px-4 text-center">
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Live Charts Activate with Phase 1–2 Data & Engine
                  </p>
                  <p className="mt-1 max-w-md text-[11px] text-[var(--text-secondary)]">
                    BacktestLab never renders hardcoded returns or placeholder performance curves.
                    Every equity curve and KPI is computed from an actual backtest run.
                  </p>
                </div>
              </div>

              <div className="bg-[var(--bg-surface)] p-4 lg:col-span-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                  Audit Guarantees
                </div>
                <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-emerald)]" />
                    <span>Zero lookahead bias by default</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-emerald)]" />
                    <span>Strict cash + equity reconciliation</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-emerald)]" />
                    <span>Seeded reproducible Monte Carlo</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
              Workstation Capabilities
            </div>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">
              Engineered for Quantitative Rigor
            </h2>
          </div>
          <p className="max-w-md text-xs text-[var(--text-secondary)]">
            Every module is built sequentially with unit reference tests, invariant checks,
            and transparent methodology documentation.
          </p>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_CAPABILITIES.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="hover:border-[var(--border-strong)] transition-colors">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--accent-blue)]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <Badge variant="planned">{item.phase}</Badge>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Research Workflow */}
      <section className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <GitBranch className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
            Systematic Research Workflow
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((step) => (
              <div
                key={step.step}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4"
              >
                <div className="font-num text-xs font-semibold text-[var(--accent-blue)]">
                  STEP {step.step}
                </div>
                <div className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                  {step.title}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-8 border-t border-[var(--border-subtle)] pt-6 text-[11px] leading-relaxed text-[var(--text-muted)]">
            Methodology Notice: Historical backtests, synthetic market regimes, and
            Monte Carlo resampling are hypothetical analytical tools and do not guarantee
            future performance.
          </p>
        </div>
      </section>
    </div>
  );
}
