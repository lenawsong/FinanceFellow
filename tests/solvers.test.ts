import { describe, it, expect } from "vitest";
import { futureValue, annualToMonthlyRate } from "../src/engine/compound.js";
import {
  solveForContribution,
  solveForTime,
  solveForReturn,
} from "../src/engine/solvers.js";

describe("solveForContribution", () => {
  it("round-trips: solved contribution hits the target exactly", () => {
    const input = {
      currentAge: 28,
      targetAge: 38,
      currentBalance: 20000,
      targetBalance: 500000,
      annualReturn: 0.08,
    };
    const pmt = solveForContribution(input);
    const numMonths = (input.targetAge - input.currentAge) * 12;
    const fv = futureValue(
      input.currentBalance,
      pmt,
      annualToMonthlyRate(input.annualReturn),
      numMonths
    );
    expect(fv).toBeCloseTo(input.targetBalance, 2);
  });

  it("handles the zero-return edge case as simple division", () => {
    const pmt = solveForContribution({
      currentAge: 30,
      targetAge: 31,
      currentBalance: 0,
      targetBalance: 1200,
      annualReturn: 0,
    });
    expect(pmt).toBeCloseTo(100, 6);
  });

  it("demonstrates the $20M-by-30s scenario requires an unrealistic contribution", () => {
    // This mirrors the actual conversation this engine was built to model:
    // $140k salary earner in NJ, wants $20M by age 38 starting from ~$50k saved.
    const pmt = solveForContribution({
      currentAge: 28,
      targetAge: 38,
      currentBalance: 50000,
      targetBalance: 20_000_000,
      annualReturn: 0.08,
    });
    // Required monthly contribution should dwarf what a $140k salary could provide
    expect(pmt).toBeGreaterThan(50000); // more than $50k/month required
  });
});

describe("solveForTime", () => {
  it("round-trips: solved time hits the target exactly", () => {
    const input = {
      currentAge: 25,
      currentBalance: 10000,
      monthlyContribution: 1500,
      annualReturn: 0.07,
      targetBalance: 1_000_000,
    };
    const years = solveForTime(input);
    const numMonths = Math.round(years * 12);
    const fv = futureValue(
      input.currentBalance,
      input.monthlyContribution,
      annualToMonthlyRate(input.annualReturn),
      numMonths
    );
    // Allow ~0.5% drift: solveForTime returns fractional years, which get
    // rounded to whole months before re-projecting, so exact equality
    // isn't expected here.
    expect(Math.abs(fv - input.targetBalance) / input.targetBalance).toBeLessThan(0.005);
  });

  it("throws when the target is unreachable (no growth, no contribution)", () => {
    expect(() =>
      solveForTime({
        currentAge: 30,
        currentBalance: 100,
        monthlyContribution: 0,
        annualReturn: 0,
        targetBalance: 1000,
      })
    ).toThrow();
  });
});

describe("solveForReturn", () => {
  it("round-trips: solved return hits the target within tolerance", () => {
    const input = {
      currentAge: 30,
      targetAge: 40,
      currentBalance: 20000,
      monthlyContribution: 1000,
      targetBalance: 300000,
    };
    const rate = solveForReturn(input);
    const numMonths = (input.targetAge - input.currentAge) * 12;
    const fv = futureValue(
      input.currentBalance,
      input.monthlyContribution,
      annualToMonthlyRate(rate),
      numMonths
    );
    expect(fv).toBeCloseTo(input.targetBalance, -1);
  });

  it("returns a very low rate when the target is already trivially met", () => {
    const rate = solveForReturn({
      currentAge: 30,
      targetAge: 31,
      currentBalance: 1_000_000,
      monthlyContribution: 100,
      targetBalance: 1000, // already far exceeded by currentBalance alone
    });
    expect(rate).toBeLessThan(0);
  });

  it("throws when target is unreachable even at a 500% return", () => {
    expect(() =>
      solveForReturn({
        currentAge: 30,
        targetAge: 31,
        currentBalance: 0,
        monthlyContribution: 1,
        targetBalance: 1_000_000_000,
      })
    ).toThrow();
  });
});
