import { applyGenerateMode } from "./mode.js";
import { hashSeed } from "./prng.js";
import {
  DEFAULT_AS_OF,
  DEFAULT_SEED,
  type GenerateMode,
  type MatrixCase,
  type MatrixOutput,
} from "./types.js";

function repeatChar(ch: string, length: number): string {
  return ch.repeat(length);
}

function killerCase(
  index: number,
  category: MatrixCase["category"],
  label: string,
  value: string,
  expectedValid: boolean,
  tags: string[],
): MatrixCase {
  return {
    id: `form-killer-${String(index).padStart(3, "0")}`,
    domain: "text-security",
    region: "universal",
    category,
    label,
    value,
    expectedValid,
    ruleRef: "form-killer",
    tags,
    meta: tags.includes("authorized-testing-only") ? { warning: "authorized-testing-only" } : {},
  };
}

export function generateFormKillerCases(): MatrixCase[] {
  return [
    killerCase(1, "boundary", "Overlong string length 256", repeatChar("a", 256), false, [
      "length-256",
      "overlong",
    ]),
    killerCase(2, "boundary", "Overlong string length 1024", repeatChar("b", 1024), false, [
      "length-1024",
      "overlong",
    ]),
    killerCase(3, "boundary", "Overlong string length 4096", repeatChar("c", 4096), false, [
      "length-4096",
      "overlong",
    ]),
    killerCase(4, "invalid", "Empty string", "", false, ["empty"]),
    killerCase(5, "boundary", "Whitespace-only ASCII spaces", "   ", false, ["whitespace"]),
    killerCase(6, "boundary", "Full-width spaces only", "\u3000", false, [
      "fullwidth",
      "whitespace",
    ]),
    killerCase(7, "boundary", "Rare CJK Extension B U+20000", "\u{20000}", true, [
      "cjk",
      "extension-b",
    ]),
    killerCase(8, "boundary", "Rare CJK 𠮷 U+20BB7", "𠮷", true, ["cjk", "extension-b"]),
    killerCase(9, "boundary", "ZWJ family emoji sequence", "👨‍👩‍👧‍👦", true, ["emoji", "zwj"]),
    killerCase(10, "boundary", "Regional-indicator flag emoji", "🇨🇳", true, ["emoji", "flag"]),
    killerCase(
      11,
      "boundary",
      "Leap-day timestamp 2024-02-29T23:59:59Z",
      "2024-02-29T23:59:59Z",
      true,
      ["leap-year", "timezone"],
    ),
    killerCase(12, "boundary", "Non-leap February end 2025-02-28", "2025-02-28", true, [
      "date",
      "non-leap",
    ]),
    killerCase(13, "boundary", "Unix epoch 1970-01-01T00:00:00Z", "1970-01-01T00:00:00Z", true, [
      "epoch",
      "timezone",
    ]),
    killerCase(
      14,
      "boundary",
      "32-bit time_t max 2038-01-19T03:14:07Z",
      "2038-01-19T03:14:07Z",
      true,
      ["y2038", "timezone"],
    ),
    killerCase(15, "boundary", "Timezone offset +14:00", "2026-12-29T00:00:00+14:00", true, [
      "timezone",
      "plus-14",
    ]),
    killerCase(16, "boundary", "Timezone offset -12:00", "2026-12-29T00:00:00-12:00", true, [
      "timezone",
      "minus-12",
    ]),
    killerCase(
      17,
      "security",
      "XSS test probe string (authorized testing only)",
      "<script>alert(1)</script>",
      false,
      ["authorized-testing-only", "xss"],
    ),
    killerCase(
      18,
      "security",
      "SQL injection test probe string (authorized testing only)",
      "' OR '1'='1",
      false,
      ["authorized-testing-only", "sqli"],
    ),
    killerCase(
      19,
      "security",
      "SQL DROP TABLE test probe string (authorized testing only)",
      '"; DROP TABLE users; --',
      false,
      ["authorized-testing-only", "sqli"],
    ),
  ];
}

export interface FormKillerOptions {
  seed?: number | string;
  asOf?: string;
  mode?: GenerateMode;
}

export function generateFormKiller(opts: FormKillerOptions = {}): MatrixOutput {
  const seed = hashSeed(opts.seed ?? DEFAULT_SEED);
  const asOf = opts.asOf ?? DEFAULT_AS_OF;
  const mode = opts.mode ?? "matrix";
  const output: MatrixOutput = {
    domain: "form-killer",
    seed,
    asOf,
    generatedAt: `${asOf}T00:00:00.000Z`,
    cases: generateFormKillerCases(),
  };
  return applyGenerateMode(output, mode);
}
