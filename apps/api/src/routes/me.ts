import { profileUpdateSchema } from "@payroll/types";
import type { FastifyInstance } from "fastify";
import { prisma } from "../db";
import { audit } from "../lib/audit";
import { notFound } from "../lib/errors";
import { toEmployeeDto, toSalaryHistoryDto } from "../lib/mappers";

export default async function meRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get("/profile", async (request) => {
    if (!request.user.employeeId) throw notFound("Employee profile");
    const e = await prisma.employee.findUnique({
      where: { id: request.user.employeeId },
      include: { department: true, deductions: true, salaryHistory: { orderBy: { effectiveDate: "desc" } } },
    });
    if (!e) throw notFound("Employee profile");
    return { ...toEmployeeDto(e), salaryHistory: e.salaryHistory.map(toSalaryHistoryDto) };
  });

  app.put("/profile", async (request) => {
    if (!request.user.employeeId) throw notFound("Employee profile");
    const input = profileUpdateSchema.parse(request.body);
    const e = await prisma.employee.update({
      where: { id: request.user.employeeId },
      data: input,
      include: { department: true, deductions: true },
    });
    await audit(request.user, "UPDATE_PROFILE", "Employee", e.id, { fields: Object.keys(input) });
    return toEmployeeDto(e);
  });
}
