import type { ValidationResult } from "../types.js";

export function normalizeIntlPhone(value: string): string {
  return value.trim().replace(/[\s().-]/g, "");
}

function fail(value: string, reason: string): ValidationResult {
  return { domain: "intl_phone", value, valid: false, reason };
}

export function validateIntlPhone(value: string): ValidationResult {
  if (/[A-Za-z]/.test(value)) {
    return fail(value, "E.164 number contains alphabetic characters");
  }
  const raw = normalizeIntlPhone(value);
  if (!raw.startsWith("+")) {
    return fail(value, "E.164 number must start with +");
  }
  const digits = raw.slice(1);
  if (!/^\d+$/.test(digits)) {
    return fail(value, "E.164 number contains illegal characters");
  }
  if (digits.startsWith("0")) {
    return fail(value, "E.164 country calling code must not start with 0");
  }
  if (digits.length < 7) {
    return fail(value, `E.164 number is shorter than 7 digits after +, got ${digits.length}`);
  }
  if (digits.length > 15) {
    return fail(value, `E.164 number exceeds 15 digits, got ${digits.length}`);
  }
  return {
    domain: "intl_phone",
    value,
    valid: true,
    reason: `E.164 number with ${digits.length} digits is valid`,
  };
}
