import type { ProjectionInput, ProjectionResult } from "./types.js";

/**
 * Converts an annual nominal rate to an equivalent monthly rate,
 * compounded monthly. This is the convention used across the whole
 * engine so forward projection and the solvers stay consistent.
 */
export function annualToMonthlyRate(annualRate: number): number {
  return Math.pow(1 + annualRate, 1 / 12) - 1;
}

/**
 * How often a nominal annual rate is actually compounded. Distinct from
 * annualToMonthlyRate(), which treats its input as an *effective* annual
 * yield already compounded monthly — this instead treats the rate as a
 * nominal annual rate compounded at the given frequency, matching how
 * banks/bonds typically quote a rate ("4% annual, compounded quarterly").
 */
export type CompoundingFrequency =
  | "annually"
  | "semiannually"
  | "quarterly"
  | "monthly"
  | "daily";

export const COMPOUNDING_PERIODS_PER_YEAR: Record<CompoundingFrequency, number> = {
  annually: 1,
  semiannually: 2,
  quarterly: 4,
  monthly: 12,
  daily: 365,
};

/**
 * Converts a nominal annual rate, compounded at the given frequency, into
 * an equivalent monthly rate. When frequency is "annually", this produces
 * the exact same result as annualToMonthlyRate() — that equivalence is
 * covered by a test, since it's the thing that guarantees this function is
 * a proper generalization rather than a second, inconsistent definition.
 */
export function nominalRateToMonthlyRate(
  nominalAnnualRate: number,
  frequency: CompoundingFrequency
): number {
  const periodsPerYear = COMPOUNDING_PERIODS_PER_YEAR[frequency];
  return Math.pow(1 + nominalAnnualRate / periodsPerYear, periodsPerYear / 12) - 1;
}

/**
 * Future value of a lump sum plus a stream of monthly contributions,
 * compounded monthly. This is the standard annuity-due-adjacent formula:
 *
 *   FV = P(1+r)^n + PMT * [((1+r)^n - 1) / r]
 *
 * where contributions are assumed to land at the end of each month.
 */
export function futureValue(
  principal: number,
  monthlyContribution: number,
  monthlyRate: number,
  numMonths: number
): number {
  if (numMonths <= 0) return principal;

  const growthFactor = Math.pow(1 + monthlyRate, numMonths);

  if (monthlyRate === 0) {
    return principal + monthlyContribution * numMonths;
  }

  const principalComponent = principal * growthFactor;
  const contributionComponent =
    monthlyContribution * ((growthFactor - 1) / monthlyRate);

  return principalComponent + contributionComponent;
}

/**
 * Runs a month-by-month forward projection, returning both the final
 * balance and the full trajectory (for charting). This intentionally
 * loops rather than just calling futureValue() once, since the UI needs
 * the balance at every point along the way, not just the end state.
 */
export function project(input: ProjectionInput): ProjectionResult {
  const { currentAge, targetAge, currentBalance, monthlyContribution, annualReturn } =
    input;

  if (targetAge < currentAge) {
    throw new Error("targetAge must be >= currentAge");
  }

  const numMonths = Math.round((targetAge - currentAge) * 12);
  const monthlyRate = annualToMonthlyRate(annualReturn);

  const trajectory: number[] = [currentBalance];
  let balance = currentBalance;

  for (let month = 1; month <= numMonths; month++) {
    balance = balance * (1 + monthlyRate) + monthlyContribution;
    trajectory.push(balance);
  }

  return {
    finalBalance: balance,
    trajectory,
  };
}

/** Runs a single-phase month-by-month projection using a pre-computed monthly rate. */
function projectPhase(
  startBalance: number,
  monthlyContribution: number,
  monthlyRate: number,
  numMonths: number
): number[] {
  const trajectory: number[] = [];
  let balance = startBalance;
  for (let month = 1; month <= numMonths; month++) {
    balance = balance * (1 + monthlyRate) + monthlyContribution;
    trajectory.push(balance);
  }
  return trajectory;
}

export interface TwoPhaseProjectionInput {
  currentAge: number;
  retirementAge: number;
  /** Age to project through, e.g. 90 — models "will the money last" rather than just "will I hit the number" */
  planThroughAge: number;
  currentBalance: number;
  monthlyContribution: number;
  accumulationAnnualReturn: number;
  accumulationCompounding: CompoundingFrequency;
  /** Conservative rate assumed after retirement (e.g. 4% for treasuries/short-term bonds) */
  postRetirementAnnualReturn: number;
  postRetirementCompounding: CompoundingFrequency;
}

export interface TwoPhaseProjectionResult {
  /** Monthly balances from currentAge through planThroughAge (index 0 = today) */
  trajectory: number[];
  /** Age at each index in trajectory, for charting */
  ages: number[];
  balanceAtRetirement: number;
  finalBalance: number;
}

/**
 * Projects a full two-phase plan: accumulation (with monthly contributions,
 * at the user's chosen return/compounding) from today through retirement,
 * then a preservation phase (contributions stop, return drops to a
 * conservative assumption like treasuries) from retirement through
 * planThroughAge. This is what "does my money actually last" looks like,
 * as opposed to only projecting up to the day you hit your number.
 */
export function projectThroughRetirement(
  input: TwoPhaseProjectionInput
): TwoPhaseProjectionResult {
  const {
    currentAge,
    retirementAge,
    planThroughAge,
    currentBalance,
    monthlyContribution,
    accumulationAnnualReturn,
    accumulationCompounding,
    postRetirementAnnualReturn,
    postRetirementCompounding,
  } = input;

  if (retirementAge < currentAge) {
    throw new Error("retirementAge must be >= currentAge");
  }
  if (planThroughAge < retirementAge) {
    throw new Error("planThroughAge must be >= retirementAge");
  }

  const accumulationMonths = Math.round((retirementAge - currentAge) * 12);
  const preservationMonths = Math.round((planThroughAge - retirementAge) * 12);

  const accumulationMonthlyRate = nominalRateToMonthlyRate(
    accumulationAnnualReturn,
    accumulationCompounding
  );
  const accumulationPhase = projectPhase(
    currentBalance,
    monthlyContribution,
    accumulationMonthlyRate,
    accumulationMonths
  );

  const balanceAtRetirement =
    accumulationPhase.length > 0
      ? accumulationPhase[accumulationPhase.length - 1]
      : currentBalance;

  const preservationMonthlyRate = nominalRateToMonthlyRate(
    postRetirementAnnualReturn,
    postRetirementCompounding
  );
  const preservationPhase = projectPhase(
    balanceAtRetirement,
    0, // no more contributions once retired
    preservationMonthlyRate,
    preservationMonths
  );

  const trajectory = [currentBalance, ...accumulationPhase, ...preservationPhase];
  const totalMonths = accumulationMonths + preservationMonths;
  const ages = Array.from({ length: totalMonths + 1 }, (_, i) => currentAge + i / 12);

  return {
    trajectory,
    ages,
    balanceAtRetirement,
    finalBalance: trajectory[trajectory.length - 1],
  };
}
