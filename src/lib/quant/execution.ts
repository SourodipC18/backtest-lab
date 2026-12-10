import type { OHLCVBar } from "@/types/market";
import type {
  PositionSizingConfig,
  RiskControlsConfig,
  TransactionCostConfig,
} from "@/types/quant";

export interface SlippageFillResult {
  fillPrice: number;
  slippageCostPerUnit: number;
}

/**
 * Applies directional slippage in basis points:
 * - Buy orders pay higher: rawPrice * (1 + bps / 10000)
 * - Sell orders receive lower: rawPrice * (1 - bps / 10000)
 */
export function applySlippage(
  rawPrice: number,
  side: "buy" | "sell",
  slippageBps: number
): SlippageFillResult {
  const safeBps = Math.max(0, slippageBps);
  const multiplier = safeBps / 10_000;
  if (side === "buy") {
    const fillPrice = rawPrice * (1 + multiplier);
    return { fillPrice, slippageCostPerUnit: fillPrice - rawPrice };
  }
  const fillPrice = Math.max(1e-8, rawPrice * (1 - multiplier));
  return { fillPrice, slippageCostPerUnit: rawPrice - fillPrice };
}

/**
 * Calculates order commission according to the configured fee model.
 */
export function calculateCommission(
  notional: number,
  costs: TransactionCostConfig
): number {
  if (notional <= 0 || costs.commissionMode === "none") return 0;

  let fee = 0;
  switch (costs.commissionMode) {
    case "percent":
      fee = notional * (Math.max(0, costs.commissionValue) / 100);
      break;
    case "bps":
      fee = notional * (Math.max(0, costs.commissionValue) / 10_000);
      break;
    case "fixed":
      fee = Math.max(0, costs.commissionValue);
      break;
  }

  return Math.max(fee, Math.max(0, costs.minCommission));
}

function roundQuantity(qty: number, allowFractional: boolean): number {
  if (qty <= 0 || !Number.isFinite(qty)) return 0;
  if (!allowFractional) {
    return Math.floor(qty);
  }
  return Math.floor(qty * 1e6) / 1e6;
}

export function capQuantityToCashBudget(
  desiredQty: number,
  fillPrice: number,
  availableCash: number,
  allowFractional: boolean,
  costs: TransactionCostConfig
): number {
  if (desiredQty <= 0 || fillPrice <= 0 || availableCash <= 0) return 0;

  let qty = roundQuantity(desiredQty, allowFractional);
  if (qty <= 0) return 0;

  const totalCost = (q: number) => q * fillPrice + calculateCommission(q * fillPrice, costs);

  if (totalCost(qty) <= availableCash) {
    return qty;
  }

  // Analytical reduction according to commission structure
  let rate = 0;
  let fixedFee = Math.max(0, costs.minCommission);
  if (costs.commissionMode === "percent") {
    rate = Math.max(0, costs.commissionValue) / 100;
  } else if (costs.commissionMode === "bps") {
    rate = Math.max(0, costs.commissionValue) / 10_000;
  } else if (costs.commissionMode === "fixed") {
    fixedFee = Math.max(Math.max(0, costs.commissionValue), fixedFee);
  }

  const maxSpendable = availableCash - fixedFee;
  if (maxSpendable <= 0) return 0;

  const affordableByRate = maxSpendable / (fillPrice * (1 + rate));
  qty = roundQuantity(Math.min(qty, affordableByRate), allowFractional);

  // Guard against floating point rounding or minimum commission edge
  while (qty > 0 && totalCost(qty) > availableCash) {
    qty = allowFractional
      ? Math.floor((qty * 0.999) * 1e6) / 1e6
      : qty - 1;
  }

  return Math.max(0, qty);
}

export interface CalculateQuantityParams {
  sizing: PositionSizingConfig;
  riskControls: RiskControlsConfig;
  availableCash: number;
  currentEquity: number;
  fillPrice: number;
  currentAtr: number | null;
  costs: TransactionCostConfig;
}

/**
 * Computes entry share/unit quantity respecting sizing mode, exposure limits,
 * ATR/risk sizing guards, and non-negative cash invariants.
 */
