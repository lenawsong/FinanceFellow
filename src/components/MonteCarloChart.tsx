import { useMemo } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { runMonteCarlo, SAMPLE_HISTORICAL_MONTHLY_RETURNS } from "../engine/monteCarlo";
import { formatCurrency, formatPercent } from "../format";
import type { PlanInputs } from "./InputPanel";

interface MonteCarloChartProps {
  inputs: PlanInputs;
}

function toYearly<T>(arr: T[], startAge: number, step = 12) {
  const points: { age: number; value: T }[] = [];
  for (let m = 0; m < arr.length; m += step) {
    points.push({ age: startAge + m / 12, value: arr[m] });
  }
  const last = arr.length - 1;
  points.push({ age: startAge + last / 12, value: arr[last] });
  return points;
}

export function MonteCarloChart({ inputs }: MonteCarloChartProps) {
  // Inputs only change when the user clicks Submit (not on every keystroke),
  // so there's no need to debounce the simulation here.
  const result = useMemo(() => {
    if (inputs.targetAge <= inputs.currentAge) return null;
    try {
      return runMonteCarlo({
        currentAge: inputs.currentAge,
        targetAge: inputs.targetAge,
        currentBalance: inputs.currentBalance,
        monthlyContribution: inputs.monthlyContribution,
        targetBalance: inputs.targetBalance,
        numSimulations: 600,
        historicalMonthlyReturns: SAMPLE_HISTORICAL_MONTHLY_RETURNS,
      });
    } catch {
      return null;
    }
  }, [inputs]);

  if (!result) {
    return (
      <div className="mc-card">
        <h2>Odds, not promises</h2>
        <p className="hero-chart-sub">Adjust your goal age to run the simulation.</p>
      </div>
    );
  }

  const p10 = toYearly(result.percentileBands.p10, inputs.currentAge);
  const p50 = toYearly(result.percentileBands.p50, inputs.currentAge);
  const p90 = toYearly(result.percentileBands.p90, inputs.currentAge);

  const merged = p10.map((pt, i) => ({
    age: Number(pt.age.toFixed(1)),
    p10: Math.round(pt.value),
    band: Math.round((p90[i]?.value ?? 0) - pt.value),
    p50: Math.round(p50[i]?.value ?? 0),
  }));

  return (
    <div className="mc-card">
      <div className="hero-chart-header mc-header">
        <div>
          <h2>Odds, not promises</h2>
          <p className="hero-chart-sub">
            600 simulated paths, sampled from real historical monthly market
            returns rather than one assumed rate.
          </p>
        </div>
        <div className="mc-probability">
          <span className="mc-probability-value">
            {formatPercent(result.successProbability)}
          </span>
          <span className="mc-probability-label">chance of hitting goal by target age</span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart data={merged} margin={{ top: 8, right: 24, left: 8, bottom: 8 }}>
          <CartesianGrid stroke="var(--border-color)" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="age"
            stroke="var(--text-secondary)"
            tick={{ fill: "var(--text-secondary)", fontFamily: "var(--font-mono)", fontSize: 12 }}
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
              borderRadius: 4,
              fontFamily: "var(--font-mono)",
              fontSize: 13,
            }}
            labelFormatter={(age) => `Age ${age}`}
            formatter={(value, name) => {
              const num = Number(value);
              if (name === "p10") return [formatCurrency(num), "10th percentile"];
              if (name === "p50") return [formatCurrency(num), "Median"];
              return [formatCurrency(num), String(name)];
            }}
          />
          <ReferenceLine
            y={inputs.targetBalance}
            stroke="var(--gold)"
            strokeDasharray="6 4"
          />
          <Area
            type="monotone"
            dataKey="p10"
            stackId="band"
            stroke="none"
            fill="transparent"
          />
          <Area
            type="monotone"
            dataKey="band"
            stackId="band"
            stroke="none"
            fill="var(--growth)"
            fillOpacity={0.18}
          />
          <Line type="monotone" dataKey="p50" stroke="var(--growth)" strokeWidth={2.5} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
