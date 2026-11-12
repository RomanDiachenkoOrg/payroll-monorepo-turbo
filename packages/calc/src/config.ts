export interface TaxBracket {
  /** Lower bound of the bracket (exclusive for every bracket except the first). */
  from: number;
  /** Upper bound of the bracket, inclusive. `null` means no upper bound. */
  to: number | null;
  /** Rate as a fraction, e.g. 0.15 for 15%. */
  rate: number;
}

export interface CalcConfig {
  brackets: TaxBracket[];
  socialRate: number;
  pensionRate: number;
  /** Weekly hours after which overtime applies. */
  overtimeThreshold: number;
  overtimeMultiplier: number;
}

export const DEFAULT_BRACKETS: TaxBracket[] = [
  { from: 0, to: 1000, rate: 0 },
  { from: 1000, to: 4000, rate: 0.15 },
  { from: 4000, to: null, rate: 0.25 },
];

export const DEFAULT_CONFIG: CalcConfig = {
  brackets: DEFAULT_BRACKETS,
  socialRate: 0.05,
  pensionRate: 0.03,
  overtimeThreshold: 40,
  overtimeMultiplier: 1.5,
};

export function validateBrackets(brackets: TaxBracket[]): string[] {
  const errors: string[] = [];
  if (brackets.length === 0) {
    errors.push("At least one tax bracket is required");
    return errors;
  }
  const sorted = [...brackets].sort((a, b) => a.from - b.from);
  if (sorted[0].from !== 0) errors.push("First bracket must start at 0");
  sorted.forEach((b, i) => {
    if (b.rate < 0 || b.rate > 1) errors.push(`Bracket ${i + 1}: rate must be between 0 and 1`);
    if (b.to !== null && b.to <= b.from) errors.push(`Bracket ${i + 1}: upper bound must be greater than lower bound`);
    const next = sorted[i + 1];
    if (next && b.to !== next.from) errors.push(`Bracket ${i + 1}: must end where bracket ${i + 2} starts`);
    if (!next && b.to !== null) errors.push("Last bracket must have no upper bound");
  });
  return errors;
}
