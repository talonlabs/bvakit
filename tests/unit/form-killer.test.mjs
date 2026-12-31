import assert from "node:assert/strict";
import test from "node:test";
import { generateFormKiller, generateMatrix } from "../../packages/core/dist/index.js";
import { runCli } from "./helpers.mjs";

const REQUIRED_VALUES = [
  "",
  "   ",
  "\u3000",
  "2024-02-29T23:59:59Z",
  "2025-02-28",
  "1970-01-01T00:00:00Z",
  "2038-01-19T03:14:07Z",
  "<script>alert(1)</script>",
  "' OR '1'='1",
  '"; DROP TABLE users; --',
];

test("form-killer emits overlong, whitespace, CJK, emoji, date, and probe vectors", () => {
  const matrix = generateFormKiller({ seed: 42, mode: "matrix" });
  const values = matrix.cases.map((item) => item.value);
  for (const value of REQUIRED_VALUES) {
    assert.ok(values.includes(value), `missing ${JSON.stringify(value)}`);
  }
  assert.ok(values.some((item) => item.length === 256));
  assert.ok(values.some((item) => item.length === 1024));
  assert.ok(values.some((item) => item.length === 4096));
  assert.ok(values.some((item) => item.includes("\u{20000}") || item.includes("𠮷")));
  assert.ok(values.some((item) => item.includes("👨‍👩‍👧‍👦") || item.includes("🇨🇳")));
  assert.ok(values.some((item) => item.includes("+14:00")));
  assert.ok(values.some((item) => item.includes("-12:00")));
  for (const item of matrix.cases) {
    assert.equal(typeof item.caseId, "string");
    assert.equal(typeof item.category, "string");
    assert.equal(typeof item.mode, "string");
    assert.equal(typeof item.expectValid, "boolean");
    assert.equal(typeof item.reason, "string");
    if (item.tags.includes("xss") || item.tags.includes("sqli")) {
      assert.match(item.reason, /probe|authorized|test/i);
    }
  }
});

test("form-killer is available in boundary, invalid, and matrix modes", () => {
  const boundary = generateFormKiller({ seed: 42, mode: "boundary" });
  const invalid = generateFormKiller({ seed: 42, mode: "invalid" });
  const matrix = generateFormKiller({ seed: 42, mode: "matrix" });
  assert.ok(boundary.cases.length >= 4);
  assert.ok(invalid.cases.length >= 4);
  assert.ok(matrix.cases.length >= boundary.cases.length + invalid.cases.length);
  assert.ok(boundary.cases.every((item) => item.mode === "boundary"));
  assert.ok(invalid.cases.every((item) => item.mode === "invalid"));
});

test("form-killer and CLI stay deterministic for seed 42", async () => {
  const a = JSON.stringify(generateFormKiller({ seed: 42, mode: "matrix" }));
  const b = JSON.stringify(generateFormKiller({ seed: 42, mode: "matrix" }));
  assert.equal(a, b);
  const first = await runCli([
    "form-killer",
    "--seed",
    "42",
    "--mode",
    "matrix",
    "--format",
    "json",
  ]);
  const second = await runCli([
    "form-killer",
    "--seed",
    "42",
    "--mode",
    "matrix",
    "--format",
    "json",
  ]);
  assert.equal(first.code, 0, first.stderr);
  assert.equal(first.stdout, second.stdout);
});

test("text-security matrix mode includes 4096-length and DROP TABLE probe", () => {
  const matrix = generateMatrix("text-security", { seed: 42, mode: "matrix" });
  assert.ok(matrix.cases.some((item) => item.value.length === 4096));
  assert.ok(matrix.cases.some((item) => item.value.includes("DROP TABLE users")));
});
