import type { SeededRng } from "../prng.js";
import type { MatrixCase } from "../types.js";
import { USCC_CHARSET, usccCheckChar } from "../validators/uscc.js";
import { makeCase } from "./helpers.js";

function bodyFromRng(prefix: string, rng: SeededRng): string {
  let body = prefix;
  while (body.length < 17) {
    body += rng.pick(USCC_CHARSET.split(""));
  }
  return body.slice(0, 17);
}

function issue(prefix: string, rng: SeededRng): string {
  const body = bodyFromRng(prefix, rng);
  return `${body}${usccCheckChar(body)}`;
}

export function generateUsccMatrix(rng: SeededRng): MatrixCase[] {
  const enterprise = issue("91110101", rng);
  const sole = issue("92110101", rng);
  const edgeBody = "91110101YWUABCDEF";
  const edge = `${edgeBody}${usccCheckChar(edgeBody)}`;
  const numericBody = "91110101000000000";
  const numeric = `${numericBody}${usccCheckChar(numericBody)}`;
  const wrongCheck = `${enterprise.slice(0, 17)}${enterprise[17] === "0" ? "1" : "0"}`;

  return [
    makeCase(
      "uscc",
      1,
      "valid",
      "Valid enterprise USCC (91)",
      enterprise,
      true,
      "GB 32100-2015",
      ["enterprise", "91"],
      { registrationType: "enterprise" },
    ),
    makeCase(
      "uscc",
      2,
      "valid",
      "Valid sole proprietor USCC (92)",
      sole,
      true,
      "GB 32100-2015",
      ["sole-proprietor", "92"],
      { registrationType: "sole-proprietor" },
    ),
    makeCase("uscc", 3, "boundary", "Boundary charset letters Y/W/U", edge, true, "GB 32100-2015", [
      "charset",
      "Y",
      "W",
      "U",
    ]),
    makeCase("uscc", 4, "boundary", "Numeric organization body", numeric, true, "GB 32100-2015", [
      "numeric-body",
    ]),
    makeCase(
      "uscc",
      5,
      "invalid",
      "Forbidden letter I",
      `${enterprise.slice(0, 8)}I${enterprise.slice(9)}`,
      false,
      "GB 32100-2015",
      ["forbidden", "I"],
    ),
    makeCase(
      "uscc",
      6,
      "invalid",
      "Forbidden letter O",
      `${enterprise.slice(0, 8)}O${enterprise.slice(9)}`,
      false,
      "GB 32100-2015",
      ["forbidden", "O"],
    ),
    makeCase(
      "uscc",
      7,
      "invalid",
      "Forbidden letter Z",
      `${enterprise.slice(0, 8)}Z${enterprise.slice(9)}`,
      false,
      "GB 32100-2015",
      ["forbidden", "Z"],
    ),
    makeCase(
      "uscc",
      8,
      "invalid",
      "Forbidden letter S",
      `${enterprise.slice(0, 8)}S${enterprise.slice(9)}`,
      false,
      "GB 32100-2015",
      ["forbidden", "S"],
    ),
    makeCase(
      "uscc",
      9,
      "invalid",
      "Forbidden letter V",
      `${enterprise.slice(0, 8)}V${enterprise.slice(9)}`,
      false,
      "GB 32100-2015",
      ["forbidden", "V"],
    ),
    makeCase("uscc", 10, "invalid", "Wrong check character", wrongCheck, false, "GB 32100-2015", [
      "checksum",
    ]),
    makeCase(
      "uscc",
      11,
      "invalid",
      "17-character truncated USCC",
      enterprise.slice(0, 17),
      false,
      "GB 32100-2015",
      ["length"],
    ),
    makeCase(
      "uscc",
      12,
      "invalid",
      "19-character overlong USCC",
      `${enterprise}0`,
      false,
      "GB 32100-2015",
      ["length"],
    ),
    makeCase(
      "uscc",
      13,
      "boundary",
      "Edge region code 650000",
      issue("91650000", rng),
      true,
      "GB 32100-2015",
      ["edge-region"],
      { region: "650000" },
    ),
  ];
}

export function synthesizeValidUscc(rng: SeededRng): string {
  return issue(rng.pick(["91110101", "92310101"]), rng);
}
