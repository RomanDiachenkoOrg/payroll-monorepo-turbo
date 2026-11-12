import { validateBrackets } from "@payroll/calc";
import { taxSettingsSchema } from "@payroll/types";
import type { FastifyInstance } from "fastify";
import { prisma } from "../db";
import { audit } from "../lib/audit";
import { badRequest } from "../lib/errors";
import { loadTaxSettings } from "../lib/settings";

export default async function settingsRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get("/tax", { preHandler: app.requireRole("ADMIN", "MANAGER") }, async () => loadTaxSettings());

  app.put("/tax", { preHandler: app.requireRole("ADMIN") }, async (request) => {
    const input = taxSettingsSchema.parse(request.body);
    const errors = validateBrackets(input.brackets);
    if (errors.length) throw badRequest(errors[0], { brackets: errors.join("; ") });
    const sorted = [...input.brackets].sort((a, b) => a.from - b.from);
    await prisma.$transaction([
      prisma.taxBracket.deleteMany(),
      ...sorted.map((b, i) => prisma.taxBracket.create({ data: { sortOrder: i, lower: b.from, upper: b.to, rate: b.rate } })),
      prisma.setting.upsert({ where: { key: "socialRate" }, create: { key: "socialRate", value: String(input.socialRate) }, update: { value: String(input.socialRate) } }),
      prisma.setting.upsert({ where: { key: "pensionRate" }, create: { key: "pensionRate", value: String(input.pensionRate) }, update: { value: String(input.pensionRate) } }),
    ]);
    await audit(request.user, "UPDATE", "TaxSettings", null, input);
    return loadTaxSettings();
  });
}
