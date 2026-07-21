/**
 * Tax and contribution-limit data.
 *
 * IMPORTANT: These figures are approximate and illustrative. IRS brackets
 * and contribution limits change annually (usually announced each fall
 * for the following year). A production version of this engine should
 * pull this from a maintained config/data source refreshed every year,
 * not from hardcoded constants in source code.
 */

export interface TaxBracket {
  /** Income above this threshold is taxed at `rate` */
  threshold: number;
  rate: number;
}

/** Approximate 2026 federal brackets, single filer. */
export const FEDERAL_BRACKETS_SINGLE_2026: TaxBracket[] = [
  { threshold: 0, rate: 0.1 },
  { threshold: 11925, rate: 0.12 },
  { threshold: 48475, rate: 0.22 },
  { threshold: 103350, rate: 0.24 },
  { threshold: 197300, rate: 0.32 },
  { threshold: 250525, rate: 0.35 },
  { threshold: 626350, rate: 0.37 },
];

export const FEDERAL_STANDARD_DEDUCTION_SINGLE_2026 = 15000;

/** FICA: Social Security (up to wage base) + Medicare. */
export const SOCIAL_SECURITY_RATE = 0.062;
export const SOCIAL_SECURITY_WAGE_BASE_2026 = 176100;
export const MEDICARE_RATE = 0.0145;
export const ADDITIONAL_MEDICARE_RATE = 0.009; // above $200k single
export const ADDITIONAL_MEDICARE_THRESHOLD_SINGLE = 200000;

/**
 * Simplified flat effective state income tax rates by state, applied to
 * gross income. Real state tax codes have their own brackets, deductions,
 * and local taxes (NYC, Philadelphia, etc.) — this is a rough MVP
 * approximation good enough for comparing states directionally, not for
 * precise tax filing.
 */
export const STATE_EFFECTIVE_TAX_RATE: Record<string, number> = {
  AL: 0.05,
  AK: 0,
  AZ: 0.025,
  AR: 0.039,
  CA: 0.08,
  CO: 0.044,
  CT: 0.055,
  DE: 0.055,
  DC: 0.085,
  FL: 0,
  GA: 0.0539,
  HI: 0.08,
  ID: 0.058,
  IL: 0.0495,
  IN: 0.0305,
  IA: 0.038,
  KS: 0.055,
  KY: 0.04,
  LA: 0.03,
  ME: 0.058,
  MD: 0.048,
  MA: 0.05,
  MI: 0.0425,
  MN: 0.068,
  MS: 0.044,
  MO: 0.048,
  MT: 0.059,
  NE: 0.052,
  NV: 0,
  NH: 0,
  NJ: 0.05,
  NM: 0.049,
  NY: 0.06,
  NC: 0.045,
  ND: 0.02,
  OH: 0.03,
  OK: 0.0475,
  OR: 0.08,
  PA: 0.031,
  RI: 0.0475,
  SC: 0.062,
  SD: 0,
  TN: 0,
  TX: 0,
  UT: 0.0465,
  VT: 0.066,
  VA: 0.0575,
  WA: 0,
  WV: 0.052,
  WI: 0.053,
  WY: 0,
};

export interface ContributionLimits {
  employee401kElective: number;
  employee401kCatchUp50Plus: number;
  iraContribution: number;
  iraCatchUp50Plus: number;
  /** Roth IRA phases out above this MAGI for single filers */
  rothIRAPhaseOutStartSingle: number;
  rothIRAPhaseOutEndSingle: number;
}

/** Approximate 2026 contribution limits. */
export const CONTRIBUTION_LIMITS_2026: ContributionLimits = {
  employee401kElective: 24500,
  employee401kCatchUp50Plus: 8000,
  iraContribution: 7500,
  iraCatchUp50Plus: 1100,
  rothIRAPhaseOutStartSingle: 153000,
  rothIRAPhaseOutEndSingle: 168000,
};

/** Computes progressive federal tax owed on a given taxable income. */
export function calculateFederalTax(
  taxableIncome: number,
  brackets: TaxBracket[] = FEDERAL_BRACKETS_SINGLE_2026
): number {
  if (taxableIncome <= 0) return 0;

  let tax = 0;
  for (let i = 0; i < brackets.length; i++) {
    const current = brackets[i];
    const next = brackets[i + 1];
    const bandTop = next ? next.threshold : Infinity;

    if (taxableIncome <= current.threshold) break;

    const incomeInBand = Math.min(taxableIncome, bandTop) - current.threshold;
    tax += incomeInBand * current.rate;

    if (taxableIncome <= bandTop) break;
  }

  return tax;
}

/** Computes FICA (Social Security + Medicare) owed on gross wages. */
export function calculateFICA(grossWages: number): number {
  const socialSecurity =
    Math.min(grossWages, SOCIAL_SECURITY_WAGE_BASE_2026) * SOCIAL_SECURITY_RATE;

  let medicare = grossWages * MEDICARE_RATE;
  if (grossWages > ADDITIONAL_MEDICARE_THRESHOLD_SINGLE) {
    medicare +=
      (grossWages - ADDITIONAL_MEDICARE_THRESHOLD_SINGLE) * ADDITIONAL_MEDICARE_RATE;
  }

  return socialSecurity + medicare;
}

/** Computes state income tax using the simplified flat-rate table. */
export function calculateStateTax(grossIncome: number, stateCode: string): number {
  const rate = STATE_EFFECTIVE_TAX_RATE[stateCode.toUpperCase()];
  if (rate === undefined) {
    throw new Error(`No tax data for state code: ${stateCode}`);
  }
  return grossIncome * rate;
}

export interface TakeHomeBreakdown {
  grossIncome: number;
  federalTax: number;
  stateTax: number;
  fica: number;
  takeHome: number;
  effectiveTaxRate: number;
}

/**
 * Full take-home-pay breakdown for a W-2 salary: federal (progressive,
 * after standard deduction), flat-rate state approximation, and FICA.
 * `pretaxDeduction` lets you model a traditional 401k contribution
 * reducing taxable income before federal tax is calculated.
 */
export function calculateTakeHome(
  grossIncome: number,
  stateCode: string,
  pretaxDeduction: number = 0
): TakeHomeBreakdown {
  const taxableForFederal = Math.max(
    0,
    grossIncome - FEDERAL_STANDARD_DEDUCTION_SINGLE_2026 - pretaxDeduction
  );

  const federalTax = calculateFederalTax(taxableForFederal);
  const stateTax = calculateStateTax(grossIncome - pretaxDeduction, stateCode);
  const fica = calculateFICA(grossIncome); // FICA applies before 401k deduction

  const takeHome = grossIncome - federalTax - stateTax - fica - pretaxDeduction;

  return {
    grossIncome,
    federalTax,
    stateTax,
    fica,
    takeHome,
    effectiveTaxRate: (federalTax + stateTax + fica) / grossIncome,
  };
}
