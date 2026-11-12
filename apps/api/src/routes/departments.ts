import { departmentSchema, type DepartmentDto } from "@payroll/types";
import type { FastifyInstance } from "fastify";
import { prisma } from "../db";
import { audit } from "../lib/audit";
import { conflict, notFound } from "../lib/errors";
import { parseId } from "../lib/params";

async function listDepartments(): Promise<DepartmentDto[]> {
  const [departments, counts] = await Promise.all([
    prisma.department.findMany({ orderBy: { name: "asc" } }),
    prisma.employee.groupBy({ by: ["departmentId", "status"], _count: { _all: true } }),
  ]);
  return departments.map((d) => {
    const rows = counts.filter((c) => c.departmentId === d.id);
    return {
      id: d.id,
      name: d.name,
      code: d.code,
      managerName: d.managerName,
      activeEmployees: rows.filter((r) => r.status === "ACTIVE").reduce((a, r) => a + r._count._all, 0),
      totalEmployees: rows.reduce((a, r) => a + r._count._all, 0),
    };
  });
}

async function ensureUnique(name: string, code: string, exceptId?: number) {
  const clash = await prisma.department.findFirst({
    where: { OR: [{ name }, { code }], NOT: exceptId ? { id: exceptId } : undefined },
  });
  if (clash) {
    const fieldErrors: Record<string, string> = {};
    if (clash.name === name) fieldErrors.name = "A department with this name already exists";
    if (clash.code === code) fieldErrors.code = "This code is already used";
    throw conflict("Department already exists", fieldErrors);
  }
}

export default async function departmentRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get("/", async () => listDepartments());

  app.post("/", { preHandler: app.requireRole("ADMIN") }, async (request, reply) => {
    const input = departmentSchema.parse(request.body);
    await ensureUnique(input.name, input.code);
    const d = await prisma.department.create({ data: input });
    await audit(request.user, "CREATE", "Department", d.id, d.name);
    return reply.status(201).send(d);
  });

  app.put("/:id", { preHandler: app.requireRole("ADMIN") }, async (request) => {
    const id = parseId(request.params);
    const input = departmentSchema.parse(request.body);
    const existing = await prisma.department.findUnique({ where: { id } });
    if (!existing) throw notFound("Department");
    await ensureUnique(input.name, input.code, id);
    const d = await prisma.department.update({ where: { id }, data: input });
    await audit(request.user, "UPDATE", "Department", id, d.name);
    return d;
  });

  app.delete("/:id", { preHandler: app.requireRole("ADMIN") }, async (request, reply) => {
    const id = parseId(request.params);
    const d = await prisma.department.findUnique({ where: { id } });
    if (!d) throw notFound("Department");
    const active = await prisma.employee.count({ where: { departmentId: id, status: "ACTIVE" } });
    if (active > 0) {
      throw conflict(`Cannot delete ${d.name}: it still has ${active} active employee${active === 1 ? "" : "s"}.`);
    }
    const inactive = await prisma.employee.count({ where: { departmentId: id } });
    if (inactive > 0) {
      throw conflict(`Cannot delete ${d.name}: move its ${inactive} former employee record(s) to another department first.`);
    }
    await prisma.user.updateMany({ where: { departmentId: id }, data: { departmentId: null } });
    await prisma.department.delete({ where: { id } });
    await audit(request.user, "DELETE", "Department", id, d.name);
    return reply.status(204).send();
  });
}
