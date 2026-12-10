import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { PlannedModuleState } from "@/components/ui/state-panels";

export default function ComparisonPage() {
  return (
    <WorkstationShell>
      <PlannedModuleState
        title="Strategy Comparison"
        phase="Phase 6"
        summary="Side-by-side comparison of completed experiments over aligned evaluation windows, with automatic incompatibility warnings for mismatched datasets or conventions."
        capabilities={[
          "Overlaid equity & comparative drawdown curves",
          "Side-by-side KPI & transaction cost table",
          "Aligned-return correlation matrix",
          "Risk-return scatter analysis",
          "Dataset, currency & frequency compatibility checks",
          "Monthly return comparison across strategies",
        ]}
      />
    </WorkstationShell>
  );
}
