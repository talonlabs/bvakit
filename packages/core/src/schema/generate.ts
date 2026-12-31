import { synthesizeValidBankCard } from "../domains/bankcard.js";
import { synthesizeValidIdCard } from "../domains/idcard.js";
import { synthesizeValidPhone } from "../domains/phone.js";
import { synthesizeValidUscc } from "../domains/uscc.js";
import { generateFormKillerCases } from "../form-killer.js";
import { type SeededRng, createRng, hashSeed } from "../prng.js";
import { DEFAULT_AS_OF, DEFAULT_SEED, type GenerateMode, isGenerateMode } from "../types.js";
import { parseSchemaDocument } from "./load.js";
import { type SchemaSelection, selectSchema } from "./openapi.js";
import { type RefContext, resolveSchema } from "./ref.js";
import { asRecord, assertSafeValue, isDangerousKey } from "./safe.js";

const MAX_GEN_DEPTH = 12;
const XSS_PROBE = "<script>alert(1)</script>";
const SQLI_PROBE = "' OR '1'='1";

export interface FromSchemaOptions extends SchemaSelection {
  seed?: number | string;
  asOf?: string;
  mode?: GenerateMode;
}

export interface SchemaFixtureCase {
  caseId: string;
  mode: Exclude<GenerateMode, "matrix">;
  targetField: string | null;
  kind: string;
  expectValid: boolean;
  payload: unknown;
  reason: string;
}

export interface FromSchemaOutput {
  seed: number;
  asOf: string;
  mode: GenerateMode;
  schemaName: string;
  records: unknown[];
  cases: SchemaFixtureCase[];
}

interface GenContext {
  root: Record<string, unknown>;
  rng: SeededRng;
  asOf: string;
  depth: number;
  refStack: string[];
}

type CnHint = "idcard" | "phone" | "uscc" | "bankcard";

function detectCnHint(name: string, schema: Record<string, unknown>): CnHint | undefined {
  const hay =
    `${name} ${String(schema["description"] ?? "")} ${String(schema["title"] ?? "")} ${String(schema["pattern"] ?? "")}`.toLowerCase();
  if (/(idcard|id_card|identity|身份证|居民身份证)/.test(hay)) {
    return "idcard";
  }
  if (/(uscc|credit.?code|统一社会信用|社会信用代码)/.test(hay)) {
    return "uscc";
  }
  if (/(bankcard|bank_card|银行卡|card.?pan|\bpan\b)/.test(hay)) {
    return "bankcard";
  }
  if (/(phone|mobile|手机|手机号)/.test(hay)) {
    return "phone";
  }
  return undefined;
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function uuidFromRng(rng: SeededRng): string {
  const hex = (length: number): string => {
    let out = "";
    for (let i = 0; i < length; i += 1) {
      out += rng.int(0, 15).toString(16);
    }
    return out;
  };
  return `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;
}

function resolveNode(schema: unknown, ctx: GenContext): Record<string, unknown> {
  const refCtx: RefContext = { root: ctx.root, stack: ctx.refStack, depth: ctx.depth };
  return resolveSchema(schema, refCtx);
}

function schemaType(schema: Record<string, unknown>): string {
  const type = schema["type"];
  if (typeof type === "string") {
    return type;
  }
  if (Array.isArray(type)) {
    const first = type.find((item) => item !== "null");
    return typeof first === "string" ? first : "string";
  }
  if (schema["properties"] !== undefined) {
    return "object";
  }
  if (schema["items"] !== undefined) {
    return "array";
  }
  if (schema["enum"] !== undefined) {
    return "string";
  }
  return "string";
}

function generateString(name: string, schema: Record<string, unknown>, ctx: GenContext): string {
  const hint = detectCnHint(name, schema);
  if (hint === "idcard") {
    return synthesizeValidIdCard(ctx.rng);
  }
  if (hint === "phone") {
    return synthesizeValidPhone(ctx.rng);
  }
  if (hint === "uscc") {
    return synthesizeValidUscc(ctx.rng);
  }
  if (hint === "bankcard") {
    return synthesizeValidBankCard(ctx.rng);
  }
  const format = typeof schema["format"] === "string" ? schema["format"] : "";
  if (format === "email") {
    return `qa${ctx.rng.int(10, 99)}@example.com`;
  }
  if (format === "uri" || format === "url") {
    return `https://example.com/qa/${ctx.rng.int(1, 999)}`;
  }
  if (format === "uuid") {
    return uuidFromRng(ctx.rng);
  }
  if (format === "date") {
    return "1990-05-12";
  }
  if (format === "date-time") {
    return `${ctx.asOf}T00:00:00Z`;
  }
  const minLength = typeof schema["minLength"] === "number" ? schema["minLength"] : 1;
  const maxLength =
    typeof schema["maxLength"] === "number" ? schema["maxLength"] : Math.max(minLength, 8);
  const length = Math.min(maxLength, Math.max(minLength, Math.min(8, maxLength)));
  const alphabet = "abcdefghijklmnopqrstuvwxyz";
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += alphabet[ctx.rng.int(0, alphabet.length - 1)] ?? "a";
  }
  if (out.length < minLength) {
    out = out.padEnd(minLength, "a");
  }
  return out.slice(0, maxLength);
}

