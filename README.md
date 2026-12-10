# BacktestLab — Quantitative Research Workstation

BacktestLab is a local-first quantitative research, trading strategy backtesting, portfolio risk analysis, and strategy optimization platform built with Next.js (App Router), TypeScript, Tailwind CSS, and a pure TypeScript simulation engine.

## Core Design Principles

- **Strict Engine Separation:** Quantitative simulation, technical indicators, risk metrics, Monte Carlo resampling, optimization, and walk-forward logic live in `src/lib/quant/` with zero React or DOM dependencies.
- **No Fabricated Statistics:** Every displayed metric originates from actual backtest results; unavailable or undefined ratios render as `N/A`.
- **Anti-Lookahead Execution:** Signals evaluated at bar `t` close execute at bar `t+1` open by default.
- **Zero-API-Key Local-First Operation:** Core research workflows require no authentication, paid subscriptions, or external API keys. Optional `/api/market-data` supports zero-key Stooq EOD history as well as optional `TWELVEDATA_API_KEY` / `ALPHAVANTAGE_API_KEY` server adapters.

## Development Commands

```bash
npm install          # Install dependencies
npm run dev          # Start local development server (http://localhost:3000)
npm run typecheck    # Run strict TypeScript check (tsc --noEmit)
npm run lint         # Run ESLint
npm run test         # Run Vitest unit, quant & RTL integration tests
npm run test:e2e     # Run Playwright Chromium end-to-end tests
npm run build        # Build production Next.js bundle
```

## Documentation

- [Master Development Plan](./docs/MASTER_PLAN.md)
- [Phase Status Tracker](./docs/PHASE_STATUS.md)
- [System Architecture](./docs/ARCHITECTURE.md)
- [Quantitative Methodology](./docs/QUANT_METHODOLOGY.md)
- [Data Conventions](./docs/DATA_CONVENTIONS.md)
- [Testing Strategy](./docs/TESTING.md)
- [Deployment Guide](./docs/DEPLOYMENT.md)
- [Changelog](./docs/CHANGELOG.md)
