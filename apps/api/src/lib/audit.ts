import { prisma } from "../db";
import type { AuthUser } from "../plugins/auth";

export async function audit(
  user: Pick<AuthUser, "id" | "email"> | null,
  action: string,
  entity: string,
  entityId?: string | number | null,
  details?: string | Record<string, unknown> | null,
) {
  await prisma.auditLog.create({
    data: {
      userId: user?.id ?? null,
      userEmail: user?.email ?? "system",
      action,
      entity,
      entityId: entityId === undefined || entityId === null ? null : String(entityId),
      details: details === undefined || details === null ? null : typeof details === "string" ? details : JSON.stringify(details),
    },
  });
}