function generateNumber(
  schema: Record<string, unknown>,
  integer: boolean,
  ctx: GenContext,
): number {
  const minimum = typeof schema["minimum"] === "number" ? schema["minimum"] : undefined;
  const maximum = typeof schema["maximum"] === "number" ? schema["maximum"] : undefined;
  let exclusiveMin: number | undefined;
  let exclusiveMax: number | undefined;
  if (typeof schema["exclusiveMinimum"] === "number") {
    exclusiveMin = schema["exclusiveMinimum"];
  } else if (schema["exclusiveMinimum"] === true && minimum !== undefined) {
    exclusiveMin = minimum;
  }
  if (typeof schema["exclusiveMaximum"] === "number") {
    exclusiveMax = schema["exclusiveMaximum"];
  } else if (schema["exclusiveMaximum"] === true && maximum !== undefined) {
    exclusiveMax = maximum;
  }
  let low = minimum ?? 1;
  let high = maximum ?? (minimum !== undefined ? minimum + 10 : 10);
  if (exclusiveMin !== undefined) {
    low = exclusiveMin + (integer ? 1 : 0.1);
  }
  if (exclusiveMax !== undefined) {
    high = exclusiveMax - (integer ? 1 : 0.1);
  }
  if (high < low) {
    high = low;
  }
  if (integer) {
    return ctx.rng.int(Math.ceil(low), Math.floor(high));
  }
  const span = high - low;
  return Number((low + ctx.rng.next() * span).toFixed(4));
}

function generateValidValue(name: string, schemaNode: unknown, ctx: GenContext): unknown {
  if (ctx.depth > MAX_GEN_DEPTH) {
    return null;
  }
  const schema = resolveNode(schemaNode, ctx);
  if (schema["x-bvakit-circular"] === true || schema["x-bvakit-depthCapped"] === true) {
    return { name: "cycle" };
  }
  if (Array.isArray(schema["enum"]) && schema["enum"].length > 0) {
    return schema["enum"][ctx.rng.int(0, schema["enum"].length - 1)];
  }
  if (schema["const"] !== undefined) {
    return schema["const"];
  }
  const type = schemaType(schema);
  if (type === "object") {
    return generateValidObject(schema, ctx);
  }
  if (type === "array") {
    const minItems = typeof schema["minItems"] === "number" ? schema["minItems"] : 1;
    const maxItems =
      typeof schema["maxItems"] === "number" ? schema["maxItems"] : Math.max(minItems, 1);
    const count = Math.min(maxItems, Math.max(minItems, 1));
    const items = schema["items"] ?? { type: "string" };
    const out: unknown[] = [];
    for (let i = 0; i < count; i += 1) {
      out.push(generateValidValue(`${name}[]`, items, { ...ctx, depth: ctx.depth + 1 }));
    }
    return out;
  }
  if (type === "integer") {
    return generateNumber(schema, true, ctx);
  }
  if (type === "number") {
    return generateNumber(schema, false, ctx);
  }
  if (type === "boolean") {
    return true;
  }
  if (type === "null") {
    return null;
  }
  return generateString(name, schema, ctx);
}

