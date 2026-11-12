import { describe, expect, it } from "vitest";
import { formatUsd, round2, sum } from "../src/money";

describe("round2", () => {
  it("rounds half up", () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(2.675)).toBe(2.68);
    expect(round2(10.124)).toBe(10.12);
  });

  it("keeps integers", () => {
    expect(round2(100)).toBe(100);
  });

  it("handles negative values symmetrically", () => {
    expect(round2(-1.005)).toBe(-1.01);
  });

  it("rejects non-finite input", () => {
    expect(() => round2(Number.NaN)).toThrow(RangeError);
  });
});

describe("sum / formatUsd", () => {
  it("sums with rounding", () => {
    expect(sum([0.1, 0.2])).toBe(0.3);
  });

  it("formats as USD", () => {
    expect(formatUsd(1234.5)).toBe("$1,234.50");
  });
});
