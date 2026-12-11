# BacktestLab — Testing Strategy

## Tooling & Commands
- **Unit & Quantitative Reference Tests:** Vitest (`npm run test`)
- **Component & UI Integration Tests:** React Testing Library (`@testing-library/react`)
- **End-to-End Browser Tests:** Playwright (`npm run test:e2e`)
- **Static Checks:** TypeScript (`npm run typecheck`), ESLint (`npm run lint`), Production Build (`npm run build`)

## Quantitative Verification Standards
- Hand-calculated reference fixtures for all 14 technical indicators (`tests/phase2.test.ts`) and institutional ratios (`tests/phase4.test.tsx`).
- Conservation invariants: `equity === cash + positionQty * close`, non-negative cash, no duplicate orders.
- Anti-lookahead invariant: mutating future bars `t+1..T` never alters signals or fills at or before bar `t` (`tests/phase2.test.ts`, `tests/phase5.test.tsx`).
- Reproducibility invariant: identical inputs and random seeds produce bit-identical backtest and Monte Carlo outputs (`tests/phase5.test.tsx`).
- Edge-case & benchmark suite: constant/monotonic markets, unclosed positions, non-finite rejection, 5,000-bar & 2,000-path runtime benchmarks (`tests/phase8.quant.test.ts`).
- Global market data suite: multi-exchange symbol normalization (`BRK.B`, `.NS`, `.L`, `.HK`, FX, crypto, indices), Stooq-to-Yahoo fallback, `GBp` → `GBP` conversion, `/api/market-data/search`, and total-return scaling (`tests/phase9.globalMarket.test.tsx`).
- 12-step headless Chromium E2E workflow covering landing, sample datasets, CSV upload, strategy builder, backtesting, analytics, risk, Monte Carlo, optimization, experiment saving, strategy comparison, and report export (`tests/e2e/backtestlab.spec.ts`).
