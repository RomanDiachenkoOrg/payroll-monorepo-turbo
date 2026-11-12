import { toCsv } from "@payroll/calc";
import type { PayslipDto } from "@payroll/types";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { prisma } from "../db";
import { forbidden, notFound } from "../lib/errors";
import { toPayslipDto } from "../lib/mappers";
import { parseId } from "../lib/params";

const include = { payRun: true, employee: { include: { department: true } } } as const;
const RELEASED = ["APPROVED", "PAID"];

async function loadPayslip(request: FastifyRequest): Promise<PayslipDto> {
  const id = parseId(request.params);
  const p = await prisma.payslip.findUnique({ where: { id }, include });
  if (!p) throw notFound("Payslip");
  const u = request.user;
  const own = u.employeeId === p.employeeId;
  if (u.role === "EMPLOYEE" || (u.role === "MANAGER" && own)) {
    if (!own || !RELEASED.includes(p.payRun.status)) throw notFound("Payslip");
  } else if (u.role === "MANAGER" && p.employee.departmentId !== u.departmentId) {
    throw forbidden("You can only view payslips of your department");
  }
  return toPayslipDto(p);
}

export function payslipCsv(p: PayslipDto): string {
  const rows: (string | number)[][] = [
    ["Employee", p.employeeName],
    ["Department", p.departmentName],
    ["Period", `${p.periodStart} to ${p.periodEnd}`],
    ["Pay date", p.payDate],
  ];
  if (p.payType === "HOURLY") {
    rows.push(["Regular hours", p.regularHours], ["Overtime hours", p.overtimeHours]);
  }
  rows.push(
    ["Gross pay", p.gross.toFixed(2)],
    ["Income tax", p.tax.toFixed(2)],
    ["Social contribution", p.social.toFixed(2)],
    ["Other deductions", p.other.toFixed(2)],
    ["Net pay", p.net.toFixed(2)],
  );
  return toCsv(["Item", "Value"], rows);
}

export default async function payslipRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get("/mine", async (request): Promise<PayslipDto[]> => {
    if (!request.user.employeeId) return [];
    const rows = await prisma.payslip.findMany({
      where: { employeeId: request.user.employeeId, payRun: { status: { in: RELEASED } } },
      include,
      orderBy: { payRun: { periodStart: "desc" } },
    });
    return rows.map(toPayslipDto);
  });

  app.get("/:id", async (request) => loadPayslip(request));

  app.get("/:id/csv", async (request, reply) => {
    const p = await loadPayslip(request);
    const filename = `payslip-${p.periodStart.slice(0, 7)}-${p.employeeName.toLowerCase().replace(/\s+/g, "-")}.csv`;
    return reply
      .header("Content-Type", "text/csv; charset=utf-8")
      .header("Content-Disposition", `attachment; filename="${filename}"`)
      .send(payslipCsv(p));
  });
}
