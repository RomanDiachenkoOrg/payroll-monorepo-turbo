import { loginSchema, type LoginResponse } from "@payroll/types";
import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";
import { prisma } from "../db";
import { audit } from "../lib/audit";
import { HttpError } from "../lib/errors";
import { toUserDto } from "../lib/mappers";

export default async function authRoutes(app: FastifyInstance) {
  app.post("/login", async (request): Promise<LoginResponse> => {
    const { email, password } = loginSchema.parse(request.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    const ok = user && user.active && (await bcrypt.compare(password, user.passwordHash));
    if (!user || !ok) {
      throw new HttpError(401, "Invalid email or password");
    }
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const dto = toUserDto(user);
    const token = app.jwt.sign({
      id: dto.id,
      email: dto.email,
      name: dto.name,
      role: dto.role,
      employeeId: dto.employeeId,
      departmentId: dto.departmentId,
    });
    await audit(dto, "LOGIN", "User", dto.id);
    return { token, user: dto };
  });

  app.get("/me", { preHandler: [app.authenticate] }, async (request) => {
    const user = await prisma.user.findUnique({ where: { id: request.user.id } });
    if (!user || !user.active) throw new HttpError(401, "Your session has expired. Please sign in again.");
    return toUserDto(user);
  });

  app.post("/logout", { preHandler: [app.authenticate] }, async (request) => {
    await audit(request.user, "LOGOUT", "User", request.user.id);
    return { ok: true };
  });
}
