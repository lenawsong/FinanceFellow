import { annualToMonthlyRate, futureValue } from "./compound.js";
import type {
  SolveForContributionInput,
  SolveForReturnInput,
  SolveForTimeInput,
} from "./types.js";

/**
 * Solve for the required monthly contribution to hit targetBalance.
 *
 * This has a direct closed-form inverse of the future-value formula:
 *   PMT = (FV - P(1+r)^n) * r / ((1+r)^n - 1)
 *
 * No iterative solver needed — contribution appears linearly in the FV
 * equation, which is what makes this the "easy" inversion.
 */
export function solveForContribution(input: SolveForContributionInput): number {
  const { currentAge, targetAge, currentBalance, targetBalance, annualReturn } = input;

  const numMonths = Math.round((targetAge - currentAge) * 12);
  if (numMonths <= 0) throw new Error("targetAge must be > currentAge");

  const monthlyRate = annualToMonthlyRate(annualReturn);
  const growthFactor = Math.pow(1 + monthlyRate, numMonths);

  if (monthlyRate === 0) {
    return (targetBalance - currentBalance) / numMonths;
  }

  const requiredContribution =
    ((targetBalance - currentBalance * growthFactor) * monthlyRate) /
    (growthFactor - 1);

  return requiredContribution;
}

/**
 * Solve for the required time horizon (in years) to hit targetBalance,
 * holding contribution and return fixed.
 *
 * Also closed-form: rearranging FV = P*x + PMT*(x-1)/r for x = (1+r)^n gives
 *   x = (FV*r + PMT) / (P*r + PMT)
 *   n = ln(x) / ln(1+r)
 */
export function solveForTime(input: SolveForTimeInput): number {
  const { currentBalance, monthlyContribution, annualReturn, targetBalance } = input;

  const monthlyRate = annualToMonthlyRate(annualReturn);

  if (monthlyRate === 0) {
    if (monthlyContribution <= 0) {
      throw new Error("Cannot reach target: zero return and zero contribution");
    }
    const numMonths = (targetBalance - currentBalance) / monthlyContribution;
    return numMonths / 12;
  }

  const denominator = currentBalance * monthlyRate + monthlyContribution;
  if (denominator <= 0) {
    throw new Error(
      "Cannot reach target with these inputs (contribution/balance too low relative to target)"
    );
  }

  const x = (targetBalance * monthlyRate + monthlyContribution) / denominator;
  if (x <= 0) {
    throw new Error("Target is not reachable with a positive time horizon");
  }

  const numMonths = Math.log(x) / Math.log(1 + monthlyRate);
  return numMonths / 12;
}

/**
 * Solve for the required annual return to hit targetBalance, holding
 * contribution and time horizon fixed.
 *
 * Unlike contribution and time, the rate appears nonlinearly in the FV
 * equation (inside the exponent AND the annuity factor), so there's no
 * algebraic inverse. We use bisection: futureValue(r) is monotonically
 * increasing in r for r > -1, which guarantees bisection converges and
 * makes it a safer choice here than Newton's method, which can diverge
 * or overshoot into r <= -1 depending on the starting guess.
 */
export function solveForReturn(
  input: SolveForReturnInput,
  options: { tolerance?: number; maxIterations?: number } = {}
): number {
  const { currentAge, targetAge, currentBalance, monthlyContribution, targetBalance } =
    input;
  const { tolerance = 1, maxIterations = 200 } = options; // tolerance in dollars

  const numMonths = Math.round((targetAge - currentAge) * 12);
  if (numMonths <= 0) throw new Error("targetAge must be > currentAge");

  const fvAtAnnualRate = (annualRate: number) =>
    futureValue(
      currentBalance,
      monthlyContribution,
      annualToMonthlyRate(annualRate),
      numMonths
    );

  let lo = -0.99; // just above -100% annual return
  let hi = 5.0; // 500% annual return as a practical upper bound

  const fLo = fvAtAnnualRate(lo) - targetBalance;
  const fHi = fvAtAnnualRate(hi) - targetBalance;

  if (fLo > 0) {
    // Even losing almost everything every year still exceeds the target
    // (e.g. target is already met by contributions/balance alone).
    return lo;
  }
  if (fHi < 0) {
    throw new Error(
      "Target is not reachable even at a 500%/yr return — check your inputs"
    );
  }

  for (let i = 0; i < maxIterations; i++) {
    const mid = (lo + hi) / 2;
    const fMid = fvAtAnnualRate(mid) - targetBalance;

    if (Math.abs(fMid) < tolerance) return mid;

    if (fMid < 0) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return (lo + hi) / 2;
}
