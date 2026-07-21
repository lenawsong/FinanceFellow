import { calculateTakeHome } from "../engine/taxData";
import { formatCurrency, formatPercent } from "../format";
import type { PlanInputs } from "./InputPanel";

interface TakeHomeCardProps {
  inputs: PlanInputs;
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`take-home-row ${strong ? "take-home-row-strong" : ""}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

export function TakeHomeCard({ inputs }: TakeHomeCardProps) {
  let breakdown;
  try {
    breakdown = calculateTakeHome(inputs.salary, inputs.state);
  } catch {
    return null;
  }

  const monthlyTakeHome = breakdown.takeHome / 12;
  const contributionShare = inputs.monthlyContribution / monthlyTakeHome;

  return (
    <div className="take-home-card">
      <h2>What {inputs.state} actually leaves you</h2>
      <p className="hero-chart-sub">
        {formatCurrency(inputs.salary)} gross in {inputs.state}, broken down to
        what actually hits your account.
      </p>
      <div className="take-home-rows">
        <Row label="Gross salary" value={formatCurrency(breakdown.grossIncome)} />
        <Row label="Federal tax" value={`-${formatCurrency(breakdown.federalTax)}`} />
        <Row label="State tax" value={`-${formatCurrency(breakdown.stateTax)}`} />
        <Row label="FICA (SS + Medicare)" value={`-${formatCurrency(breakdown.fica)}`} />
        <Row
          label="Take-home pay"
          value={formatCurrency(breakdown.takeHome)}
          strong
        />
      </div>
      <div className="take-home-footer">
        <span>Effective tax rate: {formatPercent(breakdown.effectiveTaxRate)}</span>
        <span>
          Your {formatCurrency(inputs.monthlyContribution)}/mo contribution is{" "}
          {formatPercent(contributionShare)} of monthly take-home
        </span>
      </div>
    </div>
  );
}
