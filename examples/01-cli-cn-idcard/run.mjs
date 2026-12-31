#!/usr/bin/env node
import { assert, printCommand, runCli, runCliOrThrow } from "../lib/runtime.mjs";

const generateArgs = ["idcard", "--seed", "42", "--as-of", "2026-12-29", "--format", "json"];
printCommand(generateArgs);
const generated = runCliOrThrow(generateArgs);
const matrix = JSON.parse(generated.stdout);

assert(matrix.domain === "idcard", `expected domain idcard, got ${matrix.domain}`);
assert(matrix.seed === 42, `expected seed 42, got ${matrix.seed}`);
assert(matrix.asOf === "2026-12-29", `expected asOf 2026-12-29, got ${matrix.asOf}`);
assert(matrix.cases.length === 22, `expected 22 idcard cases, got ${matrix.cases.length}`);
assert(
  matrix.cases.every((item) => item.region === "cn"),
  "every idcard case should be tagged region=cn",
);

const valid = matrix.cases.find((item) => item.id === "idcard-001");
const before18 = matrix.cases.find((item) => item.id === "idcard-004");
const exact18 = matrix.cases.find((item) => item.id === "idcard-005");
const after18 = matrix.cases.find((item) => item.id === "idcard-006");
const badCheck = matrix.cases.find((item) => item.id === "idcard-011");
assert(valid?.expectedValid === true, "idcard-001 should be a valid 18-digit ID");
assert(before18?.label === "One day before 18th birthday", "missing 18th-birthday boundary");
assert(exact18?.label === "Exact 18th birthday", "missing exact 18th birthday");
assert(after18?.label === "One day after 18th birthday", "missing day-after 18th birthday");
assert(badCheck?.expectedValid === false, "idcard-011 should be an invalid check digit");

printCommand(["validate", "idcard", valid.value]);
const validCheck = runCli(["validate", "idcard", valid.value]);
assert(validCheck.code === 0, `valid ID should exit 0, got ${validCheck.code}`);
assert(validCheck.stdout.startsWith("VALID idcard:"), validCheck.stdout);

printCommand(["validate", "idcard", badCheck.value]);
const invalidCheck = runCli(["validate", "idcard", badCheck.value]);
assert(invalidCheck.code === 1, `invalid ID should exit 1, got ${invalidCheck.code}`);
assert(invalidCheck.stdout.startsWith("INVALID idcard:"), invalidCheck.stdout);

process.stdout.write(
  [
    "demo ok: China domestic idcard matrix",
    `  cases=${matrix.cases.length} seed=${matrix.seed} asOf=${matrix.asOf}`,
    `  valid ${valid.value} -> ${validCheck.stdout.trim()}`,
    `  invalid ${badCheck.value} -> ${invalidCheck.stdout.trim()}`,
    `  age gates: ${before18.value} / ${exact18.value} / ${after18.value}`,
    "",
  ].join("\n"),
);
