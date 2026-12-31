import assert from "node:assert/strict";
import test from "node:test";
import {
  generateAll,
  generateMatrix,
  luhnChecksumValid,
  validateBankCard,
  validateIdCard,
  validatePhone,
  validateUscc,
} from "../../packages/core/dist/index.js";
import { runCli, sha256 } from "./helpers.mjs";

const OPTS = { seed: 42, asOf: "2026-12-29" };

test("omitting mode keeps the existing full-matrix output", () => {
  const baseline = generateMatrix("idcard", OPTS);
  const again = generateMatrix("idcard", { ...OPTS });
  assert.equal(JSON.stringify(baseline), JSON.stringify(again));
  assert.ok(baseline.cases.length >= 13);
  assert.ok(baseline.cases.some((item) => item.category === "valid"));
  assert.ok(baseline.cases.some((item) => item.category === "boundary"));
  assert.ok(baseline.cases.some((item) => item.category === "invalid"));
});

test("mode valid|boundary|invalid filters categories and matrix keeps the labeled set", () => {
  for (const domain of ["idcard", "phone", "uscc", "bankcard"]) {
    const valid = generateMatrix(domain, { ...OPTS, mode: "valid" });
    const boundary = generateMatrix(domain, { ...OPTS, mode: "boundary" });
    const invalid = generateMatrix(domain, { ...OPTS, mode: "invalid" });
    const matrix = generateMatrix(domain, { ...OPTS, mode: "matrix" });
    assert.ok(valid.cases.length >= 1, `${domain} valid`);
    assert.ok(boundary.cases.length >= 1, `${domain} boundary`);
    assert.ok(invalid.cases.length >= 1, `${domain} invalid`);
    assert.ok(valid.cases.every((item) => item.category === "valid"));
    assert.ok(boundary.cases.every((item) => item.category === "boundary"));
    assert.ok(
      invalid.cases.every((item) => item.category === "invalid" || item.category === "security"),
    );
    assert.equal(matrix.mode, "matrix");
    assert.ok(
      matrix.cases.length >= valid.cases.length + boundary.cases.length + invalid.cases.length,
    );
    for (const item of matrix.cases) {
      assert.equal(typeof item.caseId, "string");
      assert.equal(typeof item.category, "string");
      assert.equal(item.mode, item.category === "security" ? "invalid" : item.category);
      assert.equal(typeof item.expectValid, "boolean");
      assert.equal(typeof item.reason, "string");
      assert.equal(typeof item.value, "string");
    }
  }
});

test("mode output is byte-identical for the same seed", () => {
  for (const mode of ["valid", "boundary", "invalid", "matrix"]) {
    const a = JSON.stringify(generateAll({ ...OPTS, mode }));
    const b = JSON.stringify(generateAll({ ...OPTS, mode }));
    assert.equal(a, b);
    assert.equal(sha256(a), sha256(b));
  }
});

test("Chinese valid cases pass GB 11643, mobile, GB 32100, and Luhn checks", () => {
  const idcard = generateMatrix("idcard", { ...OPTS, mode: "valid" });
  for (const item of idcard.cases) {
    assert.equal(validateIdCard(item.value).valid, true, item.value);
  }
  const phone = generateMatrix("phone", { ...OPTS, mode: "valid" });
  for (const item of phone.cases) {
    assert.equal(validatePhone(item.value).valid, true, item.value);
  }
  const uscc = generateMatrix("uscc", { ...OPTS, mode: "valid" });
  for (const item of uscc.cases) {
    assert.equal(validateUscc(item.value).valid, true, item.value);
  }
  const bank = generateMatrix("bankcard", { ...OPTS, mode: "valid" });
  for (const item of bank.cases) {
    assert.equal(validateBankCard(item.value).valid, true, item.value);
    assert.equal(luhnChecksumValid(item.value.replace(/[\s-]/g, "")), true, item.value);
  }
});

test("Chinese invalid cases fail the corresponding reverse validators", () => {
  for (const domain of ["idcard", "phone", "uscc", "bankcard"]) {
    const invalid = generateMatrix(domain, { ...OPTS, mode: "invalid" });
    for (const item of invalid.cases) {
      const result =
        domain === "idcard"
          ? validateIdCard(item.value)
          : domain === "phone"
            ? validatePhone(item.value)
            : domain === "uscc"
              ? validateUscc(item.value)
              : validateBankCard(item.value);
      assert.equal(result.valid, false, `${domain} ${item.value} ${result.reason}`);
    }
  }
});

