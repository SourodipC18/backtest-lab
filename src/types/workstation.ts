export type ThemeMode = "dark" | "light";

export type ModuleStatus = "ready" | "planned";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  iconName:
    | "LayoutDashboard"
    | "Database"
    | "Workflow"
    | "FlaskConical"
    | "TrendingUp"
    | "ShieldAlert"
    | "Dices"
    | "SlidersHorizontal"
    | "GitCompare"
    | "History"
    | "FileText"
    | "Settings";
  status: ModuleStatus;
  phase: string;
  description: string;
  shortcut?: string;
}

export interface DateRangeSelection {
  start: string;
  end: string;
}
