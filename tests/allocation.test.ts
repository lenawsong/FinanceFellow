import { describe, it, expect } from "vitest";
import { computeAssetAllocation, computeBlendedReturn } from "../src/engine/allocation.js";
import type { AssetAllocation } from "../src/engine/allocation.js";

function sum(a: AssetAllocation): number {
  return a.usStocks + a.intlStocks + a.bonds + a.reits + a.cash;
}

describe("computeAssetAllocation", () => {
  it("always sums to exactly 100", () => {
    const cases = [
      { age: 25, riskLevel: 1 as const, strategy: "preservation" as const },
      { age: 45, riskLevel: 3 as const, strategy: "balanced" as const },
      { age: 65, riskLevel: 5 as const, strategy: "growth" as const },
      { age: 22, riskLevel: 5 as const, strategy: "growth" as const },
      { age: 80, riskLevel: 1 as const, strategy: "preservation" as const },
    ];
    for (const c of cases) {
      expect(sum(computeAssetAllocation(c))).toBe(100);
    }
  });

  it("no bucket is ever negative", () => {
    const result = computeAssetAllocation({
      age: 80,
      riskLevel: 1,
      strategy: "preservation",
    });
    expect(result.usStocks).toBeGreaterThanOrEqual(0);
    expect(result.intlStocks).toBeGreaterThanOrEqual(0);
    expect(result.bonds).toBeGreaterThanOrEqual(0);
    expect(result.reits).toBeGreaterThanOrEqual(0);
    expect(result.cash).toBeGreaterThanOrEqual(0);
  });

  it("higher risk tolerance increases total equity exposure, all else equal", () => {
    const conservative = computeAssetAllocation({
      age: 35,
      riskLevel: 1,
      strategy: "balanced",
    });
    const aggressive = computeAssetAllocation({
      age: 35,
      riskLevel: 5,
      strategy: "balanced",
    });
    const equity = (a: AssetAllocation) => a.usStocks + a.intlStocks + a.reits;
    expect(equity(aggressive)).toBeGreaterThan(equity(conservative));
  });

  it("older age decreases total equity exposure, all else equal", () => {
    const younger = computeAssetAllocation({ age: 25, riskLevel: 3, strategy: "balanced" });
    const older = computeAssetAllocation({ age: 70, riskLevel: 3, strategy: "balanced" });
    const equity = (a: AssetAllocation) => a.usStocks + a.intlStocks + a.reits;
    expect(equity(older)).toBeLessThan(equity(younger));
  });

  it("capital preservation strategy holds more cash than a growth strategy", () => {
    const preservation = computeAssetAllocation({
      age: 40,
      riskLevel: 3,
      strategy: "preservation",
    });
    const growth = computeAssetAllocation({ age: 40, riskLevel: 3, strategy: "growth" });
    expect(preservation.cash).toBeGreaterThan(growth.cash);
  });

  it("equity exposure stays within sane bounds even at the extremes", () => {
    const veryAggressiveYoung = computeAssetAllocation({
      age: 18,
      riskLevel: 5,
      strategy: "growth",
    });
    const veryConservativeOld = computeAssetAllocation({
      age: 95,
      riskLevel: 1,
      strategy: "preservation",
    });
    const equity = (a: AssetAllocation) => a.usStocks + a.intlStocks + a.reits;
    expect(equity(veryAggressiveYoung)).toBeLessThanOrEqual(95);
    expect(equity(veryConservativeOld)).toBeGreaterThanOrEqual(10);
  });
});

describe("computeBlendedReturn", () => {
  it("returns exactly the category's rate when 100% allocated to one bucket", () => {
    const allUsStocks: AssetAllocation = { usStocks: 100, intlStocks: 0, bonds: 0, reits: 0, cash: 0 };
    expect(computeBlendedReturn(allUsStocks)).toBeCloseTo(0.1, 10);

    const allCash: AssetAllocation = { usStocks: 0, intlStocks: 0, bonds: 0, reits: 0, cash: 100 };
    expect(computeBlendedReturn(allCash)).toBeCloseTo(0.04, 10);
  });

  it("blended return falls between the min and max of the component rates", () => {
    const mixed: AssetAllocation = { usStocks: 40, intlStocks: 20, bonds: 25, reits: 10, cash: 5 };
    const blended = computeBlendedReturn(mixed);
    expect(blended).toBeGreaterThan(0.04); // more than the lowest (cash)
    expect(blended).toBeLessThan(0.1); // less than the highest (usStocks)
  });

  it("a more aggressive allocation blends to a higher expected return", () => {
    const conservative = computeAssetAllocation({ age: 70, riskLevel: 1, strategy: "preservation" });
    const aggressive = computeAssetAllocation({ age: 25, riskLevel: 5, strategy: "growth" });
    expect(computeBlendedReturn(aggressive)).toBeGreaterThan(computeBlendedReturn(conservative));
  });
});
