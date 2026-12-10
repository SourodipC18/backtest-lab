import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { PlannedModuleState } from "@/components/ui/state-panels";

export default function MonteCarloPage() {
  return (
    <WorkstationShell>
      <PlannedModuleState
        title="Monte Carlo & Stress Testing"
        phase="Phase 5"
        summary="Web Worker-powered resampling laboratory with reproducible seeds, cancellation support, percentile equity fan charts, and configurable stress shocks."
        capabilities={[
          "Trade sequence permutation without replacement",
          "Trade return bootstrap & block bootstrap resampling",
          "100 to 10,000 paths with progress & cancellation",
          "5th / 25th / 50th / 75th / 95th percentile fan chart",
          "Drawdown exceedance & terminal VaR/CVaR probabilities",
          "Slippage, fee, delay & volatility shock scenarios",
        ]}
      />
    </WorkstationShell>
  );
}
