import { solveForContribution, solveForReturn, solveForTime } from "../engine/solvers";
import { calculateTakeHome } from "../engine/taxData";
import { formatCurrency, formatPercent } from "../format";
import type { PlanInputs } from "./InputPanel";

interface SolverCardsProps {
  inputs: PlanInputs;
}

function SolverRow({
  title,
  children,
  warning,
}: {
  title: string;
  children: React.ReactNode;
  warning?: boolean;
}) {
  return (
    <div className={`solver-row ${warning ? "solver-row-warning" : ""}`}>
      <span className="solver-row-title">{title}</span>
      <p className="solver-row-sentence">{children}</p>
    </div>
  );
}

export function SolverCards({ inputs }: SolverCardsProps) {
  const base = {
    currentAge: inputs.currentAge,
    targetAge: inputs.targetAge,
    currentBalance: inputs.currentBalance,
    targetBalance: inputs.targetBalance,
  };
  const yearsToGoal = inputs.targetAge - inputs.currentAge;

  // --- Required contribution ---
  let contributionNode: React.ReactNode;
  let contributionWarning = false;
  try {
    const pmt = solveForContribution({ ...base, annualReturn: inputs.annualReturn });
    let monthlyTakeHome = Infinity;
    try {
      monthlyTakeHome = calculateTakeHome(inputs.salary, inputs.state).takeHome / 12;
    } catch {
      // unknown state code — skip the realism check rather than crash
    }
    contributionWarning = pmt > monthlyTakeHome;
    contributionNode = (
      <>
        To reach <strong>{formatCurrency(inputs.targetBalance)}</strong> by age{" "}
        {inputs.targetAge} ({yearsToGoal} years from now), assuming a{" "}
        {formatPercent(inputs.annualReturn)}/yr return, you'd need to invest{" "}
        <strong>{formatCurrency(pmt)}/month</strong> starting today.
        {contributionWarning && (
          <>
            {" "}
            That's more than your estimated{" "}
            {formatCurrency(monthlyTakeHome)}/month take-home pay in{" "}
            {inputs.state} — this goal needs a different lever than just
            saving harder (a longer timeline, a lower target, or a different
            income source).
          </>
        )}
      </>
    );
  } catch {
    contributionNode = "Not solvable with these inputs.";
  }

  // --- Required return ---
  let returnNode: React.ReactNode;
  let returnWarning = false;
  try {
    const rate = solveForReturn({
      currentAge: inputs.currentAge,
      targetAge: inputs.targetAge,
      currentBalance: inputs.currentBalance,
      monthlyContribution: inputs.monthlyContribution,
      targetBalance: inputs.targetBalance,
    });
    returnWarning = rate > 0.15;
    returnNode = (
      <>
        At your current <strong>{formatCurrency(inputs.monthlyContribution)}/month</strong>{" "}
        contribution, you'd need a <strong>{formatPercent(rate)}/yr</strong> return
        to reach {formatCurrency(inputs.targetBalance)} by age {inputs.targetAge}.
        {returnWarning && (
          <>
            {" "}
            That's well above what stock markets have sustained long-term —
            treat this as a sign to raise your contribution or extend your
            timeline, not as a realistic return to bank on.
          </>
        )}
      </>
    );
  } catch {
    returnNode = "Not solvable with these inputs.";
  }

  // --- Time to goal ---
  let timeNode: React.ReactNode;
  try {
    const years = solveForTime({
      currentAge: inputs.currentAge,
      currentBalance: inputs.currentBalance,
      monthlyContribution: inputs.monthlyContribution,
      annualReturn: inputs.annualReturn,
      targetBalance: inputs.targetBalance,
    });
    const hitAge = inputs.currentAge + years;
    const diff = hitAge - inputs.targetAge;
    timeNode = (
      <>
        At your current contribution and return assumptions, you'd actually
        reach {formatCurrency(inputs.targetBalance)} around{" "}
        <strong>age {hitAge.toFixed(1)}</strong> ({years.toFixed(1)} years from
        now)
        {Math.abs(diff) > 0.5 && (
          <>
            {" "}
            — about {Math.abs(diff).toFixed(1)} years{" "}
            {diff > 0 ? "later than" : "earlier than"} your age-{inputs.targetAge}{" "}
            goal.
          </>
        )}
        .
      </>
    );
  } catch {
    timeNode = "Not solvable with these inputs.";
  }

  return (
    <div className="solver-stack">
      <SolverRow title="Required contribution" warning={contributionWarning}>
        {contributionNode}
      </SolverRow>
      <SolverRow title="Required return" warning={returnWarning}>
        {returnNode}
      </SolverRow>
      <SolverRow title="Time to goal">{timeNode}</SolverRow>
    </div>
  );
}
