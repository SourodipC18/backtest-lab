import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WORKSPACE_NAV_ITEMS } from "@/lib/navigation";
import { formatCurrency, formatPercent, formatRatio } from "@/lib/utils/format";
import { useWorkstationStore } from "@/stores/workstationStore";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { ThemeSync } from "@/components/layout/ThemeSync";
import LandingPage from "@/app/page";
import DashboardPage from "@/app/dashboard/page";
import SettingsPage from "@/app/settings/page";
import ReportsPage from "@/app/reports/page";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: vi.fn() }),
}));

describe("Phase 0 — Formatters & Navigation Contract", () => {
  it("formats valid financial numbers and returns N/A for invalid values", () => {
    expect(formatCurrency(12500.5)).toBe("$12,500.50");
    expect(formatCurrency(null)).toBe("N/A");
    expect(formatCurrency(Number.NaN)).toBe("N/A");

    expect(formatPercent(0.1542)).toBe("+15.42%");
    expect(formatPercent(-0.0825)).toBe("-8.25%");
    expect(formatPercent(undefined)).toBe("N/A");

    expect(formatRatio(1.846)).toBe("1.85");
    expect(formatRatio(Number.POSITIVE_INFINITY)).toBe("N/A");
  });

  it("defines all 12 workstation navigation items with unique hrefs and honest planned markers", () => {
    expect(WORKSPACE_NAV_ITEMS).toHaveLength(12);
    const hrefs = new Set(WORKSPACE_NAV_ITEMS.map((item) => item.href));
    expect(hrefs.size).toBe(12);

    const readyItems = WORKSPACE_NAV_ITEMS.filter((i) => i.status === "ready").map(
      (i) => i.id
    );
    expect(readyItems).toEqual([
      "overview",
      "datasets",
      "strategy-builder",
      "backtest",
      "analytics",
      "risk",
      "monte-carlo",
      "optimization",
      "comparison",
      "experiments",
      "settings",
    ]);
  });
});

describe("Phase 0 — Workstation Store, Theme & Shell", () => {
  beforeEach(() => {
    useWorkstationStore.getState().resetPreferences();
    document.documentElement.className = "dark";
  });

  it("toggles theme and updates quantitative conventions in store", () => {
    const store = useWorkstationStore.getState();
    expect(store.theme).toBe("dark");
    store.toggleTheme();
    expect(useWorkstationStore.getState().theme).toBe("light");

    store.setAnnualizationFactor(365);
    expect(useWorkstationStore.getState().annualizationFactor).toBe(365);

    store.setRiskFreeRate(0.05);
    expect(useWorkstationStore.getState().riskFreeRate).toBe(0.05);
  });

  it("renders sidebar navigation with Planned badges and supports collapsing", () => {
    render(
      <TooltipProvider>
        <Sidebar mobileOpen={false} onCloseMobile={vi.fn()} />
      </TooltipProvider>
    );

    expect(screen.getByText("BacktestLab")).toBeInTheDocument();
    expect(screen.getByText("Overview")).toBeInTheDocument();
    expect(screen.getByText("Market Data")).toBeInTheDocument();
    expect(screen.getAllByText("Planned").length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("button", { name: /Collapse sidebar/i }));
    expect(useWorkstationStore.getState().sidebarCollapsed).toBe(true);
  });

  it("syncs html theme class and toggles theme from Topbar", () => {
    render(
      <TooltipProvider>
        <ThemeSync />
        <Topbar onOpenMobileMenu={vi.fn()} />
      </TooltipProvider>
    );

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Switch to light theme/i }));
    expect(useWorkstationStore.getState().theme).toBe("light");
    expect(document.documentElement.classList.contains("light")).toBe(true);
  });

  it("filters workspaces in CommandPalette", () => {
    useWorkstationStore.getState().setCommandPaletteOpen(true);
    render(
      <TooltipProvider>
        <CommandPalette />
      </TooltipProvider>
    );

    const input = screen.getByPlaceholderText(/Jump to workspace or command/i);
    fireEvent.change(input, { target: { value: "Monte Carlo" } });
    expect(screen.getByText("Monte Carlo")).toBeInTheDocument();
    expect(screen.queryByText("Market Data")).not.toBeInTheDocument();
  });
});

describe("Phase 0 — Pages", () => {
  beforeEach(() => {
    useWorkstationStore.getState().resetPreferences();
    useWorkstationStore.getState().setCommandPaletteOpen(false);
  });

  it("renders LandingPage with required headline and CTAs", () => {
    render(
      <TooltipProvider>
        <LandingPage />
      </TooltipProvider>
    );

    expect(
      screen.getByText("Research Smarter. Backtest Deeper. Quantify Everything.")
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /Launch Research Terminal/i }).length
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByRole("link", { name: /Explore Sample Backtest/i })
    ).toBeInTheDocument();
  });

  it("renders DashboardPage with honest empty states and no fabricated metrics", async () => {
    render(
      <TooltipProvider>
        <DashboardPage />
      </TooltipProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("No Executed Backtests Yet")).toBeInTheDocument();
    });
    expect(screen.getByText("No Saved Experiments Yet")).toBeInTheDocument();
  });

  it("allows switching theme and annualization conventions on SettingsPage", () => {
    render(
      <TooltipProvider>
        <SettingsPage />
      </TooltipProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /Light Institutional/i }));
    expect(useWorkstationStore.getState().theme).toBe("light");

    fireEvent.click(screen.getByRole("button", { name: /365 — Continuous/i }));
    expect(useWorkstationStore.getState().annualizationFactor).toBe(365);
  });

  it("renders PlannedModuleState cleanly on unfinished module routes", () => {
    render(
      <TooltipProvider>
        <ReportsPage />
      </TooltipProvider>
    );

    expect(
      screen.getByRole("heading", { name: "Institutional Reports & Exports" })
    ).toBeInTheDocument();
    expect(screen.getByText(/Phase 7 — Planned/i)).toBeInTheDocument();
  });
});
