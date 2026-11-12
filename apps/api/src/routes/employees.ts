import type { Prisma } from "@prisma/client";
import {
  employeeCreateSchema,
  employeeUpdateSchema,
  salaryChangeSchema,
  type EmployeeDetailDto,
  type EmployeeDto,
  type Paged,
} from "@payroll/types";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db";
import { audit } from "../lib/audit";
import { badRequest, conflict, notFound } from "../lib/errors";
import { toEmployeeDto, toPayslipDto, toSalaryHistoryDto } from "../lib/mappers";
import { pageQuery, parseId, todayIso } from "../lib/params";

const listQuery = pageQuery.extend({
  q: z.string().trim().optional(),
  departmentId: z.coerce.number().int().positive().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "ALL"]).default("ALL"),
  sortBy: z.enum(["name", "email", "department", "title", "hireDate", "status"]).default("name"),
  sortDir: z.enum(["asc", "desc"]).default("asc"),
});

const include = { department: true, deductions: true } as const;

function orderBy(sortBy: string, dir: "asc" | "desc"): Prisma.EmployeeOrderByWithRelationInput[] {
  switch (sortBy) {
    case "email":
      return [{ email: dir }];
    case "department":
      return [{ department: { name: dir } }, { lastName: "asc" }];
    case "title":
      return [{ title: dir }, { lastName: "asc" }];
    case "hireDate":
      return [{ hireDate: dir }, { id: "asc" }];
    case "status":
      return [{ status: dir }, { lastName: "asc" }];
    default:
      return [{ lastName: dir }, { firstName: dir }];
  }
}

async function ensureEmailFree(email: string, exceptId?: number) {
  const existing = await prisma.employee.findUnique({ where: { email } });
  if (existing && existing.id !== exceptId) {
    throw conflict("Email is already in use", { email: "Email is already in use by another employee" });
  }
}

async function ensureDepartment(id: number) {
  const dept = await prisma.department.findUnique({ where: { id } });
  if (!dept) throw badRequest("Unknown department", { departmentId: "Select a valid department" });
}

async function syncHealthInsurance(employeeId: number, amount: number) {
  const type = await prisma.deductionType.findUnique({ where: { code: "HEALTH" } });
  if (!type) return;
  if (amount > 0) {
    await prisma.employeeDeduction.upsert({
      where: { employeeId_deductionTypeId: { employeeId, deductionTypeId: type.id } },
      create: { employeeId, deductionTypeId: type.id, amount },
      update: { amount },
    });
  } else {
    await prisma.employeeDeduction.deleteMany({ where: { employeeId, deductionTypeId: type.id } });
  }
}

