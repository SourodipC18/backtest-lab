# BacktestLab — System Architecture

## 1. Layering & Boundaries

BacktestLab enforces a strict separation between quantitative computation, state/persistence, and React presentation:

1. **Quantitative Core (`src/lib/quant/`)**
   - Pure TypeScript modules with zero React/DOM dependencies.
   - Deterministic execution via seeded PRNG and explicit bar ordering.
   - Independently testable under Vitest and executable inside Web Workers.
2. **Data & Validation (`src/lib/data/`, `src/lib/validation/`)**
   - Strongly typed OHLCV schemas validated with Zod.
   - Deterministic synthetic dataset generators (clearly labeled synthetic).
   - Streaming/chunked CSV & JSON parsing with strict structural checks.
3. **Client Persistence (`src/lib/storage/`)**
   - **IndexedDB:** Stores imported datasets, saved strategies, and immutable experiment records.
   - **LocalStorage:** Stores lightweight UI preferences (theme, sidebar collapse state, active selections).
4. **State Orchestration (`src/stores/`)**
   - Zustand stores bridge persisted state, active research context (dataset, strategy, date range), and Web Worker execution status.
5. **Presentation (`src/app/`, `src/components/`)**
   - Next.js App Router pages for each workstation module.
   - Reusable financial workstation components (`ui/`, `layout/`, `charts/`, `financial/`, `strategy/`, `analytics/`).
6. **Server API Routes (`src/app/api/`)**
   - Optional historical market data adapter endpoint (`/api/market-data`) with server-side caching, validation, and rate limiting.

## 2. Directory Structure

```text
backtest-lab/
├── src/
│   ├── app/
│   │   ├── page.tsx                 # Landing & Workstation Entry
│   │   ├── dashboard/               # Research Overview Dashboard
│   │   ├── datasets/                # Market Data Explorer (Phase 1)
│   │   ├── strategy-builder/        # Visual Strategy Builder (Phase 3)
│   │   ├── backtest/                # Backtest Lab Terminal (Phase 2/4)
│   │   ├── analytics/               # Performance & Risk Analytics (Phase 4)
│   │   ├── monte-carlo/             # Monte Carlo & Stress Testing (Phase 5)
│   │   ├── optimization/            # Parameter Optimization & Walk-Forward (Phase 5)
│   │   ├── comparison/              # Multi-Strategy Comparison (Phase 6)
│   │   ├── experiments/             # Experiment History (Phase 6)
│   │   ├── reports/                 # Tear Sheets & Exports (Phase 7)
│   │   ├── settings/                # Conventions & Preferences (Phase 0+)
│   │   └── api/                     # Server Routes (Phase 7)
│   ├── components/
│   │   ├── ui/                      # Design system primitives
│   │   ├── layout/                  # App shell, sidebar, topbar, command palette
│   │   ├── charts/                  # Financial & statistical chart wrappers
│   │   ├── financial/               # KPI tiles, trade tables, metric cards
│   │   ├── strategy/                # Strategy builder & rule composer UI
│   │   └── analytics/               # Analytics & tear-sheet views
│   ├── lib/
│   │   ├── quant/                   # Pure TS quantitative simulation engine
│   │   ├── data/                    # Sample datasets & CSV/JSON parsers
│   │   ├── validation/              # Zod schemas & OHLCV integrity checks
│   │   ├── storage/                 # IndexedDB & LocalStorage wrappers
│   │   └── utils/                   # Formatting, math helpers, class merging
│   ├── workers/                     # Web Workers (MC, optimization, parsing)
│   ├── stores/                      # Zustand workstation stores
│   ├── hooks/                       # Shared React hooks
│   └── types/                       # Shared TypeScript domain contracts
├── public/datasets/                 # Static sample datasets (if needed)
├── tests/                           # Unit, integration, and E2E test suites
└── docs/                            # Engineering & methodology documentation
```

## 3. Design System Tokens

- **Themes:** Dark mode (default) and Light mode via CSS variables + `data-theme` / `class="dark"`.
- **Surfaces (Dark):** Midnight-black canvas (`#090b10`), charcoal panels (`#0f131a`), elevated cards (`#151a24`), hairline borders (`#222938`).
- **Semantic Accents:**
  - Positive performance: Emerald/Teal (`#10b981`)
  - Negative performance: Muted Red (`#ef4444`)
  - Primary analytical actions: Electric Blue (`#3b82f6`)
  - Risk / Bias warnings: Amber (`#f59e0b`)
- **Typography:** Inter / Geist Sans for UI, Geist Mono / JetBrains Mono with `tabular-nums` for all financial figures, prices, ratios, and timestamps.
