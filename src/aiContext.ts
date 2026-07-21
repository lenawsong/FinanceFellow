import { solveForContribution, solveForReturn, solveForTime } from "./engine/solvers";
import { calculateTakeHome, type TakeHomeBreakdown } from "./engine/taxData";
import { computeBlendedReturn } from "./engine/allocation";
import type { SavedScenario, SavedInvestmentProfile } from "./storage";

export interface RetirementPlanContext {
  planType: "retirement";
  planName: string;
  inputs: SavedScenario["inputs"];
  computed: {
    requiredMonthlyContribution: number | null;
    requiredAnnualReturn: number | null;
    yearsToReachGoal: number | null;
    takeHomeBreakdown: TakeHomeBreakdown | null;
  };
}

export interface InvestmentPlanContext {
  planType: "investment";
  planName: string;
  age: number;
  riskLevel: SavedInvestmentProfile["riskLevel"];
  strategy: SavedInvestmentProfile["strategy"];
  allocation: SavedInvestmentProfile["allocation"];
  computed: {
    blendedExpectedAnnualReturn: number;
  };
}

export type PlanContext = RetirementPlanContext | InvestmentPlanContext;

/**
 * Builds the AI's entire factual context for a retirement plan by calling
 * the same tested engine functions the rest of the app uses — never by
 * asking the model to compute anything itself. Any solver that isn't
 * solvable for this plan (e.g. an already-met goal) is simply left null
 * rather than guessed.
 */
export function buildRetirementContext(scenario: SavedScenario): RetirementPlanContext {
  const { inputs } = scenario;
  const base = {
    currentAge: inputs.currentAge,
    targetAge: inputs.targetAge,
    currentBalance: inputs.currentBalance,
    targetBalance: inputs.targetBalance,
  };

  let requiredMonthlyContribution: number | null = null;
  try {
    requiredMonthlyContribution = solveForContribution({
      ...base,
      annualReturn: inputs.annualReturn,
    });
  } catch {
    // leave null — not solvable with these inputs
  }

  let requiredAnnualReturn: number | null = null;
  try {
    requiredAnnualReturn = solveForReturn({
      currentAge: inputs.currentAge,
      targetAge: inputs.targetAge,
      currentBalance: inputs.currentBalance,
      monthlyContribution: inputs.monthlyContribution,
      targetBalance: inputs.targetBalance,
    });
  } catch {
    // leave null
  }

  let yearsToReachGoal: number | null = null;
  try {
    yearsToReachGoal = solveForTime({
      currentAge: inputs.currentAge,
      currentBalance: inputs.currentBalance,
      monthlyContribution: inputs.monthlyContribution,
      annualReturn: inputs.annualReturn,
      targetBalance: inputs.targetBalance,
    });
  } catch {
    // leave null
  }

  let takeHomeBreakdown: TakeHomeBreakdown | null = null;
  try {
    takeHomeBreakdown = calculateTakeHome(inputs.salary, inputs.state);
  } catch {
    // leave null — unknown state code, shouldn't happen via the UI's own dropdown
  }

  return {
    planType: "retirement",
    planName: scenario.name,
    inputs,
    computed: {
      requiredMonthlyContribution,
      requiredAnnualReturn,
      yearsToReachGoal,
      takeHomeBreakdown,
    },
  };
}

/** Same principle as buildRetirementContext — precomputed, not left to the model. */
export function buildInvestmentContext(profile: SavedInvestmentProfile): InvestmentPlanContext {
  return {
    planType: "investment",
    planName: profile.name,
    age: profile.age,
    riskLevel: profile.riskLevel,
    strategy: profile.strategy,
    allocation: profile.allocation,
    computed: {
      blendedExpectedAnnualReturn: computeBlendedReturn(profile.allocation),
    },
  };
}
