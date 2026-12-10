import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { PlannedModuleState } from "@/components/ui/state-panels";

export default function AnalyticsPage() {
  return (
    <WorkstationShell>
      <PlannedModuleState
        title="Performance Analytics"
        phase="Phase 4"
        summary="Institutional return, risk-adjusted ratio, monthly heatmap, rolling analytics, and synchronized trade ledger derived directly from executed backtest results."
        capabilities={[
          "CAGR, Sharpe, Sortino, Calmar & Information Ratios",
          "Equity curve with log toggle & entry/exit markers",
          "Compounded monthly & annual returns heatmap",
          "Rolling 30/60/90-day Sharpe, volatility & beta",
          "Return distribution histograms with mean/median markers",
          "Searchable, sortable trade ledger with CSV export",
        ]}
      />
    </WorkstationShell>
  );
}
