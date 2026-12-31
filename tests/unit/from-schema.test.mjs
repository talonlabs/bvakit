import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  fromSchema,
  parseSchemaDocument,
  validateBankCard,
  validateIdCard,
  validatePhone,
  validateUscc,
} from "../../packages/core/dist/index.js";
import { runCli, sha256 } from "./helpers.mjs";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");
const userSchema = JSON.parse(readFileSync(join(fixtures, "user.schema.json"), "utf8"));
const cycleSchema = JSON.parse(readFileSync(join(fixtures, "cycle.schema.json"), "utf8"));
const openapiYaml = readFileSync(join(fixtures, "openapi-users.yaml"), "utf8");

test("from-schema valid records honor types, formats, enums, and Chinese hints", () => {
  const result = fromSchema(userSchema, { seed: 42, mode: "valid" });
  assert.equal(result.mode, "valid");
  assert.ok(Array.isArray(result.records));
  assert.ok(result.records.length >= 1);
  const record = result.records[0];
  assert.equal(typeof record.id, "string");
  assert.match(record.id, /^[0-9a-f-]{36}$/i);
  assert.match(record.email, /@/);
  assert.equal(typeof record.age, "number");
  assert.ok(record.age >= 0 && record.age <= 120);
  assert.equal(validatePhone(record.mobile).valid, true, record.mobile);
  if (record.idCard) {
    assert.equal(validateIdCard(record.idCard).valid, true, record.idCard);
  }
  if (record.uscc) {
    assert.equal(validateUscc(record.uscc).valid, true, record.uscc);
  }
  if (record.bankCard) {
    assert.equal(validateBankCard(record.bankCard).valid, true, record.bankCard);
  }
  if (record.role) {
    assert.ok(["admin", "user", "guest"].includes(record.role));
  }
  if (record.nickname) {
    assert.ok(record.nickname.length >= 2 && record.nickname.length <= 16);
  }
  if (record.address) {
    assert.equal(typeof record.address.city, "string");
  }
});

test("from-schema boundary and invalid modes emit labeled fixture cases", () => {
  const boundary = fromSchema(userSchema, { seed: 42, mode: "boundary" });
  const invalid = fromSchema(userSchema, { seed: 42, mode: "invalid" });
  const matrix = fromSchema(userSchema, { seed: 42, mode: "matrix" });
  for (const bundle of [boundary, invalid, matrix]) {
    assert.ok(bundle.cases.length >= 4);
    for (const item of bundle.cases) {
      assert.equal(typeof item.caseId, "string");
      assert.equal(typeof item.mode, "string");
      assert.ok("targetField" in item);
      assert.equal(typeof item.kind, "string");
      assert.equal(typeof item.expectValid, "boolean");
      assert.ok("payload" in item);
    }
  }
  assert.ok(boundary.cases.some((item) => item.kind.includes("min") || item.kind.includes("max")));
  assert.ok(invalid.cases.some((item) => item.kind === "missing-required"));
  assert.ok(invalid.cases.some((item) => item.kind === "wrong-type"));
  assert.ok(
    invalid.cases.some(
      (item) =>
        typeof item.payload === "object" &&
        item.payload !== null &&
        JSON.stringify(item.payload).includes("<script>alert(1)</script>"),
    ),
  );
  assert.ok(matrix.cases.some((item) => item.mode === "valid"));
  assert.ok(matrix.cases.some((item) => item.mode === "boundary"));
  assert.ok(matrix.cases.some((item) => item.mode === "invalid"));
});

test("from-schema is deterministic for seed 42 across modes", () => {
  for (const mode of ["valid", "boundary", "invalid", "matrix"]) {
    const a = JSON.stringify(fromSchema(userSchema, { seed: 42, mode }));
    const b = JSON.stringify(fromSchema(userSchema, { seed: 42, mode }));
    assert.equal(a, b);
    assert.equal(sha256(a), sha256(b));
  }
});

test("OpenAPI YAML parsing selects schema, operation, and path", () => {
  const doc = parseSchemaDocument(openapiYaml, "openapi-users.yaml");
  const bySchema = fromSchema(doc, { seed: 42, mode: "valid", schema: "CreateUser" });
  assert.equal(validatePhone(bySchema.records[0].phone).valid, true);
  const byOp = fromSchema(doc, { seed: 42, mode: "valid", operation: "createUser" });
  assert.equal(typeof byOp.records[0].email, "string");
  const byPath = fromSchema(doc, { seed: 42, mode: "valid", path: "/users" });
  assert.equal(typeof byPath.records[0].email, "string");
});

test("local $ref resolves and circular $ref does not recurse forever", () => {
  const started = Date.now();
  const result = fromSchema(cycleSchema, { seed: 42, mode: "valid" });
  assert.ok(Date.now() - started < 1000);
  assert.equal(typeof result.records[0].name, "string");
});

