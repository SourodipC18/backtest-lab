import { test, expect } from "@playwright/test";

const SAMPLE_CSV = [
  "Date,Open,High,Low,Close,Volume",
  ...Array.from({ length: 80 }, (_, i) => {
    const d = new Date(Date.UTC(2024, 0, 1) + i * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const wave = Math.sin(i / 4) * 8;
    const base = 100 + i * 0.3 + wave;
    const open = base.toFixed(2);
    const close = (base + Math.cos(i / 3) * 1.5).toFixed(2);
    const high = (Math.max(Number(open), Number(close)) + 1.5).toFixed(2);
    const low = (Math.min(Number(open), Number(close)) - 1.5).toFixed(2);
    return `${d},${open},${high},${low},${close},${10000 + i * 100}`;
  }),
].join("\n");

test("BacktestLab End-to-End 12-Step Research Workflow", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  // 1. Open landing page
  await page.goto("/");
  await expect(
    page.getByText("Research Smarter. Backtest Deeper. Quantify Everything.")
  ).toBeVisible();

  await page.getByRole("link", { name: "Launch Research Terminal" }).first().click();
  await expect(page).toHaveURL(/\/dashboard/);

  // 2. Market Data — load sample dataset
  await page.getByRole("link", { name: "Market Data" }).first().click();
  await expect(page).toHaveURL(/\/datasets/);
  await expect(page.getByText("Dataset Library (8)")).toBeVisible();
  await page.getByRole("button", { name: /SYN-TECH/i }).click();
  await expect(
    page.locator("span", { hasText: "Synthetic Technology Growth Equity" })
  ).toBeVisible();

  // 3. Upload a CSV file
  await page.getByRole("button", { name: /Import CSV \/ JSON/i }).click();
  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles({
    name: "e2e_sample.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(SAMPLE_CSV, "utf-8"),
  });
  await expect(page.getByText("Accepted: 80")).toBeVisible();
  await page.getByRole("button", { name: /Import Validated Dataset/i }).click();
  await expect(page.getByText("Dataset Library (9)")).toBeVisible();

  // Switch back to SYN-TECH (longer history for SMA/RSI/Walk-Forward)
  await page.getByRole("button", { name: /SYN-TECH/i }).click();

  // 4 & 5. Strategy Builder — select strategy and modify parameters
  await page.getByRole("link", { name: "Strategy Builder" }).first().click();
  await expect(page).toHaveURL(/\/strategy-builder/);
  await page.getByRole("button", { name: /RSI Mean Reversion/i }).click();
  await expect(page.getByText("RSI(14) < 30", { exact: true })).toBeVisible();

  const paramInputs = page.locator('input[type="number"]');
  await paramInputs.nth(1).fill("35");
  await page.getByRole("button", { name: /Save Strategy/i }).click();
  await expect(page.getByText("Strategy saved to IndexedDB.")).toBeVisible();

  // 6. Backtest Lab — run simulation
  await page.getByRole("link", { name: "Backtest Lab" }).first().click();
  await expect(page).toHaveURL(/\/backtest/);
  await page.getByRole("button", { name: /Run Causal Backtest/i }).first().click();
  await expect(page.getByText("Strategy vs. Benchmark Equity")).toBeVisible();
  await expect(page.getByText(/Executed Trades \(/i)).toBeVisible();

  // 7. Inspect Performance & Risk Analytics
  await page.getByRole("link", { name: "Performance Analytics" }).first().click();
  await expect(page).toHaveURL(/\/analytics/);
  await expect(page.getByText("Compounded Monthly Returns Heatmap")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Synchronized Trade Ledger" })
  ).toBeVisible();

  await page.getByRole("link", { name: "Risk Analytics" }).first().click();
  await expect(page).toHaveURL(/\/risk/);
  await expect(page.getByText("Underwater Drawdown Curve")).toBeVisible();

  // 8. Run Monte Carlo simulation (Web Worker)
  await page.getByRole("link", { name: "Monte Carlo" }).first().click();
  await expect(page).toHaveURL(/\/monte-carlo/);
  await page.getByRole("button", { name: /Run Monte Carlo/i }).click();
  await expect(page.getByText(/Monte Carlo Equity Fan Chart/i)).toBeVisible();

  // 9. Run Optimization
  await page.getByRole("link", { name: "Optimization" }).first().click();
  await expect(page).toHaveURL(/\/optimization/);
  await page.getByRole("button", { name: /Run Grid Optimization/i }).click();
  await expect(page.getByText("2D Parameter Sensitivity Heatmap")).toBeVisible();

  // 10. Save experiments in Experiment History
  await page.getByRole("link", { name: "Experiment History" }).first().click();
  await expect(page).toHaveURL(/\/experiments/);
  await page.getByRole("button", { name: /Save Current Backtest/i }).click();
  await expect(page.getByText("Saved Experiments (1)")).toBeVisible();

  // Save a second experiment (SMA Crossover) for comparison
  await page.getByRole("link", { name: "Backtest Lab" }).first().click();
  await page.locator("select").nth(1).selectOption("tpl-sma-cross");
  await page.getByRole("button", { name: /Run Causal Backtest/i }).first().click();
  await page.getByRole("button", { name: /Save Experiment/i }).click();

  // 11. Compare experiments
  await page.getByRole("link", { name: "Strategy Comparison" }).first().click();
  await expect(page).toHaveURL(/\/comparison/);
  await expect(page.getByText("Normalized Equity Curves (Base = 100)")).toBeVisible();
  await expect(page.getByText("Aligned Return Correlation Matrix")).toBeVisible();

  // 12. Reports & Exports
  await page.getByRole("link", { name: "Reports" }).first().click();
  await expect(page).toHaveURL(/\/reports/);
  await expect(
    page.getByText(/Quantitative Performance Tear Sheet \(Page 1 of 2\)/i)
  ).toBeVisible();
  await expect(
    page.getByText(/Risk & Methodology Disclosure \(Page 2 of 2\)/i)
  ).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Trades CSV" }).click(),
  ]);
  expect(download.suggestedFilename()).toContain("_trades.csv");

  expect(consoleErrors).toEqual([]);
});
