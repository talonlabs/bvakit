import { isValidCivilDate, parseYyyymmdd } from "../dates.js";
import type { ValidationResult } from "../types.js";

const WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2] as const;
const CHECK_MAP = ["1", "0", "X", "9", "8", "7", "6", "5", "4", "3", "2"] as const;

const PROVINCE_CODES = new Set([
  "11",
  "12",
  "13",
  "14",
  "15",
  "21",
  "22",
  "23",
  "31",
  "32",
  "33",
  "34",
  "35",
  "36",
  "37",
  "41",
  "42",
  "43",
  "44",
  "45",
  "46",
  "50",
  "51",
  "52",
  "53",
  "54",
  "61",
  "62",
  "63",
  "64",
  "65",
  "71",
  "81",
  "82",
]);

export function idCardCheckDigit(body17: string): string {
  if (!/^\d{17}$/.test(body17)) {
    throw new Error("idCardCheckDigit requires 17 digits");
  }
  let sum = 0;
  for (let i = 0; i < 17; i += 1) {
    const digit = Number(body17[i]);
    const weight = WEIGHTS[i];
    if (weight === undefined) {
      throw new Error("missing GB 11643 weight");
    }
    sum += digit * weight;
  }
  const check = CHECK_MAP[sum % 11];
  if (check === undefined) {
    throw new Error("invalid GB 11643 checksum index");
  }
  return check;
}

export function isValidAreaCode(area: string): boolean {
  if (!/^\d{6}$/.test(area)) {
    return false;
  }
  if (area === "999999" || area.startsWith("00")) {
    return false;
  }
  return PROVINCE_CODES.has(area.slice(0, 2));
}

export function validateIdCard(value: string): ValidationResult {
  const raw = value.trim().toUpperCase();
  if (/^\d{15}$/.test(raw)) {
    return validateLegacy15(raw);
  }
  if (!/^\d{17}[\dX]$/.test(raw)) {
    return fail(value, "ID card must be 15 digits or 18 characters with optional trailing X");
  }
  const area = raw.slice(0, 6);
  const birth = raw.slice(6, 14);
  const seq = raw.slice(14, 17);
  const check = raw.slice(17);
  if (!isValidAreaCode(area)) {
    return fail(value, `Invalid area code ${area}`);
  }
  const date = parseYyyymmdd(birth);
  if (!date) {
    return fail(value, `Invalid birth date ${birth}`);
  }
  if (seq === "000") {
    return fail(value, "Sequence code 000 is reserved");
  }
  const expected = idCardCheckDigit(raw.slice(0, 17));
  if (check !== expected) {
    return fail(value, `Check digit mismatch: expected ${expected}`);
  }
  return ok(value, "GB 11643-1999 18-digit ID card is valid");
}

function validateLegacy15(raw: string): ValidationResult {
  const area = raw.slice(0, 6);
  const yy = Number(raw.slice(6, 8));
  const mm = Number(raw.slice(8, 10));
  const dd = Number(raw.slice(10, 12));
  const seq = raw.slice(12, 15);
  if (!isValidAreaCode(area)) {
    return fail(raw, `Invalid area code ${area}`);
  }
  const year = yy >= 0 && yy <= 99 ? 1900 + yy : Number.NaN;
  if (!isValidCivilDate(year, mm, dd)) {
    return fail(raw, "Invalid legacy birth date");
  }
  if (seq === "000") {
    return fail(raw, "Sequence code 000 is reserved");
  }
  return ok(raw, "Legacy 15-digit ID card is structurally valid");
}

function ok(value: string, reason: string): ValidationResult {
  return { domain: "idcard", value, valid: true, reason };
}

function fail(value: string, reason: string): ValidationResult {
  return { domain: "idcard", value, valid: false, reason };
}
