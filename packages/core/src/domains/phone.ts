import type { SeededRng } from "../prng.js";
import type { MatrixCase } from "../types.js";
import { makeCase } from "./helpers.js";

function mobile(prefix: string, rng: SeededRng): string {
  return `${prefix}${rng.digits(8)}`;
}

export function generatePhoneMatrix(rng: SeededRng): MatrixCase[] {
  const cmcc = mobile("138", rng);
  const cucc = mobile("130", rng);
  const ctcc = mobile("133", rng);
  const cbn = mobile("192", rng);
  const mvno170 = mobile("170", rng);
  const mvno171 = mobile("171", rng);
  const mvno165 = mobile("165", rng);
  const mnp = mobile("138", rng);
  const plus86 = mobile("139", rng);
  const spaced = mobile("150", rng);
  const hyphen = mobile("186", rng);

  return [
    makeCase(
      "phone",
      1,
      "valid",
      "Valid CMCC mobile",
      cmcc,
      true,
      "MIIT numbering plan",
      ["cmcc"],
      {
        carrier: "CMCC",
      },
    ),
    makeCase(
      "phone",
      2,
      "valid",
      "Valid CUCC mobile",
      cucc,
      true,
      "MIIT numbering plan",
      ["cucc"],
      {
        carrier: "CUCC",
      },
    ),
    makeCase(
      "phone",
      3,
      "valid",
      "Valid CTCC mobile",
      ctcc,
      true,
      "MIIT numbering plan",
      ["ctcc"],
      {
        carrier: "CTCC",
      },
    ),
    makeCase(
      "phone",
      4,
      "valid",
      "Valid CBN 192 mobile",
      cbn,
      true,
      "MIIT numbering plan",
      ["cbn"],
      {
        carrier: "CBN",
      },
    ),
    makeCase(
      "phone",
      5,
      "boundary",
      "MVNO prefix 170",
      mvno170,
      true,
      "MIIT numbering plan",
      ["mvno", "170"],
      { carrier: "MVNO" },
    ),
    makeCase(
      "phone",
      6,
      "boundary",
      "MVNO prefix 171",
      mvno171,
      true,
      "MIIT numbering plan",
      ["mvno", "171"],
      { carrier: "MVNO" },
    ),
    makeCase(
      "phone",
      7,
      "boundary",
      "MVNO prefix 165",
      mvno165,
      true,
      "MIIT numbering plan",
      ["mvno", "165"],
      { carrier: "MVNO" },
    ),
    makeCase(
      "phone",
      8,
      "boundary",
      "MNP carrier-porting case",
      mnp,
      true,
      "MIIT numbering plan",
      ["mnp"],
      {
        originalCarrier: "CMCC",
        carrierOverride: "CTCC",
        note: "Number ported; prefix no longer implies serving carrier",
      },
    ),
    makeCase(
      "phone",
      9,
      "boundary",
      "Formatted with +86 country code",
      `+86${plus86}`,
      true,
      "E.164 / MIIT",
      ["e164"],
      { normalized: plus86 },
    ),
    makeCase(
      "phone",
      10,
      "boundary",
      "Formatted with spaces",
      `${spaced.slice(0, 3)} ${spaced.slice(3, 7)} ${spaced.slice(7)}`,
      true,
      "MIIT numbering plan",
      ["formatted"],
      { normalized: spaced },
    ),
    makeCase(
      "phone",
      11,
      "boundary",
      "Formatted with hyphens",
      `${hyphen.slice(0, 3)}-${hyphen.slice(3, 7)}-${hyphen.slice(7)}`,
      true,
      "MIIT numbering plan",
      ["formatted"],
      { normalized: hyphen },
    ),
    makeCase(
      "phone",
      12,
      "invalid",
      "10-digit truncated mobile",
      cmcc.slice(0, 10),
      false,
      "MIIT numbering plan",
      ["length"],
    ),
    makeCase(
      "phone",
      13,
      "invalid",
      "12-digit overlong mobile",
      `${cmcc}0`,
      false,
      "MIIT numbering plan",
      ["length"],
    ),
    makeCase(
      "phone",
      14,
      "invalid",
      "Does not start with 1",
      `2${cmcc.slice(1)}`,
      false,
      "MIIT numbering plan",
      ["prefix"],
    ),
    makeCase(
      "phone",
      15,
      "invalid",
      "Contains a non-digit character",
      `${cmcc.slice(0, 10)}A`,
      false,
      "MIIT numbering plan",
      ["charset"],
    ),
    makeCase(
      "phone",
      16,
      "boundary",
      "Boundary valid prefix 199",
      mobile("199", rng),
      true,
      "MIIT numbering plan",
      ["prefix-edge", "199"],
      { carrier: "CTCC" },
    ),
    makeCase(
      "phone",
      17,
      "invalid",
      "Invalid prefix 10x",
      `10${rng.digits(9)}`,
      false,
      "MIIT numbering plan",
      ["prefix", "10x"],
    ),
    makeCase(
      "phone",
      18,
      "invalid",
      "Invalid prefix 12x",
      `12${rng.digits(9)}`,
      false,
      "MIIT numbering plan",
      ["prefix", "12x"],
    ),
  ];
}

export function synthesizeValidPhone(rng: SeededRng): string {
  const prefix = rng.pick(["138", "130", "133", "192", "150", "186"]);
  return mobile(prefix, rng);
}
