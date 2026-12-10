# BacktestLab — Testing Strategy

## Tooling
- **Unit & Quantitative Reference Tests:** Vitest (`npm run test`)
- **Component & UI Integration Tests:** React Testing Library (`@testing-library/react`)
- **End-to-End Browser Tests:** Playwright (`npm run test:e2e`, Phase 8+)
- **Static Checks:** TypeScript (`npm run typecheck`), ESLint (`npm run lint`), Production Build (`npm run build`)

## Quantitative Verification Standards
- Hand-calculated reference fixtures for all technical indicators and financial ratios.
- Conservation invariants: `equity === cash + positionQty * close`, no negative cash, no duplicate orders.
- Anti-lookahead invariant: mutating future bars `t+1..T` must never alter signals or fills at or before bar `t`.
- Reproducibility invariant: identical inputs and random seeds must produce bit-identical outputs.
