import { describe, expect, it } from "vitest";
import { monthPeriod, parseIsoDate, toIsoDate, weekStart } from "../src/period";
import { toCsv } from "../src/csv";

describe("period helpers", () => {
  it("builds month periods", () => {
    expect(monthPeriod(2024, 2)).toEqual({ start: "2024-02-01", end: "2024-02-29" });
  });

  it("finds the monday of a week", () => {
    expect(toIsoDate(weekStart(parseIsoDate("2025-06-15")))).toBe("2025-06-09");
  });

  it("rejects invalid dates", () => {
    expect(() => parseIsoDate("2025-02-30")).toThrow();
  });
});

describe("toCsv", () => {
  it("escapes quotes and commas", () => {
    expect(toCsv(["a", "b"], [["x,y", 'say "hi"']])).toBe('a,b\r\n"x,y","say ""hi"""\r\n');
  });
});
