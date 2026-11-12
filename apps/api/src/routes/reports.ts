import { round2, toCsv } from "@payroll/calc";
import type { DepartmentCostRow } from "@payroll/types";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db";

const reportQuery = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
});

export async function departmentCost(from: string, to: string): Promise<DepartmentCostRow[]> {
  const payslips = await prisma.payslip.findMany({
    where: {
      payRun: { status: { in: ["APPROVED", "PAID"] }, periodStart: { gte: from }, periodEnd: { lte: to } },
    },
    include: { employee: { include: { department: true } } },
  });
  const byDept = new Map<number, DepartmentCostRow & { ids: Set<number> }>();
  for (const p of payslips) {
    const d = p.employee.department;
    const row =
      byDept.get(d.id) ??
      { departmentId: d.id, department: d.name, employees: 0, gross: 0, tax: 0, social: 0, pension: 0, other: 0, net: 0, ids: new Set<number>() };
    row.ids.add(p.employeeId);
    row.gross += p.gross;
    row.tax += p.tax;
    row.social += p.social;
    row.pension += p.pension;
    row.other += p.other;
    row.net += p.net;
    byDept.set(d.id, row);
  }
  return [...byDept.values()]
    .map(({ ids, ...r }) => ({
      ...r,
      employees: ids.size,
      gross: round2(r.gross),
      tax: round2(r.tax),
      social: round2(r.social),
      pension: round2(r.pension),
      other: round2(r.other),
      net: round2(r.net),
    }))
    .sort((a, b) => a.department.localeCompare(b.department));
}

export default async function reportRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);
  app.addHook("preHandler", app.requireRole("ADMIN", "MANAGER"));

  app.get("/department-cost", async (request) => {
    const { from, to } = reportQuery.parse(request.query);
    return departmentCost(from, to);
  });

  app.get("/department-cost.csv", async (request, reply) => {
    const { from, to } = reportQuery.parse(request.query);
    const rows = await departmentCost(from, to);
    const csv = toCsv(
      ["Department", "Employees", "Gross", "Income tax", "Social", "Pension", "Other", "Net"],
      rows.map((r) => [r.department, r.employees, r.gross.toFixed(2), r.tax.toFixed(2), r.social.toFixed(2), r.pension.toFixed(2), r.other.toFixed(2), r.net.toFixed(2)]),
    );
    return reply
      .header("Content-Type", "text/csv; charset=utf-8")
      .header("Content-Disposition", `attachment; filename="payroll-cost-${from}-${to}.csv"`)
      .send(csv);
  });
}