function generateValidObject(
  schema: Record<string, unknown>,
  ctx: GenContext,
): Record<string, unknown> {
  const properties = asRecord(schema["properties"]) ?? {};
  const required = Array.isArray(schema["required"])
    ? schema["required"].filter((item): item is string => typeof item === "string")
    : Object.keys(properties);
  const out: Record<string, unknown> = {};
  const names = [...new Set([...required, ...Object.keys(properties)])];
  for (const name of names) {
    if (isDangerousKey(name)) {
      throw new Error(`Refusing prototype-polluting key "${name}"`);
    }
    const child = properties[name];
    if (child === undefined) {
      continue;
    }
    out[name] = generateValidValue(name, child, { ...ctx, depth: ctx.depth + 1 });
  }
  return out;
}

function nextCaseId(prefix: string, index: number): string {
  return `${prefix}-${String(index).padStart(3, "0")}`;
}

function setField(payload: unknown, field: string, value: unknown): unknown {
  const copy = cloneJson(payload);
  const record = asRecord(copy);
  if (!record) {
    return value;
  }
  record[field] = value;
  return record;
}

function deleteField(payload: unknown, field: string): unknown {
  const copy = cloneJson(payload);
  const record = asRecord(copy);
  if (record) {
    delete record[field];
  }
  return copy;
}

function collectBoundaryCases(
  valid: unknown,
  schema: Record<string, unknown>,
  ctx: GenContext,
): SchemaFixtureCase[] {
  const cases: SchemaFixtureCase[] = [];
  const properties = asRecord(schema["properties"]) ?? {};
  let index = 1;
  const push = (
    targetField: string | null,
    kind: string,
    payload: unknown,
    expectValid: boolean,
    reason: string,
  ): void => {
    cases.push({
      caseId: nextCaseId("boundary", index),
      mode: "boundary",
      targetField,
      kind,
      expectValid,
      payload,
      reason,
    });
    index += 1;
  };

  for (const [name, node] of Object.entries(properties)) {
    if (isDangerousKey(name)) {
      throw new Error(`Refusing prototype-polluting key "${name}"`);
    }
    const child = resolveNode(node, ctx);
    const type = schemaType(child);
    if (type === "string") {
      if (typeof child["minLength"] === "number") {
        push(
          name,
          "minLength",
          setField(valid, name, "a".repeat(child["minLength"])),
          true,
          `${name} at minLength`,
        );
      }
      if (typeof child["maxLength"] === "number") {
        push(
          name,
          "maxLength",
          setField(valid, name, "b".repeat(child["maxLength"])),
          true,
          `${name} at maxLength`,
        );
      }
      push(name, "unicode-cjk", setField(valid, name, "𠮷"), true, `${name} rare CJK`);
      push(name, "unicode-emoji", setField(valid, name, "👨‍👩‍👧‍👦"), true, `${name} ZWJ emoji`);
      if (child["format"] === "date" || child["format"] === "date-time") {
        push(
          name,
          "leap-day",
          setField(valid, name, child["format"] === "date" ? "2024-02-29" : "2024-02-29T23:59:59Z"),
          true,
          `${name} leap-day boundary`,
        );
        push(
          name,
          "timezone",
          setField(valid, name, "2026-12-29T00:00:00+14:00"),
          child["format"] === "date-time",
          `${name} timezone +14:00`,
        );
      }
    }
    if (type === "integer" || type === "number") {
      if (typeof child["minimum"] === "number") {
        push(name, "minimum", setField(valid, name, child["minimum"]), true, `${name} at minimum`);
      }
      if (typeof child["maximum"] === "number") {
        push(name, "maximum", setField(valid, name, child["maximum"]), true, `${name} at maximum`);
      }
      if (typeof child["exclusiveMinimum"] === "number") {
        const value =
          type === "integer" ? child["exclusiveMinimum"] + 1 : child["exclusiveMinimum"] + 0.0001;
        push(
          name,
          "exclusiveMinimum",
          setField(valid, name, value),
          true,
          `${name} just above exclusiveMinimum`,
        );
      }
      if (typeof child["exclusiveMaximum"] === "number") {
        const value =
          type === "integer" ? child["exclusiveMaximum"] - 1 : child["exclusiveMaximum"] - 0.0001;
        push(
          name,
          "exclusiveMaximum",
          setField(valid, name, value),
          true,
          `${name} just below exclusiveMaximum`,
        );
      }
    }
    if (type === "array") {
      const minItems = typeof child["minItems"] === "number" ? child["minItems"] : 0;
      const maxItems = typeof child["maxItems"] === "number" ? child["maxItems"] : minItems;
      push(
        name,
        "minItems",
        setField(
          valid,
          name,
          Array.from({ length: minItems }, () => "a"),
        ),
        true,
        `${name} at minItems`,
      );
      push(
        name,
        "maxItems",
        setField(
          valid,
          name,
          Array.from({ length: maxItems }, () => "b"),
        ),
        true,
        `${name} at maxItems`,
      );
      push(name, "empty-array", setField(valid, name, []), minItems === 0, `${name} empty array`);
    }
  }

  const killers = generateFormKillerCases().filter((item) =>
    ["length-256", "fullwidth", "leap-year", "y2038"].some((tag) => item.tags.includes(tag)),
  );
  const firstString = Object.keys(properties).find((name) => {
    const child = resolveNode(properties[name], ctx);
    return schemaType(child) === "string";
  });
  if (firstString) {
    for (const killer of killers) {
      push(
        firstString,
        `form-killer:${killer.tags[0] ?? "vector"}`,
        setField(valid, firstString, killer.value),
        false,
        killer.label,
      );
    }
  }
  return cases;
}

