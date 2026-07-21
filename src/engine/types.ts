/**
 * Core domain types for the retirement/financial planning engine.
 * Keeping these centralized avoids drift between the solver, Monte Carlo,
 * and account-modeling modules.
 */

export type AccountType = "traditional401k" | "rothIRA" | "rothIRA401k" | "taxable";

export interface ProjectionInput {
  /** Current age in years */
  currentAge: number;
  /** Target age to hit the goal / retire */
  targetAge: number;
  /** Current invested balance, in dollars */
  currentBalance: number;
  /** Monthly contribution amount, in dollars */
  monthlyContribution: number;
  /** Expected annual nominal return, as a decimal (0.08 = 8%) */
  annualReturn: number;
}

export interface ProjectionResult {
  /** Final balance at the target age */
  finalBalance: number;
  /** Balance at each month, for charting (index 0 = today) */
  trajectory: number[];
}

export interface SolveForContributionInput {
  currentAge: number;
  targetAge: number;
  currentBalance: number;
  targetBalance: number;
  annualReturn: number;
}

export interface SolveForReturnInput {
  currentAge: number;
  targetAge: number;
  currentBalance: number;
  monthlyContribution: number;
  targetBalance: number;
}

export interface SolveForTimeInput {
  currentAge: number;
  currentBalance: number;
  monthlyContribution: number;
  annualReturn: number;
  targetBalance: number;
}

export interface MonteCarloInput {
  currentAge: number;
  targetAge: number;
  currentBalance: number;
  monthlyContribution: number;
  targetBalance: number;
  /** Number of simulated paths. Default 1000. */
  numSimulations?: number;
  /** Historical monthly returns to bootstrap-sample from (decimals, e.g. 0.008) */
  historicalMonthlyReturns: number[];
}

export interface MonteCarloResult {
  /** Probability (0-1) of reaching targetBalance by targetAge */
  successProbability: number;
  /** Age at which each percentile trajectory crosses the target, if it does */
  percentileBands: {
    p10: number[];
    p50: number[];
    p90: number[];
  };
  /** Distribution of final balances across all simulations */
  finalBalances: number[];
}
