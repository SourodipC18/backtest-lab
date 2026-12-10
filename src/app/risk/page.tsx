import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { PlannedModuleState } from "@/components/ui/state-panels";

export default function RiskPage() {
  return (
    <WorkstationShell>
      <PlannedModuleState
        title="Risk Analytics"
        phase="Phase 4"
        summary="Dedicated portfolio risk diagnostics covering underwater drawdown anatomy, tail-loss metrics, higher moments, and benchmark attribution."
        capabilities={[
          "Underwater drawdown chart with start, trough & recovery",
          "Historical Value-at-Risk (VaR) & Conditional VaR (CVaR)",
          "Downside deviation, skewness & excess kurtosis",
          "Beta & Jensen's Alpha vs. selected benchmark",
          "Exposure & turnover breakdown",
          "Explicit N/A handling for undefined ratios",
        ]}
      />
    </WorkstationShell>
  );
}
