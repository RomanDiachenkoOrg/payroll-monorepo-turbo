import type { Prisma } from "@prisma/client";
import { rejectSchema, timesheetCreateSchema, timesheetUpdateSchema, type TimesheetDto } from "@payroll/types";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { prisma } from "../db";
import { audit } from "../lib/audit";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors";
import { toTimesheetDto } from "../lib/mappers";
import { isMonday, parseId } from "../lib/params";

const include = {
  entries: true,
  employee: { include: { department: true } },
  decidedBy: true,
} as const;

const listQuery = z.object({
  status: z.enum(["DRAFT", "SUBMITTED", "APPROVED", "REJECTED"]).optional(),
  employeeId: z.coerce.number().int().positive().optional(),
  mine: z.coerce.boolean().optional(),
});

function scopeWhere(request: FastifyRequest): Prisma.TimesheetWhereInput {
  const u = request.user;
  if (u.role === "ADMIN") return {};
  if (u.role === "MANAGER") {
    return {
      OR: [{ employee: { departmentId: u.departmentId ?? -1 } }, { employeeId: u.employeeId ?? -1 }],
    };
  }
  return { employeeId: u.employeeId ?? -1 };
}

async function loadAccessible(request: FastifyRequest, id: number) {
  const t = await prisma.timesheet.findFirst({ where: { AND: [{ id }, scopeWhere(request)] }, include });
  if (!t) throw notFound("Timesheet");
  return t;
}

function canEdit(request: FastifyRequest, employeeId: number) {
  return request.user.role === "ADMIN" || request.user.employeeId === employeeId;
}

function canDecide(request: FastifyRequest, departmentId: number, employeeId: number) {
  const u = request.user;
  if (u.role === "ADMIN") return true;
  return u.role === "MANAGER" && u.departmentId === departmentId && u.employeeId !== employeeId;
}

function entryRows(hours: number[]) {
  return hours.map((h, dayIndex) => ({ dayIndex, hours: h }));
}

export default async function timesheetRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get("/", async (request): Promise<TimesheetDto[]> => {
    const q = listQuery.parse(request.query);
    const where: Prisma.TimesheetWhereInput = { AND: [scopeWhere(request)] };
    const and = where.AND as Prisma.TimesheetWhereInput[];
    if (q.status) and.push({ status: q.status });
    if (q.employeeId) and.push({ employeeId: q.employeeId });
    if (q.mine) and.push({ employeeId: request.user.employeeId ?? -1 });
    const rows = await prisma.timesheet.findMany({
      where,
      include,
      orderBy: [{ weekStart: "desc" }, { id: "desc" }],
      take: 300,
    });
    return rows.map(toTimesheetDto);
  });

  app.get("/:id", async (request) => toTimesheetDto(await loadAccessible(request, parseId(request.params))));

  app.post("/", async (request, reply) => {
    const input = timesheetCreateSchema.parse(request.body);
    const employeeId = request.user.role === "ADMIN" && input.employeeId ? input.employeeId : request.user.employeeId;
    if (!employeeId) throw badRequest("Your account is not linked to an employee record");
    if (!isMonday(input.weekStart)) throw badRequest("Week must start on a Monday", { weekStart: "Pick the Monday of the week" });
    const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
    if (!employee || employee.status !== "ACTIVE") throw badRequest("Employee is not active");
    const dup = await prisma.timesheet.findUnique({ where: { employeeId_weekStart: { employeeId, weekStart: input.weekStart } } });
    if (dup) throw conflict("A timesheet for this week already exists", { weekStart: "A timesheet for this week already exists" });
    const t = await prisma.timesheet.create({
      data: { employeeId, weekStart: input.weekStart, notes: input.notes, entries: { create: entryRows(input.hours) } },
      include,
    });
    await audit(request.user, "CREATE", "Timesheet", t.id, `Week of ${t.weekStart}`);
    return reply.status(201).send(toTimesheetDto(t));
  });

  app.put("/:id", async (request) => {
    const id = parseId(request.params);
    const input = timesheetUpdateSchema.parse(request.body);
    const t = await loadAccessible(request, id);
    if (!canEdit(request, t.employeeId)) throw forbidden("You can only edit your own timesheets");
    if (t.status !== "DRAFT" && t.status !== "REJECTED") throw conflict(`A ${t.status.toLowerCase()} timesheet cannot be edited`);
    await prisma.$transaction([
      prisma.timesheetEntry.deleteMany({ where: { timesheetId: id } }),
      prisma.timesheet.update({
        where: { id },
        data: { notes: input.notes, status: "DRAFT", rejectReason: t.status === "REJECTED" ? t.rejectReason : null, entries: { create: entryRows(input.hours) } },
      }),
    ]);
    await audit(request.user, "UPDATE", "Timesheet", id);
    return toTimesheetDto(await loadAccessible(request, id));
  });

  app.post("/:id/submit", async (request) => {
    const id = parseId(request.params);
    const t = await loadAccessible(request, id);
    if (!canEdit(request, t.employeeId)) throw forbidden("You can only submit your own timesheets");
    if (t.status !== "DRAFT" && t.status !== "REJECTED") throw conflict("Only draft or rejected timesheets can be submitted");
    const total = t.entries.reduce((a, e) => a + e.hours, 0);
    if (total <= 0) throw badRequest("Enter at least one hour before submitting");
    await prisma.timesheet.update({ where: { id }, data: { status: "SUBMITTED", submittedAt: new Date() } });
    await audit(request.user, "SUBMIT", "Timesheet", id, `Week of ${t.weekStart}`);
    return toTimesheetDto(await loadAccessible(request, id));
  });

  app.post("/:id/approve", { preHandler: app.requireRole("ADMIN", "MANAGER") }, async (request) => {
    const id = parseId(request.params);
    const t = await loadAccessible(request, id);
    if (!canDecide(request, t.employee.departmentId, t.employeeId)) throw forbidden("You can only approve timesheets of your department");
    if (t.status !== "SUBMITTED") throw conflict("Only submitted timesheets can be approved");
    await prisma.timesheet.update({
      where: { id },
      data: { status: "APPROVED", decidedAt: new Date(), decidedById: request.user.id, rejectReason: null },
    });
    await audit(request.user, "APPROVE", "Timesheet", id, `${t.employee.firstName} ${t.employee.lastName}, week of ${t.weekStart}`);
    return toTimesheetDto(await loadAccessible(request, id));
  });

  app.post("/:id/reject", { preHandler: app.requireRole("ADMIN", "MANAGER") }, async (request) => {
    const id = parseId(request.params);
    const { reason } = rejectSchema.parse(request.body);
    const t = await loadAccessible(request, id);
    if (!canDecide(request, t.employee.departmentId, t.employeeId)) throw forbidden("You can only reject timesheets of your department");
    if (t.status !== "SUBMITTED") throw conflict("Only submitted timesheets can be rejected");
    await prisma.timesheet.update({
      where: { id },
      data: { status: "REJECTED", decidedAt: new Date(), decidedById: request.user.id, rejectReason: reason },
    });
    await audit(request.user, "REJECT", "Timesheet", id, reason);
    return toTimesheetDto(await loadAccessible(request, id));
  });

  app.delete("/:id", async (request, reply) => {
    const id = parseId(request.params);
    const t = await loadAccessible(request, id);
    if (!canEdit(request, t.employeeId)) throw forbidden();
    if (t.status !== "DRAFT") throw conflict("Only draft timesheets can be deleted");
    await prisma.timesheet.delete({ where: { id } });
    await audit(request.user, "DELETE", "Timesheet", id);
    return reply.status(204).send();
  });
}
