import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { PlannedModuleState } from "@/components/ui/state-panels";

export default function OptimizationPage() {
  return (
    <WorkstationShell>
      <PlannedModuleState
        title="Parameter Optimization & Walk-Forward"
        phase="Phase 5"
        summary="Parameter sensitivity exploration with 2D stability heatmaps and strictly causal rolling/expanding walk-forward out-of-sample validation."
        capabilities={[
          "Multi-parameter grid evaluation in Web Workers",
          "Objectives: Sharpe, Sortino, Calmar, CAGR, MaxDD, Profit Factor",
          "Minimum trade count & max drawdown constraints",
          "2D parameter sensitivity heatmap for plateau detection",
          "Chronological rolling & expanding walk-forward windows",
          "Untouched holdout validation & overfitting warnings",
        ]}
      />
    </WorkstationShell>
  );
}
