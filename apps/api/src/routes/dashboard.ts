import { round2 } from "@payroll/calc";
import type { DashboardDto } from "@payroll/types";
import type { FastifyInstance } from "fastify";
import { prisma } from "../db";
import { toPayRunDto } from "../lib/mappers";
import { todayIso } from "../lib/params";

function lastDayOfMonth(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
}

export default async function dashboardRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);
  app.addHook("preHandler", app.requireRole("ADMIN", "MANAGER"));

  app.get("/", async (request): Promise<DashboardDto> => {
    const u = request.user;
    const pendingWhere =
      u.role === "MANAGER" ? { status: "SUBMITTED", employee: { departmentId: u.departmentId ?? -1 } } : { status: "SUBMITTED" };

    const [headcount, activeHeadcount, pendingTimesheets, lastPaid, upcoming, recent] = await Promise.all([
      prisma.employee.count(),
      prisma.employee.count({ where: { status: "ACTIVE" } }),
      prisma.timesheet.count({ where: pendingWhere }),
      prisma.payRun.findFirst({ where: { status: "PAID" }, orderBy: { periodEnd: "desc" } }),
      prisma.payRun.findFirst({ where: { status: { not: "PAID" }, payDate: { gte: todayIso() } }, orderBy: { payDate: "asc" } }),
      prisma.payRun.findMany({ orderBy: { periodStart: "desc" }, take: 5, include: { _count: { select: { payslips: true } } } }),
    ]);

    let costByDepartment: DashboardDto["costByDepartment"] = [];
    if (lastPaid) {
      const slips = await prisma.payslip.findMany({
        where: { payRunId: lastPaid.id },
        include: { employee: { include: { department: true } } },
      });
      const map = new Map<string, number>();
      for (const s of slips) map.set(s.employee.department.name, (map.get(s.employee.department.name) ?? 0) + s.gross);
      costByDepartment = [...map.entries()]
        .map(([department, gross]) => ({ department, gross: round2(gross) }))
        .sort((a, b) => b.gross - a.gross);
    }

    return {
      headcount,
      activeHeadcount,
      lastPayroll: lastPaid
        ? { id: lastPaid.id, period: `${lastPaid.periodStart} to ${lastPaid.periodEnd}`, totalGross: lastPaid.totalGross, totalNet: lastPaid.totalNet }
        : null,
      pendingTimesheets,
      nextPayDate: upcoming?.payDate ?? lastDayOfMonth(todayIso()),
      costByDepartment,
      recentPayRuns: recent.map(toPayRunDto),
    };
  });
}
