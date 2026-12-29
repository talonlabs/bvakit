import { parseYyyymmdd } from "../dates.js";
import type { ValidationResult } from "../types.js";
import { idCardCheckDigit } from "./idcard.js";

const RESIDENCE_PREFIXES = new Set(["810000", "820000", "830000"]);

function fail(value: string, reason: string): ValidationResult {
  return { domain: "cn_travel_id", value, valid: false, reason };
}

function ok(value: string, reason: string): ValidationResult {
  return { domain: "cn_travel_id", value, valid: true, reason };
}

export function validateCnTravelId(value: string): ValidationResult {
  const raw = value.trim().toUpperCase();

  if (/^[HM]\d{8}$/.test(raw)) {
    return ok(value, `${raw[0] === "H" ? "HK" : "Macao"} Home Return Permit is valid`);
  }
  if (/^[HM]\d{10}$/.test(raw)) {
    return ok(
      value,
      `${raw[0] === "H" ? "HK" : "Macao"} Home Return Permit with issue count is valid`,
    );
  }
  if (/^\d{8}$/.test(raw)) {
    return ok(value, "Taiwan Compatriot Permit number is valid");
  }
  if (/^[EG]\d{8}$/.test(raw)) {
    return ok(
      value,
      raw.startsWith("E") ? "Chinese e-passport is valid" : "Legacy G passport is valid",
    );
  }
  if (/^E[A-HJ-NP-Z]\d{7}$/.test(raw)) {
    return ok(value, "Newer Chinese e-passport is valid");
  }
  if (/^\d{17}[\dX]$/.test(raw)) {
    const area = raw.slice(0, 6);
    if (!RESIDENCE_PREFIXES.has(area)) {
      return fail(value, `Residence permit area ${area} must be 810000, 820000, or 830000`);
    }
    const birth = raw.slice(6, 14);
    if (!parseYyyymmdd(birth)) {
      return fail(value, `Invalid residence permit birth date ${birth}`);
    }
    const expected = idCardCheckDigit(raw.slice(0, 17));
    if (raw[17] !== expected) {
      return fail(value, `GB 11643-1999 check digit mismatch: expected ${expected}`);
    }
    return ok(value, "HK/Macao/Taiwan Mainland Residence Permit is valid");
  }

  if (/^[A-Z]\d+$/.test(raw) && !/^[HMEG]/.test(raw)) {
    return fail(value, `Unsupported travel document prefix ${raw[0]}`);
  }
  if (/^E[A-Z]\d+$/.test(raw)) {
    return fail(value, "Newer e-passport must be E + letter excluding I/O + 7 digits");
  }
  if (/^[EG]\d+$/.test(raw)) {
    return fail(value, `Passport length must be 1 letter + 8 digits, got ${raw.length}`);
  }
  if (/^[HM]\d+$/.test(raw)) {
    return fail(value, `Home Return Permit must be H/M + 8 or 10 digits, got ${raw.length}`);
  }
  return fail(value, "Value is not a recognized HK/Macao/Taiwan permit or Chinese passport");
}
