import type { ValidationResult } from "../types.js";

const PREFIX_CARRIER: Record<string, string> = {
  "134": "CMCC",
  "135": "CMCC",
  "136": "CMCC",
  "137": "CMCC",
  "138": "CMCC",
  "139": "CMCC",
  "147": "CMCC",
  "150": "CMCC",
  "151": "CMCC",
  "152": "CMCC",
  "157": "CMCC",
  "158": "CMCC",
  "159": "CMCC",
  "172": "CMCC",
  "178": "CMCC",
  "182": "CMCC",
  "183": "CMCC",
  "184": "CMCC",
  "187": "CMCC",
  "188": "CMCC",
  "195": "CMCC",
  "197": "CMCC",
  "198": "CMCC",
  "130": "CUCC",
  "131": "CUCC",
  "132": "CUCC",
  "145": "CUCC",
  "155": "CUCC",
  "156": "CUCC",
  "166": "CUCC",
  "175": "CUCC",
  "176": "CUCC",
  "185": "CUCC",
  "186": "CUCC",
  "196": "CUCC",
  "133": "CTCC",
  "149": "CTCC",
  "153": "CTCC",
  "173": "CTCC",
  "177": "CTCC",
  "180": "CTCC",
  "181": "CTCC",
  "189": "CTCC",
  "190": "CTCC",
  "191": "CTCC",
  "193": "CTCC",
  "199": "CTCC",
  "192": "CBN",
  "165": "MVNO",
  "170": "MVNO",
  "171": "MVNO",
};

export function normalizePhone(value: string): string {
  let text = value.trim();
  if (text.startsWith("+86")) {
    text = text.slice(3);
  } else if (text.startsWith("0086")) {
    text = text.slice(4);
  } else if (text.startsWith("86") && text.replace(/[\s-]/g, "").length > 11) {
    text = text.slice(2);
  }
  return text.replace(/[\s-]/g, "");
}

export function carrierForPrefix(prefix: string): string | undefined {
  return PREFIX_CARRIER[prefix];
}

export function validatePhone(value: string): ValidationResult {
  if (/[A-Za-z]/.test(value)) {
    return fail(value, "Phone number contains a non-digit character");
  }
  const normalized = normalizePhone(value);
  if (!/^\d+$/.test(normalized)) {
    return fail(value, "Phone number contains a non-digit character");
  }
  if (normalized.length !== 11) {
    return fail(
      value,
      `Phone number must be 11 digits after normalization, got ${normalized.length}`,
    );
  }
  if (!normalized.startsWith("1")) {
    return fail(value, "Mainland mobile numbers must start with 1");
  }
  const prefix = normalized.slice(0, 3);
  if (!PREFIX_CARRIER[prefix]) {
    return fail(value, `Unknown or unsupported mobile prefix ${prefix}`);
  }
  return {
    domain: "phone",
    value,
    valid: true,
    reason: `Valid mainland mobile (${PREFIX_CARRIER[prefix]})`,
  };
}

function fail(value: string, reason: string): ValidationResult {
  return { domain: "phone", value, valid: false, reason };
}
