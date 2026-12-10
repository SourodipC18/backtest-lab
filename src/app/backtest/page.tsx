import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { PlannedModuleState } from "@/components/ui/state-panels";

export default function BacktestPage() {
  return (
    <WorkstationShell>
      <PlannedModuleState
        title="Backtest Lab Terminal"
        phase="Phase 2"
        summary="Deterministic bar-by-bar quantitative simulation engine with strict anti-lookahead execution, auditable portfolio accounting, transaction costs, and risk controls."
        capabilities={[
          "Next-bar-open default execution (no lookahead bias)",
          "Wilder RSI, ATR, SMA, EMA, WMA, MACD & Bollinger indicators",
          "Cash, position & equity reconciliation at every bar",
          "Commission (%, bps, fixed) & directional slippage models",
          "Stop-loss, take-profit, trailing stop & gap-aware handling",
          "Buy-and-hold & cash benchmark comparison",
        ]}
      />
    </WorkstationShell>
  );
}
