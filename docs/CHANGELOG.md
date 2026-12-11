# BacktestLab — Changelog

## [1.1.0] — Global Market Data & Multi-Provider Upgrade (Phases A–D)
- Added canonical global symbol & exchange normalizer (`resolveSymbolPlan` in `src/lib/data/marketProviders.ts`) supporting US class shares (`BRK.B`), international exchanges (`.NS`, `.BO`, `.L`, `.DE`, `.PA`, `.AS`, `.TO`, `.HK`, `.T`, `.AX`, `.SW`, `.SS`, `.SZ`, `.SI`, `.KS`, `.SA`), indices (`^GSPC`, `^NSEI`), FX, and crypto pairs.
- Added global Yahoo Finance EOD chart adapter (`fetchFromYahoo`), `GBp` pence-to-GBP conversion, currency inference, split+dividend `adjustedClose` extraction, and ordered multi-provider fallback chaining (`fetchMarketDataWithFallback`) in `/api/market-data`.
- Added `/api/market-data/search` autocomplete endpoint (`searchGlobalTickers`) with offline global directory fallback.
- Upgraded `/datasets` with `GlobalTickerFetcher` (live symbol search dropdown, exchange selector, market-type selector, provider/date controls), accurate `"API"` source & currency badges, annualization auto-sync (`marketDataStore.ts`), and 1-click total-return adjusted dataset scaling (`buildAdjustedCloseDatasetBars`).
- Added bounded LRU cache + optional Upstash Redis REST persistent caching in `/api/market-data` and tests in `tests/phase9.globalMarket.test.tsx`.

## [1.0.0] — Phase 8: Production Hardening & Deployment
- Added Phase 8 quantitative edge-case, invariant, and 5,000-bar / 2,000-path performance benchmark suite (`tests/phase8.quant.test.ts`).
- Added full 12-step Playwright end-to-end test suite (`playwright.config.ts`, `tests/e2e/backtestlab.spec.ts`).
- Configured security headers & CSP (`next.config.ts`), `prefers-reduced-motion` accessibility support (`src/app/globals.css`), and GitHub Actions CI workflow (`.github/workflows/ci.yml`).
- Verified `npm audit --omit=dev` (0 vulnerabilities), strict TypeScript, ESLint, Vitest, Playwright E2E, production build, and Vercel deployment.

## [0.8.0] — Phase 7: Market Data Integrations & Professional Exports
- Implemented `/api/market-data` Next.js route with Zod validation, 15-minute server cache, rate limiting, retry backoff, and provider adapters for zero-key Stooq EOD plus optional Twelve Data and Alpha Vantage (`src/lib/data/marketProviders.ts`, `src/app/api/market-data/route.ts`).
- Integrated 1-click EOD stock fetching into Market Data Explorer (`/datasets`).
- Implemented institutional 2-page print-ready PDF tear sheet and complete CSV/JSON export suite (`src/app/reports/page.tsx`, `src/lib/data/exporters.ts`, `@media print` rules in `globals.css`).

## [0.7.0] — Phase 6: Advanced Research Workspace
- Implemented immutable `ExperimentRecord` ledger with dataset content hash, strategy snapshot, engine version, tags, research notes, and IndexedDB persistence (`src/types/experiment.ts`, `src/stores/experimentStore.ts`, `src/app/experiments/page.tsx`).
- Implemented aligned Strategy Comparison engine and workspace (`src/lib/quant/comparison.ts`, `src/app/comparison/page.tsx`) with normalized equity curves, comparative drawdowns, risk-return scatter, correlation matrix, and currency/frequency/dataset incompatibility warnings.
- Updated Overview Dashboard (`/dashboard`) to dynamically reflect persisted datasets, strategies, experiments, and latest backtest metrics.
- Added separately tested multi-asset portfolio foundation (`src/lib/quant/portfolioMultiAsset.ts`) supporting equal-weight, custom weights, inverse-volatility risk parity, and periodic rebalancing.

## [0.6.0] — Phase 5: Monte Carlo, Stress Testing & Optimization
- Implemented seeded Monte Carlo simulation engine (`src/lib/quant/monteCarlo.ts`) supporting Trade Permutation, Trade Bootstrap, and Daily Block Bootstrap with terminal VaR/CVaR and drawdown exceedance probabilities.
- Implemented bounded 2D parameter grid optimization and neighbor-stability scoring (`src/lib/quant/optimization.ts`), strictly causal rolling/expanding Walk-Forward Analysis with optional holdout (`src/lib/quant/walkForward.ts`), and 5 hypothetical stress-testing scenarios (`src/lib/quant/stressTesting.ts`).
- Added Web Worker execution with progress reporting and cancellation (`src/workers/quantWorker.ts`, `src/hooks/useQuantWorker.ts`).
- Built Monte Carlo & Stress Testing (`/monte-carlo`) and Optimization & Walk-Forward (`/optimization`) workspaces with fan charts and 2D sensitivity heatmaps.
- Added Phase 5 unit and UI tests (`tests/phase5.test.tsx`).

