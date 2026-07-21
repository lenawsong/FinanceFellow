import { describe, it, expect } from "vitest";
import {
  runMonteCarlo,
  SAMPLE_HISTORICAL_MONTHLY_RETURNS,
} from "../src/engine/monteCarlo.js";

describe("runMonteCarlo", () => {
  it("throws on an empty historical returns array", () => {
    expect(() =>
      runMonteCarlo({
        currentAge: 30,
        targetAge: 40,
        currentBalance: 1000,
        monthlyContribution: 100,
        targetBalance: 100000,
        historicalMonthlyReturns: [],
      })
    ).toThrow();
  });

  it("returns a success probability between 0 and 1", () => {
    const result = runMonteCarlo({
      currentAge: 30,
      targetAge: 45,
      currentBalance: 20000,
      monthlyContribution: 1500,
      targetBalance: 1_000_000,
      numSimulations: 200,
      historicalMonthlyReturns: SAMPLE_HISTORICAL_MONTHLY_RETURNS,
    });
    expect(result.successProbability).toBeGreaterThanOrEqual(0);
    expect(result.successProbability).toBeLessThanOrEqual(1);
    expect(result.finalBalances).toHaveLength(200);
  });

  it("gives a near-zero success rate for a wildly unreachable goal", () => {
    const result = runMonteCarlo({
      currentAge: 30,
      targetAge: 35,
      currentBalance: 1000,
      monthlyContribution: 50,
      targetBalance: 50_000_000,
      numSimulations: 200,
      historicalMonthlyReturns: SAMPLE_HISTORICAL_MONTHLY_RETURNS,
    });
    expect(result.successProbability).toBeCloseTo(0, 5);
  });

  it("percentile bands are ordered p10 <= p50 <= p90 at every month", () => {
    const result = runMonteCarlo({
      currentAge: 30,
      targetAge: 35,
      currentBalance: 10000,
      monthlyContribution: 500,
      targetBalance: 200000,
      numSimulations: 300,
      historicalMonthlyReturns: SAMPLE_HISTORICAL_MONTHLY_RETURNS,
    });
    const { p10, p50, p90 } = result.percentileBands;
    for (let i = 0; i < p10.length; i++) {
      expect(p10[i]).toBeLessThanOrEqual(p50[i] + 1e-6);
      expect(p50[i]).toBeLessThanOrEqual(p90[i] + 1e-6);
    }
  });

  it("higher contribution improves success probability, all else equal", () => {
    const base = {
      currentAge: 30,
      targetAge: 45,
      currentBalance: 10000,
      targetBalance: 800000,
      numSimulations: 300,
      historicalMonthlyReturns: SAMPLE_HISTORICAL_MONTHLY_RETURNS,
    };
    const low = runMonteCarlo({ ...base, monthlyContribution: 300 });
    const high = runMonteCarlo({ ...base, monthlyContribution: 2000 });
    expect(high.successProbability).toBeGreaterThanOrEqual(low.successProbability);
  });
});
