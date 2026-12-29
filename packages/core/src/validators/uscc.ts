import type { ValidationResult } from "../types.js";

export const USCC_CHARSET = "0123456789ABCDEFGHJKLMNPQRTUWXY";
const WEIGHTS = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28] as const;
const FORBIDDEN = new Set(["I", "O", "Z", "S", "V"]);

export function usccCheckChar(body17: string): string {
  const body = body17.toUpperCase();
  if (body.length !== 17) {
    throw new Error("usccCheckChar requires 17 characters");
  }
  let sum = 0;
  for (let i = 0; i < 17; i += 1) {
    const ch = body[i];
    if (ch === undefined) {
      throw new Error("missing USCC character");
    }
    const ci = USCC_CHARSET.indexOf(ch);
    if (ci < 0) {
      throw new Error(`Illegal USCC character ${ch}`);
    }
    const weight = WEIGHTS[i];
    if (weight === undefined) {
      throw new Error("missing GB 32100 weight");
    }
    sum += ci * weight;
  }
  const c = 31 - (sum % 31);
  const index = c === 31 ? 0 : c;
  const check = USCC_CHARSET[index];
  if (check === undefined) {
    throw new Error("invalid USCC check index");
  }
  return check;
}

export function validateUscc(value: string): ValidationResult {
  const raw = value.trim().toUpperCase();
  if (raw.length !== 18) {
    return fail(value, `USCC must be 18 characters, got ${raw.length}`);
  }
  for (const ch of raw) {
    if (FORBIDDEN.has(ch) || USCC_CHARSET.indexOf(ch) < 0) {
      return fail(value, `USCC contains forbidden or illegal character ${ch}`);
    }
  }
  if (!/^\d{6}$/.test(raw.slice(2, 8))) {
    return fail(value, "USCC administrative division code (positions 3-8) must be 6 digits");
  }
  const expected = usccCheckChar(raw.slice(0, 17));
  if (raw[17] !== expected) {
    return fail(value, `USCC check character mismatch: expected ${expected}`);
  }
  return {
    domain: "uscc",
    value,
    valid: true,
    reason: "GB 32100-2015 unified social credit code is valid",
  };
}

function fail(value: string, reason: string): ValidationResult {
  return { domain: "uscc", value, valid: false, reason };
}
