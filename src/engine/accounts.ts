import { futureValue, annualToMonthlyRate } from "./compound.js";
import type { AccountType } from "./types.js";

export interface AccountScenarioInput {
  accountType: AccountType;
  currentBalance: number;
  monthlyContribution: number;
  annualReturn: number;
  numMonths: number;
  /** Marginal tax rate today (used for traditional 401k contribution benefit) */
  currentMarginalRate: number;
  /** Assumed marginal tax rate in retirement (used for traditional withdrawals) */
  retirementMarginalRate: number;
  /** Long-term capital gains rate, used for taxable-account growth at withdrawal */
  capitalGainsRate: number;
}

export interface AccountScenarioResult {
  accountType: AccountType;
  /** Balance before any withdrawal-time taxes are applied */
  preTaxWithdrawalBalance: number;
  /** What you'd actually get to spend after withdrawal-time taxes */
  afterTaxSpendableValue: number;
  /** Only relevant for traditional 401k: value of the upfront tax deduction, if reinvested */
  upfrontTaxSavingsInvested: number;
}

/**
 * Projects a single account type end-to-end, including the tax treatment
 * that makes Roth, Traditional 401k, and taxable accounts genuinely
 * different outcomes for the same contribution amount and return
 * assumption — not just "same math, different label."
 *
 * Key modeling choices (documented since these are exactly the kind of
 * assumptions a real product needs to expose to the user, not hide):
 * - Traditional 401k contributions are pre-tax, so the same dollar amount
 *   invested "costs" less take-home pay. We model the tax savings from
 *   the deduction as if separately invested in a taxable account, so the
 *   comparison is apples-to-apples on take-home-pay impact.
 * - Roth contributions are post-tax with tax-free growth and withdrawal.
 * - Taxable account growth is taxed once, at withdrawal, at the long-term
 *   capital gains rate (a simplification — real taxable accounts owe tax
 *   on dividends/realized gains along the way too).
 */
export function projectAccountScenario(
  input: AccountScenarioInput
): AccountScenarioResult {
  const {
    accountType,
    currentBalance,
    monthlyContribution,
    annualReturn,
    numMonths,
    currentMarginalRate,
    retirementMarginalRate,
    capitalGainsRate,
  } = input;

  const monthlyRate = annualToMonthlyRate(annualReturn);
  const grossBalance = futureValue(
    currentBalance,
    monthlyContribution,
    monthlyRate,
    numMonths
  );

  if (accountType === "traditional401k") {
    const afterTaxSpendableValue = grossBalance * (1 - retirementMarginalRate);

    // Model reinvesting the upfront tax deduction each month in a taxable account
    const monthlyTaxSavings = monthlyContribution * currentMarginalRate;
    const upfrontTaxSavingsInvested = futureValue(
      0,
      monthlyTaxSavings,
      monthlyRate,
      numMonths
    );

    return {
      accountType,
      preTaxWithdrawalBalance: grossBalance,
      afterTaxSpendableValue,
      upfrontTaxSavingsInvested,
    };
  }

  if (accountType === "rothIRA" || accountType === "rothIRA401k") {
    return {
      accountType,
      preTaxWithdrawalBalance: grossBalance,
      afterTaxSpendableValue: grossBalance, // tax-free withdrawal
      upfrontTaxSavingsInvested: 0,
    };
  }

  // taxable
  const totalContributed = currentBalance + monthlyContribution * numMonths;
  const totalGains = Math.max(0, grossBalance - totalContributed);
  const afterTaxSpendableValue = grossBalance - totalGains * capitalGainsRate;

  return {
    accountType,
    preTaxWithdrawalBalance: grossBalance,
    afterTaxSpendableValue,
    upfrontTaxSavingsInvested: 0,
  };
}

/**
 * Compares all three account types side by side for the same contribution
 * amount, returning after-tax spendable value for each — this is the
 * actual "which account wins" comparison the product is built around.
 */
export function compareAccountTypes(
  input: Omit<AccountScenarioInput, "accountType">
): AccountScenarioResult[] {
  const types: AccountType[] = ["traditional401k", "rothIRA", "taxable"];
  return types.map((accountType) =>
    projectAccountScenario({ ...input, accountType })
  );
}
