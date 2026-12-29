import type { SeededRng } from "../prng.js";
import type { MatrixCase } from "../types.js";
import { luhnCheckDigit } from "../validators/bankcard.js";
import { dutchVatValid, frenchVatKey, germanVatCheckDigit } from "../validators/intl-tax-id.js";
import { makeCase } from "./helpers.js";

function ssn(rng: SeededRng): string {
  let area = String(rng.int(1, 665)).padStart(3, "0");
  if (area === "000" || area === "666") {
    area = "001";
  }
  const group = String(rng.int(1, 99)).padStart(2, "0");
  const serial = String(rng.int(1, 9999)).padStart(4, "0");
  return `${area}-${group}-${serial}`;
}

function germanVat(rng: SeededRng): string {
  const eight = rng.digits(8);
  return `DE${eight}${germanVatCheckDigit(eight)}`;
}

function frenchVat(rng: SeededRng): string {
  const body = rng.digits(8);
  const siren = `${body}${luhnCheckDigit(body)}`;
  return `FR${frenchVatKey(siren)}${siren}`;
}

function dutchNine(rng: SeededRng): string {
  for (let i = 0; i < 200; i += 1) {
    const nine = rng.digits(9);
    if (nine !== "000000000" && dutchVatValid(nine)) {
      return nine;
    }
  }
  return "123456782";
}

export function generateIntlTaxIdMatrix(rng: SeededRng): MatrixCase[] {
  const validSsn = ssn(rng);
  const ein = `12-${rng.digits(7)}`;
  const de = germanVat(rng);
  const fr = frenchVat(rng);
  const nlNine = dutchNine(rng);
  const nl = `NL${nlNine}B01`;
  const ssnPlain = validSsn.replaceAll("-", "");

  return [
    makeCase(
      "intl_tax_id",
      1,
      "valid",
      "Synthetic US SSN outside SSA-invalid ranges",
      validSsn,
      true,
      "SSA",
      ["ssn"],
    ),
    makeCase("intl_tax_id", 2, "valid", "US EIN with IRS campus prefix 12", ein, true, "IRS EIN", [
      "ein",
    ]),
    makeCase("intl_tax_id", 3, "valid", "German EU VAT DE + 9 digits", de, true, "EU VAT", [
      "vat",
      "DE",
    ]),
    makeCase("intl_tax_id", 4, "valid", "French EU VAT FR + key + SIREN", fr, true, "EU VAT", [
      "vat",
      "FR",
    ]),
    makeCase("intl_tax_id", 5, "valid", "Dutch EU VAT NL + 9 digits + B01", nl, true, "EU VAT", [
      "vat",
      "NL",
    ]),
    makeCase("intl_tax_id", 6, "boundary", "US SSN without hyphens", ssnPlain, true, "SSA", [
      "ssn",
      "unhyphenated",
    ]),
    makeCase(
      "intl_tax_id",
      7,
      "boundary",
      "EU VAT lowercase country code",
      de.toLowerCase(),
      true,
      "EU VAT",
      ["vat", "lowercase"],
    ),
    makeCase("intl_tax_id", 8, "invalid", "SSA invalid area 000", "000-12-3456", false, "SSA", [
      "ssn",
      "area",
    ]),
    makeCase("intl_tax_id", 9, "invalid", "SSA invalid area 666", "666-12-3456", false, "SSA", [
      "ssn",
      "area",
    ]),
    makeCase("intl_tax_id", 10, "invalid", "SSA invalid area 900", "900-12-3456", false, "SSA", [
      "ssn",
      "area",
    ]),
    makeCase("intl_tax_id", 11, "invalid", "SSN group 00", "123-00-4567", false, "SSA", [
      "ssn",
      "group",
    ]),
    makeCase("intl_tax_id", 12, "invalid", "SSN serial 0000", "123-45-0000", false, "SSA", [
      "ssn",
      "serial",
    ]),
    makeCase(
      "intl_tax_id",
      13,
      "invalid",
      "EIN invalid prefix 00",
      "00-1234567",
      false,
      "IRS EIN",
      ["ein", "prefix"],
    ),
    makeCase(
      "intl_tax_id",
      14,
      "invalid",
      "German VAT wrong length",
      "DE12345678",
      false,
      "EU VAT",
      ["vat", "length"],
    ),
    makeCase(
      "intl_tax_id",
      15,
      "invalid",
      "EU VAT invalid country code",
      "XX123456789",
      false,
      "EU VAT",
      ["vat", "country"],
    ),
  ];
}

export function synthesizeValidIntlTaxId(rng: SeededRng): string {
  return ssn(rng);
}
