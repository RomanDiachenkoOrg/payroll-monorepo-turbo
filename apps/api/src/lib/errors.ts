import { Prisma } from "@prisma/client";
import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, fieldErrors?: Record<string, string>) => new HttpError(400, message, fieldErrors);
export const forbidden = (message = "You do not have permission to do this") => new HttpError(403, message);
export const notFound = (what = "Resource") => new HttpError(404, `${what} not found`);
export const conflict = (message: string, fieldErrors?: Record<string, string>) => new HttpError(409, message, fieldErrors);

export function zodFieldErrors(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

const ERROR_NAMES: Record<number, string> = {
  400: "BadRequest",
  401: "Unauthorized",
  403: "Forbidden",
  404: "NotFound",
  409: "Conflict",
};

export function errorHandler(error: FastifyError | Error, request: FastifyRequest, reply: FastifyReply) {
  if (error instanceof ZodError) {
    return reply.status(400).send({ error: "ValidationError", message: "Please correct the highlighted fields", fieldErrors: zodFieldErrors(error) });
  }
  if (error instanceof HttpError) {
    return reply
      .status(error.statusCode)
      .send({ error: ERROR_NAMES[error.statusCode] ?? "Error", message: error.message, fieldErrors: error.fieldErrors });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return reply.status(409).send({ error: "Conflict", message: "A record with the same value already exists" });
    if (error.code === "P2025") return reply.status(404).send({ error: "NotFound", message: "Record not found" });
  }
  const statusCode = (error as FastifyError).statusCode ?? 500;
  if (statusCode >= 500) request.log.error(error);
  return reply.status(statusCode).send({
    error: ERROR_NAMES[statusCode] ?? "InternalServerError",
    message: statusCode >= 500 ? "Something went wrong" : error.message,
  });
}
