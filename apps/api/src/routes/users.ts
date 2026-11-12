import type { FastifyInstance } from "fastify";
import { prisma } from "../db";

export default async function userRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);
  app.addHook("preHandler", app.requireRole("ADMIN"));

  app.get("/", async () => {
    const users = await prisma.user.findMany({ include: { department: true }, orderBy: { email: "asc" } });
    return users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      active: u.active,
      department: u.department?.name ?? null,
      lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
    }));
  });
}
