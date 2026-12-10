import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { PlannedModuleState } from "@/components/ui/state-panels";

export default function ExperimentsPage() {
  return (
    <WorkstationShell>
      <PlannedModuleState
        title="Experiment History"
        phase="Phase 6"
        summary="Immutable research ledger storing every completed backtest with dataset hashes, configuration snapshots, execution assumptions, seeds, notes, and tags."
        capabilities={[
          "Immutable run ID, timestamp & engine version tracking",
          "Dataset identifier & content hash reproducibility",
          "Searchable tags, research notes & renaming",
          "1-click configuration duplication & re-execution",
          "IndexedDB local persistence across sessions",
          "Direct selection for multi-strategy comparison",
        ]}
      />
    </WorkstationShell>
  );
}
