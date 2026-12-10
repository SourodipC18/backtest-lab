import Link from "next/link";
import { AlertTriangle, Clock, Inbox, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
}: EmptyStateProps) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-10 text-center">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
          <Inbox className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
        <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">
          {description}
        </p>
        {actionLabel && actionHref ? (
          <Button asChild variant="primary" size="sm" className="mt-4">
            <Link href={actionHref}>
              {actionLabel}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        ) : actionLabel && onAction ? (
          <Button variant="primary" size="sm" className="mt-4" onClick={onAction}>
            {actionLabel}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

interface ErrorStateProps {
  title: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ title, message, onRetry }: ErrorStateProps) {
  return (
    <Card className="border-[var(--accent-red)]/40">
      <CardContent className="flex items-start gap-3 py-5">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-red)]" />
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">{message}</p>
          {onRetry ? (
            <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
              Retry
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

interface PlannedModuleStateProps {
  title: string;
  phase: string;
  summary: string;
  capabilities: string[];
}

export function PlannedModuleState({
  title,
  phase,
  summary,
  capabilities,
}: PlannedModuleStateProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="warning">
              <Clock className="h-3 w-3" />
              {phase} — Planned
            </Badge>
            <Badge variant="default">Architecture Ready</Badge>
          </div>

          <h1 className="mt-3 text-lg font-semibold text-[var(--text-primary)]">
            {title}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            {summary}
          </p>

          <div className="mt-5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Planned Capabilities for {phase}
            </div>
            <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
              {capabilities.map((cap) => (
                <li
                  key={cap}
                  className="flex items-start gap-2 text-xs text-[var(--text-secondary)]"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-blue)]" />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Button asChild variant="primary" size="sm">
              <Link href="/dashboard">Return to Overview</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/settings">Workstation Settings</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
