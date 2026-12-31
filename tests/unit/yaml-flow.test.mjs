import assert from "node:assert/strict";
import test from "node:test";
import { parseSchemaDocument } from "../../packages/core/dist/index.js";
import { parseSafeYaml } from "../../packages/core/dist/schema/yaml.js";

function jsonClone(value) {
  return JSON.parse(JSON.stringify(value));
}

test("top-level flow YAML objects parse as mappings", () => {
  const parsed = parseSafeYaml("{type: object, properties: {name: {type: string}}}");
  assert.deepEqual(jsonClone(parsed), {
    type: "object",
    properties: { name: { type: "string" } },
  });
  const fromDoc = parseSchemaDocument(
    "{type: object, properties: {name: {type: string}}}",
    "schema.yaml",
  );
  assert.deepEqual(jsonClone(fromDoc), jsonClone(parsed));
});

test("top-level flow YAML arrays parse as sequences", () => {
  const parsed = parseSafeYaml("[{type: string}, {type: number}]");
  assert.deepEqual(jsonClone(parsed), [{ type: "string" }, { type: "number" }]);
});

test("sequence items that are flow objects parse as mappings", () => {
  const parsed = parseSafeYaml('allOf:\n  - {"type": "object"}\n  - {type: string}\n');
  assert.deepEqual(jsonClone(parsed), {
    allOf: [{ type: "object" }, { type: "string" }],
  });
});

test("top-level flow YAML rejects prototype-polluting keys", () => {
  const samples = [
    '{"__proto__": null}',
    "{__proto__: null}",
    '{"constructor": {"prototype": {"polluted": true}}}',
    "{prototype: {polluted: true}}",
  ];
  for (const yaml of samples) {
    assert.throws(() => parseSafeYaml(yaml), /prototype|pollut|refus/i, yaml);
    assert.throws(() => parseSchemaDocument(yaml, "evil.yaml"), /prototype|pollut|refus/i, yaml);
  }
  assert.equal(Object.prototype.polluted, undefined);
  const probe = {};
  assert.equal(Object.getPrototypeOf(probe), Object.prototype);
});

test("sequence-item flow YAML rejects prototype-polluting keys", () => {
  const samples = [
    'allOf:\n  - {"__proto__": null}\n',
    "allOf:\n  - {__proto__: null}\n",
    'allOf:\n  - {"constructor": {"prototype": {"pollutedKey": true}}}\n',
    "items:\n  - {prototype: {pollutedKey: true}}\n",
  ];
  for (const yaml of samples) {
    assert.throws(() => parseSafeYaml(yaml), /prototype|pollut|refus/i, yaml);
    assert.throws(() => parseSchemaDocument(yaml, "evil.yaml"), /prototype|pollut|refus/i, yaml);
  }
  assert.equal(Object.prototype.pollutedKey, undefined);
});