function collectInvalidCases(
  valid: unknown,
  schema: Record<string, unknown>,
  ctx: GenContext,
): SchemaFixtureCase[] {
  const cases: SchemaFixtureCase[] = [];
  const properties = asRecord(schema["properties"]) ?? {};
  const required = Array.isArray(schema["required"])
    ? schema["required"].filter((item): item is string => typeof item === "string")
    : [];
  let index = 1;
  const push = (
    targetField: string | null,
    kind: string,
    payload: unknown,
    reason: string,
  ): void => {
    cases.push({
      caseId: nextCaseId("invalid", index),
      mode: "invalid",
      targetField,
      kind,
      expectValid: false,
      payload,
      reason,
    });
    index += 1;
  };

  for (const field of required) {
    push(field, "missing-required", deleteField(valid, field), `Missing required field ${field}`);
  }

  for (const [name, node] of Object.entries(properties)) {
    if (isDangerousKey(name)) {
      throw new Error(`Refusing prototype-polluting key "${name}"`);
    }
    const child = resolveNode(node, ctx);
    const type = schemaType(child);
    if (type === "number" || type === "integer") {
      push(
        name,
        "wrong-type",
        setField(valid, name, "not-a-number"),
        `${name} should reject a string`,
      );
      push(name, "null", setField(valid, name, null), `${name} should reject null`);
      if (typeof child["minimum"] === "number") {
        push(
          name,
          "below-minimum",
          setField(valid, name, child["minimum"] - 1),
          `${name} below minimum`,
        );
      }
      if (typeof child["maximum"] === "number") {
        push(
          name,
          "above-maximum",
          setField(valid, name, child["maximum"] + 1),
          `${name} above maximum`,
        );
      }
    } else if (type === "string") {
      push(name, "wrong-type", setField(valid, name, 12345), `${name} should reject a number`);
      push(name, "null", setField(valid, name, null), `${name} should reject null`);
      if (typeof child["minLength"] === "number" && child["minLength"] > 0) {
        push(
          name,
          "below-minLength",
          setField(valid, name, "x".repeat(Math.max(0, child["minLength"] - 1))),
          `${name} shorter than minLength`,
        );
      }
      if (typeof child["maxLength"] === "number") {
        push(
          name,
          "above-maxLength",
          setField(valid, name, "y".repeat(child["maxLength"] + 1)),
          `${name} longer than maxLength`,
        );
      }
      if (typeof child["format"] === "string") {
        push(
          name,
          "invalid-format",
          setField(valid, name, "not-a-valid-format"),
          `${name} invalid ${child["format"]}`,
        );
      }
      if (Array.isArray(child["enum"])) {
        push(
          name,
          "invalid-enum",
          setField(valid, name, "__not_in_enum__"),
          `${name} value outside enum`,
        );
      }
      push(name, "xss-probe", setField(valid, name, XSS_PROBE), `${name} XSS test probe string`);
      push(name, "sqli-probe", setField(valid, name, SQLI_PROBE), `${name} SQLi test probe string`);
    } else if (type === "boolean") {
      push(name, "wrong-type", setField(valid, name, "true"), `${name} should reject a string`);
    } else if (type === "array") {
      push(
        name,
        "wrong-type",
        setField(valid, name, "not-an-array"),
        `${name} should reject a string`,
      );
    } else if (type === "object") {
      push(
        name,
        "wrong-type",
        setField(valid, name, "not-an-object"),
        `${name} should reject a string`,
      );
    }
  }
  return cases;
}