export function calculateEntryQuantity(params: CalculateQuantityParams): number {
  const {
    sizing,
    riskControls,
    availableCash,
    currentEquity,
    fillPrice,
    currentAtr,
    costs,
  } = params;

  if (fillPrice <= 0 || availableCash <= 0 || currentEquity <= 0) return 0;

  let targetDollar = 0;
  let rawQty = 0;

  switch (sizing.mode) {
    case "fixed-dollar":
      targetDollar = Math.max(0, sizing.value);
      rawQty = targetDollar / fillPrice;
      break;
    case "fixed-quantity":
      rawQty = Math.max(0, sizing.value);
      targetDollar = rawQty * fillPrice;
      break;
    case "percent-equity":
      targetDollar = currentEquity * Math.min(1, Math.max(0, sizing.value));
      rawQty = targetDollar / fillPrice;
      break;
    case "full-equity":
      targetDollar = currentEquity;
      rawQty = targetDollar / fillPrice;
      break;
    case "atr-volatility": {
      if (currentAtr === null || !Number.isFinite(currentAtr) || currentAtr <= 0) {
        return 0;
      }
      const mult = sizing.atrMultiplier && sizing.atrMultiplier > 0 ? sizing.atrMultiplier : 2;
      const riskDollars = currentEquity * Math.min(1, Math.max(0, sizing.value));
      const riskPerUnit = currentAtr * mult;
      rawQty = riskPerUnit > 0 ? riskDollars / riskPerUnit : 0;
      targetDollar = rawQty * fillPrice;
      break;
    }
    case "risk-percent": {
      const stopPct = riskControls.stopLossPct;
      if (stopPct === null || !Number.isFinite(stopPct) || stopPct <= 0) {
        return 0;
      }
      const riskDollars = currentEquity * Math.min(1, Math.max(0, sizing.value));
      const riskPerUnit = fillPrice * stopPct;
      rawQty = riskPerUnit > 0 ? riskDollars / riskPerUnit : 0;
      targetDollar = rawQty * fillPrice;
      break;
    }
  }

  // Enforce max position & max portfolio exposure caps
  const caps: number[] = [];
  if (
    riskControls.maxPositionSizePct !== null &&
    riskControls.maxPositionSizePct > 0
  ) {
    caps.push(currentEquity * Math.min(1, riskControls.maxPositionSizePct));
  }
  if (
    riskControls.maxPortfolioExposurePct !== null &&
    riskControls.maxPortfolioExposurePct > 0
  ) {
    caps.push(currentEquity * Math.min(1, riskControls.maxPortfolioExposurePct));
  }
  if (caps.length > 0) {
    const minCap = Math.min(...caps);
    if (targetDollar > minCap) {
      rawQty = minCap / fillPrice;
    }
  }

  return capQuantityToCashBudget(
    rawQty,
    fillPrice,
    availableCash,
    sizing.allowFractional,
    costs
  );
}

export interface RiskExitTrigger {
  triggered: boolean;
  rawExitPrice: number;
  reason: string;
}

/**
 * Evaluates stop-loss, trailing-stop, and take-profit triggers on daily OHLC bar `t`.
 * Uses `trailingAnchorClose` recorded from prior bar closes (never intrabar high)
 * to prevent optimistic trailing-stop bias.
 * Handles overnight gaps realistically by filling at `bar.open` when open gaps beyond level.
 * Conservative policy: if both stop and take-profit lie inside [low, high], stop fills first.
 */
export function evaluateRiskExitOnBar(
  bar: OHLCVBar,
  entryPrice: number,
  trailingAnchorClose: number,
  riskControls: RiskControlsConfig
): RiskExitTrigger {
  const slLevel =
    riskControls.stopLossPct !== null && riskControls.stopLossPct > 0
      ? entryPrice * (1 - riskControls.stopLossPct)
      : null;

  const tsLevel =
    riskControls.trailingStopPct !== null && riskControls.trailingStopPct > 0
      ? trailingAnchorClose * (1 - riskControls.trailingStopPct)
      : null;

  let effectiveStop: number | null = null;
  let stopLabel = "";
  if (slLevel !== null && tsLevel !== null) {
    if (tsLevel >= slLevel) {
      effectiveStop = tsLevel;
      stopLabel = "Trailing Stop";
    } else {
      effectiveStop = slLevel;
      stopLabel = "Stop Loss";
    }
  } else if (slLevel !== null) {
    effectiveStop = slLevel;
    stopLabel = "Stop Loss";
  } else if (tsLevel !== null) {
    effectiveStop = tsLevel;
    stopLabel = "Trailing Stop";
  }

  const tpLevel =
    riskControls.takeProfitPct !== null && riskControls.takeProfitPct > 0
      ? entryPrice * (1 + riskControls.takeProfitPct)
      : null;

  // 1. Check overnight gap at bar open
  if (effectiveStop !== null && bar.open <= effectiveStop) {
    return {
      triggered: true,
      rawExitPrice: bar.open,
      reason: `${stopLabel} (Gap Open)`,
    };
  }
  if (tpLevel !== null && bar.open >= tpLevel) {
    return {
      triggered: true,
      rawExitPrice: bar.open,
      reason: "Take Profit (Gap Open)",
    };
  }

  // 2. Check intrabar range with conservative stop-first tie-breaking
  const stopHit = effectiveStop !== null && bar.low <= effectiveStop;
  const tpHit = tpLevel !== null && bar.high >= tpLevel;

  if (stopHit && effectiveStop !== null) {
    return {
      triggered: true,
      rawExitPrice: effectiveStop,
      reason: tpHit ? `${stopLabel} (Stop-First Tie-Break)` : stopLabel,
    };
  }

  if (tpHit && tpLevel !== null) {
    return {
      triggered: true,
      rawExitPrice: tpLevel,
      reason: "Take Profit",
    };
  }

  return { triggered: false, rawExitPrice: 0, reason: "" };
}
