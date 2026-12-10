"use client";

import Link from "next/link";
import {
  Menu,
  Search,
  Sun,
  Moon,
  Play,
  Database,
  Workflow,
  Calendar,
  CheckCircle2,
} from "lucide-react";
import { useWorkstationStore } from "@/stores/workstationStore";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface TopbarProps {
  onOpenMobileMenu: () => void;
}

export function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const theme = useWorkstationStore((s) => s.theme);
  const toggleTheme = useWorkstationStore((s) => s.toggleTheme);
  const activeDatasetName = useWorkstationStore((s) => s.activeDatasetName);
  const activeStrategyName = useWorkstationStore((s) => s.activeStrategyName);
  const dateRange = useWorkstationStore((s) => s.dateRange);
  const setCommandPaletteOpen = useWorkstationStore((s) => s.setCommandPaletteOpen);

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 lg:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] lg:hidden cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="hidden items-center gap-1.5 md:flex">
          <Link
            href="/datasets"
            className="flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <Database className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
            <span className="text-[var(--text-muted)]">Dataset:</span>
            <span className="font-medium text-[var(--text-primary)]">
              {activeDatasetName ?? "Select Dataset"}
            </span>
          </Link>

          <Link
            href="/strategy-builder"
            className="flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <Workflow className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
            <span className="text-[var(--text-muted)]">Strategy:</span>
            <span className="font-medium text-[var(--text-primary)]">
              {activeStrategyName ?? "Select Strategy"}
            </span>
          </Link>

          <Link
            href="/settings"
            className="hidden items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] xl:flex"
          >
            <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            <span className="font-num text-[var(--text-primary)]">
              {dateRange.start} → {dateRange.end}
            </span>
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex h-8 items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          aria-label="Open command palette"
        >
          <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="hidden sm:inline">Search workspaces...</span>
          <kbd className="font-num hidden rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] sm:inline">
            ⌘K
          </kbd>
        </button>

        <Tooltip>
          <TooltipTrigger asChild>
            <div className="hidden items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] sm:flex">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
              <span className="text-[var(--text-secondary)]">Local Ready</span>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            Workstation runs locally with zero external API keys required.
          </TooltipContent>
        </Tooltip>

        <Button
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4 text-[var(--accent-amber)]" />
          ) : (
            <Moon className="h-4 w-4 text-[var(--accent-blue)]" />
          )}
        </Button>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button asChild variant="primary" size="sm">
              <Link href="/backtest">
                <Play className="h-3.5 w-3.5" />
                <span>Run Backtest</span>
              </Link>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            Opens Backtest Lab (simulation engine launches in Phase 2).
          </TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}
