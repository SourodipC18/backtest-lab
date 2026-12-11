# BacktestLab — Data Conventions

## 1. OHLCV Bar Schema

Each bar stores:
- `timestamp`: Unix epoch milliseconds (UTC normalized)
- `date`: ISO date string (`YYYY-MM-DD`) for daily bars
- `open`, `high`, `low`, `close`: Positive finite numbers
- `volume`: Non-negative finite number (default `0` if absent, flagged in metadata)
- `adjustedClose` (optional): Adjusted closing price when provided

## 2. Dataset Metadata

Every dataset records:
- `id`, `name`, `symbol`, `currency` (`USD`, `EUR`, `BTC`, etc.)
- `marketType`: `equity` | `etf` | `crypto` | `forex` | `index` | `synthetic`
- `frequency`: `1d` (initial default; schema extensible to intraday)
- `source`: `synthetic-preset` | `csv-upload` | `json-upload` | `api-fetch`
- `isSynthetic`: boolean (synthetic datasets must always carry a visible badge)
- `adjustmentMethod`: `raw` | `split-adjusted` | `total-return-adjusted` | `unknown`
- `contentHash`: deterministic hash for experiment reproducibility

## 3. Validation Rules

- Reject non-finite or non-positive (`<= 0`) OHLC prices.
- Enforce `high >= max(open, close)` and `low <= min(open, close)` and `high >= low`.
- Enforce `volume >= 0` when present.
- Detect duplicate timestamps and unsorted rows; report rejected rows explicitly without silently inventing bars or prices.
- Missing trading days/gaps are preserved and reported rather than forward-filled with fabricated prices.

## 4. Global Ticker & Provider Normalization

- Canonical ticker symbols normalize across providers (`resolveSymbolPlan`): e.g. `BRK.B` → `brk-b.us` (Stooq) / `BRK-B` (Yahoo); `700` on `HK` → `0700.HK`; `RELIANCE.NS` → `RELIANCE.NS` (`INR`, routed to Yahoo/Twelve Data).
- London `.L` quotes delivered in `GBp` (pence) are scaled by `/ 100` to `GBP` with an explicit validation warning.
- Fetched datasets preserve raw OHLC plus optional `adjustedClose`, allowing users to create an explicit proportional total-return rescaled copy (`buildAdjustedCloseDatasetBars`) without silently overwriting raw prices.