test("remote and file-traversal $ref values are rejected", () => {
  assert.throws(
    () => fromSchema({ $ref: "https://example.com/schema.json" }, { seed: 42 }),
    /remote|external|refus/i,
  );
  assert.throws(
    () => fromSchema({ $ref: "file:///etc/passwd" }, { seed: 42 }),
    /remote|external|file|refus/i,
  );
  assert.throws(
    () => fromSchema({ $ref: "../secret.json" }, { seed: 42 }),
    /remote|external|traversal|refus|local/i,
  );
});

test("prototype-polluting property names are rejected", () => {
  const polluted = JSON.parse(
    '{"type":"object","properties":{"__proto__":{"type":"string"},"name":{"type":"string"}}}',
  );
  assert.throws(() => fromSchema(polluted, { seed: 42, mode: "valid" }), /prototype|pollut|refus/i);
  assert.equal(Object.prototype.polluted, undefined);
});

test("YAML block mappings reject prototype-polluting keys before assignment", () => {
  const keys = ["__proto__", "constructor", "prototype"];
  for (const key of keys) {
    const nested = `type: object\nproperties:\n  ${key}:\n    pollutedKey: yes\n`;
    const topLevel = `${key}:\n  pollutedKey: yes\ntype: object\n`;
    const flow = `type: object\nproperties: {"${key}": {"pollutedKey": true}}\n`;
    const flowBare = `type: object\nproperties: {${key}: {pollutedKey: true}}\n`;
    for (const yaml of [nested, topLevel, flow, flowBare]) {
      assert.throws(
        () => parseSchemaDocument(yaml, "evil.yaml"),
        /prototype|pollut|refus/i,
        `expected ${key} to be rejected in ${JSON.stringify(yaml)}`,
      );
    }
  }
  assert.equal(Object.prototype.pollutedKey, undefined);
  const probe = {};
  assert.equal(Object.getPrototypeOf(probe), Object.prototype);
});

test("$ref to inherited Object.prototype names is unresolvable", () => {
  assert.throws(
    () =>
      fromSchema(
        { $ref: "#/components/schemas/toString", components: { schemas: {} } },
        { seed: 42 },
      ),
    /Unresolvable \$ref/,
  );
  assert.throws(
    () => fromSchema({ $ref: "#/definitions/toString", definitions: {} }, { seed: 42 }),
    /Unresolvable \$ref/,
  );
});

test("unsafe YAML tags are rejected", () => {
  assert.throws(
    () => parseSchemaDocument("foo: !!js/function 'function () { return 1 }'\n", "bad.yaml"),
    /unsafe|tag|refus|yaml/i,
  );
});

test("CLI from-schema supports json, jsonl, out, and determinism", async () => {
  const schemaPath = join(fixtures, "user.schema.json");
  const yamlPath = join(fixtures, "openapi-users.yaml");
  const first = await runCli([
    "from-schema",
    schemaPath,
    "--seed",
    "42",
    "--mode",
    "matrix",
    "--format",
    "json",
  ]);
  const second = await runCli([
    "from-schema",
    schemaPath,
    "--seed",
    "42",
    "--mode",
    "matrix",
    "--format",
    "json",
  ]);
  assert.equal(first.code, 0, first.stderr);
  assert.equal(first.stdout, second.stdout);
  const parsed = JSON.parse(first.stdout);
  assert.ok(parsed.cases.length >= 4);

  const jsonl = await runCli([
    "from-schema",
    schemaPath,
    "--seed",
    "42",
    "--mode",
    "invalid",
    "--format",
    "jsonl",
  ]);
  assert.equal(jsonl.code, 0, jsonl.stderr);
  const lines = jsonl.stdout.trim().split("\n");
  assert.ok(lines.length >= 2);
  JSON.parse(lines[0]);

  const yaml = await runCli([
    "from-schema",
    yamlPath,
    "--schema",
    "User",
    "--seed",
    "42",
    "--mode",
    "valid",
    "--format",
    "json",
  ]);
  assert.equal(yaml.code, 0, yaml.stderr);
  const yamlParsed = JSON.parse(yaml.stdout);
  assert.match(yamlParsed.records[0].id, /^[0-9a-f-]{36}$/i);

  const dir = mkdtempSync(join(tmpdir(), "bvakit-from-schema-"));
  const outFile = join(dir, "fixtures.json");
  try {
    const written = await runCli([
      "from-schema",
      schemaPath,
      "--seed",
      "42",
      "--mode",
      "valid",
      "--format",
      "json",
      "--out",
      outFile,
    ]);
    assert.equal(written.code, 0, written.stderr);
    assert.equal(written.stdout, "");
    const fileParsed = JSON.parse(readFileSync(outFile, "utf8"));
    assert.equal(fileParsed.mode, "valid");
    assert.ok(fileParsed.records.length >= 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
