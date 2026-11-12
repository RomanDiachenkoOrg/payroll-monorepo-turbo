import { PAY_RUN_TRANSITIONS, payRunCreateSchema, type PayRunDetailDto, type PayRunStatus } from "@payroll/types";
import type { FastifyInstance } from "fastify";
import { prisma } from "../db";
import { audit } from "../lib/audit";
import { conflict, notFound } from "../lib/errors";
import { toPayRunDto, toPayslipDto } from "../lib/mappers";
import { parseId } from "../lib/params";
import { calculatePayRun } from "../services/payroll";

async function loadRun(id: number) {
  const run = await prisma.payRun.findUnique({ where: { id } });
  if (!run) throw notFound("Pay run");
  return run;
}

function assertTransition(from: string, to: PayRunStatus) {
  if (!PAY_RUN_TRANSITIONS[from as PayRunStatus]?.includes(to)) {
    if (from === "PAID") throw conflict("This pay run is paid and locked");
    throw conflict(`Cannot move a pay run from ${from.toLowerCase()} to ${to.toLowerCase()}`);
  }
}

export default async function payRunRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);
  app.addHook("preHandler", app.requireRole("ADMIN", "MANAGER"));

  app.get("/", async () => {
    const runs = await prisma.payRun.findMany({
      orderBy: { periodStart: "desc" },
      include: { _count: { select: { payslips: true } } },
    });
    return runs.map(toPayRunDto);
  });

  app.get("/:id", async (request): Promise<PayRunDetailDto> => {
    const id = parseId(request.params);
    const run = await prisma.payRun.findUnique({
      where: { id },
      include: {
        _count: { select: { payslips: true } },
        payslips: { include: { payRun: true, employee: { include: { department: true } } } },
      },
    });
    if (!run) throw notFound("Pay run");
    const lines = run.payslips
      .map(toPayslipDto)
      .sort((a, b) => a.departmentName.localeCompare(b.departmentName) || a.employeeName.localeCompare(b.employeeName));
    return { ...toPayRunDto(run), lines };
  });

  app.post("/", { preHandler: app.requireRole("ADMIN") }, async (request, reply) => {
    const input = payRunCreateSchema.parse(request.body);
    const overlap = await prisma.payRun.findFirst({
      where: { periodStart: { lte: input.periodEnd }, periodEnd: { gte: input.periodStart } },
    });
    if (overlap) {
      throw conflict(`The period overlaps pay run #${overlap.id} (${overlap.periodStart} to ${overlap.periodEnd})`, {
        periodStart: "Overlaps an existing pay run",
      });
    }
    const run = await prisma.payRun.create({ data: input });
    await audit(request.user, "CREATE", "PayRun", run.id, `${run.periodStart} to ${run.periodEnd}`);
    return reply.status(201).send(toPayRunDto(run));
  });

  app.post("/:id/calculate", { preHandler: app.requireRole("ADMIN") }, async (request) => {
    const run = await loadRun(parseId(request.params));
    assertTransition(run.status, "CALCULATED");
    const t = await calculatePayRun(run);
    await audit(request.user, "CALCULATE", "PayRun", run.id, { employees: t.employees, gross: t.gross, net: t.net });
    return toPayRunDto(await prisma.payRun.findUniqueOrThrow({ where: { id: run.id }, include: { _count: { select: { payslips: true } } } }));
  });

  app.post("/:id/approve", { preHandler: app.requireRole("ADMIN") }, async (request) => {
    const run = await loadRun(parseId(request.params));
    assertTransition(run.status, "APPROVED");
    const updated = await prisma.payRun.update({
      where: { id: run.id },
      data: { status: "APPROVED", approvedAt: new Date() },
      include: { _count: { select: { payslips: true } } },
    });
    await audit(request.user, "APPROVE", "PayRun", run.id);
    return toPayRunDto(updated);
  });

  app.post("/:id/pay", { preHandler: app.requireRole("ADMIN") }, async (request) => {
    const run = await loadRun(parseId(request.params));
    assertTransition(run.status, "PAID");
    const updated = await prisma.payRun.update({
      where: { id: run.id },
      data: { status: "PAID", paidAt: new Date() },
      include: { _count: { select: { payslips: true } } },
    });
    await audit(request.user, "MARK_PAID", "PayRun", run.id);
    return toPayRunDto(updated);
  });

  app.delete("/:id", { preHandler: app.requireRole("ADMIN") }, async (request, reply) => {
    const run = await loadRun(parseId(request.params));
    if (run.status !== "DRAFT" && run.status !== "CALCULATED") throw conflict("Only draft or calculated pay runs can be deleted");
    await prisma.payRun.delete({ where: { id: run.id } });
    await audit(request.user, "DELETE", "PayRun", run.id);
    return reply.status(204).send();
  });
}
