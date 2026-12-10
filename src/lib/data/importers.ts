import Papa from "papaparse";
import {
  computeDatasetContentHash,
  detectColumnMapping,
  validateAndNormalizeOHLCV,
} from "@/lib/validation/ohlcvValidator";
import type {
  ColumnMapping,
  DatasetMetadata,
  DatasetSource,
  MarketDataset,
  MarketType,
  OHLCVBar,
  PriceAdjustmentMethod,
} from "@/types/market";

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB safety limit

export interface ParsedRawDataset {
  headers: string[];
  rows: Array<Record<string, unknown>>;
  detectedMapping: Partial<ColumnMapping>;
  source: DatasetSource;
  suggestedSymbol: string;
}

export function sanitizeFilenameToSymbol(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "");
  return (base.slice(0, 16) || "CUSTOM").toUpperCase();
}

export async function parseMarketFile(file: File): Promise<ParsedRawDataset> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `File exceeds the 25 MB safety limit (${(file.size / 1024 / 1024).toFixed(1)} MB).`
    );
  }

  const lowerName = file.name.toLowerCase();
  const suggestedSymbol = sanitizeFilenameToSymbol(file.name);

  if (lowerName.endsWith(".json")) {
    const text = await file.text();
    const parsed: unknown = JSON.parse(text);
    const rawArray = Array.isArray(parsed)
      ? parsed
      : typeof parsed === "object" &&
          parsed !== null &&
          "bars" in parsed &&
          Array.isArray((parsed as { bars: unknown }).bars)
        ? (parsed as { bars: unknown[] }).bars
        : null;

    if (!rawArray || rawArray.length === 0) {
      throw new Error(
        "JSON must be a non-empty array of OHLCV objects or an object containing a `bars` array."
      );
    }

    const rows = rawArray.filter(
      (item): item is Record<string, unknown> =>
        typeof item === "object" && item !== null && !Array.isArray(item)
    );
    if (rows.length === 0) {
      throw new Error("No valid object rows found in JSON file.");
    }

    const headerSet = new Set<string>();
    for (let i = 0; i < Math.min(20, rows.length); i += 1) {
      const r = rows[i];
      if (!r) continue;
      Object.keys(r).forEach((k) => headerSet.add(k));
    }
    const headers = Array.from(headerSet);

    return {
      headers,
      rows,
      detectedMapping: detectColumnMapping(headers),
      source: "json-upload",
      suggestedSymbol,
    };
  }

  if (lowerName.endsWith(".csv") || lowerName.endsWith(".txt")) {
    return new Promise<ParsedRawDataset>((resolve, reject) => {
      Papa.parse<Record<string, unknown>>(file, {
        header: true,
        skipEmptyLines: "greedy",
        worker: typeof Worker !== "undefined",
        complete: (results) => {
          const headers = results.meta.fields ?? [];
          if (headers.length === 0 || results.data.length === 0) {
            reject(new Error("CSV file has no headers or data rows."));
            return;
          }
          resolve({
            headers,
            rows: results.data,
            detectedMapping: detectColumnMapping(headers),
            source: "csv-upload",
            suggestedSymbol,
          });
        },
        error: (err) => {
          reject(new Error(`CSV parse failed: ${err.message}`));
        },
      });
    });
  }

  throw new Error("Unsupported file format. Please upload a .csv or .json file.");
}

export interface BuildDatasetInput {
  name: string;
  symbol: string;
  currency: string;
  marketType: MarketType;
  adjustmentMethod: PriceAdjustmentMethod;
  source: DatasetSource;
  rows: Array<Record<string, unknown>>;
  mapping: ColumnMapping;
}

export function buildValidatedDataset(input: BuildDatasetInput): MarketDataset {
  const { bars, report } = validateAndNormalizeOHLCV(input.rows, input.mapping);
  if (bars.length === 0) {
    throw new Error(
      "Zero valid OHLCV rows remained after validation. Check column mapping and data values."
    );
  }

  const now = new Date().toISOString();
  const contentHash = computeDatasetContentHash(bars);
  const id = `ds_${input.symbol.toLowerCase().replace(/[^a-z0-9]/g, "")}_${contentHash.slice(0, 8)}_${Date.now().toString(36)}`;

  const metadata: DatasetMetadata = {
    id,
    name: input.name.trim() || `${input.symbol} Dataset`,
    symbol: input.symbol.trim().toUpperCase() || "CUSTOM",
    currency: input.currency.trim().toUpperCase() || "USD",
    marketType: input.marketType,
    frequency: "1d",
    source: input.source,
    isSynthetic: false,
    adjustmentMethod: input.adjustmentMethod,
    contentHash,
    rowCount: bars.length,
    startDate: bars[0]?.date ?? "N/A",
    endDate: bars[bars.length - 1]?.date ?? "N/A",
    createdAt: now,
    updatedAt: now,
  };

  return {
    metadata,
    bars,
    validationReport: report,
  };
}

export function sanitizeCsvCell(value: string | number): string {
  const str = String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function serializeBarsToCsv(bars: OHLCVBar[]): string {
  const header = "date,open,high,low,close,volume,adjusted_close";
  const lines = bars.map((b) =>
    [
      sanitizeCsvCell(b.date),
      b.open,
      b.high,
      b.low,
      b.close,
      b.volume,
      b.adjustedClose ?? "",
    ].join(",")
  );
  return [header, ...lines].join("\n");
}
