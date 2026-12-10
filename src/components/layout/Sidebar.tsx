"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Database,
  Workflow,
  FlaskConical,
  TrendingUp,
  ShieldAlert,
  Dices,
  SlidersHorizontal,
  GitCompare,
  History,
  FileText,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Activity,
  X,
} from "lucide-react";
import { WORKSPACE_NAV_ITEMS } from "@/lib/navigation";
import { useWorkstationStore } from "@/stores/workstationStore";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { NavItem } from "@/types/workstation";

const ICON_MAP: Record<NavItem["iconName"], React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Database,
  Workflow,
  FlaskConical,
  TrendingUp,
  ShieldAlert,
  Dices,
  SlidersHorizontal,
  GitCompare,
  History,
  FileText,
  Settings,
};

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const collapsed = useWorkstationStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useWorkstationStore((s) => s.toggleSidebar);

  return (
    <>
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      ) : null}

      <aside
        aria-label="Workstation Navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width,transform] duration-200 lg:static lg:translate-x-0",
          collapsed ? "w-16" : "w-60",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="flex h-12 items-center justify-between border-b border-[var(--border-subtle)] px-3">
          <Link
            href="/"
            className={cn(
              "flex items-center gap-2 overflow-hidden",
              collapsed && "justify-center"
            )}
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--accent-blue)]/40 bg-[var(--accent-blue)]/15 text-[var(--accent-blue)]">
              <Activity className="h-4 w-4" />
            </div>
            {!collapsed ? (
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold tracking-tight text-[var(--text-primary)]">
                  BacktestLab
                </div>
                <div className="truncate text-[10px] text-[var(--text-muted)]">
                  Quant Workstation
                </div>
              </div>
            ) : null}
          </Link>

          <button
            type="button"
            onClick={toggleSidebar}
            className="hidden h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] lg:inline-flex cursor-pointer"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar (Cmd+B)" : "Collapse sidebar (Cmd+B)"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] lg:hidden cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2.5">
          {WORKSPACE_NAV_ITEMS.map((item) => {
            const Icon = ICON_MAP[item.iconName];
            const isActive = pathname === item.href;

            const linkEl = (
              <Link
                key={item.id}
                href={item.href}
                onClick={onCloseMobile}
                className={cn(
                  "group flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-xs font-medium transition-colors",
                  isActive
                    ? "bg-[var(--accent-blue)]/12 text-[var(--text-primary)] border border-[var(--accent-blue)]/30"
                    : "text-[var(--text-secondary)] border border-transparent hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]",
                  collapsed && "justify-center px-0"
                )}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive
                        ? "text-[var(--accent-blue)]"
                        : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                    )}
                  />
                  {!collapsed ? (
                    <span className="truncate">{item.label}</span>
                  ) : null}
                </span>

                {!collapsed && item.status === "planned" ? (
                  <Badge variant="planned" className="shrink-0 text-[9px] px-1 py-0">
                    Planned
                  </Badge>
                ) : null}
              </Link>
            );

            if (collapsed) {
              return (
                <Tooltip key={item.id}>
                  <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
                  <TooltipContent side="right">
                    <div className="font-medium">{item.label}</div>
                    <div className="text-[10px] text-[var(--text-secondary)]">
                      {item.status === "planned"
                        ? `${item.phase} (Planned)`
                        : `${item.phase} (Ready)`}
                    </div>
                  </TooltipContent>
                </Tooltip>
              );
            }

            return linkEl;
          })}
        </nav>

        <div className="border-t border-[var(--border-subtle)] p-2.5">
          {!collapsed ? (
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-medium text-[var(--text-secondary)]">
                  Workstation Build
                </span>
                <span className="font-num text-[var(--accent-emerald)]">v0.1.0</span>
              </div>
              <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                Phase 0 Foundation · Local-first
              </div>
            </div>
          ) : (
            <div className="flex justify-center">
              <span
                className="h-2 w-2 rounded-full bg-[var(--accent-emerald)]"
                title="Local-first workstation ready"
              />
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
