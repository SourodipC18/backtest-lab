# BacktestLab — Master Development Plan

**Product:** BacktestLab — Quantitative Research Workstation  
**Stack:** Next.js (App Router), React, TypeScript (strict), Tailwind CSS, Radix UI / shadcn-style primitives, Lucide Icons, Motion (`motion/react`), Lightweight Charts, Recharts, TanStack Table, Zustand, Zod, Papa Parse, React Hook Form, Vitest, React Testing Library, Playwright.

---

## Architectural Principles & Identified Risks

1. **Strict Separation of Quantitative Engine & UI**
   - `src/lib/quant/` must have zero React, DOM, or browser storage imports.
   - All simulation, indicator, metric, Monte Carlo, and optimization code must run identically in Node (Vitest), Web Workers, and browser runtime.
2. **Lookahead Bias & Accounting Invariants**
   - Signal generation on bar `t` close executes at bar `t+1` open by default.
   - `Same Bar Close` execution is gated behind an explicit bias warning.
   - Cash + marked-to-market positions must always reconcile to portfolio equity at every bar.
3. **Zero-API-Key Local-First Guarantee**
   - Core backtesting, CSV/JSON ingestion, built-in datasets, IndexedDB persistence, Monte Carlo, optimization, comparisons, and PDF/CSV/JSON exports must work 100% locally without external API keys or authentication.
4. **Heavy Computation Responsiveness**
   - Large CSV parsing (Papa Parse worker/chunking) and Monte Carlo / parameter optimization workloads must execute off the main thread in Web Workers with cancellation support.
5. **Compatibility Risks**
   - Next.js App Router SSR vs browser-only libraries (`lightweight-charts`, `IndexedDB`, `Web Workers`): wrap chart/worker consumers in `"use client"` components with dynamic imports or mounted guards.
   - React 19 + charting/animation libraries: verify peer dependencies and strict TypeScript types during `npm install` and `next build`.

---

## Phase Roadmap & Checklists

### Phase 0 — Project Foundation & Design System
- [x] Initialize Next.js App Router + TypeScript strict mode + Tailwind CSS + ESLint + Vitest.
- [x] Create modular folder structure (`src/app`, `src/components`, `src/lib`, `src/stores`, `src/workers`, `src/hooks`, `src/types`, `public/datasets`, `tests`, `docs`).
- [x] Establish **BacktestLab — Quantitative Research Workstation** design tokens (charcoal/midnight surfaces, emerald positive, muted red negative, electric blue analytical actions, amber warnings, light & dark themes with dark default, tabular monospaced figures).
- [x] Build collapsible left sidebar covering all 12 research workspaces (marking unfinished phases clearly as `Planned`).
- [x] Build global top bar (active dataset, active strategy, date range, command palette trigger `Cmd/Ctrl+K`, app status, theme switch, Run Backtest CTA).
- [x] Build shared UI primitives (buttons, badges, cards, panels, tooltips, skeletons, empty/error states, command palette, theme provider).
- [x] Build initial Overview / Landing experience (`/` and `/dashboard`) and route stubs for planned phases.
- [x] Document architecture, methodology, data conventions, testing, deployment, and development commands.
- [x] Verify: TypeScript strict check, ESLint, Vitest smoke tests, Next.js production build, and live local UI verification.

### Phase 1 — Market Data Infrastructure
- [x] Strongly typed OHLCV & dataset metadata models (`src/types/market.ts`).
- [x] Deterministic synthetic sample datasets covering 8 market regimes (clearly labeled synthetic).
- [x] CSV & JSON drag-and-drop importer with Papa Parse, column auto-detection & manual mapping, validation report, duplicate/missing-bar detection.
- [x] IndexedDB persistence (`src/lib/storage/`) for datasets.
- [x] Market Data Explorer (`/datasets`): interactive candlestick + volume chart, stats, searchable table, missing-data report, daily returns histogram, export/delete.
- [x] Unit & integration tests for OHLCV validation and ingestion.

### Phase 2 — Quantitative Backtesting Engine
- [x] Technical indicators (`indicators.ts`): SMA, EMA, WMA, RSI (Wilder), ATR (Wilder), Bollinger Bands, MACD, ROC, Momentum, Rolling StdDev, Highest High/Lowest Low, Historical Volatility, Drawdown, Volume MA.
- [x] Deterministic bar-by-bar simulation engine (`engine.ts`) with causal execution (`t` close -> `t+1` open) and optional same-bar-close warning mode.
- [x] Portfolio accounting (`portfolio.ts`), position sizing, transaction costs (%, bps, fixed, min, slippage), risk controls (stop-loss, take-profit, trailing stop, max holding, max drawdown halt).
- [x] Benchmark engine (`benchmark.ts`): Buy-and-hold & cash benchmarks.
- [x] Comprehensive reference & invariant unit tests.

### Phase 3 — Visual Strategy Builder
- [x] 10 starter strategy templates with full parameter schemas, rationale, and limitations.
- [x] Typed declarative rule AST (`AND`, `OR`, `NOT`, comparisons, crossovers, pct change) — no `eval`.
- [x] Strategy Builder workspace (`/strategy-builder`) with parameter controls, execution/risk configuration, indicator overlays, and human-readable logic summary.
- [x] IndexedDB strategy persistence + JSON import/export.

### Phase 4 — Institutional Performance & Risk Analytics
- [ ] Full return, risk, risk-adjusted, and trade statistics (`metrics.ts`, `risk.ts`, `statistics.ts`).
- [ ] Interactive Backtest Lab (`/backtest`), Performance Analytics (`/analytics`), Risk Analytics (`/analytics` / dedicated risk views): equity curve, underwater drawdown, monthly heatmap, rolling metrics, distributions, synchronized trade ledger.
- [ ] Hand-calculated financial reference tests.

### Phase 5 — Monte Carlo, Stress Testing & Optimization
- [ ] 3 Monte Carlo methods (Trade Permutation, Trade Bootstrap, Block Bootstrap) in Web Worker with seeded PRNG & cancellation.
- [ ] Equity fan chart, tail-risk VaR/CVaR, drawdown exceedance probabilities (`/monte-carlo`).
- [ ] Grid parameter sensitivity engine + 2D Sharpe/metric heatmap + chronological Walk-Forward Analysis (`/optimization`).
- [ ] Stress-testing scenarios (cost shock, slippage shock, delayed execution, volatility/gap shocks).

### Phase 6 — Advanced Research Workspace
- [ ] Strategy Comparison (`/comparison`) with aligned evaluation periods & incompatibility warnings.
- [ ] Immutable Experiment History (`/experiments`) with dataset hash, seed, tags, notes, reproducibility.
- [ ] Dynamic Overview Dashboard (`/dashboard`) driven exclusively by actual user experiments.
- [ ] Extensible multi-asset portfolio foundation (separately tested).

### Phase 7 — Market Data Integrations & Professional Exports
- [ ] Next.js `/api/market-data` route with provider adapters, validation, caching, rate limiting, and no-key/optional-key support.
- [ ] Print-ready 2-page institutional PDF tear sheet (`/reports`).
- [ ] CSV (with formula-injection protection) & JSON exports.
- [ ] Optional cloud sync architecture (non-blocking).

### Phase 8 — Production Hardening & Deployment
- [ ] Full quantitative invariant & lookahead test suite.
- [ ] Playwright end-to-end suite covering all 12 critical user workflows.
- [ ] Performance benchmarking, security & accessibility audit, CSP, CI workflow.
- [ ] Production build & Vercel deployment verification.
