import { asRecord, assertSafeValue, parseSafeJson } from "./safe.js";
import { parseSafeYaml } from "./yaml.js";

export function parseSchemaDocument(text: string, filename = "schema.json"): unknown {
  const lower = filename.toLowerCase();
  const trimmed = text.trim();
  let parsed: unknown;
  if (
    lower.endsWith(".yaml") ||
    lower.endsWith(".yml") ||
    (!trimmed.startsWith("{") && !trimmed.startsWith("["))
  ) {
    parsed = parseSafeYaml(text);
  } else {
    parsed = parseSafeJson(text);
  }
  if (!asRecord(parsed)) {
    throw new Error("Schema document must parse to an object");
  }
  assertSafeValue(parsed);
  return parsed;
}
