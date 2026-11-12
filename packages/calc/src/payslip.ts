import { DEFAULT_CONFIG, type CalcConfig } from "./config";
import { splitWeeks } from "./hours";
import { round2 } from "./money";
import { incomeTax } from "./tax";

export type PayType = "SALARIED" | "HOURLY";

export interface PayslipInput {
  payType: PayType;
  annualSalary?: number | null;
  hourlyRate?: number | null;
  /** Daily hours grouped per week (only used for hourly employees). */
  weeks?: number[][];
  pensionOptIn: boolean;
  /** Fixed monthly deductions such as health insurance. */
  otherDeductions?: number;
}

export interface PayslipBreakdown {
  regularHours: number;
  overtimeHours: number;
  gross: number;
  tax: number;
  social: number;
  pension: number;
  other: number;
  totalDeductions: number;
  net: number;
}

export function grossForSalaried(annualSalary: number): number {
  if (annualSalary <= 0) throw new RangeError("Annual salary must be positive");
  return round2(annualSalary / 12);
}

export function grossForHourly(
  rate: number,
  regular: number,
  overtime: number,
  multiplier = DEFAULT_CONFIG.overtimeMultiplier,
): number {
  if (rate <= 0) throw new RangeError("Hourly rate must be positive");
  return round2(rate * regular + rate * multiplier * overtime);
}

export function calculatePayslip(input: PayslipInput, config: CalcConfig = DEFAULT_CONFIG): PayslipBreakdown {
  let gross: number;
  let regularHours = 0;
  let overtimeHours = 0;

  if (input.payType === "SALARIED") {
    gross = grossForSalaried(input.annualSalary ?? 0);
  } else {
    const split = splitWeeks(input.weeks ?? [], config.overtimeThreshold);
    regularHours = split.regular;
    overtimeHours = split.overtime;
    gross = grossForHourly(input.hourlyRate ?? 0, regularHours, overtimeHours, config.overtimeMultiplier);
  }

  const tax = incomeTax(gross, config.brackets);
  const social = round2(gross * config.socialRate);
  const pension = input.pensionOptIn ? round2(gross * config.pensionRate) : 0;
  const other = round2(input.otherDeductions ?? 0);
  const totalDeductions = round2(tax + social + pension + other);
  const net = round2(gross - totalDeductions);

  return { regularHours, overtimeHours, gross, tax, social, pension, other, totalDeductions, net };
}

export interface PayRunTotals {
  employees: number;
  gross: number;
  deductions: number;
  net: number;
}

export function totals(lines: Pick<PayslipBreakdown, "gross" | "totalDeductions" | "net">[]): PayRunTotals {
  return {
    employees: lines.length,
    gross: round2(lines.reduce((a, l) => a + l.gross, 0)),
    deductions: round2(lines.reduce((a, l) => a + l.totalDeductions, 0)),
    net: round2(lines.reduce((a, l) => a + l.net, 0)),
  };
}