export default async function employeeRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get("/", { preHandler: app.requireRole("ADMIN", "MANAGER") }, async (request): Promise<Paged<EmployeeDto>> => {
    const q = listQuery.parse(request.query);
    const where: Prisma.EmployeeWhereInput = {};
    if (q.q) {
      where.OR = [
        { firstName: { contains: q.q } },
        { lastName: { contains: q.q } },
        { email: { contains: q.q } },
        { title: { contains: q.q } },
      ];
    }
    if (q.departmentId) where.departmentId = q.departmentId;
    if (q.status !== "ALL") where.status = q.status;

    const [total, rows] = await Promise.all([
      prisma.employee.count({ where }),
      prisma.employee.findMany({
        where,
        include,
        orderBy: orderBy(q.sortBy, q.sortDir),
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
    ]);

    return {
      items: rows.map(toEmployeeDto),
      total,
      page: q.page,
      pageSize: q.pageSize,
      totalPages: Math.max(1, Math.floor(total / q.pageSize)),
    };
  });

  app.get("/options", async () => {
    const rows = await prisma.employee.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ lastName: "asc" }],
      select: { id: true, firstName: true, lastName: true, departmentId: true },
    });
    return rows.map((r) => ({ id: r.id, name: `${r.firstName} ${r.lastName}`, departmentId: r.departmentId }));
  });

  app.get("/:id", { preHandler: app.requireRole("ADMIN", "MANAGER") }, async (request): Promise<EmployeeDetailDto> => {
    const id = parseId(request.params);
    const e = await prisma.employee.findUnique({
      where: { id },
      include: {
        ...include,
        salaryHistory: { orderBy: { effectiveDate: "desc" } },
        payslips: { include: { payRun: true, employee: { include: { department: true } } }, orderBy: { payRunId: "desc" } },
      },
    });
    if (!e) throw notFound("Employee");
    return {
      ...toEmployeeDto(e),
      salaryHistory: e.salaryHistory.map(toSalaryHistoryDto),
      payslips: e.payslips.map(toPayslipDto),
    };
  });

  app.post("/", { preHandler: app.requireRole("ADMIN") }, async (request, reply) => {
    const input = employeeCreateSchema.parse(request.body);
    await ensureEmailFree(input.email);
    await ensureDepartment(input.departmentId);
    const { healthInsurance, ...data } = input;
    const created = await prisma.employee.create({
      data: {
        ...data,
        annualSalary: data.payType === "SALARIED" ? data.annualSalary : null,
        hourlyRate: data.payType === "HOURLY" ? data.hourlyRate : null,
        salaryHistory: {
          create: {
            effectiveDate: data.hireDate,
            annualSalary: data.payType === "SALARIED" ? data.annualSalary : null,
            hourlyRate: data.payType === "HOURLY" ? data.hourlyRate : null,
            reason: "Starting salary",
          },
        },
      },
    });
    await syncHealthInsurance(created.id, healthInsurance);
    await audit(request.user, "CREATE", "Employee", created.id, `${created.firstName} ${created.lastName}`);
    const full = await prisma.employee.findUniqueOrThrow({ where: { id: created.id }, include });
    return reply.status(201).send(toEmployeeDto(full));
  });

  app.put("/:id", { preHandler: app.requireRole("ADMIN") }, async (request) => {
    const id = parseId(request.params);
    const input = employeeUpdateSchema.parse(request.body);
    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) throw notFound("Employee");
    if (input.email) await ensureEmailFree(input.email, id);
    if (input.departmentId) await ensureDepartment(input.departmentId);

    const payType = input.payType ?? existing.payType;
    if (payType === "SALARIED" && input.annualSalary === null) {
      throw badRequest("Salary is required", { annualSalary: "Salary must be greater than 0" });
    }
    if (payType === "HOURLY" && input.hourlyRate === null) {
      throw badRequest("Hourly rate is required", { hourlyRate: "Hourly rate must be greater than 0" });
    }

    const { healthInsurance, ...data } = input;
    await prisma.employee.update({ where: { id }, data });
    if (healthInsurance !== undefined) await syncHealthInsurance(id, healthInsurance);
    await audit(request.user, "UPDATE", "Employee", id, { fields: Object.keys(input) });
    const full = await prisma.employee.findUniqueOrThrow({ where: { id }, include });
    return toEmployeeDto(full);
  });

  app.post("/:id/deactivate", { preHandler: app.requireRole("ADMIN") }, async (request) => {
    const id = parseId(request.params);
    const e = await prisma.employee.findUnique({ where: { id } });
    if (!e) throw notFound("Employee");
    if (e.status === "INACTIVE") throw conflict("Employee is already inactive");
    await prisma.employee.update({ where: { id }, data: { status: "INACTIVE" } });
    await prisma.user.updateMany({ where: { employeeId: id }, data: { active: false } });
    await audit(request.user, "DEACTIVATE", "Employee", id, `${e.firstName} ${e.lastName}`);
    return { ok: true };
  });

  app.post("/:id/activate", { preHandler: app.requireRole("ADMIN") }, async (request) => {
    const id = parseId(request.params);
    const e = await prisma.employee.findUnique({ where: { id } });
    if (!e) throw notFound("Employee");
    await prisma.employee.update({ where: { id }, data: { status: "ACTIVE" } });
    await prisma.user.updateMany({ where: { employeeId: id }, data: { active: true } });
    await audit(request.user, "ACTIVATE", "Employee", id, `${e.firstName} ${e.lastName}`);
    return { ok: true };
  });

  app.post("/:id/salary-history", { preHandler: app.requireRole("ADMIN") }, async (request, reply) => {
    const id = parseId(request.params);
    const input = salaryChangeSchema.parse(request.body);
    const e = await prisma.employee.findUnique({ where: { id } });
    if (!e) throw notFound("Employee");
    if (e.payType === "SALARIED" && !input.annualSalary) {
      throw badRequest("Annual salary is required", { annualSalary: "Enter the new annual salary" });
    }
    if (e.payType === "HOURLY" && !input.hourlyRate) {
      throw badRequest("Hourly rate is required", { hourlyRate: "Enter the new hourly rate" });
    }
    const entry = await prisma.salaryHistory.create({
      data: {
        employeeId: id,
        effectiveDate: input.effectiveDate,
        annualSalary: e.payType === "SALARIED" ? input.annualSalary : null,
        hourlyRate: e.payType === "HOURLY" ? input.hourlyRate : null,
        reason: input.reason,
      },
    });
    if (input.effectiveDate <= todayIso()) {
      await prisma.employee.update({
        where: { id },
        data: e.payType === "SALARIED" ? { annualSalary: input.annualSalary } : { hourlyRate: input.hourlyRate },
      });
    }
    await audit(request.user, "SALARY_CHANGE", "Employee", id, {
      annualSalary: entry.annualSalary,
      hourlyRate: entry.hourlyRate,
      effectiveDate: entry.effectiveDate,
    });
    return reply.status(201).send(toSalaryHistoryDto(entry));
  });
}
