"use client";

import { Plus, Trash2, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { summarizeRuleNode } from "@/lib/quant/ruleCompiler";
import type {
  ComparisonConditionNode,
  ComparisonOperator,
  IndicatorKind,
  LogicalGroupNode,
  OperandSpec,
  PriceField,
  RuleNode,
} from "@/types/strategy";

interface RuleBuilderProps {
  title: string;
  rule: RuleNode;
  onChange: (next: RuleNode) => void;
}

const PRICE_FIELDS: Array<{ value: PriceField; label: string }> = [
  { value: "close", label: "Close" },
  { value: "open", label: "Open" },
  { value: "high", label: "High" },
  { value: "low", label: "Low" },
  { value: "volume", label: "Volume" },
];

const INDICATORS: Array<{ value: IndicatorKind; label: string }> = [
  { value: "SMA", label: "SMA" },
  { value: "EMA", label: "EMA" },
  { value: "WMA", label: "WMA" },
  { value: "RSI", label: "RSI (Wilder)" },
  { value: "ATR", label: "ATR (Wilder)" },
  { value: "BB_UPPER", label: "Bollinger Upper" },
  { value: "BB_MIDDLE", label: "Bollinger Middle" },
  { value: "BB_LOWER", label: "Bollinger Lower" },
  { value: "MACD_LINE", label: "MACD Line" },
  { value: "MACD_SIGNAL", label: "MACD Signal" },
  { value: "MACD_HIST", label: "MACD Histogram" },
  { value: "ROC", label: "ROC" },
  { value: "MOMENTUM", label: "Momentum" },
  { value: "HIGHEST_HIGH", label: "Highest High" },
  { value: "LOWEST_LOW", label: "Lowest Low" },
  { value: "VOLUME_SMA", label: "Volume SMA" },
];

const OPERATORS: Array<{ value: ComparisonOperator; label: string }> = [
  { value: "gt", label: ">" },
  { value: "lt", label: "<" },
  { value: "eq", label: "=" },
  { value: "crosses_above", label: "Crosses Above" },
  { value: "crosses_below", label: "Crosses Below" },
  { value: "pct_change_gt", label: "Pct Change >" },
  { value: "pct_change_lt", label: "Pct Change <" },
];

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

function defaultCondition(): ComparisonConditionNode {
  return {
    id: makeId("cond"),
    type: "condition",
    left: { kind: "price", field: "close" },
    operator: "gt",
    right: { kind: "indicator", indicator: "SMA", period: 20 },
  };
}

function OperandEditor({
  spec,
  onChange,
}: {
  spec: OperandSpec;
  onChange: (next: OperandSpec) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select
        value={spec.kind}
        onChange={(e) => {
          const k = e.target.value as OperandSpec["kind"];
          if (k === "price") onChange({ kind: "price", field: "close" });
          else if (k === "indicator")
            onChange({ kind: "indicator", indicator: "SMA", period: 20 });
          else onChange({ kind: "constant", value: 0 });
        }}
        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-primary)]"
      >
        <option value="price">Price</option>
        <option value="indicator">Indicator</option>
        <option value="constant">Constant</option>
      </select>

      {spec.kind === "price" ? (
        <select
          value={spec.field}
          onChange={(e) =>
            onChange({ kind: "price", field: e.target.value as PriceField })
          }
          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-primary)]"
        >
          {PRICE_FIELDS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      ) : null}

      {spec.kind === "indicator" ? (
        <>
          <select
            value={spec.indicator}
            onChange={(e) =>
              onChange({
                ...spec,
                indicator: e.target.value as IndicatorKind,
              })
            }
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-primary)]"
          >
            {INDICATORS.map((ind) => (
              <option key={ind.value} value={ind.value}>
                {ind.label}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={500}
            value={spec.period}
            onChange={(e) =>
              onChange({
                ...spec,
                period: Math.max(1, Math.min(500, Number(e.target.value) || 14)),
              })
            }
            title="Primary Period"
            className="font-num w-14 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-1 text-[11px]"
          />
          {spec.indicator.startsWith("BB_") ? (
            <input
              type="number"
              min={0.5}
              max={6}
              step={0.25}
              value={spec.stdDev ?? 2}
              onChange={(e) =>
                onChange({
                  ...spec,
                  stdDev: Math.max(0.5, Number(e.target.value) || 2),
                })
              }
              title="StdDev Multiplier"
              className="font-num w-14 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-1 text-[11px]"
            />
          ) : null}
        </>
      ) : null}

      {spec.kind === "constant" ? (
        <input
          type="number"
          step="any"
          value={spec.value}
          onChange={(e) => {
            const v = Number(e.target.value);
            onChange({ kind: "constant", value: Number.isFinite(v) ? v : 0 });
          }}
          className="font-num w-20 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px]"
        />
      ) : null}
    </div>
  );
}

