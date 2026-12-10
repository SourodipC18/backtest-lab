"use client";

import { useMemo, useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowUpDown, Download, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sanitizeCsvCell } from "@/lib/data/importers";
import { formatCurrency, formatPercent } from "@/lib/utils/format";
import type { TradeRecord } from "@/types/quant";

const columnHelper = createColumnHelper<TradeRecord>();

export function serializeTradesToCsv(trades: TradeRecord[]): string {
  const header = [
    "trade_id",
    "entry_date",
    "exit_date",
    "entry_price",
    "exit_price",
    "quantity",
    "gross_pnl",
    "commission",
    "slippage_cost",
    "net_pnl",
    "return_pct",
    "holding_bars",
    "entry_reason",
    "exit_reason",
  ].join(",");

  const rows = trades.map((t) =>
    [
      t.id,
      sanitizeCsvCell(t.entryDate),
      sanitizeCsvCell(t.exitDate ?? "OPEN"),
      t.entryPrice.toFixed(6),
      t.exitPrice !== null ? t.exitPrice.toFixed(6) : "",
      t.quantity.toFixed(6),
      t.grossPnl.toFixed(4),
      t.totalCommission.toFixed(4),
      t.slippageCost.toFixed(4),
      t.netPnl.toFixed(4),
      (t.returnPct * 100).toFixed(4),
      t.holdingBars,
      sanitizeCsvCell(t.entryReason),
      sanitizeCsvCell(t.exitReason),
    ].join(",")
  );
  return [header, ...rows].join("\n");
}

interface TradeLedgerTableProps {
  trades: TradeRecord[];
  selectedTradeId: number | null;
  onSelectTrade: (tradeId: number | null) => void;
}

export function TradeLedgerTable({
  trades,
  selectedTradeId,
  onSelectTrade,
}: TradeLedgerTableProps) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");

  const columns = useMemo(
    () => [
      columnHelper.accessor("id", {
        header: "ID",
        cell: (info) => <span className="font-num">{info.getValue()}</span>,
      }),
      columnHelper.accessor("entryDate", {
        header: "Entry Date",
        cell: (info) => <span className="font-num">{info.getValue()}</span>,
      }),
      columnHelper.accessor("exitDate", {
        header: "Exit Date",
        cell: (info) => (
          <span className="font-num">{info.getValue() ?? "Open"}</span>
        ),
      }),
      columnHelper.accessor("entryPrice", {
        header: "Entry $",
        cell: (info) => <span className="font-num">{info.getValue().toFixed(2)}</span>,
      }),
      columnHelper.accessor("exitPrice", {
        header: "Exit $",
        cell: (info) => {
          const v = info.getValue();
          return <span className="font-num">{v !== null ? v.toFixed(2) : "N/A"}</span>;
        },
      }),
      columnHelper.accessor("quantity", {
        header: "Qty",
        cell: (info) => <span className="font-num">{info.getValue().toFixed(2)}</span>,
      }),
      columnHelper.accessor("grossPnl", {
        header: "Gross P&L",
        cell: (info) => (
          <span className="font-num">{formatCurrency(info.getValue())}</span>
        ),
      }),
      columnHelper.accessor("totalCommission", {
        header: "Comm.",
        cell: (info) => (
          <span className="font-num">{formatCurrency(info.getValue())}</span>
        ),
      }),
      columnHelper.accessor("slippageCost", {
        header: "Slippage",
        cell: (info) => (
          <span className="font-num">{formatCurrency(info.getValue())}</span>
        ),
      }),
      columnHelper.accessor("netPnl", {
        header: "Net P&L",
        cell: (info) => {
          const val = info.getValue();
          return (
            <span
              className={`font-num font-medium ${
                val >= 0 ? "text-[var(--accent-emerald)]" : "text-[var(--accent-red)]"
              }`}
            >
              {formatCurrency(val)}
            </span>
          );
        },
      }),
      columnHelper.accessor("returnPct", {
        header: "Return %",
        cell: (info) => {
          const val = info.getValue();
          return (
            <span
              className={`font-num ${
                val >= 0 ? "text-[var(--accent-emerald)]" : "text-[var(--accent-red)]"
              }`}
            >
              {formatPercent(val)}
            </span>
          );
        },
      }),
      columnHelper.accessor("holdingBars", {
        header: "Bars",
        cell: (info) => <span className="font-num">{info.getValue()}</span>,
      }),
      columnHelper.accessor("entryReason", {
        header: "Entry Reason",
        cell: (info) => (
          <span className="block max-w-[140px] truncate" title={info.getValue()}>
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor("exitReason", {
        header: "Exit Reason",
        cell: (info) => (
          <span className="block max-w-[140px] truncate" title={info.getValue()}>
            {info.getValue()}
          </span>
        ),
      }),
    ],
    []
  );

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: trades,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 12 } },
  });

  const handleExport = () => {
    if (trades.length === 0) return;
    const csv = serializeTradesToCsv(trades);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `backtestlab_trades_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            type="text"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Filter trades by date or reason..."
            className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={trades.length === 0}
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <span className="font-num">
            {table.getState().pagination.pageIndex + 1} /{" "}
            {Math.max(1, table.getPageCount())}
          </span>
          <Button
            variant="outline"
            size="icon"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label="Previous trades page"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label="Next trades page"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border border-[var(--border-subtle)]">
        <table className="w-full border-collapse text-left text-[11px]">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <th key={header.id} className="whitespace-nowrap px-2.5 py-2">
                    <button
                      type="button"
                      onClick={header.column.getToggleSortingHandler()}
                      className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext()
                      )}
                      <ArrowUpDown className="h-2.5 w-2.5 opacity-60" />
                    </button>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {table.getRowModel().rows.map((row) => {
              const isSelected = selectedTradeId === row.original.id;
              return (
                <tr
                  key={row.id}
                  onClick={() =>
                    onSelectTrade(isSelected ? null : row.original.id)
                  }
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? "bg-[var(--accent-blue)]/15"
                      : "hover:bg-[var(--bg-elevated)]/60"
                  }`}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className="whitespace-nowrap px-2.5 py-1.5 text-[var(--text-secondary)]"
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              );
            })}
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={14}
                  className="px-3 py-6 text-center text-xs text-[var(--text-muted)]"
                >
                  No executed trades match your filter.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
