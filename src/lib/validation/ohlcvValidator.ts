import { z } from "zod";
import type {
  ColumnMapping,
  DataGap,
  DatasetStatistics,
  DatasetValidationReport,
  OHLCVBar,
  ValidationIssue,
} from "@/types/market";

export const OHLCVBarSchema = z
  .object({
    timestamp: z.number().int().finite(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    open: z.number().finite().positive(),
    high: z.number().finite().positive(),
    low: z.number().finite().positive(),
    close: z.number().finite().positive(),
    volume: z.number().finite().nonnegative(),
    adjustedClose: z.number().finite().positive().optional(),
  })
  .refine((bar) => bar.high >= bar.open && bar.high >= bar.close, {
    message: "High must be >= Open and Close",
  })
  .refine((bar) => bar.low <= bar.open && bar.low <= bar.close, {
    message: "Low must be <= Open and Close",
  })
  .refine((bar) => bar.high >= bar.low, {
    message: "High must be >= Low",
  });

const COLUMN_ALIASES: Record<keyof ColumnMapping, string[]> = {
  date: ["date", "timestamp", "time", "datetime", "day", "t"],
  open: ["open", "o", "openprice", "open_price"],
  high: ["high", "h", "highprice", "high_price"],
  low: ["low", "l", "lowprice", "low_price"],
  close: ["close", "c", "closeprice", "close_price", "last", "price"],
  volume: ["volume", "vol", "v", "qty", "shares"],
  adjustedClose: [
    "adj close",
    "adj_close",
    "adjclose",
    "adjusted close",
    "adjusted_close",
    "adjustedclose",
  ],
};

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

export function detectColumnMapping(headers: string[]): Partial<ColumnMapping> {
  const mapping: Partial<ColumnMapping> = {};
  const normalizedMap = new Map<string, string>();
  for (const h of headers) {
    normalizedMap.set(normalizeHeader(h), h);
    normalizedMap.set(h.trim().toLowerCase(), h);
  }

  (Object.keys(COLUMN_ALIASES) as Array<keyof ColumnMapping>).forEach((field) => {
    for (const alias of COLUMN_ALIASES[field]) {
      const match =
        normalizedMap.get(alias) ?? normalizedMap.get(normalizeHeader(alias));
      if (match) {
        mapping[field] = match;
        break;
      }
    }
  });

  return mapping;
}

export function parseDateToUtcBarDate(
  rawValue: unknown
): { timestamp: number; date: string } | null {
  if (rawValue === null || rawValue === undefined) return null;

  if (typeof rawValue === "number" && Number.isFinite(rawValue)) {
    const ms = rawValue < 1e12 ? rawValue * 1000 : rawValue;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return null;
    const date = d.toISOString().slice(0, 10);
    return { timestamp: Date.parse(`${date}T00:00:00.000Z`), date };
  }

  const str = String(rawValue).trim();
  if (!str) return null;

  // Numeric string timestamp (seconds or milliseconds)
  if (/^\d{10,13}$/.test(str)) {
    const num = Number(str);
    const ms = str.length === 10 ? num * 1000 : num;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return null;
    const date = d.toISOString().slice(0, 10);
    return { timestamp: Date.parse(`${date}T00:00:00.000Z`), date };
  }

  // Standard ISO YYYY-MM-DD (or YYYY/MM/DD) prefix
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(str);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const utcMs = Date.UTC(year, month - 1, day);
    const check = new Date(utcMs);
    if (
      check.getUTCFullYear() === year &&
      check.getUTCMonth() === month - 1 &&
      check.getUTCDate() === day
    ) {
      const date = check.toISOString().slice(0, 10);
      return { timestamp: utcMs, date };
    }
    return null;
  }

  // US MM/DD/YYYY
  const usMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(str);
  if (usMatch) {
    const month = Number(usMatch[1]);
    const day = Number(usMatch[2]);
    const year = Number(usMatch[3]);
    const utcMs = Date.UTC(year, month - 1, day);
    const check = new Date(utcMs);
    if (
      check.getUTCFullYear() === year &&
      check.getUTCMonth() === month - 1 &&
      check.getUTCDate() === day
    ) {
      const date = check.toISOString().slice(0, 10);
      return { timestamp: utcMs, date };
    }
    return null;
  }

  const parsedMs = Date.parse(str);
  if (Number.isNaN(parsedMs)) return null;
  const date = new Date(parsedMs).toISOString().slice(0, 10);
  return { timestamp: Date.parse(`${date}T00:00:00.000Z`), date };
}

