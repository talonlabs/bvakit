import type { SeededRng } from "../prng.js";
import type { MatrixCase } from "../types.js";
import { luhnCheckDigit } from "../validators/bankcard.js";
import { groupByFour, makeCase } from "./helpers.js";

function issue(bin: string, length: number, rng: SeededRng): string {
  const bodyLen = length - 1;
  const body = `${bin}${rng.digits(bodyLen - bin.length)}`;
  return `${body}${luhnCheckDigit(body)}`;
}

export function generateBankCardMatrix(rng: SeededRng): MatrixCase[] {
  const icbc = issue("622202", 19, rng);
  const abc = issue("622848", 19, rng);
  const boc = issue("621661", 19, rng);
  const ccb = issue("622700", 19, rng);
  const debit16 = issue("622202", 16, rng);
  const unionCredit = issue("625965", 16, rng);
  const boundary16 = issue("622848", 16, rng);
  const boundary19 = issue("621661", 19, rng);
  const grouped = groupByFour(debit16);
  const badLuhnDigit = String((Number(icbc.slice(-1)) + 1) % 10);
  const badLuhn = `${icbc.slice(0, -1)}${badLuhnDigit}`;

  return [
    makeCase(
      "bankcard",
      1,
      "valid",
      "19-digit ICBC debit (test BIN)",
      icbc,
      true,
      "ISO/IEC 7812",
      ["icbc", "debit", "len-19"],
      { bin: "622202", bank: "ICBC" },
    ),
    makeCase(
      "bankcard",
      2,
      "valid",
      "19-digit ABC debit (test BIN)",
      abc,
      true,
      "ISO/IEC 7812",
      ["abc", "debit", "len-19"],
      { bin: "622848", bank: "ABC" },
    ),
    makeCase(
      "bankcard",
      3,
      "valid",
      "19-digit BOC debit (test BIN)",
      boc,
      true,
      "ISO/IEC 7812",
      ["boc", "debit", "len-19"],
      { bin: "621661", bank: "BOC" },
    ),
    makeCase(
      "bankcard",
      4,
      "valid",
      "19-digit CCB debit (test BIN)",
      ccb,
      true,
      "ISO/IEC 7812",
      ["ccb", "debit", "len-19"],
      { bin: "622700", bank: "CCB" },
    ),
    makeCase(
      "bankcard",
      5,
      "valid",
      "16-digit debit card",
      debit16,
      true,
      "ISO/IEC 7812",
      ["debit", "len-16"],
      { length: 16 },
    ),
    makeCase(
      "bankcard",
      6,
      "valid",
      "16-digit UnionPay 62 credit",
      unionCredit,
      true,
      "ISO/IEC 7812",
      ["unionpay", "credit", "len-16"],
      { bin: "625965" },
    ),
    makeCase(
      "bankcard",
      7,
      "boundary",
      "Length boundary 16 vs 19 (16-digit)",
      boundary16,
      true,
      "ISO/IEC 7812",
      ["length", "len-16"],
      { compareTo: 19 },
    ),
    makeCase(
      "bankcard",
      8,
      "boundary",
      "Length boundary 16 vs 19 (19-digit)",
      boundary19,
      true,
      "ISO/IEC 7812",
      ["length", "len-19"],
      { compareTo: 16 },
    ),
    makeCase(
      "bankcard",
      9,
      "boundary",
      "4-digit space-grouped format",
      grouped,
      true,
      "ISO/IEC 7812",
      ["formatted"],
      { normalized: debit16 },
    ),
    makeCase(
      "bankcard",
      10,
      "invalid",
      "Wrong Luhn check digit",
      badLuhn,
      false,
      "ISO/IEC 7812",
      ["luhn"],
      { original: icbc },
    ),
    makeCase(
      "bankcard",
      11,
      "invalid",
      "15-digit PAN",
      debit16.slice(0, 15),
      false,
      "ISO/IEC 7812",
      ["length"],
    ),
    makeCase("bankcard", 12, "invalid", "20-digit PAN", `${icbc}0`, false, "ISO/IEC 7812", [
      "length",
    ]),
    makeCase(
      "bankcard",
      13,
      "invalid",
      "Alphabetic character in PAN",
      `${debit16.slice(0, 15)}A`,
      false,
      "ISO/IEC 7812",
      ["charset"],
    ),
  ];
}

export function synthesizeValidBankCard(rng: SeededRng): string {
  return issue(rng.pick(["622202", "622848", "621661", "622700"]), rng.pick([16, 19]), rng);
}
