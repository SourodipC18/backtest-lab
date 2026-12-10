export type MarketType =
  | "equity"
  | "etf"
  | "crypto"
  | "forex"
  | "index"
  | "synthetic";

export type DataFrequency = "1m" | "5m" | "15m" | "1h" | "4h" | "1d" | "1w";

export type DatasetSource =
  | "synthetic-preset"
  | "csv-upload"
  | "json-upload"
  | "api-fetch";

export type PriceAdjustmentMethod =
  | "raw"
  | "split-adjusted"
  | "total-return-adjusted"
  | "unknown";

export interface OHLCVBar {
  timestamp: number;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  adjustedClose?: number;
}

export interface DatasetMetadata {
  id: string;
  name: string;
  symbol: string;
  currency: string;
  marketType: MarketType;
  frequency: DataFrequency;
  source: DatasetSource;
  isSynthetic: boolean;
  adjustmentMethod: PriceAdjustmentMethod;
  contentHash: string;
  rowCount: number;
  startDate: string;
  endDate: string;
  createdAt: string;
  updatedAt: string;
  description?: string;
}

export interface ValidationIssue {
  rowIndex: number;
  dateRaw?: string;
  reason: string;
}

export interface DatasetValidationReport {
  totalRows: number;
  acceptedRows: number;
  rejectedRows: number;
  duplicateTimestamps: string[];
  nonChronologicalCount: number;
  missingValueCount: number;
  warnings: string[];
  errors: ValidationIssue[];
  correctiveActions: string[];
}

export interface MarketDataset {
  metadata: DatasetMetadata;
  bars: OHLCVBar[];
  validationReport?: DatasetValidationReport;
}

export interface ColumnMapping {
  date: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume?: string;
  adjustedClose?: string;
}

export interface DataGap {
  fromDate: string;
  toDate: string;
  calendarDays: number;
}

export interface DatasetStatistics {
  observations: number;
  startDate: string;
  endDate: string;
  minPrice: number;
  maxPrice: number;
  avgDailyReturn: number | null;
  annualizedVolatility: number | null;
  totalVolume: number;
  gaps: DataGap[];
}
