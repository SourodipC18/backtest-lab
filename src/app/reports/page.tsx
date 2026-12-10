import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { PlannedModuleState } from "@/components/ui/state-panels";

export default function ReportsPage() {
  return (
    <WorkstationShell>
      <PlannedModuleState
        title="Institutional Reports & Exports"
        phase="Phase 7"
        summary="Print-ready 2-page PDF quantitative tear sheets and formula-injection-safe CSV/JSON exports matching exact engine outputs."
        capabilities={[
          "Page 1: Core KPIs, equity curve, drawdown & monthly heatmap",
          "Page 2: Risk metrics, Monte Carlo, rules & methodology notes",
          "Print-optimized layout with clean page boundaries",
          "Trades, equity, daily & monthly returns CSV exports",
          "Spreadsheet formula-injection sanitization",
          "Full experiment & strategy JSON reproducibility bundles",
        ]}
      />
    </WorkstationShell>
  );
}