function parseFiniteNumber(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw === "string") {
    const cleaned = raw.trim().replace(/,/g, "");
    if (!cleaned) return null;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

export function validateAndNormalizeOHLCV(
  rows: Array<Record<string, unknown>>,
  mapping: ColumnMapping
): {
  bars: OHLCVBar[];
  report: DatasetValidationReport;
} {
  const accepted: OHLCVBar[] = [];
  const errors: ValidationIssue[] = [];
  const warnings: string[] = [];
  const duplicateTimestamps: string[] = [];
  const seenTimestamps = new Set<number>();

  let missingValueCount = 0;
  let nonChronologicalCount = 0;
  let prevTimestamp = -Infinity;
  let missingVolumeWarned = false;

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (!row) continue;

    const rawDate = row[mapping.date];
    const parsedDate = parseDateToUtcBarDate(rawDate);
    if (!parsedDate) {
      missingValueCount += 1;
      if (errors.length < 100) {
        errors.push({
          rowIndex: i + 1,
          dateRaw: rawDate !== undefined ? String(rawDate) : undefined,
          reason: "Invalid or missing date/timestamp.",
        });
      }
      continue;
    }

    if (seenTimestamps.has(parsedDate.timestamp)) {
      duplicateTimestamps.push(parsedDate.date);
      if (errors.length < 100) {
        errors.push({
          rowIndex: i + 1,
          dateRaw: parsedDate.date,
          reason: `Duplicate timestamp (${parsedDate.date}) rejected.`,
        });
      }
      continue;
    }

    const open = parseFiniteNumber(row[mapping.open]);
    const high = parseFiniteNumber(row[mapping.high]);
    const low = parseFiniteNumber(row[mapping.low]);
    const close = parseFiniteNumber(row[mapping.close]);

    if (open === null || high === null || low === null || close === null) {
      missingValueCount += 1;
      if (errors.length < 100) {
        errors.push({
          rowIndex: i + 1,
          dateRaw: parsedDate.date,
          reason: "Missing or non-numeric OHLC price field.",
        });
      }
      continue;
    }

    if (open <= 0 || high <= 0 || low <= 0 || close <= 0) {
      if (errors.length < 100) {
        errors.push({
          rowIndex: i + 1,
          dateRaw: parsedDate.date,
          reason: "OHLC prices must be strictly positive.",
        });
      }
      continue;
    }

    if (high < Math.max(open, close) || low > Math.min(open, close) || high < low) {
      if (errors.length < 100) {
        errors.push({
          rowIndex: i + 1,
          dateRaw: parsedDate.date,
          reason: `OHLC bounds violated (O=${open}, H=${high}, L=${low}, C=${close}).`,
        });
      }
      continue;
    }

    let volume = 0;
    if (mapping.volume) {
      const rawVol = row[mapping.volume];
      if (rawVol === undefined || rawVol === null || String(rawVol).trim() === "") {
        volume = 0;
        if (!missingVolumeWarned) {
          warnings.push("One or more rows lacked volume; defaulted to 0 for those rows.");
          missingVolumeWarned = true;
        }
      } else {
        const parsedVol = parseFiniteNumber(rawVol);
        if (parsedVol === null || parsedVol < 0) {
          if (errors.length < 100) {
            errors.push({
              rowIndex: i + 1,
              dateRaw: parsedDate.date,
              reason: "Volume must be a non-negative finite number.",
            });
          }
          continue;
        }
        volume = parsedVol;
      }
    }

    let adjustedClose: number | undefined;
    if (mapping.adjustedClose) {
      const parsedAdj = parseFiniteNumber(row[mapping.adjustedClose]);
      if (parsedAdj !== null && parsedAdj > 0) {
        adjustedClose = parsedAdj;
      }
    }

    if (parsedDate.timestamp < prevTimestamp) {
      nonChronologicalCount += 1;
    }
    prevTimestamp = parsedDate.timestamp;
    seenTimestamps.add(parsedDate.timestamp);

    accepted.push({
      timestamp: parsedDate.timestamp,
      date: parsedDate.date,
      open,
      high,
      low,
      close,
      volume,
      ...(adjustedClose !== undefined ? { adjustedClose } : {}),
    });
  }

  if (nonChronologicalCount > 0) {
    accepted.sort((a, b) => a.timestamp - b.timestamp);
    warnings.push(
      `Detected ${nonChronologicalCount} out-of-order rows; sorted accepted bars chronologically.`
    );
  }

  if (duplicateTimestamps.length > 0) {
    warnings.push(
      `Rejected ${duplicateTimestamps.length} duplicate timestamp row(s) without overwriting existing bars.`
    );
  }

  const correctiveActions: string[] = [];
  if (errors.length > 0) {
    correctiveActions.push(
      "Inspect rejected rows in the validation log and fix invalid OHLC relationships or missing prices in the source file."
    );
  }
  if (duplicateTimestamps.length > 0) {
    correctiveActions.push(
      "Deduplicate timestamps in your source CSV/JSON before re-importing."
    );
  }
  if (!mapping.volume) {
    warnings.push("No Volume column mapped; volume is recorded as 0.");
  }

  return {
    bars: accepted,
    report: {
      totalRows: rows.length,
      acceptedRows: accepted.length,
      rejectedRows: rows.length - accepted.length,
      duplicateTimestamps,
      nonChronologicalCount,
      missingValueCount,
      warnings,
      errors,
      correctiveActions,
    },
  };
}

