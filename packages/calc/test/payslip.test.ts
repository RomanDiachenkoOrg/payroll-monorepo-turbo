import { describe, expect, it } from "vitest";
import { calculatePayslip, totals } from "../src/payslip";
import { splitWeek, validateDailyHours } from "../src/hours";

describe("splitWeek", () => {
  it("has no overtime for a regular week", () => {
    expect(splitWeek([8, 8, 8, 8, 8, 0, 0])).toEqual({ regular: 40, overtime: 0 });
  });

  it("counts hours over 40 as overtime", () => {
    expect(splitWeek([10, 10, 10, 10, 5, 0, 0])).toEqual({ regular: 40, overtime: 5 });
  });
});

describe("validateDailyHours", () => {
  it("rejects more than 24 hours a day", () => {
    expect(validateDailyHours([25, 0, 0, 0, 0, 0, 0])).not.toBeNull();
  });
  it("requires 7 days", () => {
    expect(validateDailyHours([8, 8])).not.toBeNull();
  });
});

describe("calculatePayslip", () => {
  it("calculates a salaried employee", () => {
    const p = calculatePayslip({ payType: "SALARIED", annualSalary: 60000, pensionOptIn: true, otherDeductions: 120 });
    expect(p.gross).toBe(5000);
    expect(p.tax).toBe(700);
    expect(p.social).toBe(250);
    expect(p.pension).toBe(150);
    expect(p.other).toBe(120);
    expect(p.net).toBe(3780);
  });

  it("calculates an hourly employee with overtime", () => {
    const p = calculatePayslip({
      payType: "HOURLY",
      hourlyRate: 20,
      weeks: [
        [8, 8, 8, 8, 8, 0, 0],
        [9, 9, 9, 9, 9, 0, 0],
      ],
      pensionOptIn: false,
    });
    expect(p.regularHours).toBe(80);
    expect(p.overtimeHours).toBe(5);
    expect(p.gross).toBe(1750);
    expect(p.tax).toBe(112.5);
    expect(p.social).toBe(87.5);
    expect(p.pension).toBe(0);
    expect(p.net).toBe(1550);
  });

  it("totals a list of lines", () => {
    const a = calculatePayslip({ payType: "SALARIED", annualSalary: 48000, pensionOptIn: false });
    const b = calculatePayslip({ payType: "SALARIED", annualSalary: 36000, pensionOptIn: false });
    const t = totals([a, b]);
    expect(t.employees).toBe(2);
    expect(t.gross).toBe(7000);
  });
});
