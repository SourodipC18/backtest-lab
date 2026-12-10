export interface PortfolioPosition {
  tradeId: number;
  entryBarIndex: number;
  entryDate: string;
  quantity: number;
  avgEntryPrice: number;
  entryCommission: number;
  entrySlippageCost: number;
  entryReason: string;
  trailingAnchorClose: number;
}

export class PortfolioAccount {
  public cash: number;
  public realizedPnl = 0;
  public totalCommission = 0;
  public totalSlippageCost = 0;
  public position: PortfolioPosition | null = null;

  constructor(initialCapital: number) {
    if (!Number.isFinite(initialCapital) || initialCapital <= 0) {
      throw new Error("Initial capital must be a positive finite number.");
    }
    this.cash = initialCapital;
  }

  public get totalTransactionCosts(): number {
    return this.totalCommission + this.totalSlippageCost;
  }

  public hasPosition(): boolean {
    return this.position !== null && this.position.quantity > 0;
  }

  public investedCapital(markPrice: number): number {
    if (!this.position) return 0;
    return this.position.quantity * markPrice;
  }

  public unrealizedPnl(markPrice: number): number {
    if (!this.position) return 0;
    return (markPrice - this.position.avgEntryPrice) * this.position.quantity;
  }

  public totalEquity(markPrice: number): number {
    return this.cash + this.investedCapital(markPrice);
  }

  public openLong(params: {
    tradeId: number;
    barIndex: number;
    date: string;
    quantity: number;
    fillPrice: number;
    commission: number;
    slippageCostPerUnit: number;
    reason: string;
    initialAnchorClose: number;
  }): void {
    if (this.hasPosition()) {
      throw new Error("Duplicate long entry attempted while position is already open.");
    }
    if (params.quantity <= 0) {
      throw new Error("Order quantity must be positive.");
    }

    const notional = params.quantity * params.fillPrice;
    const totalDebit = notional + params.commission;
    if (totalDebit > this.cash + 1e-6) {
      throw new Error(
        `Insufficient cash for order: needed ${totalDebit.toFixed(4)}, available ${this.cash.toFixed(4)}.`
      );
    }

    this.cash = Math.max(0, this.cash - totalDebit);
    this.totalCommission += params.commission;
    const slippageTotal = params.slippageCostPerUnit * params.quantity;
    this.totalSlippageCost += slippageTotal;

    this.position = {
      tradeId: params.tradeId,
      entryBarIndex: params.barIndex,
      entryDate: params.date,
      quantity: params.quantity,
      avgEntryPrice: params.fillPrice,
      entryCommission: params.commission,
      entrySlippageCost: slippageTotal,
      entryReason: params.reason,
      trailingAnchorClose: params.initialAnchorClose,
    };
  }

  public closeLong(params: {
    barIndex: number;
    date: string;
    fillPrice: number;
    commission: number;
    slippageCostPerUnit: number;
    reason: string;
  }) {
    const pos = this.position;
    if (!pos) {
      throw new Error("Cannot close position when none is open.");
    }

    const grossProceeds = pos.quantity * params.fillPrice;
    const netProceeds = Math.max(0, grossProceeds - params.commission);
    this.cash += netProceeds;

    const exitSlippageTotal = params.slippageCostPerUnit * pos.quantity;
    this.totalCommission += params.commission;
    this.totalSlippageCost += exitSlippageTotal;

    const grossPnl = (params.fillPrice - pos.avgEntryPrice) * pos.quantity;
    const totalComm = pos.entryCommission + params.commission;
    const netPnl = grossPnl - totalComm;
    const entryCostBasis = pos.avgEntryPrice * pos.quantity + pos.entryCommission;
    const returnPct = entryCostBasis > 0 ? netPnl / entryCostBasis : 0;

    this.realizedPnl += netPnl;
    this.position = null;

    return {
      id: pos.tradeId,
      entryBarIndex: pos.entryBarIndex,
      exitBarIndex: params.barIndex,
      entryDate: pos.entryDate,
      exitDate: params.date,
      entryPrice: pos.avgEntryPrice,
      exitPrice: params.fillPrice,
      quantity: pos.quantity,
      grossPnl,
      entryCommission: pos.entryCommission,
      exitCommission: params.commission,
      totalCommission: totalComm,
      slippageCost: pos.entrySlippageCost + exitSlippageTotal,
      netPnl,
      returnPct,
      holdingBars: Math.max(0, params.barIndex - pos.entryBarIndex),
      entryReason: pos.entryReason,
      exitReason: params.reason,
      isOpen: false,
    };
  }
}
