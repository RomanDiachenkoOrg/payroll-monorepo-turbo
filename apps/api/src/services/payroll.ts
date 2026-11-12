import { calculatePayslip, totals, weekInPeriod } from "@payroll/calc";
import type { PayRun } from "@prisma/client";
import { prisma } from "../db";
import { loadCalcConfig } from "../lib/settings";

/**
 * (Re)calculates every payslip of a pay run.
 * Salaried staff get a twelfth of their annual salary; hourly staff are paid
 * for approved timesheets whose week starts inside the period.
 */
export async function calculatePayRun(run: PayRun) {
  const config = await loadCalcConfig();
  const employees = await prisma.employee.findMany({
    where: { status: "ACTIVE", hireDate: { lte: run.periodEnd } },
    include: {
      deductions: true,
      timesheets: { where: { status: "APPROVED" }, include: { entries: true } },
    },
  });

  const lines = employees.map((e) => {
    const weeks = e.timesheets
      .filter((t) => weekInPeriod(t.weekStart, run.periodStart, run.periodEnd))
      .map((t) => {
        const days = [0, 0, 0, 0, 0, 0, 0];
        for (const entry of t.entries) days[entry.dayIndex] = entry.hours;
        return days;
      });
    const breakdown = calculatePayslip(
      {
        payType: e.payType as "SALARIED" | "HOURLY",
        annualSalary: e.annualSalary,
        hourlyRate: e.hourlyRate,
        weeks,
        pensionOptIn: e.pensionOptIn,
        otherDeductions: e.deductions.reduce((a, d) => a + d.amount, 0),
      },
      config,
    );
    return { employee: e, breakdown };
  });

  // Hourly employees without approved hours are left out of the run.
  const payable = lines.filter((l) => l.breakdown.gross > 0);
  const t = totals(payable.map((l) => l.breakdown));

  await prisma.$transaction([
    prisma.payslip.deleteMany({ where: { payRunId: run.id } }),
    ...payable.map((l) =>
      prisma.payslip.create({
        data: {
          payRunId: run.id,
          employeeId: l.employee.id,
          payType: l.employee.payType,
          regularHours: l.breakdown.regularHours,
          overtimeHours: l.breakdown.overtimeHours,
          gross: l.breakdown.gross,
          tax: l.breakdown.tax,
          social: l.breakdown.social,
          pension: l.breakdown.pension,
          other: l.breakdown.other,
          net: l.breakdown.net,
        },
      }),
    ),
    prisma.payRun.update({
      where: { id: run.id },
      data: { status: "CALCULATED", totalGross: t.gross, totalNet: t.net, calculatedAt: new Date() },
    }),
  ]);
  return t;
}
