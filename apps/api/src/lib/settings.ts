import { DEFAULT_CONFIG, type CalcConfig } from "@payroll/calc";
import type { TaxSettingsDto } from "@payroll/types";
import { prisma } from "../db";

export async function loadTaxSettings(): Promise<TaxSettingsDto> {
  const [brackets, settings] = await Promise.all([
    prisma.taxBracket.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.setting.findMany(),
  ]);
  const map = new Map(settings.map((s) => [s.key, s.value]));
  return {
    brackets: brackets.length
      ? brackets.map((b) => ({ from: b.lower, to: b.upper, rate: b.rate }))
      : DEFAULT_CONFIG.brackets,
    socialRate: Number(map.get("socialRate") ?? DEFAULT_CONFIG.socialRate),
    pensionRate: Number(map.get("pensionRate") ?? DEFAULT_CONFIG.pensionRate),
  };
}

export async function loadCalcConfig(): Promise<CalcConfig> {
  const s = await loadTaxSettings();
  return { ...DEFAULT_CONFIG, brackets: s.brackets, socialRate: s.socialRate, pensionRate: s.pensionRate };
}
