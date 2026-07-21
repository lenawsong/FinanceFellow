import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ReferenceDot,
} from "recharts";
import { projectThroughRetirement } from "../engine/compound";
import { formatCurrency } from "../format";
import type { PlanInputs } from "./InputPanel";

interface TrajectoryChartProps {
  inputs: PlanInputs;
}

/** Samples a monthly (age, balance) trajectory down to one point per year, for a readable chart. */
function toYearlyPoints(trajectory: number[], ages: number[]) {
  const points: { age: number; balance: number }[] = [];
  for (let i = 0; i < trajectory.length; i += 12) {
    points.push({ age: ages[i], balance: trajectory[i] });
  }
  const lastIndex = trajectory.length - 1;
  if (points[points.length - 1]?.age !== ages[lastIndex]) {
    points.push({ age: ages[lastIndex], balance: trajectory[lastIndex] });
  }
  return points;
}

export function TrajectoryChart({ inputs }: TrajectoryChartProps) {
  // The chart intentionally ends exactly at the retirement/goal age — we pass
  // planThroughAge === retirementAge so the engine's preservation phase runs
  // for zero months. (The engine still supports projecting further into
  // retirement; that's just not surfaced in this view for now.)
  let result;
  try {
    result = projectThroughRetirement({
      currentAge: inputs.currentAge,
      retirementAge: inputs.targetAge,
      planThroughAge: inputs.targetAge,
      postRetirementAnnualReturn: 0.04,
      postRetirementCompounding: "annually",
      currentBalance: inputs.currentBalance,
      monthlyContribution: inputs.monthlyContribution,
      accumulationAnnualReturn: inputs.annualReturn,
      accumulationCompounding: inputs.compoundingFrequency,
    });
  } catch {
    return (
      <div className="hero-chart-card">
        <h2>Where today's plan leads</h2>
        <p className="hero-chart-sub">
          Enter a retirement age greater than your current age to see the
          projection.
        </p>
      </div>
    );
  }

  const points = toYearlyPoints(result.trajectory, result.ages);
  const merged = points.map((p) => ({
    age: Number(p.age.toFixed(1)),
    plan: Math.round(p.balance),
  }));

  return (
    <div className="hero-chart-card">
      <div className="hero-chart-header">
        <h2>Where today's plan leads</h2>
        <p className="hero-chart-sub">
          Your balance growing at {(inputs.annualReturn * 100).toFixed(1)}%/yr
          (compounded {inputs.compoundingFrequency}) through age{" "}
          {inputs.targetAge}. Hover any point for the exact age and value.
        </p>
      </div>
      <ResponsiveContainer width="100%" height={340}>
        <LineChart data={merged} margin={{ top: 16, right: 24, left: 8, bottom: 8 }}>
          <CartesianGrid stroke="var(--border-color)" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="age"
            stroke="var(--text-secondary)"
            tick={{ fill: "var(--text-secondary)", fontFamily: "var(--font-mono)", fontSize: 12 }}
            tickFormatter={(v) => `${v}`}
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
            labelStyle={{ color: "var(--text-primary)" }}
            formatter={(value) => [formatCurrency(Number(value)), "Balance"]}
            labelFormatter={(age) => `Age ${age}`}
          />
          <ReferenceLine
            y={inputs.targetBalance}
            stroke="var(--gold)"
            strokeDasharray="6 4"
            label={{
              value: `Goal · ${formatCurrency(inputs.targetBalance, true)}`,
              fill: "var(--gold-bright)",
              fontFamily: "var(--font-mono)",
              fontSize: 12,
              position: "insideTopLeft",
            }}
          />
          <ReferenceDot
            x={inputs.currentAge}
            y={inputs.currentBalance}
            r={5}
            fill="var(--accent)"
            stroke="var(--surface)"
            strokeWidth={2}
          />
          <Line
            type="monotone"
            dataKey="plan"
            stroke="var(--growth)"
            strokeWidth={2.5}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
