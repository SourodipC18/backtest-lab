# BacktestLab — Phase Status Tracker

Status Legend: `Not started` | `In progress` | `Implemented` | `Tested` | `Verified` | `Blocked`

| Phase | Name | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Project Foundation & Design System | `Verified` | Next.js 16 + TS strict + Tailwind v4 + layout shell, docs, 10 Vitest tests, lint & build verified; note: Electron webview snapshot tool unavailable, verified via RTL + HTTP 200 live server checks |
| **Phase 1** | Market Data Infrastructure | `Verified` | OHLCV schema, 8 deterministic synthetic regimes, CSV/JSON validator, IndexedDB store, and Market Data Explorer verified |
| **Phase 2** | Quantitative Backtesting Engine | `Verified` | 14 indicators, causal bar-by-bar engine, portfolio accounting, costs, risk stops, benchmarks & interactive terminal verified |
| **Phase 3** | Visual Strategy Builder | `Verified` | 10 templates, typed Rule AST, causal compiler, IndexedDB strategy persistence & price overlays verified |
| **Phase 4** | Institutional Performance & Risk Analytics | `Verified` | Full metrics/risk/statistics engine, monthly heatmap, rolling 30/60/90 charts, underwater drawdown, and synchronized trade ledger verified |
| **Phase 5** | Monte Carlo, Stress Testing & Optimization | `Verified` | Seeded 3-method Monte Carlo, Web Worker cancellation, 2D parameter sensitivity heatmap, leak-free walk-forward & stress tests verified |
| **Phase 6** | Advanced Research Workspace | `Verified` | Immutable experiment ledger, aligned strategy comparison, dynamic dashboard, and multi-asset foundation verified |
| **Phase 7** | Market Data Integrations & Professional Exports | `Verified` | `/api/market-data` adapters (Stooq zero-key + Twelve Data / Alpha Vantage), 2-page print PDF tear sheet, and CSV/JSON exports verified |
| **Phase 8** | Production Hardening & Deployment | `Verified` | Quant edge-case suite, Playwright E2E, CSP security headers, npm audit, CI workflow, and Vercel production build verified |
