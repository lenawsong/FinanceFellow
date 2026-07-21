import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import { compareAccountTypes } from "../engine/accounts";
import { FEDERAL_BRACKETS_SINGLE_2026, STATE_EFFECTIVE_TAX_RATE } from "../engine/taxData";
import { formatCurrency } from "../format";
import type { PlanInputs } from "./InputPanel";

interface AccountComparisonProps {
  inputs: PlanInputs;
}

/** Rough marginal federal rate for a given taxable income, using the bracket table. */
function federalMarginalRate(taxableIncome: number): number {
  let rate = FEDERAL_BRACKETS_SINGLE_2026[0].rate;
  for (const bracket of FEDERAL_BRACKETS_SINGLE_2026) {
    if (taxableIncome >= bracket.threshold) rate = bracket.rate;
  }
  return rate;
}

const LABELS: Record<string, string> = {
  traditional401k: "Traditional 401(k)",
  rothIRA: "Roth IRA / 401(k)",
  taxable: "Taxable brokerage",
};

const COLORS: Record<string, string> = {
  traditional401k: "var(--gold)",
  rothIRA: "var(--growth)",
  taxable: "var(--risk)",
};

export function AccountComparison({ inputs }: AccountComparisonProps) {
  const numMonths = Math.round((inputs.targetAge - inputs.currentAge) * 12);
  if (numMonths <= 0) return null;

  const stateRate = STATE_EFFECTIVE_TAX_RATE[inputs.state] ?? 0;
  // Combine federal + state for a realistic today's-marginal-rate estimate.
  const currentMarginalRate = federalMarginalRate(inputs.salary) + stateRate;
  // Most states tax capital gains and retirement withdrawals as ordinary
  // income (no separate preferential rate the way federal LTCG works), so
  // we add the same state rate on top of a lower assumed federal bracket
  // for both the retirement-year estimate and the taxable-account gains.
  const retirementMarginalRate = 0.15 + stateRate;
  const capitalGainsRate = 0.15 + stateRate;

  const results = compareAccountTypes({
    currentBalance: inputs.currentBalance,
    monthlyContribution: inputs.monthlyContribution,
    annualReturn: inputs.annualReturn,
    numMonths,
    currentMarginalRate,
    retirementMarginalRate,
    capitalGainsRate,
  });

  const chartData = results.map((r) => ({
    name: LABELS[r.accountType],
    key: r.accountType,
    afterTax: Math.round(r.afterTaxSpendableValue),
  }));

  return (
    <div className="account-card">
      <h2>Same contribution, three outcomes</h2>
      <p className="hero-chart-sub">
        After-tax spendable value at age {inputs.targetAge}, for the same
        monthly contribution invested in each account type, using {inputs.state}
        's {(stateRate * 100).toFixed(1)}% effective state tax rate.
      </p>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={chartData} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid stroke="var(--border-color)" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="name"
            stroke="var(--text-secondary)"
            tick={{ fill: "var(--text-secondary)", fontFamily: "var(--font-mono)", fontSize: 11 }}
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
            formatter={(value) => [formatCurrency(Number(value)), "After-tax value"]}
          />
          <Bar dataKey="afterTax" radius={[3, 3, 0, 0]}>
            {chartData.map((entry) => (
              <Cell key={entry.key} fill={COLORS[entry.key]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p className="account-caveat">
        Assumes a 15% federal retirement-year bracket and 15% federal
        long-term capital gains rate, plus {inputs.state}'s state rate on
        top of both — a simplification, not tax advice.
      </p>
    </div>
  );
}
