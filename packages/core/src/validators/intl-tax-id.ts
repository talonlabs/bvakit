import type { ValidationResult } from "../types.js";
import { luhnChecksumValid } from "./bankcard.js";

export const EIN_PREFIXES = new Set([
  "01",
  "02",
  "03",
  "04",
  "05",
  "06",
  "10",
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "20",
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
  "27",
  "30",
  "31",
  "32",
  "33",
  "34",
  "35",
  "36",
  "37",
  "38",
  "39",
  "40",
  "41",
  "42",
  "43",
  "44",
  "45",
  "46",
  "47",
  "48",
  "50",
  "51",
  "52",
  "53",
  "54",
  "55",
  "56",
  "57",
  "58",
  "59",
  "60",
  "61",
  "62",
  "63",
  "64",
  "65",
  "66",
  "67",
  "68",
  "71",
  "72",
  "73",
  "74",
  "75",
  "76",
  "77",
  "80",
  "81",
  "82",
  "83",
  "84",
  "85",
  "86",
  "87",
  "88",
  "90",
  "91",
  "92",
  "93",
  "94",
  "95",
  "96",
  "97",
  "98",
  "99",
]);

function fail(domain: ValidationResult["domain"], value: string, reason: string): ValidationResult {
  return { domain, value, valid: false, reason };
}

function ok(domain: ValidationResult["domain"], value: string, reason: string): ValidationResult {
  return { domain, value, valid: true, reason };
}

export function validateUsSsn(value: string): ValidationResult {
  const raw = value.trim();
  const digits = raw.replaceAll("-", "");
  if (!/^\d{9}$/.test(digits)) {
    return fail("us_ssn", value, "US SSN must be 9 digits, optionally hyphenated AAA-GG-SSSS");
  }
  if (raw.includes("-") && !/^\d{3}-\d{2}-\d{4}$/.test(raw)) {
    return fail("us_ssn", value, "Hyphenated SSN must use AAA-GG-SSSS grouping");
  }
  const area = digits.slice(0, 3);
  const group = digits.slice(3, 5);
  const serial = digits.slice(5);
  if (area === "000" || area === "666" || area.startsWith("9")) {
    return fail("us_ssn", value, `SSA-invalid area number ${area}`);
  }
  if (group === "00") {
    return fail("us_ssn", value, "SSN group 00 is invalid");
  }
  if (serial === "0000") {
    return fail("us_ssn", value, "SSN serial 0000 is invalid");
  }
  return ok("us_ssn", value, "Synthetic US SSN is outside SSA-invalid ranges");
}

export function validateUsEin(value: string): ValidationResult {
  const raw = value.trim();
  const digits = raw.replaceAll("-", "");
  if (!/^\d{9}$/.test(digits)) {
    return fail("us_ein", value, "US EIN must be 9 digits, optionally hyphenated XX-XXXXXXX");
  }
  if (raw.includes("-") && !/^\d{2}-\d{7}$/.test(raw)) {
    return fail("us_ein", value, "Hyphenated EIN must use XX-XXXXXXX grouping");
  }
  const prefix = digits.slice(0, 2);
  if (!EIN_PREFIXES.has(prefix)) {
    return fail("us_ein", value, `Invalid IRS campus prefix ${prefix}`);
  }
  return ok("us_ein", value, `US EIN with campus prefix ${prefix} is valid`);
}

export function germanVatCheckDigit(eightDigits: string): string {
  let product = 10;
  for (const ch of eightDigits) {
    let sum = (Number(ch) + product) % 10;
    if (sum === 0) {
      sum = 10;
    }
    product = (sum * 2) % 11;
  }
  const check = 11 - product;
  return String(check === 10 ? 0 : check);
}

export function frenchVatKey(siren: string): string {
  const key = (12 + 3 * (Number(siren) % 97)) % 97;
  return String(key).padStart(2, "0");
}

export function dutchVatValid(nineDigits: string): boolean {
  let sum = 0;
  for (let i = 0; i < 8; i += 1) {
    sum += Number(nineDigits[i]) * (9 - i);
  }
  sum -= Number(nineDigits[8]);
  return sum % 11 === 0;
}

export function validateEuVat(value: string): ValidationResult {
  const raw = value.trim().toUpperCase().replaceAll(" ", "");
  const country = raw.slice(0, 2);
  const body = raw.slice(2);
  if (country === "DE") {
    if (!/^\d{9}$/.test(body)) {
      return fail("eu_vat", value, "German VAT must be DE + 9 digits");
    }
    const expected = germanVatCheckDigit(body.slice(0, 8));
    if (body[8] !== expected) {
      return fail("eu_vat", value, `German VAT check digit mismatch: expected ${expected}`);
    }
    return ok("eu_vat", value, "German EU VAT number is valid");
  }
  if (country === "FR") {
    if (!/^[0-9A-Z]{2}\d{9}$/.test(body)) {
      return fail("eu_vat", value, "French VAT must be FR + 2 check chars + 9 digits");
    }
    const expected = frenchVatKey(body.slice(2));
    if (body.slice(0, 2) !== expected) {
      return fail("eu_vat", value, `French VAT key mismatch: expected ${expected}`);
    }
    if (!luhnChecksumValid(body.slice(2))) {
      return fail("eu_vat", value, "French VAT SIREN failed Luhn Mod 10");
    }
    return ok("eu_vat", value, "French EU VAT number is valid");
  }
  if (country === "NL") {
    if (!/^\d{9}B\d{2}$/.test(body)) {
      return fail("eu_vat", value, "Dutch VAT must be NL + 9 digits + B + 2 digits");
    }
    if (!dutchVatValid(body.slice(0, 9))) {
      return fail("eu_vat", value, "Dutch VAT elfproef checksum failed");
    }
    return ok("eu_vat", value, "Dutch EU VAT number is valid");
  }
  if (/^[A-Z]{2}/.test(raw)) {
    return fail("eu_vat", value, `Unsupported or invalid EU VAT country code ${country}`);
  }
  return fail("eu_vat", value, "EU VAT number must start with a country code");
}

export function validateIntlTaxId(value: string): ValidationResult {
  const raw = value.trim();
  if (/^[A-Za-z]{2}/.test(raw)) {
    const result = validateEuVat(raw);
    return { ...result, domain: "intl_tax_id" };
  }
  if (/^\d{2}-\d{7}$/.test(raw)) {
    const result = validateUsEin(raw);
    return { ...result, domain: "intl_tax_id" };
  }
  if (/^\d{3}-\d{2}-\d{4}$/.test(raw) || /^\d{9}$/.test(raw)) {
    const ssn = validateUsSsn(raw);
    if (ssn.valid) {
      return { ...ssn, domain: "intl_tax_id" };
    }
    if (/^\d{9}$/.test(raw)) {
      const ein = validateUsEin(raw);
      if (ein.valid) {
        return { ...ein, domain: "intl_tax_id" };
      }
    }
    return { ...ssn, domain: "intl_tax_id" };
  }
  return fail("intl_tax_id", value, "Value is not a recognized SSN, EIN, or EU VAT number");
}
