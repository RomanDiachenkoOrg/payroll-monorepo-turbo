/**
 * Rounds a monetary amount to 2 decimals using half-up rounding.
 *
 * Uses exponent notation to avoid binary floating point artifacts
 * such as 1.005 * 100 = 100.49999999999999.
 */
export function round2(value: number): number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Cannot round non-finite value: ${value}`);
  }
  const sign = value < 0 ? -1 : 1;
  const abs = Math.abs(value);
  const rounded = Number(Math.round(Number(`${abs}e2`)) + "e-2");
  return sign * rounded;
}

export function sum(values: number[]): number {
  return round2(values.reduce((acc, v) => acc + v, 0));
}

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
});

export function formatUsd(value: number): string {
  return usd.format(value);
}