test("idcard matrix covers leap day, age edges, lengths, month 13, and non-digit bodies", () => {
  const matrix = generateMatrix("idcard", { ...OPTS, mode: "matrix" });
  assert.ok(matrix.cases.some((item) => item.value.includes("20000229") && item.expectValid));
  assert.ok(matrix.cases.some((item) => item.tags.includes("age-0")));
  assert.ok(matrix.cases.some((item) => item.tags.includes("age-18")));
  assert.ok(matrix.cases.some((item) => item.tags.includes("age-65")));
  assert.ok(matrix.cases.some((item) => item.tags.includes("age-100")));
  assert.ok(matrix.cases.some((item) => item.tags.includes("edge-region")));
  const invalid = generateMatrix("idcard", { ...OPTS, mode: "invalid" });
  assert.ok(invalid.cases.some((item) => item.tags.includes("checksum")));
  assert.ok(
    invalid.cases.some(
      (item) => item.value.includes("20260230") || item.tags.includes("invalid-date"),
    ),
  );
  assert.ok(
    invalid.cases.some((item) => item.value.includes("202613") || item.tags.includes("month-13")),
  );
  assert.ok(invalid.cases.some((item) => item.value.length === 17));
  assert.ok(invalid.cases.some((item) => item.value.length === 19));
  assert.ok(invalid.cases.some((item) => /[A-WY-Za-wy-z]/.test(item.value)));
});

test("phone matrix covers prefix and length negatives including 10x and 12x", () => {
  const invalid = generateMatrix("phone", { ...OPTS, mode: "invalid" });
  assert.ok(invalid.cases.some((item) => item.value.replace(/\D/g, "").length === 10));
  assert.ok(invalid.cases.some((item) => item.value.replace(/\D/g, "").length === 12));
  assert.ok(invalid.cases.some((item) => /^10\d/.test(item.value)));
  assert.ok(invalid.cases.some((item) => /^12\d/.test(item.value)));
  assert.ok(invalid.cases.some((item) => /^2/.test(item.value)));
  assert.ok(invalid.cases.some((item) => /[A-Za-z]/.test(item.value)));
  const boundary = generateMatrix("phone", { ...OPTS, mode: "boundary" });
  assert.ok(boundary.cases.length >= 3);
  for (const item of boundary.cases) {
    assert.equal(validatePhone(item.value).valid, true, item.value);
  }
});

test("USCC invalid cases include forbidden letters, bad check char, and lengths 17/19", () => {
  const invalid = generateMatrix("uscc", { ...OPTS, mode: "invalid" });
  for (const letter of ["I", "O", "Z", "S", "V"]) {
    assert.ok(
      invalid.cases.some((item) => item.value.includes(letter)),
      `missing forbidden ${letter}`,
    );
  }
  assert.ok(invalid.cases.some((item) => item.tags.includes("checksum")));
  assert.ok(invalid.cases.some((item) => item.value.length === 17));
  assert.ok(invalid.cases.some((item) => item.value.length === 19));
  const boundary = generateMatrix("uscc", { ...OPTS, mode: "boundary" });
  assert.ok(
    boundary.cases.some(
      (item) => item.tags.includes("edge-region") || item.tags.includes("charset"),
    ),
  );
});

test("bank card boundary lengths are 16/19 and invalid Luhn really fails", () => {
  const boundary = generateMatrix("bankcard", { ...OPTS, mode: "boundary" });
  const lengths = new Set(boundary.cases.map((item) => item.value.replace(/[\s-]/g, "").length));
  assert.ok(lengths.has(16));
  assert.ok(lengths.has(19));
  const invalid = generateMatrix("bankcard", { ...OPTS, mode: "invalid" });
  const badLuhn = invalid.cases.find((item) => item.tags.includes("luhn"));
  assert.ok(badLuhn);
  assert.equal(luhnChecksumValid(badLuhn.value), false);
  assert.ok(invalid.cases.some((item) => /[A-Za-z]/.test(item.value)));
});

test("CLI --mode filters output and stays deterministic", async () => {
  const first = await runCli(["idcard", "--seed", "42", "--mode", "valid", "--format", "json"]);
  const second = await runCli(["idcard", "--seed", "42", "--mode", "valid", "--format", "json"]);
  assert.equal(first.code, 0, first.stderr);
  assert.equal(first.stdout, second.stdout);
  const matrix = JSON.parse(first.stdout);
  assert.equal(matrix.mode, "valid");
  assert.ok(matrix.cases.every((item) => item.category === "valid"));

  const labeled = await runCli(["uscc", "--seed", "42", "--mode", "matrix", "--format", "json"]);
  assert.equal(labeled.code, 0, labeled.stderr);
  const parsed = JSON.parse(labeled.stdout);
  assert.equal(parsed.mode, "matrix");
  assert.ok(parsed.cases[0].caseId);
  assert.equal(typeof parsed.cases[0].expectValid, "boolean");

  const omitted = await runCli([
    "idcard",
    "--seed",
    "42",
    "--as-of",
    "2026-12-29",
    "--format",
    "json",
  ]);
  const omittedAgain = JSON.parse(omitted.stdout);
  assert.ok(omittedAgain.cases.length >= 13);
  assert.equal(omittedAgain.mode, undefined);
});
