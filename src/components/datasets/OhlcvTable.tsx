"use client";

import { useMemo, useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  getFilteredRowModel,
  flexRender,
  createColumnHelper,
} from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPercent } from "@/lib/utils/format";
import type { OHLCVBar } from "@/types/market";

interface BarRow extends OHLCVBar {
  dailyReturn: number | null;
}

const columnHelper = createColumnHelper<BarRow>();

export function OhlcvTable({ bars }: { bars: OHLCVBar[] }) {
  const [globalFilter, setGlobalFilter] = useState("");

  const rows = useMemo<BarRow[]>(() => {
    const out: BarRow[] = [];
    for (let i = bars.length - 1; i >= 0; i -= 1) {
      const b = bars[i];
      if (!b) continue;
      const prev = i > 0 ? bars[i - 1] : undefined;
      const dailyReturn = prev && prev.close > 0 ? b.close / prev.close - 1 : null;
      out.push({ ...b, dailyReturn });
    }
    return out;
  }, [bars]);

  const columns = useMemo(
    () => [
      columnHelper.accessor("date", {
        header: "Date",
        cell: (info) => (
          <span className="font-num text-[var(--text-primary)]">{info.getValue()}</span>
        ),
      }),
      columnHelper.accessor("open", {
        header: "Open",
        cell: (info) => <span className="font-num">{info.getValue().toFixed(2)}</span>,
      }),
      columnHelper.accessor("high", {
        header: "High",
        cell: (info) => <span className="font-num">{info.getValue().toFixed(2)}</span>,
      }),
      columnHelper.accessor("low", {
        header: "Low",
        cell: (info) => <span className="font-num">{info.getValue().toFixed(2)}</span>,
      }),
      columnHelper.accessor("close", {
        header: "Close",
        cell: (info) => (
          <span className="font-num font-medium text-[var(--text-primary)]">
            {info.getValue().toFixed(2)}
          </span>
        ),
      }),
      columnHelper.accessor("dailyReturn", {
        header: "Return",
        cell: (info) => {
          const val = info.getValue();
          return (
            <span
              className={`font-num ${
                val === null
                  ? "text-[var(--text-muted)]"
                  : val >= 0
                    ? "text-[var(--accent-emerald)]"
                    : "text-[var(--accent-red)]"
              }`}
            >
              {formatPercent(val)}
            </span>
          );
        },
      }),
      columnHelper.accessor("volume", {
        header: "Volume",
        cell: (info) => (
          <span className="font-num text-[var(--text-secondary)]">
            {info.getValue().toLocaleString("en-US")}
          </span>
        ),
      }),
    ],
    []
  );

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 15 } },
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            type="text"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Filter by date or price..."
            className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span className="font-num">
            Page {table.getState().pagination.pageIndex + 1} of{" "}
            {Math.max(1, table.getPageCount())}
          </span>
          <Button
            variant="outline"
            size="icon"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label="Next page"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border border-[var(--border-subtle)]">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th key={header.id} className="px-3 py-2 font-medium">
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="hover:bg-[var(--bg-elevated)]/60">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-3 py-1.5 text-[var(--text-secondary)]">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-3 py-6 text-center text-xs text-[var(--text-muted)]"
                >
                  No OHLCV rows match your filter.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
