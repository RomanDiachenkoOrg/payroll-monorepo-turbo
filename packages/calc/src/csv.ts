export type CsvValue = string | number | boolean | null | undefined;

export function escapeCsv(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(header: string[], rows: CsvValue[][]): string {
  return [header, ...rows].map((r) => r.map(escapeCsv).join(",")).join("\r\n") + "\r\n";
}
