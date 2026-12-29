import type { SeededRng } from "../prng.js";
import type { MatrixCase } from "../types.js";
import { makeCase } from "./helpers.js";

const SERIAL = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789";
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

function digits(rng: SeededRng, length: number): string {
  return rng.digits(length);
}

function letterCount(value: string): number {
  let count = 0;
  for (const ch of value) {
    if (LETTERS.includes(ch)) {
      count += 1;
    }
  }
  return count;
}

function serialWithMaxLetters(rng: SeededRng, length: number, maxLetters: number): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let out = "";
    for (let i = 0; i < length; i += 1) {
      out += rng.pick(SERIAL.split(""));
    }
    if (letterCount(out) <= maxLetters) {
      return out;
    }
  }
  return digits(rng, length);
}

function nevSmallTail(rng: SeededRng): string {
  const first = rng.pick([...SERIAL.split(""), ...Array.from({ length: 4 }, () => "0")]);
  return `${first}${digits(rng, 4)}`;
}

export function generateCnPlateMatrix(rng: SeededRng): MatrixCase[] {
  const jing = `京A${digits(rng, 5)}`;
  const yue = `粤B${serialWithMaxLetters(rng, 5, 2)}`;
  const huNev = `沪AD${nevSmallTail(rng)}`;
  const yueNev = `粤BD${nevSmallTail(rng)}`;
  const jingNev = `京AF${nevSmallTail(rng)}`;
  const suLarge = `苏A${digits(rng, 5)}D`;
  const largeF = `浙A${digits(rng, 5)}F`;
  const hk = `粤Z${serialWithMaxLetters(rng, 4, 2)}港`;
  const mo = `粤Z${serialWithMaxLetters(rng, 4, 2)}澳`;
  const embassy = `${digits(rng, 6)}使`;
  const legacyEmbassy = `使${digits(rng, 6)}`;
  const consulate = `沪${digits(rng, 5)}领`;
  const police = `京A${digits(rng, 4)}警`;
  const dotted = `${jing.slice(0, 2)}·${jing.slice(2)}`;

  return [
    makeCase("cn_plate", 1, "valid", "Beijing blue passenger plate", jing, true, "GA 36-2018", [
      "blue",
      "beijing",
    ]),
    makeCase("cn_plate", 2, "valid", "Guangdong blue passenger plate", yue, true, "GA 36-2018", [
      "blue",
      "guangdong",
    ]),
    makeCase(
      "cn_plate",
      3,
      "valid",
      "Shanghai small NEV plate with D marker",
      huNev,
      true,
      "GA 36-2018",
      ["nev", "small", "D"],
    ),
    makeCase(
      "cn_plate",
      4,
      "valid",
      "Guangdong small NEV plate with D marker",
      yueNev,
      true,
      "GA 36-2018",
      ["nev", "small", "D"],
    ),
    makeCase(
      "cn_plate",
      5,
      "valid",
      "Beijing small NEV plate with F marker",
      jingNev,
      true,
      "GA 36-2018",
      ["nev", "small", "F"],
    ),
    makeCase(
      "cn_plate",
      6,
      "valid",
      "Jiangsu large NEV commercial plate ending in D",
      suLarge,
      true,
      "GA 36-2018",
      ["nev", "large", "D"],
    ),
    makeCase(
      "cn_plate",
      7,
      "boundary",
      "HK cross-border plate ending in 港",
      hk,
      true,
      "GA 36-2018",
      ["hk", "cross-border"],
    ),
    makeCase(
      "cn_plate",
      8,
      "boundary",
      "Macao cross-border plate ending in 澳",
      mo,
      true,
      "GA 36-2018",
      ["macao", "cross-border"],
    ),
    makeCase(
      "cn_plate",
      9,
      "boundary",
      "GA 36-2018 embassy plate ending in 使",
      embassy,
      true,
      "GA 36-2018",
      ["embassy"],
    ),
    makeCase(
      "cn_plate",
      10,
      "boundary",
      "GA 36-2018 consulate plate ending in 领",
      consulate,
      true,
      "GA 36-2018",
      ["consulate"],
    ),
    makeCase("cn_plate", 11, "boundary", "Police plate ending in 警", police, true, "GA 36-2018", [
      "police",
    ]),
    makeCase(
      "cn_plate",
      12,
      "boundary",
      "Standard plate formatted with middle dot",
      dotted,
      true,
      "GA 36-2018",
      ["middle-dot", "formatted"],
      { normalized: jing },
    ),
    makeCase(
      "cn_plate",
      13,
      "boundary",
      "Large NEV commercial plate ending in F",
      largeF,
      true,
      "GA 36-2018",
      ["nev", "large", "F"],
    ),
    makeCase(
      "cn_plate",
      14,
      "boundary",
      "Legacy embassy plate starting with 使",
      legacyEmbassy,
      true,
      "GA 36",
      ["embassy", "legacy"],
    ),
    makeCase(
      "cn_plate",
      15,
      "invalid",
      "Forbidden letter I in serial",
      "京A12I45",
      false,
      "GA 36-2018",
      ["forbidden", "I"],
    ),
    makeCase(
      "cn_plate",
      16,
      "invalid",
      "Forbidden letter O in serial",
      "粤B12O45",
      false,
      "GA 36-2018",
      ["forbidden", "O"],
    ),
    makeCase(
      "cn_plate",
      17,
      "invalid",
      "Invalid province prefix 国",
      "国A12345",
      false,
      "GA 36-2018",
      ["province"],
    ),
    makeCase(
      "cn_plate",
      18,
      "invalid",
      "6-character truncated plate",
      "京A1234",
      false,
      "GA 36-2018",
      ["length"],
    ),
    makeCase(
      "cn_plate",
      19,
      "invalid",
      "9-character overlong plate",
      "京A1234567",
      false,
      "GA 36-2018",
      ["length"],
    ),
    makeCase(
      "cn_plate",
      20,
      "invalid",
      "Blue plate serial with 3 letters",
      "粤BABC12",
      false,
      "GA 36-2018",
      ["letters"],
    ),
    makeCase(
      "cn_plate",
      21,
      "invalid",
      "Small NEV plate whose last 4 chars are not digits",
      "沪AD12A45",
      false,
      "GA 36-2018",
      ["nev", "small"],
    ),
    makeCase(
      "cn_plate",
      22,
      "invalid",
      "Large NEV plate with letters in the 5-digit body",
      "苏A12B45D",
      false,
      "GA 36-2018",
      ["nev", "large"],
    ),
    makeCase(
      "cn_plate",
      23,
      "invalid",
      "HK serial with 3 letters",
      "粤ZABC1港",
      false,
      "GA 36-2018",
      ["hk", "letters"],
    ),
    makeCase(
      "cn_plate",
      24,
      "invalid",
      "Legacy-style consulate plate with city letter",
      "沪A0365领",
      false,
      "GA 36-2018",
      ["consulate"],
    ),
  ];
}

export function synthesizeValidCnPlate(rng: SeededRng): string {
  const province = rng.pick(["京", "沪", "粤", "苏", "浙"]);
  const letter = rng.pick(["A", "B", "C", "D"]);
  return `${province}${letter}${digits(rng, 5)}`;
}
