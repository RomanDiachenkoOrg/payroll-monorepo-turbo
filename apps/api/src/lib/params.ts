import { z } from "zod";
import { badRequest } from "./errors";

export const idParam = z.object({ id: z.coerce.number().int().positive() });

export function parseId(params: unknown): number {
  const r = idParam.safeParse(params);
  if (!r.success) throw badRequest("Invalid id");
  return r.data.id;
}

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isMonday(iso: string): boolean {
  return new Date(`${iso}T00:00:00Z`).getUTCDay() === 1;
}
