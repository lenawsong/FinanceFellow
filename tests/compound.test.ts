import { describe, it, expect } from "vitest";
import { futureValue, project, annualToMonthlyRate } from "../src/engine/compound.js";
import {
  nominalRateToMonthlyRate,
  projectThroughRetirement,
} from "../src/engine/compound.js";

describe("annualToMonthlyRate", () => {
  it("converts 0% annual to 0% monthly", () => {
    expect(annualToMonthlyRate(0)).toBeCloseTo(0, 10);
  });

  it("compounds monthly rate up to the annual rate over 12 months", () => {
    const annual = 0.08;
    const monthly = annualToMonthlyRate(annual);
    const compounded = Math.pow(1 + monthly, 12) - 1;
    expect(compounded).toBeCloseTo(annual, 10);
  });
});

describe("futureValue", () => {
  it("returns principal unchanged with zero months", () => {
    expect(futureValue(1000, 100, 0.01, 0)).toBe(1000);
  });

  it("handles zero rate as simple addition", () => {
    // $1000 principal + $100/month for 12 months at 0% = $2200
    expect(futureValue(1000, 100, 0, 12)).toBeCloseTo(2200, 6);
  });

  it("matches a hand-checked compounding example", () => {
    // $10,000 principal, no contributions, 12 months at 1%/month
    const fv = futureValue(10000, 0, 0.01, 12);
    expect(fv).toBeCloseTo(10000 * Math.pow(1.01, 12), 6);
  });

  it("grows with higher contributions, all else equal", () => {
    const low = futureValue(1000, 100, 0.006, 24);
    const high = futureValue(1000, 200, 0.006, 24);
    expect(high).toBeGreaterThan(low);
  });
});

describe("project", () => {
  it("produces a trajectory with the right number of points", () => {
    const result = project({
      currentAge: 30,
      targetAge: 31,
      currentBalance: 1000,
      monthlyContribution: 100,
      annualReturn: 0.08,
    });
    // 12 months + the starting point
    expect(result.trajectory).toHaveLength(13);
    expect(result.trajectory[0]).toBe(1000);
  });

  it("agrees with futureValue for the final balance", () => {
    const result = project({
      currentAge: 25,
      targetAge: 35,
      currentBalance: 5000,
      monthlyContribution: 500,
      annualReturn: 0.07,
    });
    const expected = futureValue(5000, 500, annualToMonthlyRate(0.07), 120);
    expect(result.finalBalance).toBeCloseTo(expected, 4);
  });

  it("throws if targetAge is before currentAge", () => {
    expect(() =>
      project({
        currentAge: 40,
        targetAge: 30,
        currentBalance: 0,
        monthlyContribution: 100,
        annualReturn: 0.05,
      })
    ).toThrow();
  });
});

describe("nominalRateToMonthlyRate", () => {
  it("agrees with annualToMonthlyRate when compounding is annual", () => {
    const rate = 0.08;
    expect(nominalRateToMonthlyRate(rate, "annually")).toBeCloseTo(
      annualToMonthlyRate(rate),
      12
    );
  });

  it("reduces to simple division when compounding is monthly", () => {
    // n/12 = 1 when frequency is monthly, so (1 + r/12)^1 - 1 = r/12
    const rate = 0.06;
    expect(nominalRateToMonthlyRate(rate, "monthly")).toBeCloseTo(rate / 12, 10);
  });

  it("more frequent compounding yields a higher effective monthly rate for the same nominal rate", () => {
    const rate = 0.05;
    const annual = nominalRateToMonthlyRate(rate, "annually");
    const monthly = nominalRateToMonthlyRate(rate, "monthly");
    const daily = nominalRateToMonthlyRate(rate, "daily");
    expect(monthly).toBeGreaterThan(annual);
    expect(daily).toBeGreaterThan(monthly);
  });
});

describe("projectThroughRetirement", () => {
  it("balance at retirement matches a plain accumulation-phase projection", () => {
    const result = projectThroughRetirement({
      currentAge: 30,
      retirementAge: 45,
      planThroughAge: 45, // no preservation phase, isolates the accumulation math
      currentBalance: 20000,
      monthlyContribution: 1000,
      accumulationAnnualReturn: 0.08,
      accumulationCompounding: "annually",
      postRetirementAnnualReturn: 0.04,
      postRetirementCompounding: "annually",
    });

    const monthlyRate = nominalRateToMonthlyRate(0.08, "annually");
    const expected = futureValue(20000, 1000, monthlyRate, 15 * 12);
    expect(result.balanceAtRetirement).toBeCloseTo(expected, 4);
    expect(result.finalBalance).toBeCloseTo(expected, 4);
  });

  it("keeps growing (not shrinking) during the preservation phase with a positive rate", () => {
    const result = projectThroughRetirement({
      currentAge: 30,
      retirementAge: 45,
      planThroughAge: 90,
      currentBalance: 20000,
      monthlyContribution: 1000,
      accumulationAnnualReturn: 0.08,
      accumulationCompounding: "annually",
      postRetirementAnnualReturn: 0.04,
      postRetirementCompounding: "annually",
    });
    expect(result.finalBalance).toBeGreaterThan(result.balanceAtRetirement);
  });

  it("trajectory and ages arrays are the same length and span the full range", () => {
    const result = projectThroughRetirement({
      currentAge: 25,
      retirementAge: 40,
      planThroughAge: 90,
      currentBalance: 0,
      monthlyContribution: 500,
      accumulationAnnualReturn: 0.07,
      accumulationCompounding: "monthly",
      postRetirementAnnualReturn: 0.04,
      postRetirementCompounding: "annually",
    });
    expect(result.trajectory.length).toBe(result.ages.length);
    expect(result.ages[0]).toBe(25);
    expect(result.ages[result.ages.length - 1]).toBeCloseTo(90, 6);
  });

  it("throws if retirementAge is before currentAge", () => {
    expect(() =>
      projectThroughRetirement({
        currentAge: 50,
        retirementAge: 40,
        planThroughAge: 90,
        currentBalance: 0,
        monthlyContribution: 100,
        accumulationAnnualReturn: 0.07,
        accumulationCompounding: "monthly",
        postRetirementAnnualReturn: 0.04,
        postRetirementCompounding: "annually",
      })
    ).toThrow();
  });

  it("throws if planThroughAge is before retirementAge", () => {
    expect(() =>
      projectThroughRetirement({
        currentAge: 30,
        retirementAge: 60,
        planThroughAge: 50,
        currentBalance: 0,
        monthlyContribution: 100,
        accumulationAnnualReturn: 0.07,
        accumulationCompounding: "monthly",
        postRetirementAnnualReturn: 0.04,
        postRetirementCompounding: "annually",
      })
    ).toThrow();
  });
});
