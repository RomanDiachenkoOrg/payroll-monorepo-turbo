import { describe, expect, it } from "vitest";
import { incomeTax } from "../src/tax";
import { validateBrackets, DEFAULT_BRACKETS } from "../src/config";

describe("incomeTax", () => {
  it("is zero up to 1000", () => {
    expect(incomeTax(0)).toBe(0);
    expect(incomeTax(800)).toBe(0);
    expect(incomeTax(1000)).toBe(0);
  });

  it("applies 15% between 1000 and 4000", () => {
    expect(incomeTax(2000)).toBe(150);
    expect(incomeTax(4000)).toBe(450);
  });

  it("applies 25% above 4000", () => {
    expect(incomeTax(5000)).toBe(700);
    expect(incomeTax(7500)).toBe(1325);
  });
});

describe("validateBrackets", () => {
  it("accepts the default brackets", () => {
    expect(validateBrackets(DEFAULT_BRACKETS)).toEqual([]);
  });

  it("detects gaps", () => {
    const errors = validateBrackets([
      { from: 0, to: 1000, rate: 0 },
      { from: 1500, to: null, rate: 0.2 },
    ]);
    expect(errors.length).toBeGreaterThan(0);
  });
});
