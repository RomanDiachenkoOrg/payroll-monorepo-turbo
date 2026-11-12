import type { Prisma } from "@prisma/client";
import type { AuditLogDto, Paged } from "@payroll/types";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db";
import { pageQuery } from "../lib/params";

const auditQuery = pageQuery.extend({
  entity: z.string().optional(),
  action: z.string().optional(),
  q: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});

export default async function auditRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);
  app.addHook("preHandler", app.requireRole("ADMIN"));

  app.get("/", async (request): Promise<Paged<AuditLogDto>> => {
    const q = auditQuery.parse(request.query);
    const where: Prisma.AuditLogWhereInput = {};
    if (q.entity) where.entity = q.entity;
    if (q.action) where.action = q.action;
    if (q.q) where.OR = [{ userEmail: { contains: q.q } }, { details: { contains: q.q } }];
    if (q.from || q.to) {
      where.createdAt = {
        ...(q.from ? { gte: new Date(`${q.from}T00:00:00Z`) } : {}),
        ...(q.to ? { lte: new Date(`${q.to}T23:59:59Z`) } : {}),
      };
    }
    const [total, rows] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
    ]);
    return {
      items: rows.map((r) => ({
        id: r.id,
        createdAt: r.createdAt.toISOString(),
        userEmail: r.userEmail,
        action: r.action,
        entity: r.entity,
        entityId: r.entityId,
        details: r.details,
      })),
      total,
      page: q.page,
      pageSize: q.pageSize,
      totalPages: Math.ceil(total / q.pageSize),
    };
  });

  app.get("/facets", async () => {
    const [entities, actions] = await Promise.all([
      prisma.auditLog.findMany({ distinct: ["entity"], select: { entity: true }, orderBy: { entity: "asc" } }),
      prisma.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
    ]);
    return { entities: entities.map((e) => e.entity), actions: actions.map((a) => a.action) };
  });
}
