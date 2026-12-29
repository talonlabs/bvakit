import type { MatrixCase } from "../types.js";
import { makeCase } from "./helpers.js";

export function generateI18nLocaleMatrix(): MatrixCase[] {
  return [
    makeCase("i18n_locale", 1, "valid", "JPY 0-decimal amount", "JPY 1000", true, "ISO 4217", [
      "currency",
      "JPY",
      "0-decimal",
    ]),
    makeCase("i18n_locale", 2, "valid", "KRW 0-decimal amount", "KRW 50000", true, "ISO 4217", [
      "currency",
      "KRW",
      "0-decimal",
    ]),
    makeCase("i18n_locale", 3, "boundary", "USD minimum cent", "USD 0.01", true, "ISO 4217", [
      "currency",
      "USD",
      "2-decimal",
    ]),
    makeCase("i18n_locale", 4, "valid", "EUR 2-decimal amount", "EUR 1234.56", true, "ISO 4217", [
      "currency",
      "EUR",
      "2-decimal",
    ]),
    makeCase("i18n_locale", 5, "boundary", "KWD 3-decimal amount", "KWD 1.234", true, "ISO 4217", [
      "currency",
      "KWD",
      "3-decimal",
    ]),
    makeCase("i18n_locale", 6, "boundary", "BHD minimum fils", "BHD 0.001", true, "ISO 4217", [
      "currency",
      "BHD",
      "3-decimal",
    ]),
    makeCase(
      "i18n_locale",
      7,
      "valid",
      "Arabic RTL greeting",
      "مرحبا بالعالم",
      true,
      "Unicode BiDi",
      ["rtl", "arabic"],
    ),
    makeCase("i18n_locale", 8, "valid", "Hebrew RTL greeting", "שלום עולם", true, "Unicode BiDi", [
      "rtl",
      "hebrew",
    ]),
    makeCase(
      "i18n_locale",
      9,
      "boundary",
      "Mixed LTR and RTL bidi string",
      "Order #12345 — طلب مستعجل",
      true,
      "Unicode BiDi",
      ["bidi", "mixed"],
    ),
    makeCase(
      "i18n_locale",
      10,
      "boundary",
      "Unicode bidi override character U+202E",
      "invoice\u202Etxt.exe",
      true,
      "Unicode BiDi",
      ["bidi", "override"],
      { codePoint: "U+202E" },
    ),
    makeCase(
      "i18n_locale",
      11,
      "boundary",
      "German Eszett case-fold expansion",
      "Straße",
      true,
      "Unicode case folding",
      ["case-fold", "eszett"],
      { upper: "STRASSE" },
    ),
    makeCase(
      "i18n_locale",
      12,
      "boundary",
      "Turkish dotted capital I",
      "İstanbul",
      true,
      "Unicode Turkic case",
      ["turkish", "dotted-I"],
    ),
    makeCase("i18n_locale", 13, "boundary", "Turkish dotless i", "ı", true, "Unicode Turkic case", [
      "turkish",
      "dotless-i",
    ]),
    makeCase(
      "i18n_locale",
      14,
      "boundary",
      "NFC precomposed cafe",
      "café",
      true,
      "Unicode NFC",
      ["nfc"],
      { form: "NFC", codePoints: "U+00E9" },
    ),
    makeCase(
      "i18n_locale",
      15,
      "boundary",
      "NFD combining accent cafe",
      "cafe\u0301",
      true,
      "Unicode NFD",
      ["nfd"],
      { form: "NFD", codePoints: "U+0301" },
    ),
    makeCase(
      "i18n_locale",
      16,
      "invalid",
      "JPY amount with illegal decimal precision",
      "JPY 10.50",
      false,
      "ISO 4217",
      ["currency", "JPY", "precision"],
    ),
    makeCase("i18n_locale", 17, "invalid", "Malformed lone surrogate", "\uD800", false, "Unicode", [
      "surrogate",
    ]),
    makeCase(
      "i18n_locale",
      18,
      "invalid",
      "Invalid currency token XXX-999",
      "XXX-999",
      false,
      "ISO 4217",
      ["currency", "invalid-code"],
    ),
  ];
}

export function synthesizeValidI18nLocale(): string {
  return "USD 0.01";
}
