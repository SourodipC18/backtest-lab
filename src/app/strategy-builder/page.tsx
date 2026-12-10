import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { PlannedModuleState } from "@/components/ui/state-panels";

export default function StrategyBuilderPage() {
  return (
    <WorkstationShell>
      <PlannedModuleState
        title="Visual Strategy Builder"
        phase="Phase 3"
        summary="No-code systematic strategy composer featuring 10 starter templates and a typed declarative rule Abstract Syntax Tree with nested AND/OR/NOT conditions."
        capabilities={[
          "10 documented quantitative starter templates",
          "Declarative rule AST (no arbitrary code evaluation)",
          "Crossovers, thresholds, percentage changes & indicator pairs",
          "Capital, sizing, cost & risk parameter configuration",
          "Human-readable strategy logic summary",
          "JSON import/export & IndexedDB strategy library",
        ]}
      />
    </WorkstationShell>
  );
}
