/**
 * A rule-based (not ML) asset allocation model. This intentionally mirrors
 * well-known, broadly-cited heuristics (e.g. "110 minus your age" for
 * equity allocation) rather than inventing anything novel — the point is
 * a transparent, explainable starting point for a conversation with a
 * real advisor, not a black-box recommendation engine.
 */

export type RiskLevel = 1 | 2 | 3 | 4 | 5;

export const RISK_LEVEL_LABELS: Record<RiskLevel, string> = {
  1: "Conservative",
  2: "Moderately conservative",
  3: "Moderate",
  4: "Moderately aggressive",
  5: "Aggressive",
};

export type InvestmentStrategy = "growth" | "balanced" | "income" | "preservation";

export const STRATEGY_LABELS: Record<InvestmentStrategy, string> = {
  growth: "Growth — maximize long-term growth",
  balanced: "Balanced — mix of growth and stability",
  income: "Income — favor dividends and bond income",
  preservation: "Capital preservation — protect what I have",
};

export interface AllocationInput {
  age: number;
  riskLevel: RiskLevel;
  strategy: InvestmentStrategy;
}

export interface AssetAllocation {
  usStocks: number;
  intlStocks: number;
  bonds: number;
  reits: number;
  cash: number;
}

const STRATEGY_EQUITY_ADJUSTMENT: Record<InvestmentStrategy, number> = {
  growth: 10,
  balanced: 0,
  income: -15,
  preservation: -30,
};

/** Share of the non-equity portion held as cash/CDs rather than bonds. */
const STRATEGY_CASH_SHARE_OF_NON_EQUITY: Record<InvestmentStrategy, number> = {
  growth: 0.1,
  balanced: 0.15,
  income: 0.15,
  preservation: 0.3,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Computes a suggested asset allocation, as percentages summing to 100.
 *
 * Approach: start from the classic "110 minus age" equity heuristic, shift
 * it by risk tolerance (±10 percentage points per step away from
 * "moderate") and by investment strategy, then clamp to a sane range.
 * The equity share is split across US stocks / international stocks /
 * REITs, and the remainder across bonds / cash based on strategy.
 */
export function computeAssetAllocation(input: AllocationInput): AssetAllocation {
  const { age, riskLevel, strategy } = input;

  const baseEquity = 110 - age;
  const riskAdjustment = (riskLevel - 3) * 10;
  const strategyAdjustment = STRATEGY_EQUITY_ADJUSTMENT[strategy];

  const equityPercent = clamp(baseEquity + riskAdjustment + strategyAdjustment, 10, 95);
  const nonEquityPercent = 100 - equityPercent;

  const reits = Math.round(equityPercent * 0.1);
  const intlStocks = Math.round((equityPercent - reits) * 0.25);
  const usStocks = equityPercent - reits - intlStocks;

  const cashShare = STRATEGY_CASH_SHARE_OF_NON_EQUITY[strategy];
  const cash = Math.round(nonEquityPercent * cashShare);
  const bonds = nonEquityPercent - cash;

  // Rounding can leave the total off by a point or two — reconcile onto
  // the largest bucket (bonds or US stocks) so the pie chart always sums
  // to exactly 100.
  const total = usStocks + intlStocks + bonds + reits + cash;
  const drift = 100 - total;

  return {
    usStocks: usStocks + drift,
    intlStocks,
    bonds,
    reits,
    cash,
  };
}

export interface AllocationCategoryInfo {
  label: string;
  exampleFunds: string;
  description: string;
}

/** Illustrative example index funds per bucket — generic, not personalized
 * recommendations. Meant to make an abstract percentage concrete. Includes
 * a beginner-friendly explanation of what the asset class actually is. */
export const ALLOCATION_CATEGORY_INFO: Record<keyof AssetAllocation, AllocationCategoryInfo> = {
  usStocks: {
    label: "US Stocks",
    exampleFunds: "e.g. total US market index funds (VTI, ITOT, SCHB)",
    description:
      "A stock is a small ownership stake in a company — when you buy it, you own a tiny slice of that business and share in its profits (or losses). This bucket typically holds a \"total market\" index fund, which spreads your money across thousands of US companies at once instead of betting on any single one. Historically, US stocks have offered the highest long-term growth of any major asset class, but they also swing up and down the most in the short term — a down year of 20%+ isn't rare.",
  },
  intlStocks: {
    label: "International Stocks",
    exampleFunds: "e.g. total international index funds (VXUS, IXUS)",
    description:
      "The same idea as US stocks — small ownership stakes in companies — but in businesses based outside the United States, spanning both developed economies (like Japan, the UK, and Germany) and emerging markets (like India and Brazil). Holding international stocks alongside US stocks means your portfolio isn't entirely dependent on the US economy specifically; when the US market struggles, other countries' markets sometimes hold up better, and vice versa.",
  },
  bonds: {
    label: "Bonds",
    exampleFunds: "e.g. total bond market index funds (BND, AGG)",
    description:
      "A bond is essentially a loan: you lend money to a government or company, and they pay you back over time with interest. Bonds are generally much less volatile than stocks — you're less likely to see dramatic swings — but that stability comes with meaningfully lower long-term growth potential. They're often used to cushion a portfolio during stock market downturns, since bond prices don't always move in the same direction as stock prices.",
  },
  reits: {
    label: "REITs",
    exampleFunds: "e.g. real estate index funds (VNQ, SCHH)",
    description:
      "REIT stands for Real Estate Investment Trust — companies that own and operate income-producing real estate like apartment buildings, offices, shopping centers, and warehouses. Buying a REIT fund lets you invest in real estate without buying an actual property yourself, and by law REITs must pay out most of their profit as dividends, so they tend to generate more regular income than typical stocks, at the cost of being sensitive to interest rates and the real estate market specifically.",
  },
  cash: {
    label: "Cash / CDs",
    exampleFunds: "e.g. money market funds or short-term CDs",
    description:
      "This bucket covers money kept safe and easily accessible — in a savings account, a money market fund, or a Certificate of Deposit (CD, which pays a fixed interest rate if you agree to leave your money in for a set period, like 6 months or a year). It's the lowest-risk, lowest-return part of a portfolio: you're very unlikely to lose money here, but the returns are usually just barely enough — or not quite enough — to keep up with inflation. This bucket is for safety and near-term needs, not long-term growth.",
  },
};

/**
 * Illustrative long-run expected annual returns per asset class, based on
 * commonly-cited historical averages (not a prediction or guarantee — any
 * single year, or even decade, can and does deviate substantially from
 * these numbers). Used only to build a simple, transparent growth
 * comparison between strategies; the Monte Carlo feature elsewhere in the
 * app is the better tool for understanding the actual range of outcomes.
 */
export const EXPECTED_ANNUAL_RETURN_BY_CATEGORY: Record<keyof AssetAllocation, number> = {
  usStocks: 0.1,
  intlStocks: 0.08,
  bonds: 0.045,
  reits: 0.08,
  cash: 0.04,
};

/** Computes a single blended expected return for a full allocation, weighting
 * each category's assumed return by its percentage of the portfolio. */
export function computeBlendedReturn(allocation: AssetAllocation): number {
  const keys = Object.keys(allocation) as (keyof AssetAllocation)[];
  return keys.reduce(
    (sum, key) => sum + (allocation[key] / 100) * EXPECTED_ANNUAL_RETURN_BY_CATEGORY[key],
    0
  );
}
