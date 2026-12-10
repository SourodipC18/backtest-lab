"use client";

import { useState, useRef } from "react";
import { Upload, FileSpreadsheet, AlertTriangle, CheckCircle2, X } from "lucide-react";
import {
  buildValidatedDataset,
  parseMarketFile,
  type ParsedRawDataset,
} from "@/lib/data/importers";
import { validateAndNormalizeOHLCV } from "@/lib/validation/ohlcvValidator";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  ColumnMapping,
  DatasetValidationReport,
  MarketDataset,
  MarketType,
  PriceAdjustmentMethod,
} from "@/types/market";

interface DatasetImporterProps {
  onImported: (dataset: MarketDataset) => Promise<void>;
  onCancel?: () => void;
}

export function DatasetImporter({ onImported, onCancel }: DatasetImporterProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedRawDataset | null>(null);

  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [marketType, setMarketType] = useState<MarketType>("equity");
  const [adjustmentMethod, setAdjustmentMethod] =
    useState<PriceAdjustmentMethod>("unknown");
  const [mapping, setMapping] = useState<Partial<ColumnMapping>>({});
  const [previewReport, setPreviewReport] =
    useState<DatasetValidationReport | null>(null);

  const handleFile = async (file: File) => {
    setParsing(true);
    setParseError(null);
    setPreviewReport(null);
    try {
      const result = await parseMarketFile(file);
      setParsed(result);
      setSymbol(result.suggestedSymbol);
      setName(`${result.suggestedSymbol} Imported`);
      setMapping(result.detectedMapping);

      if (
        result.detectedMapping.date &&
        result.detectedMapping.open &&
        result.detectedMapping.high &&
        result.detectedMapping.low &&
        result.detectedMapping.close
      ) {
        const check = validateAndNormalizeOHLCV(
          result.rows,
          result.detectedMapping as ColumnMapping
        );
        setPreviewReport(check.report);
      }
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "Failed to parse file.");
      setParsed(null);
    } finally {
      setParsing(false);
    }
  };

  const runPreviewValidation = (nextMapping: Partial<ColumnMapping>) => {
    setMapping(nextMapping);
    if (
      parsed &&
      nextMapping.date &&
      nextMapping.open &&
      nextMapping.high &&
      nextMapping.low &&
      nextMapping.close
    ) {
      const check = validateAndNormalizeOHLCV(
        parsed.rows,
        nextMapping as ColumnMapping
      );
      setPreviewReport(check.report);
    } else {
      setPreviewReport(null);
    }
  };

  const handleImport = async () => {
    if (
      !parsed ||
      !mapping.date ||
      !mapping.open ||
      !mapping.high ||
      !mapping.low ||
      !mapping.close
    ) {
      setParseError("Please map Date, Open, High, Low, and Close columns first.");
      return;
    }

    setSaving(true);
    setParseError(null);
    try {
      const dataset = buildValidatedDataset({
        name,
        symbol,
        currency,
        marketType,
        adjustmentMethod,
        source: parsed.source,
        rows: parsed.rows,
        mapping: mapping as ColumnMapping,
      });
      await onImported(dataset);
      setParsed(null);
      setPreviewReport(null);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setSaving(false);
    }
  };

  const mappingReady = Boolean(
    mapping.date && mapping.open && mapping.high && mapping.low && mapping.close
  );

  return (
    <Card className="border-[var(--border-strong)]">
      <CardHeader>
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-[var(--accent-blue)]" />
          <CardTitle>Import CSV or JSON Market Data</CardTitle>
        </div>
        {onCancel ? (
          <Button variant="ghost" size="icon" onClick={onCancel} aria-label="Close importer">
            <X className="h-4 w-4" />
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files[0];
            if (file) void handleFile(file);
          }}
          className={`flex flex-col items-center justify-center rounded-lg border border-dashed p-6 text-center transition-colors ${
            dragging
              ? "border-[var(--accent-blue)] bg-[var(--accent-blue)]/10"
              : "border-[var(--border-strong)] bg-[var(--bg-elevated)]/60"
          }`}
        >
          <Upload className="h-6 w-6 text-[var(--accent-blue)]" />
          <p className="mt-2 text-xs font-medium text-[var(--text-primary)]">
            {parsing
              ? "Parsing market file..."
              : "Drag & drop a .csv or .json OHLCV file here"}
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            Parsed locally in your browser · Max 25 MB · Never uploaded to any external server
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.json,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => fileInputRef.current?.click()}
          >
            Select File
          </Button>
        </div>

        {parseError ? (
          <div className="flex items-start gap-2 rounded-md border border-[var(--accent-red)]/40 bg-[var(--accent-red)]/10 p-3 text-xs text-[var(--accent-red)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{parseError}</span>
          </div>
        ) : null}

        {parsed ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-5">
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                  Dataset Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                  Symbol
                </label>
                <input
                  type="text"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs uppercase text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                  Currency
                </label>
                <input
                  type="text"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="font-num mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs uppercase text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                  Market Type
                </label>
                <select
                  value={marketType}
                  onChange={(e) => setMarketType(e.target.value as MarketType)}
                  className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="equity">Equity</option>
                  <option value="etf">ETF</option>
                  <option value="crypto">Crypto</option>
                  <option value="forex">Forex</option>
                  <option value="index">Index</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                  Price Adjustment
                </label>
                <select
                  value={adjustmentMethod}
                  onChange={(e) =>
                    setAdjustmentMethod(e.target.value as PriceAdjustmentMethod)
                  }
                  className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="unknown">Unknown</option>
                  <option value="raw">Raw</option>
                  <option value="split-adjusted">Split-Adjusted</option>
                  <option value="total-return-adjusted">Total-Return Adjusted</option>
                </select>
              </div>
            </div>

            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Column Mapping
              </div>
              <div className="grid gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {(
                  [
                    ["date", "Date *"],
                    ["open", "Open *"],
                    ["high", "High *"],
                    ["low", "Low *"],
                    ["close", "Close *"],
                    ["volume", "Volume"],
                    ["adjustedClose", "Adj Close"],
                  ] as Array<[keyof ColumnMapping, string]>
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      {label}
                    </label>
                    <select
                      value={mapping[field] ?? ""}
                      onChange={(e) =>
                        runPreviewValidation({
                          ...mapping,
                          [field]: e.target.value || undefined,
                        })
                      }
                      className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-primary)]"
                    >
                      <option value="">-- Unmapped --</option>
                      {parsed.headers.map((header) => (
                        <option key={header} value={header}>
                          {header}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {previewReport ? (
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="positive">
                    <CheckCircle2 className="h-3 w-3" />
                    Accepted: {previewReport.acceptedRows}
                  </Badge>
                  <Badge
                    variant={previewReport.rejectedRows > 0 ? "negative" : "default"}
                  >
                    Rejected: {previewReport.rejectedRows}
                  </Badge>
                  <Badge variant="default">Total Rows: {previewReport.totalRows}</Badge>
                </div>

                {previewReport.warnings.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-[11px] text-[var(--accent-amber)]">
                    {previewReport.warnings.map((w) => (
                      <li key={w}>• {w}</li>
                    ))}
                  </ul>
                ) : null}

                {previewReport.errors.length > 0 ? (
                  <div className="mt-2 max-h-28 overflow-y-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[11px] text-[var(--accent-red)]">
                    {previewReport.errors.slice(0, 10).map((err, idx) => (
                      <div key={`${err.rowIndex}-${idx}`}>
                        Row {err.rowIndex} ({err.dateRaw ?? "no date"}): {err.reason}
                      </div>
                    ))}
                    {previewReport.errors.length > 10 ? (
                      <div className="mt-1 text-[var(--text-muted)]">
                        + {previewReport.errors.length - 10} more rejected rows
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={!mappingReady || saving || previewReport?.acceptedRows === 0}
                onClick={() => void handleImport()}
              >
                {saving ? "Saving to IndexedDB..." : "Import Validated Dataset"}
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
