#!/usr/bin/env node
import { assert, printCommand, runCli, runCliOrThrow } from "../lib/runtime.mjs";

const generateArgs = ["intl_payment", "--seed", "42", "--as-of", "2026-12-29", "--format", "json"];
printCommand(generateArgs);
const generated = runCliOrThrow(generateArgs);
const matrix = JSON.parse(generated.stdout);

assert(matrix.domain === "intl_payment", `expected intl_payment, got ${matrix.domain}`);
assert(matrix.cases.length === 21, `expected 21 payment cases, got ${matrix.cases.length}`);
assert(
  matrix.cases.every((item) => item.region === "global"),
  "every intl_payment case should be tagged region=global",
);

const iban = matrix.cases.find((item) => item.id === "intl_payment-006");
const swift = matrix.cases.find((item) => item.id === "intl_payment-010");
const badIban = matrix.cases.find((item) => item.id === "intl_payment-017");
assert(iban?.expectedValid === true, "intl_payment-006 should be a valid German IBAN");
assert(swift?.expectedValid === true, "intl_payment-010 should be a valid SWIFT/BIC");
assert(badIban?.expectedValid === false, "intl_payment-017 should be an IBAN check-digit failure");

printCommand(["validate", "iban", iban.value]);
const ibanCheck = runCli(["validate", "iban", iban.value]);
assert(ibanCheck.code === 0, `valid IBAN should exit 0, got ${ibanCheck.code}`);
assert(ibanCheck.stdout.startsWith("VALID iban:"), ibanCheck.stdout);

printCommand(["validate", "swift", swift.value]);
const swiftCheck = runCli(["validate", "swift", swift.value]);
assert(swiftCheck.code === 0, `valid SWIFT should exit 0, got ${swiftCheck.code}`);
assert(swiftCheck.stdout.startsWith("VALID swift:"), swiftCheck.stdout);

printCommand(["validate", "iban", badIban.value]);
const badIbanCheck = runCli(["validate", "iban", badIban.value]);
assert(badIbanCheck.code === 1, `invalid IBAN should exit 1, got ${badIbanCheck.code}`);
assert(badIbanCheck.stdout.startsWith("INVALID iban:"), badIbanCheck.stdout);

const globalArgs = ["all", "--region", "global", "--seed", "42", "--format", "json"];
printCommand(globalArgs);
const globalMatrix = JSON.parse(runCliOrThrow(globalArgs).stdout);
const domains = [...new Set(globalMatrix.cases.map((item) => item.domain))];
assert(globalMatrix.region === "global", "all --region global should stamp region=global");
assert(
  globalMatrix.cases.length === 90,
  `expected 90 global cases, got ${globalMatrix.cases.length}`,
);
assert(
  domains.join(",") === "intl_phone,intl_payment,intl_tax_id,web_net,i18n_locale",
  `unexpected global domains: ${domains.join(",")}`,
);

process.stdout.write(
  [
    "demo ok: global intl_payment matrix",
    `  cases=${matrix.cases.length} seed=${matrix.seed} asOf=${matrix.asOf}`,
    `  IBAN ${iban.value} -> ${ibanCheck.stdout.trim()}`,
    `  SWIFT ${swift.value} -> ${swiftCheck.stdout.trim()}`,
    `  bad IBAN ${badIban.value} -> ${badIbanCheck.stdout.trim()}`,
    `  all --region global -> ${globalMatrix.cases.length} cases across ${domains.join(", ")}`,
    "",
  ].join("\n"),
);
