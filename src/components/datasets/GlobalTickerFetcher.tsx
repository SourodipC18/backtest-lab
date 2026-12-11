"use client";

import { useEffect, useRef, useState } from "react";
import { Globe, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EXCHANGE_OPTIONS,
  type TickerSearchSuggestion,
} from "@/lib/data/marketProviders";
import type { MarketDataset } from "@/types/market";

interface GlobalTickerFetcherProps {
  onLoaded: (dataset: MarketDataset, infoMessage: string) => Promise<void>;
  onError: (errorMessage: string | null) => void;
}

export function GlobalTickerFetcher({
  onLoaded,
  onError,
}: GlobalTickerFetcherProps) {
  const [symbol, setSymbol] = useState("SPY");
  const [exchange, setExchange] = useState("AUTO");
  const [marketType, setMarketType] = useState<
    "equity" | "etf" | "crypto" | "forex" | "index"
  >("equity");
  const [provider, setProvider] = useState<
    "auto" | "yahoo" | "stooq" | "twelvedata" | "alphavantage"
  >("auto");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [fetching, setFetching] = useState(false);

  const [suggestions, setSuggestions] = useState<TickerSearchSuggestion[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const clean = symbol.trim();
    if (clean.length < 2 || !showDropdown) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/market-data/search?q=${encodeURIComponent(clean)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          results?: TickerSearchSuggestion[];
        };
        setSuggestions(data.results ?? []);
      } catch {
        // Ignore aborted searches
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [symbol, showDropdown]);

  const executeFetch = async (paramsOverride?: {
    sym: string;
    mt: "equity" | "etf" | "crypto" | "forex" | "index";
    ex: string;
  }) => {
    const targetSym = (paramsOverride?.sym ?? symbol).trim();
    const targetMt = paramsOverride?.mt ?? marketType;
    const targetEx = paramsOverride?.ex ?? exchange;
    if (!targetSym) return;

    setFetching(true);
    setShowDropdown(false);
    onError(null);
    try {
      const qs = new URLSearchParams({
        symbol: targetSym,
        marketType: targetMt,
        provider,
      });
      if (targetEx && targetEx !== "AUTO") qs.set("exchange", targetEx);
      if (startDate) qs.set("startDate", startDate);
      if (endDate) qs.set("endDate", endDate);

      const res = await fetch(`/api/market-data?${qs.toString()}`);
      const data = (await res.json()) as {
        error?: string;
        metadata?: MarketDataset["metadata"];
        bars?: MarketDataset["bars"];
        validationReport?: MarketDataset["validationReport"];
        providerUsed?: string;
        fallbackUsed?: boolean;
        delayedNotice?: string;
      };
      if (!res.ok || !data.metadata || !data.bars) {
        throw new Error(data.error || "Failed to fetch historical ticker.");
      }
      const fallbackTag = data.fallbackUsed ? " (via fallback)" : "";
      await onLoaded(
        {
          metadata: data.metadata,
          bars: data.bars,
          validationReport: data.validationReport,
        },
        `Loaded ${data.metadata.symbol} (${data.bars.length} bars, ${data.metadata.currency} via ${data.providerUsed}${fallbackTag}). ${data.delayedNotice ?? ""}`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to fetch ticker.");
    } finally {
      setFetching(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executeFetch();
  };

  return (
    <div ref={containerRef} className="relative space-y-2">
      <form
        onSubmit={handleSubmit}
        className="flex flex-wrap items-center gap-1.5"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            aria-label="Stock ticker symbol"
            value={symbol}
            onFocus={() => setShowDropdown(true)}
            onChange={(e) => {
              setSymbol(e.target.value.toUpperCase());
              setShowDropdown(true);
            }}
            placeholder="SPY, RELIANCE.NS, SAP.DE..."
            className="font-num h-8 w-44 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-7 pr-2 text-xs uppercase text-[var(--text-primary)]"
          />
          {showDropdown && suggestions.length > 0 ? (
            <div className="absolute left-0 top-9 z-40 max-h-64 w-80 overflow-y-auto rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] p-1 shadow-xl">
              {suggestions.map((item) => (
                <button
                  key={`${item.symbol}-${item.exchange}`}
                  type="button"
                  onClick={() => {
                    setSymbol(item.symbol);
                    setMarketType(item.marketType);
                    setExchange("AUTO");
                    setShowDropdown(false);
                    void executeFetch({
                      sym: item.symbol,
                      mt: item.marketType,
                      ex: "AUTO",
                    });
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-num font-semibold text-[var(--text-primary)]">
                      {item.symbol}
                    </div>
                    <div className="truncate text-[11px] text-[var(--text-secondary)]">
                      {item.name}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[10px] font-medium text-[var(--accent-blue)]">
                      {item.exchange}
                    </div>
                    <div className="font-num text-[10px] text-[var(--text-muted)]">
                      {item.currency} · {item.marketType}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <select
          aria-label="Exchange suffix"
          value={exchange}
          onChange={(e) => setExchange(e.target.value)}
          className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs text-[var(--text-primary)]"
        >
          {EXCHANGE_OPTIONS.map((ex) => (
            <option key={ex.code} value={ex.code}>
              {ex.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Market type"
          value={marketType}
          onChange={(e) =>
            setMarketType(
              e.target.value as "equity" | "etf" | "crypto" | "forex" | "index"
            )
          }
          className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs text-[var(--text-primary)]"
        >
          <option value="equity">Equity</option>
          <option value="etf">ETF</option>
          <option value="crypto">Crypto</option>
          <option value="forex">Forex</option>
          <option value="index">Index</option>
        </select>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          title="Advanced fetch options"
          onClick={() => setShowAdvanced((v) => !v)}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </Button>

        <Button
          type="submit"
          variant="outline"
          size="sm"
          disabled={fetching}
        >
          <Globe className="h-3.5 w-3.5" />
          {fetching ? "Fetching..." : "Fetch EOD Stock"}
        </Button>
      </form>

      {showAdvanced ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 px-2.5 py-2 text-[11px]">
          <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span>Provider:</span>
            <select
              aria-label="Data provider"
              value={provider}
              onChange={(e) =>
                setProvider(
                  e.target.value as
                    | "auto"
                    | "yahoo"
                    | "stooq"
                    | "twelvedata"
                    | "alphavantage"
                )
              }
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1.5 py-1 text-xs text-[var(--text-primary)]"
            >
              <option value="auto">Auto (Best Available)</option>
              <option value="yahoo">Yahoo Finance (Global)</option>
              <option value="stooq">Stooq (US / Major EU/JP)</option>
              <option value="twelvedata">Twelve Data (API Key)</option>
              <option value="alphavantage">Alpha Vantage (API Key)</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span>From:</span>
            <input
              type="date"
              aria-label="Fetch start date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="font-num rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1.5 py-1 text-xs text-[var(--text-primary)]"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span>To:</span>
            <input
              type="date"
              aria-label="Fetch end date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="font-num rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1.5 py-1 text-xs text-[var(--text-primary)]"
            />
          </label>
        </div>
      ) : null}
    </div>
  );
}