## [0.5.0] — Phase 4: Institutional Performance & Risk Analytics
- Implemented statistical, risk, and performance metric modules (`src/lib/quant/statistics.ts`, `src/lib/quant/risk.ts`, `src/lib/quant/metrics.ts`) covering CAGR, Sharpe, Sortino, Calmar, Information Ratio, Beta, Jensen's Alpha, VaR/CVaR, Skewness, Excess Kurtosis, Profit Factor, Expectancy, and compounded monthly/annual return matrices.
- Built shared `useBacktestStore` for cross-workspace synchronization and trade selection.
- Built Performance Analytics (`/analytics`) and Risk Analytics (`/risk`) with underwater drawdown curves, monthly return heatmaps, rolling 30/60/90 analytics, trade/daily return distributions, cash vs. invested capital, cumulative transaction costs, benchmark scatterplots, and synchronized TanStack Table trade ledger.
- Added reference and integration tests (`tests/phase4.test.tsx`).

## [0.4.0] — Phase 3: Visual Strategy Builder
- Added typed declarative Rule AST schema and Zod validator (`src/types/strategy.ts`, `src/lib/validation/strategySchema.ts`).
- Implemented causal Rule AST compiler, human-readable logic summarizer, and price-scale overlay extractor (`src/lib/quant/ruleCompiler.ts`).
- Implemented all 10 documented starter strategy templates with parameterized builders (`src/lib/quant/strategyTemplates.ts`).
- Added IndexedDB strategy persistence and management store supporting save, duplicate, rename, delete, reset, and JSON import/export (`src/stores/strategyStore.ts`).
- Built Visual Strategy Builder (`/strategy-builder`) with nested `AND`/`OR`/`NOT` rule editor (`RuleBuilder.tsx`), Lightweight Charts indicator overlay preview (`PriceOverlayChart.tsx`), and full execution/risk parameter configuration; integrated custom/template strategies directly into `/backtest`.

## [0.3.0] — Phase 2: Quantitative Backtesting Engine
- Implemented 14 technical indicators with documented warm-up `null` behavior and Wilder's smoothing for RSI and ATR (`src/lib/quant/indicators.ts`).
- Built pure TypeScript causal bar-by-bar simulation engine enforcing `t` close → `t+1` open execution by default, plus optional `same-close` mode with explicit lookahead warning (`src/lib/quant/engine.ts`).
- Implemented directional slippage, multi-mode commissions, 6 position-sizing modes, gap-aware SL/TP/trailing-stop evaluation (`stop-first` conservative policy), auditable portfolio ledger, and buy-and-hold / cash benchmarks (`execution.ts`, `portfolio.ts`, `benchmark.ts`).
- Built interactive Backtest Lab runner (`/backtest`) with live strategy vs. benchmark Lightweight Charts equity curve and executed trade table.
- Added reference and invariant test suite (`tests/phase2.test.ts`).

## [0.2.0] — Phase 1: Market Data Infrastructure
- Defined typed OHLCV, dataset metadata, validation report, and gap diagnostics contracts (`src/types/market.ts`).
- Implemented strict OHLCV validator, date parser, alias column auto-mapper, FNV-1a content hash, and gap detector (`src/lib/validation/ohlcvValidator.ts`).
- Added 8 deterministic synthetic market-regime presets clearly labeled as synthetic (`src/lib/data/sampleDatasets.ts`).
- Added CSV/JSON drag-and-drop importer with Papa Parse, manual column mapping, formula-injection-safe CSV export, and IndexedDB persistence (`src/lib/data/importers.ts`, `src/lib/storage/indexedDb.ts`, `src/stores/marketDataStore.ts`).
- Built Market Data Explorer (`/datasets`) with Lightweight Charts candlestick + volume chart, Recharts daily returns histogram, gap report, and TanStack Table v8 ledger.
- Linked `SourodipC18/backtest-lab` to Vercel (`prj_uQRRTuDwlGWEe9pnPz3ypcosOrCt`).

## [0.1.0] — Phase 0: Project Foundation & Design System
- Initialized project architecture, strict TypeScript configuration, Tailwind design tokens, and engineering documentation.
- Implemented collapsible workstation sidebar, global topbar, theme switcher (dark default + light mode), command palette (`Cmd/Ctrl+K`), and core UI primitives.
- Built premium landing page (`/`) and workstation dashboard shell (`/dashboard`) plus clearly labeled planned workspace routes for Phases 1–7.
