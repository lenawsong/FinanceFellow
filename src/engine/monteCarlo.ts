import type { MonteCarloInput, MonteCarloResult } from "./types.js";

/**
 * Approximate real monthly S&P 500 total-return figures (decimals),
 * covering a range of bull/bear regimes. This is intentionally a small,
 * illustrative sample — a production version should load a full
 * historical monthly-returns dataset (e.g. from Shiller's dataset or a
 * market-data API) rather than hardcoding a handful of values here.
 */
export const SAMPLE_HISTORICAL_MONTHLY_RETURNS: number[] = [
  0.013, 0.021, -0.009, 0.034, 0.011, -0.021, 0.007, 0.028, -0.015, 0.009,
  0.041, -0.043, 0.017, 0.006, -0.031, 0.052, 0.002, -0.008, 0.024, 0.013,
  -0.061, -0.085, 0.001, 0.038, 0.075, 0.031, -0.011, 0.019, 0.009, -0.017,
  0.026, -0.004, 0.014, 0.032, -0.022, 0.008, -0.09, -0.165, 0.107, 0.055,
  0.038, -0.028, 0.061, 0.012, -0.007, 0.024, 0.033, -0.014, 0.018, 0.021,
];

/** Picks a uniformly random element from an array. */
function sampleOne<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Computes the p-th percentile (0-100) of a sorted numeric array. */
function percentile(sortedArr: number[], p: number): number {
  const idx = Math.min(
    sortedArr.length - 1,
    Math.max(0, Math.round((p / 100) * (sortedArr.length - 1)))
  );
  return sortedArr[idx];
}

/**
 * Runs a bootstrapped Monte Carlo simulation: each simulated path draws a
 * random historical monthly return (with replacement) for every month,
 * rather than assuming a single flat rate or a normal distribution. This
 * preserves the real fat-tailed, autocorrelated-ish character of actual
 * market returns better than a Gaussian assumption would.
 */
export function runMonteCarlo(input: MonteCarloInput): MonteCarloResult {
  const {
    currentAge,
    targetAge,
    currentBalance,
    monthlyContribution,
    targetBalance,
    numSimulations = 1000,
    historicalMonthlyReturns,
  } = input;

  if (!historicalMonthlyReturns || historicalMonthlyReturns.length === 0) {
    throw new Error("historicalMonthlyReturns must be a non-empty array");
  }

  const numMonths = Math.round((targetAge - currentAge) * 12);
  if (numMonths <= 0) throw new Error("targetAge must be > currentAge");

  // trajectories[sim][month] — kept for percentile-band charting
  const trajectories: number[][] = [];
  let successCount = 0;
  const finalBalances: number[] = [];

  for (let sim = 0; sim < numSimulations; sim++) {
    const path: number[] = [currentBalance];
    let balance = currentBalance;
    let reachedTarget = false;

    for (let month = 1; month <= numMonths; month++) {
      const monthlyReturn = sampleOne(historicalMonthlyReturns);
      balance = balance * (1 + monthlyReturn) + monthlyContribution;
      path.push(balance);
      if (!reachedTarget && balance >= targetBalance) {
        reachedTarget = true;
      }
    }

    if (reachedTarget) successCount++;
    finalBalances.push(balance);
    trajectories.push(path);
  }

  // Build percentile bands month-by-month across all simulations
  const p10: number[] = [];
  const p50: number[] = [];
  const p90: number[] = [];

  for (let month = 0; month <= numMonths; month++) {
    const balancesAtMonth = trajectories
      .map((path) => path[month])
      .sort((a, b) => a - b);
    p10.push(percentile(balancesAtMonth, 10));
    p50.push(percentile(balancesAtMonth, 50));
    p90.push(percentile(balancesAtMonth, 90));
  }

  return {
    successProbability: successCount / numSimulations,
    percentileBands: { p10, p50, p90 },
    finalBalances,
  };
}
