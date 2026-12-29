import type { ValidationResult } from "../types.js";

export function normalizeBankCard(value: string): string {
  return value.replace(/[\s-]/g, "");
}

export function luhnChecksumValid(digits: string): boolean {
  if (!/^\d+$/.test(digits) || digits.length === 0) {
    return false;
  }
  let sum = 0;
  let doubleIt = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (doubleIt) {
      n *= 2;
      if (n > 9) {
        n -= 9;
      }
    }
    sum += n;
    doubleIt = !doubleIt;
  }
  return sum % 10 === 0;
}

export function luhnCheckDigit(bodyWithoutCheck: string): string {
  if (!/^\d+$/.test(bodyWithoutCheck)) {
    throw new Error("luhnCheckDigit requires digits");
  }
  for (let d = 0; d <= 9; d += 1) {
    if (luhnChecksumValid(`${bodyWithoutCheck}${d}`)) {
      return String(d);
    }
  }
  throw new Error("Unable to compute Luhn check digit");
}

export function validateBankCard(value: string): ValidationResult {
  if (/[A-Za-z]/.test(value)) {
    return fail(value, "Bank card contains an alphabetic character");
  }
  const normalized = normalizeBankCard(value);
  if (!/^\d+$/.test(normalized)) {
    return fail(value, "Bank card must contain digits only");
  }
  if (normalized.length !== 16 && normalized.length !== 19) {
    return fail(value, `Bank card length must be 16 or 19, got ${normalized.length}`);
  }
  if (!luhnChecksumValid(normalized)) {
    return fail(value, "Luhn Mod 10 check failed");
  }
  return {
    domain: "bankcard",
    value,
    valid: true,
    reason: "ISO/IEC 7812 Luhn-valid card number",
  };
}

function fail(value: string, reason: string): ValidationResult {
  return { domain: "bankcard", value, valid: false, reason };
}
