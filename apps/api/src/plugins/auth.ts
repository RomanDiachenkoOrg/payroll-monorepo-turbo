import jwt from "@fastify/jwt";
import type { Role } from "@payroll/types";
import type { FastifyReply, FastifyRequest, preHandlerAsyncHookHandler } from "fastify";
import fp from "fastify-plugin";
import { HttpError } from "../lib/errors";

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: Role;
  employeeId: number | null;
  departmentId: number | null;
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: AuthUser;
    user: AuthUser;
  }
}

declare module "fastify" {
  interface FastifyInstance {
    authenticate: preHandlerAsyncHookHandler;
    requireRole: (...roles: Role[]) => preHandlerAsyncHookHandler;
  }
}

export default fp(async (app) => {
  await app.register(jwt, {
    secret: process.env.JWT_SECRET ?? "local-development-secret",
    sign: { expiresIn: process.env.JWT_EXPIRES_IN ?? "8h" },
  });

  app.decorate("authenticate", async (request: FastifyRequest, _reply: FastifyReply) => {
    try {
      await request.jwtVerify();
    } catch {
      throw new HttpError(401, "Your session has expired. Please sign in again.");
    }
  });

  app.decorate("requireRole", (...roles: Role[]) => {
    return async (request: FastifyRequest, _reply: FastifyReply) => {
      if (!request.user || !roles.includes(request.user.role)) {
        throw new HttpError(403, "You do not have permission to do this");
      }
    };
  });
});