export function computeDatasetContentHash(bars: OHLCVBar[]): string {
  // Deterministic 64-bit FNV-1a style dual hash (fast, pure JS, zero Node crypto dependency)
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < bars.length; i += 1) {
    const b = bars[i];
    if (!b) continue;
    const str = `${b.date}|${b.open}|${b.high}|${b.low}|${b.close}|${b.volume}`;
    for (let j = 0; j < str.length; j += 1) {
      const code = str.charCodeAt(j);
      h1 ^= code;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= code + i;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0)
    .toString(16)
    .padStart(8, "0")}`;
}

export function detectDateGaps(
  bars: OHLCVBar[],
  isContinuousMarket = false
): DataGap[] {
  const gaps: DataGap[] = [];
  const thresholdDays = isContinuousMarket ? 2 : 4; // >3 days (long weekend) for equities, >1 day for 24/7 markets
  const msPerDay = 86_400_000;

  for (let i = 1; i < bars.length; i += 1) {
    const prev = bars[i - 1];
    const curr = bars[i];
    if (!prev || !curr) continue;
    const diffDays = Math.round((curr.timestamp - prev.timestamp) / msPerDay);
    if (diffDays >= thresholdDays) {
      gaps.push({
        fromDate: prev.date,
        toDate: curr.date,
        calendarDays: diffDays,
      });
    }
  }
  return gaps;
}

export function computeDatasetStatistics(
  bars: OHLCVBar[],
  annualizationFactor = 252,
  isContinuousMarket = false
): DatasetStatistics {
  if (bars.length === 0) {
    return {
      observations: 0,
      startDate: "N/A",
      endDate: "N/A",
      minPrice: 0,
      maxPrice: 0,
      avgDailyReturn: null,
      annualizedVolatility: null,
      totalVolume: 0,
      gaps: [],
    };
  }

  let minPrice = Infinity;
  let maxPrice = -Infinity;
  let totalVolume = 0;
  const returns: number[] = [];

  for (let i = 0; i < bars.length; i += 1) {
    const b = bars[i];
    if (!b) continue;
    if (b.low < minPrice) minPrice = b.low;
    if (b.high > maxPrice) maxPrice = b.high;
    totalVolume += b.volume;
    if (i > 0) {
      const prev = bars[i - 1];
      if (prev && prev.close > 0) {
        returns.push(b.close / prev.close - 1);
      }
    }
  }

  let avgDailyReturn: number | null = null;
  let annualizedVolatility: number | null = null;
  if (returns.length >= 2) {
    const mean = returns.reduce((acc, r) => acc + r, 0) / returns.length;
    const variance =
      returns.reduce((acc, r) => acc + (r - mean) ** 2, 0) / (returns.length - 1);
    avgDailyReturn = mean;
    annualizedVolatility = Math.sqrt(variance) * Math.sqrt(annualizationFactor);
  } else if (returns.length === 1) {
    avgDailyReturn = returns[0] ?? null;
  }

  return {
    observations: bars.length,
    startDate: bars[0]?.date ?? "N/A",
    endDate: bars[bars.length - 1]?.date ?? "N/A",
    minPrice,
    maxPrice,
    avgDailyReturn,
    annualizedVolatility,
    totalVolume,
    gaps: detectDateGaps(bars, isContinuousMarket),
  };
}
