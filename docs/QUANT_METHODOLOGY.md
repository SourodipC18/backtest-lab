# BacktestLab — Quantitative Methodology

This document defines the mathematical and simulation conventions used across BacktestLab. All quantitative implementations in `src/lib/quant/` must conform to these specifications.

---

## 1. Technical Indicators & Warm-Up Conventions

- Every indicator returns `null` (unavailable) during its warm-up window rather than fabricating zeros.
- All indicators are strictly causal at index `t`: only bars `0..t` are visible.
- **SMA(n):** Arithmetic mean of the last `n` valid values. Warm-up: `n - 1` bars (first valid at index `n - 1`).
- **EMA(n):** Smoothing multiplier `k = 2 / (n + 1)`. Seeded with `SMA(n)` at index `n - 1`, then `EMA_t = price_t * k + EMA_{t-1} * (1 - k)`.
- **WMA(n):** Linearly weighted mean with weights `1..n` over the last `n` observations.
- **RSI(n):** Uses Wilder's smoothing (`alpha = 1 / n`) initialized with the simple mean of gains and losses over the first `n` price changes (first valid at index `n`). Edge cases: `avgLoss === 0` and `avgGain > 0` -> `100`; both `0` -> `50`.
- **ATR(n):** True Range `TR_t = max(H_t - L_t, |H_t - C_{t-1}|, |L_t - C_{t-1}|)` for `t >= 1` (`H_0 - L_0` for `t = 0`), smoothed via Wilder's RMA (`alpha = 1 / n`) initialized with SMA of the first `n` TR values.
- **Bollinger Bands(n, m):** Middle = `SMA(n)`, Upper/Lower = `SMA(n) ± m * PopulationStdDev(n)`.
- **MACD(fast, slow, signal):** `MACD Line = EMA(fast) - EMA(slow)`, `Signal Line = EMA(signal)` of valid MACD values, `Histogram = MACD Line - Signal Line`.
- **ROC(n) / Momentum(n):** `ROC_t = (P_t / P_{t-n}) - 1`, `Momentum_t = P_t - P_{t-n}`.
- **Rolling StdDev / Historical Volatility(n):** Sample standard deviation of log or simple returns over `n` observations; annualized by `sqrt(N)`.

---

## 2. Execution Sequence & Anti-Lookahead Policy

Default execution sequence at bar `t`:

1. Process pending orders queued from bar `t-1` at bar `t` **Open** (or optional `Same Bar Close` with explicit bias warning).
2. Apply slippage (worsening execution price by direction: buy higher, sell lower) and commissions.
3. Update cash and position quantity; reject orders that violate non-negative cash in cash-only mode.
4. Evaluate eligible stop-loss, take-profit, and trailing-stop levels on bar `t` OHLC using a documented conservative policy (if both SL and TP lie within bar `t` `[low, high]`, assume stop-loss executes first; gap opens beyond trigger fill at bar `t` open adjusted for slippage).
5. Mark open position to bar `t` **Close**.
6. Compute total portfolio equity (`cash + positionQty * close_t`).
7. Evaluate strategy entry/exit signals using data available up to bar `t` close.
8. Queue resulting orders for bar `t+1`.
9. Record portfolio snapshot for bar `t`.

---

## 3. Financial Metric Conventions

Let `N` be the selected annualization factor (default `252` for daily equity data, `365` for daily 24/7 crypto data).

- **Simple Periodic Return:** `r_t = E_t / E_{t-1} - 1`
- **Total Return:** `E_final / E_initial - 1`
- **CAGR:** `(E_final / E_initial)^(1 / Years) - 1`, where `Years = elapsedCalendarDays / 365.25` (returns `null` if elapsed days `<= 0` or equity `<= 0`).
- **Annualized Volatility:** `SampleStdDev(r) * sqrt(N)`
- **Periodic Risk-Free Rate:** `r_f_periodic = (1 + R_f_annual)^(1 / N) - 1`
- **Sharpe Ratio:** `(Mean(r - r_f_periodic) / SampleStdDev(r - r_f_periodic)) * sqrt(N)` (`null` if `StdDev === 0` or `< 2` observations).
- **Downside Deviation (Target `T`, default `r_f_periodic` or `0`):** `sqrt(Mean(min(r_t - T, 0)^2))`
- **Sortino Ratio:** `(Mean(r - T) / DownsideDeviation) * sqrt(N)` (`null` if `DownsideDeviation === 0`).
- **Drawdown:** `DD_t = E_t / max_{0 <= k <= t}(E_k) - 1`
- **Maximum Drawdown:** `min_t(DD_t)` (negative or zero; reported alongside start, trough, recovery dates, and duration).
- **Calmar Ratio:** `CAGR / abs(MaxDrawdown)` (`null` if `MaxDrawdown === 0` or `CAGR === null`).
- **Profit Factor:** `GrossProfit / abs(GrossLoss)` (`null` when `GrossLoss === 0`). Breakeven trades (`netPnl === 0`) are counted in total trades but excluded from winning/losing counts, or explicitly documented as neutral.
- **Expectancy:** `P(win) * AvgWin - P(loss) * AvgLossMagnitude`.
- **Beta & Jensen's Alpha:** `Beta = Cov(r_strategy, r_bench) / Var(r_bench)`; `Alpha_annual = (Mean(r_s - r_f) - Beta * Mean(r_b - r_f)) * N`.
- **Information Ratio:** `(Mean(r_s - r_b) / SampleStdDev(r_s - r_b)) * sqrt(N)`.
- **Compounded Monthly / Annual Returns:** `prod_{t in period}(1 + r_t) - 1`. Missing periods are marked `N/A`, never `0`.
