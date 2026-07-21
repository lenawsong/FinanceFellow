import { describe, it, expect } from "vitest";
import {
  calculateFederalTax,
  calculateFICA,
  calculateStateTax,
  calculateTakeHome,
} from "../src/engine/taxData.js";
import { compareAccountTypes, projectAccountScenario } from "../src/engine/accounts.js";

describe("calculateFederalTax", () => {
  it("returns zero tax for zero taxable income", () => {
    expect(calculateFederalTax(0)).toBe(0);
  });

  it("taxes only the first bracket for low income", () => {
    // $5,000 taxable income, all in the 10% bracket
    expect(calculateFederalTax(5000)).toBeCloseTo(500, 6);
  });

  it("is progressive: effective rate is below the top marginal rate", () => {
    const income = 140000;
    const tax = calculateFederalTax(income);
    const effectiveRate = tax / income;
    expect(effectiveRate).toBeLessThan(0.24); // top bracket touched, but effective rate is lower
    expect(effectiveRate).toBeGreaterThan(0.15);
  });
});

describe("calculateFICA", () => {
  it("caps Social Security at the wage base", () => {
    const belowCap = calculateFICA(100000);
    const aboveCap = calculateFICA(300000);
    // Above the SS wage base, extra income is only taxed at Medicare rates
    const marginalOnExtra = aboveCap - calculateFICA(176100);
    const extraIncome = 300000 - 176100;
    expect(marginalOnExtra / extraIncome).toBeLessThan(0.05);
    expect(belowCap).toBeGreaterThan(0);
  });
});

describe("calculateStateTax and calculateTakeHome", () => {
  it("charges zero state tax in no-income-tax states", () => {
    expect(calculateStateTax(140000, "TX")).toBe(0);
    expect(calculateStateTax(140000, "FL")).toBe(0);
  });

  it("throws for an unknown state code", () => {
    expect(() => calculateStateTax(100000, "ZZ")).toThrow();
  });

  it("shows NJ take-home is lower than a no-tax state at the same salary", () => {
    const nj = calculateTakeHome(140000, "NJ");
    const tx = calculateTakeHome(140000, "TX");
    expect(nj.takeHome).toBeLessThan(tx.takeHome);
  });

  it("a traditional 401k pretax deduction increases take-home vs contributing post-tax", () => {
    const withoutDeduction = calculateTakeHome(140000, "NJ", 0);
    const withDeduction = calculateTakeHome(140000, "NJ", 10000);
    // You have $10k less in your account, but you should keep more than
    // (takeHomeWithout - 10000) because of the tax savings on that $10k.
    expect(withDeduction.takeHome).toBeGreaterThan(withoutDeduction.takeHome - 10000);
  });
});

describe("compareAccountTypes", () => {
  const baseInput = {
    currentBalance: 10000,
    monthlyContribution: 1000,
    annualReturn: 0.08,
    numMonths: 120,
    currentMarginalRate: 0.24,
    retirementMarginalRate: 0.18,
    capitalGainsRate: 0.15,
  };

  it("returns one result per account type", () => {
    const results = compareAccountTypes(baseInput);
    expect(results).toHaveLength(3);
    const types = results.map((r) => r.accountType);
    expect(types).toContain("traditional401k");
    expect(types).toContain("rothIRA");
    expect(types).toContain("taxable");
  });

  it("Roth withdrawal equals gross balance (tax-free)", () => {
    const result = projectAccountScenario({ ...baseInput, accountType: "rothIRA" });
    expect(result.afterTaxSpendableValue).toBeCloseTo(result.preTaxWithdrawalBalance, 6);
  });

  it("taxable account after-tax value is less than gross balance when there are gains", () => {
    const result = projectAccountScenario({ ...baseInput, accountType: "taxable" });
    expect(result.afterTaxSpendableValue).toBeLessThan(result.preTaxWithdrawalBalance);
  });

  it("traditional 401k after-tax value is less than gross balance (taxed on withdrawal)", () => {
    const result = projectAccountScenario({
      ...baseInput,
      accountType: "traditional401k",
    });
    expect(result.afterTaxSpendableValue).toBeLessThan(result.preTaxWithdrawalBalance);
    expect(result.upfrontTaxSavingsInvested).toBeGreaterThan(0);
  });
});
