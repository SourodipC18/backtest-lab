import { WorkstationShell } from "@/components/layout/WorkstationShell";
import { PlannedModuleState } from "@/components/ui/state-panels";

export default function DatasetsPage() {
  return (
    <WorkstationShell>
      <PlannedModuleState
        title="Market Data Explorer"
        phase="Phase 1"
        summary="Deterministic synthetic market regimes, drag-and-drop CSV/JSON OHLCV ingestion with validation reports, candlestick & volume inspection, and IndexedDB persistence."
        capabilities={[
          "8 built-in synthetic market regime datasets",
          "Papa Parse CSV & JSON importer with column mapping",
          "Strict OHLCV bounds & duplicate timestamp validation",
          "Interactive candlestick, volume & return distribution charts",
          "Missing-bar diagnostics without synthetic price filling",
          "IndexedDB local persistence across sessions",
        ]}
      />
    </WorkstationShell>
  );
}
