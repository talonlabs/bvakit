import { isValidIsoDateTime } from "../dates.js";
import type { ValidationResult } from "../types.js";

const MONEY = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;
const ISO_LIKE = /^\d{4}-\d{2}-\d{2}(?:[T ].*)?$/;

export function validateFinanceTime(value: string): ValidationResult {
  const raw = value.trim();
  if (MONEY.test(raw)) {
    return {
      domain: "finance-time",
      value,
      valid: true,
      reason: "Canonical non-negative money amount with at most 2 decimal places",
    };
  }
  if (ISO_LIKE.test(raw)) {
    if (isValidIsoDateTime(raw)) {
      return {
        domain: "finance-time",
        value,
        valid: true,
        reason: "Calendar date or timestamp is valid",
      };
    }
    return fail(value, "Calendar date or timestamp is invalid");
  }
  if (/^-/.test(raw) || /\.\d{3,}/.test(raw) || /[*/+]/.test(raw)) {
    return fail(value, "Amount is negative, over-precise, or not a canonical money literal");
  }
  return fail(value, "Value is not a valid money amount or calendar timestamp");
}

function fail(value: string, reason: string): ValidationResult {
  return { domain: "finance-time", value, valid: false, reason };
}
