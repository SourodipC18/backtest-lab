"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Search, ArrowRight, Sun, Moon, PanelLeft } from "lucide-react";
import { WORKSPACE_NAV_ITEMS } from "@/lib/navigation";
import { useWorkstationStore } from "@/stores/workstationStore";
import { Badge } from "@/components/ui/badge";

export function CommandPalette() {
  const router = useRouter();
  const open = useWorkstationStore((s) => s.commandPaletteOpen);
  const setOpen = useWorkstationStore((s) => s.setCommandPaletteOpen);
  const toggleTheme = useWorkstationStore((s) => s.toggleTheme);
  const theme = useWorkstationStore((s) => s.theme);
  const toggleSidebar = useWorkstationStore((s) => s.toggleSidebar);
  const [query, setQuery] = useState("");

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return WORKSPACE_NAV_ITEMS;
    return WORKSPACE_NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.phase.toLowerCase().includes(q)
    );
  }, [query]);

  const navigate = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[16%] z-50 w-[92vw] max-w-lg -translate-x-1/2 overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
        >
          <Dialog.Title className="sr-only">
            Workstation Command Palette
          </Dialog.Title>
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-3 py-2.5">
            <Search className="h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Jump to workspace or command..."
              className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <kbd className="font-num rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
              ESC
            </kbd>
          </div>

          <div className="max-h-80 overflow-y-auto p-2">
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Workspaces
            </div>
            <div className="space-y-0.5">
              {filteredItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.href)}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                      <span>{item.label}</span>
                      <Badge
                        variant={item.status === "ready" ? "positive" : "planned"}
                        className="text-[9px] px-1 py-0"
                      >
                        {item.status === "ready" ? "Ready" : item.phase}
                      </Badge>
                    </div>
                    <div className="truncate text-[11px] text-[var(--text-secondary)]">
                      {item.description}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                </button>
              ))}
              {filteredItems.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
                  No matching workspaces found.
                </div>
              ) : null}
            </div>

            <div className="mt-2 border-t border-[var(--border-subtle)] pt-2">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Quick Actions
              </div>
              <button
                type="button"
                onClick={() => {
                  toggleTheme();
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  {theme === "dark" ? (
                    <Sun className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                  ) : (
                    <Moon className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
                  )}
                  Switch to {theme === "dark" ? "Light" : "Dark"} Theme
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleSidebar();
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <PanelLeft className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  Toggle Sidebar Collapse
                </span>
                <kbd className="font-num text-[10px] text-[var(--text-muted)]">⌘B</kbd>
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
