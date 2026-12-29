import type { SeededRng } from "../prng.js";
import type { MatrixCase } from "../types.js";
import { makeCase } from "./helpers.js";

export function generateIntlPhoneMatrix(rng: SeededRng): MatrixCase[] {
  const us = `+1415555${rng.digits(4)}`;
  const uk = `+4477009${rng.digits(5)}`;
  const jp = `+8190${rng.digits(8)}`;
  const de = `+49151${rng.digits(8)}`;
  const sg = `+658${rng.digits(7)}`;
  const au = `+614${rng.digits(8)}`;
  const max15 = `+${rng.digits(14)}1`.replace("+0", "+1");
  const min7 = `+${rng.pick(["1", "7", "8"])}${rng.digits(6)}`;
  const formatted = "+1 (415) 555-0199";
  const maxExact = "+123456789012345";
  const over = "+1234567890123456";

  return [
    makeCase("intl_phone", 1, "valid", "US/CA E.164 using 555 test range", us, true, "E.164", [
      "us",
      "555",
    ]),
    makeCase("intl_phone", 2, "valid", "UK E.164 +44", uk, true, "E.164", ["uk"]),
    makeCase("intl_phone", 3, "valid", "Japan E.164 +81", jp, true, "E.164", ["jp"]),
    makeCase("intl_phone", 4, "valid", "Germany E.164 +49", de, true, "E.164", ["de"]),
    makeCase("intl_phone", 5, "valid", "Singapore E.164 +65", sg, true, "E.164", ["sg"]),
    makeCase("intl_phone", 6, "valid", "Australia E.164 +61", au, true, "E.164", ["au"]),
    makeCase(
      "intl_phone",
      7,
      "boundary",
      "E.164 exact maximum 15 digits",
      maxExact,
      true,
      "E.164",
      ["max-15"],
      { digits: 15 },
    ),
    makeCase(
      "intl_phone",
      8,
      "boundary",
      "E.164 short valid 7 digits after +",
      min7,
      true,
      "E.164",
      ["min-7"],
      { digits: 7 },
    ),
    makeCase(
      "intl_phone",
      9,
      "boundary",
      "Formatted with spaces, hyphens, and parentheses",
      formatted,
      true,
      "E.164",
      ["formatted"],
      { normalized: "+14155550199" },
    ),
    makeCase(
      "intl_phone",
      10,
      "boundary",
      "Seeded 15-digit E.164 neighbor",
      max15.startsWith("+0") ? `+1${max15.slice(2)}` : max15,
      true,
      "E.164",
      ["max-15", "seeded"],
    ),
    makeCase("intl_phone", 11, "invalid", "16 digits exceeds E.164 maximum", over, false, "E.164", [
      "length",
    ]),
    makeCase(
      "intl_phone",
      12,
      "invalid",
      "Leading zero after +",
      `+0${rng.digits(10)}`,
      false,
      "E.164",
      ["leading-zero"],
    ),
    makeCase("intl_phone", 13, "invalid", "Missing + prefix", us.slice(1), false, "E.164", [
      "prefix",
    ]),
    makeCase(
      "intl_phone",
      14,
      "invalid",
      "Alphabetic characters in number",
      "+1415555ABCD",
      false,
      "E.164",
      ["charset"],
    ),
  ];
}

export function synthesizeValidIntlPhone(rng: SeededRng): string {
  return `+1415555${rng.digits(4)}`;
}
