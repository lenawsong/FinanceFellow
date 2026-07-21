import { describe, it, expect } from "vitest";
import { buildRetirementContext, buildInvestmentContext } from "../src/aiContext.js";
import type { SavedScenario, SavedInvestmentProfile } from "../src/storage.js";

const sampleScenario: SavedScenario = {
  id: "test-id",
  name: "Test Plan",
  savedAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  inputs: {
    currentAge: 28,
    targetAge: 45,
    currentBalance: 40000,
    monthlyContribution: 1500,
    annualReturn: 0.08,
    compoundingFrequency: "annually",
    targetBalance: 1_500_000,
    salary: 140000,
    state: "NJ",
  },
};

const sampleProfile: SavedInvestmentProfile = {
  id: "test-id-2",
  name: "Test Profile",
  savedAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  age: 30,
  riskLevel: 4,
  strategy: "growth",
  allocation: { usStocks: 50, intlStocks: 20, bonds: 15, reits: 10, cash: 5 },
};

describe("buildRetirementContext", () => {
  it("populates all computed fields for a normal, solvable plan", () => {
    const ctx = buildRetirementContext(sampleScenario);
    expect(ctx.planType).toBe("retirement");
    expect(ctx.planName).toBe("Test Plan");
    expect(ctx.computed.requiredMonthlyContribution).not.toBeNull();
    expect(ctx.computed.requiredAnnualReturn).not.toBeNull();
    expect(ctx.computed.yearsToReachGoal).not.toBeNull();
    expect(ctx.computed.takeHomeBreakdown).not.toBeNull();
    expect(ctx.computed.takeHomeBreakdown?.grossIncome).toBe(140000);
  });

  it("leaves fields null rather than throwing when a solver can't solve", () => {
    const impossible: SavedScenario = {
      ...sampleScenario,
      inputs: { ...sampleScenario.inputs, targetBalance: 0 },
    };
    expect(() => buildRetirementContext(impossible)).not.toThrow();
  });
});

describe("buildInvestmentContext", () => {
  it("carries through the allocation and computes a blended return", () => {
    const ctx = buildInvestmentContext(sampleProfile);
    expect(ctx.planType).toBe("investment");
    expect(ctx.allocation).toEqual(sampleProfile.allocation);
    expect(ctx.computed.blendedExpectedAnnualReturn).toBeGreaterThan(0);
  });
});