function wrapValidCase(record: unknown): SchemaFixtureCase {
  return {
    caseId: "valid-001",
    mode: "valid",
    targetField: null,
    kind: "valid",
    expectValid: true,
    payload: record,
    reason: "Valid fixture honoring schema constraints",
  };
}

export function fromSchema(document: unknown, opts: FromSchemaOptions = {}): FromSchemaOutput {
  const parsed = typeof document === "string" ? parseSchemaDocument(document) : document;
  assertSafeValue(parsed);
  const root = asRecord(parsed);
  if (!root) {
    throw new Error("Schema document must be a JSON object");
  }
  const modeRaw = opts.mode ?? "valid";
  if (!isGenerateMode(modeRaw)) {
    throw new Error(`Unknown mode: ${String(modeRaw)}`);
  }
  const seed = hashSeed(opts.seed ?? DEFAULT_SEED);
  const asOf = opts.asOf ?? DEFAULT_AS_OF;
  const selected = selectSchema(root, {
    ...(opts.schema ? { schema: opts.schema } : {}),
    ...(opts.operation ? { operation: opts.operation } : {}),
    ...(opts.path ? { path: opts.path } : {}),
  });
  const ctx: GenContext = {
    root,
    rng: createRng(`${seed}:from-schema:${selected.name}:${asOf}`),
    asOf,
    depth: 0,
    refStack: [],
  };
  const schema = resolveNode(selected.schema, ctx);
  const record = generateValidValue(selected.name, schema, ctx);
  const validCase = wrapValidCase(record);
  const boundary = collectBoundaryCases(record, schema, ctx);
  const invalid = collectInvalidCases(record, schema, ctx);

  let cases: SchemaFixtureCase[];
  let records: unknown[];
  if (modeRaw === "valid") {
    cases = [validCase];
    records = [record];
  } else if (modeRaw === "boundary") {
    cases = boundary;
    records = boundary.map((item) => item.payload);
  } else if (modeRaw === "invalid") {
    cases = invalid;
    records = invalid.map((item) => item.payload);
  } else {
    cases = [validCase, ...boundary, ...invalid];
    records = [record];
  }

  return {
    seed,
    asOf,
    mode: modeRaw,
    schemaName: selected.name,
    records,
    cases,
  };
}

export function formatFromSchema(output: FromSchemaOutput, format: "json" | "jsonl"): string {
  if (format === "jsonl") {
    const rows = output.mode === "valid" ? output.records : output.cases;
    return `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;
  }
  return `${JSON.stringify(output, null, 2)}\n`;
}
