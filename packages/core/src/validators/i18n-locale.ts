import type { ValidationResult } from "../types.js";

const CURRENCY_DECIMALS: Record<string, number> = {
  JPY: 0,
  KRW: 0,
  USD: 2,
  EUR: 2,
  CNY: 2,
  KWD: 3,
  BHD: 3,
};

function fail(value: string, reason: string): ValidationResult {
  return { domain: "i18n_locale", value, valid: false, reason };
}

function hasLoneSurrogate(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) {
        return true;
      }
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

export function validateI18nLocale(value: string): ValidationResult {
  if (hasLoneSurrogate(value)) {
    return fail(value, "Value contains a malformed UTF-16 surrogate");
  }
  const money = /^([A-Z]{3})\s+(-?\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (money) {
    const code = money[1] ?? "";
    const fraction = money[3] ?? "";
    const decimals = CURRENCY_DECIMALS[code];
    if (decimals === undefined) {
      return fail(value, `Unknown or unsupported currency code ${code}`);
    }
    if (fraction.length > decimals) {
      return fail(value, `${code} allows at most ${decimals} decimal places`);
    }
    if (decimals === 0 && money[3] !== undefined) {
      return fail(value, `${code} is a 0-decimal currency`);
    }
    return {
      domain: "i18n_locale",
      value,
      valid: true,
      reason: `${code} amount matches ISO 4217 minor-unit precision`,
    };
  }
  if (/^[A-Z]{3}-\d+$/.test(value.trim()) || /^XXX/.test(value.trim())) {
    return fail(value, "Malformed currency token");
  }
  if (value.length === 0) {
    return fail(value, "Empty locale value");
  }
  return {
    domain: "i18n_locale",
    value,
    valid: true,
    reason: "Locale / Unicode fixture is well-formed",
  };
}
