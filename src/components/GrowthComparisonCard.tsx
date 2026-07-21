import { useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { project } from "../engine/compound";
import {
  computeBlendedReturn,
  EXPECTED_ANNUAL_RETURN_BY_CATEGORY,
  type AssetAllocation,
} from "../engine/allocation";
import { formatCurrency, formatPercent } from "../format";

interface GrowthComparisonCardProps {
  /** The currently suggested allocation, if the user has submitted the form above. */
  suggestedAllocation: AssetAllocation | null;
}

type StrategyKey = "suggested" | "usStocks" | "bonds" | "cash";

const STRATEGY_META: Record<StrategyKey, { label: string; color: string }> = {
  suggested: { label: "Suggested allocation", color: "var(--accent)" },
  usStocks: { label: "100% US Stocks (e.g. VOO)", color: "var(--growth)" },
  bonds: { label: "100% Bonds", color: "var(--text-secondary)" },
  cash: { label: "100% Cash / CDs", color: "var(--risk)" },
};

interface DraftState {
  startingAmount: string;
  monthlyContribution: string;
  years: string;
  selected: Set<StrategyKey>;
}

function parseNumber(value: string): number | null {
  const cleaned = value.replace(/[,$\s]/g, "");
  if (cleaned.trim() === "") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function toYearlyPoints(trajectory: number[]) {
  const points: { year: number; balance: number }[] = [];
  for (let i = 0; i < trajectory.length; i += 12) {
    points.push({ year: i / 12, balance: trajectory[i] });
  }
  const last = trajectory.length - 1;
  if (points[points.length - 1]?.year !== last / 12) {
    points.push({ year: last / 12, balance: trajectory[last] });
  }
  return points;
}

export function GrowthComparisonCard({ suggestedAllocation }: GrowthComparisonCardProps) {
  const [draft, setDraft] = useState<DraftState>({
    startingAmount: "10000",
    monthlyContribution: "500",
    years: "20",
    selected: new Set<StrategyKey>(["suggested", "usStocks", "bonds", "cash"]),
  });
  const [error, setError] = useState<string | null>(null);
  const [chartData, setChartData] = useState<Record<string, number | string>[] | null>(null);
  const [summary, setSummary] = useState<
    { key: StrategyKey; returnRate: number; finalBalance: number }[] | null
  >(null);

  const toggleStrategy = (key: StrategyKey) => {
    setDraft((d) => {
      const next = new Set(d.selected);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return { ...d, selected: next };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const startingAmount = parseNumber(draft.startingAmount);
    const monthlyContribution = parseNumber(draft.monthlyContribution);
    const years = parseNumber(draft.years);

    if (startingAmount === null || monthlyContribution === null || years === null) {
      setError("Fill in starting amount, monthly contribution, and years.");
      return;
    }
    if (startingAmount < 0 || monthlyContribution < 0) {
      setError("Amounts can't be negative.");
      return;
    }
    if (years <= 0 || years > 80) {
      setError("Years should be between 1 and 80.");
      return;
    }
    if (draft.selected.size === 0) {
      setError("Select at least one strategy to project.");
      return;
    }
    if (draft.selected.has("suggested") && !suggestedAllocation) {
      setError(
        "Get an allocation suggestion above first, or deselect \"Suggested allocation.\""
      );
      return;
    }

    setError(null);

    const returnFor = (key: StrategyKey): number => {
      if (key === "suggested") return computeBlendedReturn(suggestedAllocation!);
      if (key === "usStocks") return EXPECTED_ANNUAL_RETURN_BY_CATEGORY.usStocks;
      if (key === "bonds") return EXPECTED_ANNUAL_RETURN_BY_CATEGORY.bonds;
      return EXPECTED_ANNUAL_RETURN_BY_CATEGORY.cash;
    };

    const selectedKeys = Array.from(draft.selected);
    const projections = selectedKeys.map((key) => {
      const result = project({
        currentAge: 0,
        targetAge: years,
        currentBalance: startingAmount,
        monthlyContribution,
        annualReturn: returnFor(key),
      });
      return { key, points: toYearlyPoints(result.trajectory), finalBalance: result.finalBalance };
    });

    const merged: Record<string, number | string>[] = projections[0].points.map((p, i) => {
      const row: Record<string, number | string> = { year: Number(p.year.toFixed(1)) };
      for (const proj of projections) {
        row[proj.key] = Math.round(proj.points[i]?.balance ?? proj.points[proj.points.length - 1].balance);
      }
      return row;
    });

    setChartData(merged);
    setSummary(
      projections.map((p) => ({
        key: p.key as StrategyKey,
        returnRate: returnFor(p.key as StrategyKey),
        finalBalance: p.finalBalance,
      }))
    );
  };

  return (
    <div className="hero-chart-card">
      <div className="hero-chart-header">
        <h2>Compare growth by strategy</h2>
        <p className="hero-chart-sub">
          See how a starting amount and monthly contribution would grow under
          different strategies, using long-run historical return
          assumptions — not a prediction of what will actually happen.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="growth-form">
        <div className="growth-form-inputs">
          <label className="field">
            <span className="field-label">Starting amount</span>
            <span className="field-input-row">
              <input
                type="text"
                inputMode="decimal"
                value={draft.startingAmount}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, startingAmount: e.target.value }))
                }
              />
            </span>
          </label>
          <label className="field">
            <span className="field-label">Monthly contribution</span>
            <span className="field-input-row">
              <input
                type="text"
                inputMode="decimal"
                value={draft.monthlyContribution}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, monthlyContribution: e.target.value }))
                }
              />
            </span>
          </label>
          <label className="field">
            <span className="field-label">Years to project</span>
            <span className="field-input-row">
              <input
                type="text"
                inputMode="numeric"
                value={draft.years}
                onChange={(e) => setDraft((d) => ({ ...d, years: e.target.value }))}
              />
            </span>
          </label>
        </div>

        <div className="strategy-checkboxes">
          {(Object.keys(STRATEGY_META) as StrategyKey[]).map((key) => (
            <label key={key} className="strategy-checkbox">
              <input
                type="checkbox"
                checked={draft.selected.has(key)}
                onChange={() => toggleStrategy(key)}
              />
              <span
                className="strategy-checkbox-dot"
                style={{ background: STRATEGY_META[key].color }}
              />
              {STRATEGY_META[key].label}
            </label>
          ))}
        </div>

        {error ? <p className="field-error">{error}</p> : null}

        <button type="submit" className="submit-button growth-submit">
          Project growth
        </button>
      </form>

      {chartData && (
        <>
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={chartData} margin={{ top: 16, right: 24, left: 8, bottom: 8 }}>
              <CartesianGrid stroke="var(--border-color)" strokeDasharray="2 4" vertical={false} />
              <XAxis
                dataKey="year"
                stroke="var(--text-secondary)"
                tick={{ fill: "var(--text-secondary)", fontFamily: "var(--font-mono)", fontSize: 12 }}
                tickFormatter={(v) => `Yr ${v}`}
              />
              <YAxis
                stroke="var(--text-secondary)"
                tick={{ fill: "var(--text-secondary)", fontFamily: "var(--font-mono)", fontSize: 12 }}
                tickFormatter={(v) => formatCurrency(v, true)}
                width={64}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--border-color)",
                  borderRadius: 8,
                  fontFamily: "var(--font-mono)",
                  fontSize: 13,
                  boxShadow: "var(--shadow-card)",
                }}
                labelFormatter={(year) => `Year ${year}`}
                formatter={(value, name) => [
                  formatCurrency(Number(value)),
                  STRATEGY_META[name as StrategyKey]?.label ?? String(name),
                ]}
              />
              <Legend
                formatter={(value) => (
                  <span style={{ color: "var(--text-primary)", fontSize: 13 }}>
                    {STRATEGY_META[value as StrategyKey]?.label ?? value}
                  </span>
                )}
              />
              {Array.from(draft.selected).map((key) => (
                <Line
                  key={key}
                  type="monotone"
                  dataKey={key}
                  stroke={STRATEGY_META[key].color}
                  strokeWidth={2.5}
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>

          {summary && (
            <div className="growth-summary">
              {summary.map((s) => (
                <div key={s.key} className="growth-summary-row">
                  <span
                    className="strategy-checkbox-dot"
                    style={{ background: STRATEGY_META[s.key].color }}
                  />
                  <span className="growth-summary-label">{STRATEGY_META[s.key].label}</span>
                  <span className="growth-summary-rate">
                    {formatPercent(s.returnRate)}/yr assumed
                  </span>
                  <span className="growth-summary-final">
                    {formatCurrency(s.finalBalance)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