function RuleNodeEditor({
  node,
  onChange,
  onRemove,
  isRoot = false,
}: {
  node: RuleNode;
  onChange: (next: RuleNode) => void;
  onRemove?: () => void;
  isRoot?: boolean;
}) {
  if (node.type === "condition") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2">
        <div className="flex flex-wrap items-center gap-2">
          <OperandEditor
            spec={node.left}
            onChange={(left) => onChange({ ...node, left })}
          />
          <select
            value={node.operator}
            onChange={(e) => {
              const op = e.target.value as ComparisonOperator;
              if (
                (op === "pct_change_gt" || op === "pct_change_lt") &&
                node.right.kind !== "constant"
              ) {
                onChange({
                  ...node,
                  operator: op,
                  right: { kind: "constant", value: 0.02 },
                  lookback: node.lookback ?? 1,
                });
              } else {
                onChange({ ...node, operator: op });
              }
            }}
            className="rounded border border-[var(--accent-blue)]/40 bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--accent-blue)]"
          >
            {OPERATORS.map((op) => (
              <option key={op.value} value={op.value}>
                {op.label}
              </option>
            ))}
          </select>
          <OperandEditor
            spec={node.right}
            onChange={(right) => onChange({ ...node, right })}
          />
          {node.operator === "pct_change_gt" ||
          node.operator === "pct_change_lt" ? (
            <label className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
              Lookback:
              <input
                type="number"
                min={1}
                max={252}
                value={node.lookback ?? 1}
                onChange={(e) =>
                  onChange({
                    ...node,
                    lookback: Math.max(1, Number(e.target.value) || 1),
                  })
                }
                className="font-num w-12 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] text-[var(--text-primary)]"
              />
            </label>
          ) : null}
        </div>

        {!isRoot && onRemove ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onRemove}
            aria-label="Remove condition"
          >
            <Trash2 className="h-3.5 w-3.5 text-[var(--accent-red)]" />
          </Button>
        ) : null}
      </div>
    );
  }

  const updateChild = (idx: number, nextChild: RuleNode) => {
    const nextChildren = node.children.map((c, i) => (i === idx ? nextChild : c));
    onChange({ ...node, children: nextChildren });
  };

  const removeChild = (idx: number) => {
    if (node.children.length <= 1) return;
    onChange({
      ...node,
      children: node.children.filter((_, i) => i !== idx),
    });
  };

  const addCondition = () => {
    onChange({
      ...node,
      children: [...node.children, defaultCondition()],
    });
  };

  const addNestedGroup = () => {
    const nested: LogicalGroupNode = {
      id: makeId("grp"),
      type: "group",
      combinator: node.combinator === "AND" ? "OR" : "AND",
      children: [defaultCondition()],
    };
    onChange({
      ...node,
      children: [...node.children, nested],
    });
  };

  return (
    <div className="space-y-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onChange({
                ...node,
                combinator: node.combinator === "AND" ? "OR" : "AND",
              })
            }
            className="rounded border border-[var(--accent-blue)]/40 bg-[var(--accent-blue)]/15 px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-blue)] cursor-pointer"
          >
            {node.combinator}
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...node, negated: !node.negated })}
            className={`rounded border px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
              node.negated
                ? "border-[var(--accent-amber)]/50 bg-[var(--accent-amber)]/15 text-[var(--accent-amber)]"
                : "border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            {node.negated ? "NOT (Active)" : "NOT"}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={addCondition}>
            <Plus className="h-3 w-3" />
            Condition
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={addNestedGroup}>
            <Layers className="h-3 w-3" />
            Group
          </Button>
          {!isRoot && onRemove ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onRemove}
              aria-label="Remove group"
            >
              <Trash2 className="h-3.5 w-3.5 text-[var(--accent-red)]" />
            </Button>
          ) : null}
        </div>
      </div>

      <div className="space-y-2 border-l-2 border-[var(--border-strong)] pl-3">
        {node.children.map((child, idx) => (
          <RuleNodeEditor
            key={child.id}
            node={child}
            onChange={(next) => updateChild(idx, next)}
            onRemove={() => removeChild(idx)}
          />
        ))}
      </div>
    </div>
  );
}

export function RuleBuilder({ title, rule, onChange }: RuleBuilderProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
          {title}
        </span>
        <Badge variant="info">Declarative AST</Badge>
      </div>
      <RuleNodeEditor node={rule} onChange={onChange} isRoot />
      <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
        <span className="font-semibold text-[var(--text-muted)]">Logic: </span>
        <span className="font-num text-[var(--text-primary)]">
          {summarizeRuleNode(rule)}
        </span>
      </div>
    </div>
  );
}
