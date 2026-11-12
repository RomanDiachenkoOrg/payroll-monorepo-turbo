import { DEFAULT_BRACKETS, type TaxBracket } from "./config";
import { round2 } from "./money";

/** Progressive income tax on a monthly gross amount. */
export function incomeTax(gross: number, brackets: TaxBracket[] = DEFAULT_BRACKETS): number {
  if (gross <= 0) return 0;
  const sorted = [...brackets].sort((a, b) => a.from - b.from);
  let tax = 0;
  for (const b of sorted) {
    if (gross <= b.from) break;
    const upper = b.to === null ? gross : Math.min(gross, b.to);
    tax += (upper - b.from) * b.rate;
  }
  return round2(tax);
}

export function effectiveRate(gross: number, brackets: TaxBracket[] = DEFAULT_BRACKETS): number {
  if (gross <= 0) return 0;
  return incomeTax(gross, brackets) / gross;
}
