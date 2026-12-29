import { requireAsOf } from "../dates.js";
import type { SeededRng } from "../prng.js";
import type { MatrixCase } from "../types.js";
import { luhnCheckDigit } from "../validators/bankcard.js";
import { composeIban, corruptIbanCheckDigits } from "../validators/intl-payment.js";
import { groupByFour, makeCase, offsetLastDigit } from "./helpers.js";

function issue(bin: string, length: number, rng: SeededRng): string {
  const body = `${bin}${rng.digits(length - 1 - bin.length)}`;
  return `${body}${luhnCheckDigit(body)}`;
}

function expiryMeta(asOf: string, monthOffset: number): Record<string, unknown> {
  const date = requireAsOf(asOf);
  let month = date.month + monthOffset;
  let year = date.year;
  while (month > 12) {
    month -= 12;
    year += 1;
  }
  while (month < 1) {
    month += 12;
    year -= 1;
  }
  return {
    asOf,
    expiryMonth: month,
    expiryYear: year,
    expiry: `${String(month).padStart(2, "0")}/${String(year).slice(-2)}`,
  };
}

export function generateIntlPaymentMatrix(rng: SeededRng, asOf: string): MatrixCase[] {
  const visa = issue("4", 16, rng);
  const mc51 = issue("51", 16, rng);
  const mc2 = issue("2221", 16, rng);
  const amex = issue("37", 15, rng);
  const jcb = issue("3530", 16, rng);
  const visa19 = issue("4", 19, rng);
  const de = composeIban("DE", `37040044${rng.digits(10)}`);
  const gb = composeIban("GB", `WEST${rng.digits(14)}`);
  const frAccount = rng.digits(11);
  const fr = composeIban("FR", `2004101005${frAccount}06`);
  const nl = composeIban("NL", `ABNA${rng.digits(10)}`);
  const spaced = groupByFour(de);
  const badIban = corruptIbanCheckDigits(de);
  const current = issue("4", 16, rng);
  const next = issue("51", 16, rng);

  return [
    makeCase("intl_payment", 1, "valid", "Visa 16-digit test PAN", visa, true, "ISO/IEC 7812", [
      "visa",
      "card",
    ]),
    makeCase(
      "intl_payment",
      2,
      "valid",
      "Mastercard 16-digit 51-55 BIN",
      mc51,
      true,
      "ISO/IEC 7812",
      ["mastercard", "51-55", "card"],
    ),
    makeCase(
      "intl_payment",
      3,
      "valid",
      "Mastercard 16-digit 2-series BIN",
      mc2,
      true,
      "ISO/IEC 7812",
      ["mastercard", "2-series", "card"],
    ),
    makeCase(
      "intl_payment",
      4,
      "valid",
      "American Express 15-digit",
      amex,
      true,
      "ISO/IEC 7812",
      ["amex", "card"],
      { cvvLength: 4 },
    ),
    makeCase("intl_payment", 5, "valid", "JCB 16-digit 3528-3589 BIN", jcb, true, "ISO/IEC 7812", [
      "jcb",
      "card",
    ]),
    makeCase("intl_payment", 6, "valid", "German IBAN DE 22 chars", de, true, "ISO 13616", [
      "iban",
      "DE",
    ]),
    makeCase("intl_payment", 7, "valid", "UK IBAN GB 22 chars", gb, true, "ISO 13616", [
      "iban",
      "GB",
    ]),
    makeCase("intl_payment", 8, "valid", "French IBAN FR 27 chars", fr, true, "ISO 13616", [
      "iban",
      "FR",
    ]),
    makeCase("intl_payment", 9, "valid", "Dutch IBAN NL 18 chars", nl, true, "ISO 13616", [
      "iban",
      "NL",
    ]),
    makeCase("intl_payment", 10, "valid", "SWIFT/BIC 8-character", "DEUTDEFF", true, "ISO 9362", [
      "swift",
      "bic8",
    ]),
    makeCase(
      "intl_payment",
      11,
      "valid",
      "SWIFT/BIC 11-character",
      "CHASUS33XXX",
      true,
      "ISO 9362",
      ["swift", "bic11"],
    ),
    makeCase(
      "intl_payment",
      12,
      "boundary",
      "Visa 19-digit valid length",
      visa19,
      true,
      "ISO/IEC 7812",
      ["visa", "len-19", "card"],
    ),
    makeCase(
      "intl_payment",
      13,
      "boundary",
      "IBAN formatted with 4-character spaces",
      spaced,
      true,
      "ISO 13616",
      ["iban", "formatted"],
      { normalized: de },
    ),
    makeCase(
      "intl_payment",
      14,
      "boundary",
      "Card expiry in the current asOf month",
      current,
      true,
      "ISO/IEC 7812",
      ["expiry", "current-month", "card"],
      expiryMeta(asOf, 0),
    ),
    makeCase(
      "intl_payment",
      15,
      "boundary",
      "Card expiry in the next month after asOf",
      next,
      true,
      "ISO/IEC 7812",
      ["expiry", "next-month", "card"],
      expiryMeta(asOf, 1),
    ),
    makeCase(
      "intl_payment",
      16,
      "invalid",
      "Amex with wrong Luhn check digit",
      offsetLastDigit(amex),
      false,
      "ISO/IEC 7812",
      ["amex", "luhn", "card"],
    ),
    makeCase(
      "intl_payment",
      17,
      "invalid",
      "IBAN with wrong Mod-97 check digits",
      badIban,
      false,
      "ISO 13616",
      ["iban", "checksum"],
    ),
    makeCase(
      "intl_payment",
      18,
      "invalid",
      "German IBAN with wrong length 21",
      de.slice(0, 21),
      false,
      "ISO 13616",
      ["iban", "length"],
    ),
    makeCase(
      "intl_payment",
      19,
      "invalid",
      "SWIFT/BIC invalid length 9",
      "DEUTDEFFX",
      false,
      "ISO 9362",
      ["swift", "length"],
    ),
    makeCase(
      "intl_payment",
      20,
      "invalid",
      "SWIFT/BIC lowercase bank code",
      "deutdeff",
      false,
      "ISO 9362",
      ["swift", "lowercase"],
    ),
    makeCase(
      "intl_payment",
      21,
      "invalid",
      "SWIFT/BIC digit in bank code",
      "DEU1DEFF",
      false,
      "ISO 9362",
      ["swift", "bank-code"],
    ),
  ];
}

export function synthesizeValidIntlPayment(rng: SeededRng): string {
  return issue("4", 16, rng);
}
