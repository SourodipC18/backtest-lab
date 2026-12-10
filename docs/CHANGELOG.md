# BacktestLab — Changelog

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
