import type { ValidationResult } from "../types.js";
import { luhnChecksumValid } from "./bankcard.js";

export const IBAN_LENGTHS: Record<string, number> = {
  DE: 22,
  GB: 22,
  FR: 27,
  NL: 18,
};

function fail(domain: ValidationResult["domain"], value: string, reason: string): ValidationResult {
  return { domain, value, valid: false, reason };
}

function ok(domain: ValidationResult["domain"], value: string, reason: string): ValidationResult {
  return { domain, value, valid: true, reason };
}

export function normalizeIban(value: string): string {
  return value.replaceAll(" ", "").toUpperCase();
}

function ibanToNumeric(rearranged: string): string {
  let out = "";
  for (const ch of rearranged) {
    if (ch >= "A" && ch <= "Z") {
      out += String(ch.charCodeAt(0) - 55);
    } else {
      out += ch;
    }
  }
  return out;
}

export function ibanMod97(iban: string): number {
  const normalized = normalizeIban(iban);
  const rearranged = `${normalized.slice(4)}${normalized.slice(0, 4)}`;
  const numeric = ibanToNumeric(rearranged);
  let remainder = 0;
  for (const ch of numeric) {
    remainder = (remainder * 10 + Number(ch)) % 97;
  }
  return remainder;
}

export function ibanCheckDigits(country: string, bban: string): string {
  const probe = `${country}00${bban}`;
  const remainder = ibanMod97(probe);
  const check = 98 - remainder;
  return String(check).padStart(2, "0");
}

export function composeIban(country: string, bban: string): string {
  return `${country}${ibanCheckDigits(country, bban)}${bban}`;
}

export function corruptIbanCheckDigits(iban: string): string {
  const normalized = normalizeIban(iban);
  const current = Number(normalized.slice(2, 4));
  const next = current >= 98 ? 2 : current + 1;
  return `${normalized.slice(0, 2)}${String(next).padStart(2, "0")}${normalized.slice(4)}`;
}

export function validateIban(value: string): ValidationResult {
  const raw = normalizeIban(value);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(raw)) {
    return fail("iban", value, "IBAN must start with a country code and two check digits");
  }
  const country = raw.slice(0, 2);
  const expectedLen = IBAN_LENGTHS[country];
  if (expectedLen !== undefined && raw.length !== expectedLen) {
    return fail(
      "iban",
      value,
      `IBAN length for ${country} must be ${expectedLen}, got ${raw.length}`,
    );
  }
  if (raw.length < 15 || raw.length > 34) {
    return fail("iban", value, `IBAN length ${raw.length} is outside ISO 13616 bounds`);
  }
  const checkDigits = Number(raw.slice(2, 4));
  if (!Number.isInteger(checkDigits) || checkDigits < 2 || checkDigits > 98) {
    return fail("iban", value, `IBAN check digits must be in 02..98, got ${raw.slice(2, 4)}`);
  }
  if (ibanMod97(raw) !== 1) {
    return fail("iban", value, "IBAN ISO 13616 Mod-97 check failed");
  }
  return ok("iban", value, `ISO 13616 IBAN (${country}) is valid`);
}

export function validateSwift(value: string): ValidationResult {
  const raw = value.trim();
  if (raw !== raw.toUpperCase()) {
    return fail("swift", value, "SWIFT/BIC must be uppercase");
  }
  if (raw.length !== 8 && raw.length !== 11) {
    return fail("swift", value, `SWIFT/BIC length must be 8 or 11, got ${raw.length}`);
  }
  if (!/^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(raw)) {
    return fail("swift", value, "SWIFT/BIC bank code must be 4 letters and country 2 letters");
  }
  return ok("swift", value, `ISO 9362 SWIFT/BIC (${raw.length}-char) is valid`);
}

export function cardBrand(digits: string): { brand: string; cvvLength: number } | undefined {
  if (/^4\d+$/.test(digits) && (digits.length === 16 || digits.length === 19)) {
    return { brand: "visa", cvvLength: 3 };
  }
  if (/^3[47]\d+$/.test(digits) && digits.length === 15) {
    return { brand: "amex", cvvLength: 4 };
  }
  const bin2 = Number(digits.slice(0, 2));
  const bin4 = Number(digits.slice(0, 4));
  if (digits.length === 16 && ((bin2 >= 51 && bin2 <= 55) || (bin4 >= 2221 && bin4 <= 2720))) {
    return { brand: "mastercard", cvvLength: 3 };
  }
  if (digits.length === 16 && bin4 >= 3528 && bin4 <= 3589) {
    return { brand: "jcb", cvvLength: 3 };
  }
  return undefined;
}

export function validateCard(value: string): ValidationResult {
  const digits = value.replace(/[\s-]/g, "");
  if (!/^\d+$/.test(digits)) {
    return fail("card", value, "Card number must contain digits only");
  }
  const brand = cardBrand(digits);
  if (!brand) {
    return fail(
      "card",
      value,
      "Card BIN or length is not a supported Visa/Mastercard/Amex/JCB layout",
    );
  }
  if (!luhnChecksumValid(digits)) {
    return fail("card", value, "Card Luhn check failed");
  }
  return ok("card", value, `${brand.brand} card is Luhn-valid (CVV length ${brand.cvvLength})`);
}

export function validateIntlPayment(value: string): ValidationResult {
  const trimmed = value.trim();
  const compact = trimmed.replaceAll(" ", "");
  if (/^[A-Za-z]{2}\d{2}/.test(compact) && compact.length >= 15) {
    const result = validateIban(trimmed);
    return { ...result, domain: "intl_payment" };
  }
  if (/^[A-Za-z0-9]{8,11}$/.test(compact) && /[A-Za-z]/.test(compact) && !/^\d+$/.test(compact)) {
    const result = validateSwift(trimmed);
    return { ...result, domain: "intl_payment" };
  }
  const result = validateCard(trimmed);
  return { ...result, domain: "intl_payment" };
}
