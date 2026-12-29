import type { ValidationResult } from "../types.js";

const UNEXPECTED_ZERO_WIDTH = /[\u200B\u200C\uFEFF\u2060]/;
const ANY_ZERO_WIDTH = /\u200B|\u200C|\u200D|\uFEFF|\u2060/;
const SECURITY_PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: "xss", re: /<\s*script|javascript:|onerror\s*=|onload\s*=/i },
  { name: "sqli", re: /('\s*or\s+'?\d|union\s+select|drop\s+table|--\s*$)/i },
  { name: "path-traversal", re: /\.\.[\\/]|%2e%2e%2f/i },
];

export function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (const ch of value) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp <= 0x7f) {
      bytes += 1;
    } else if (cp <= 0x7ff) {
      bytes += 2;
    } else if (cp <= 0xffff) {
      bytes += 3;
    } else {
      bytes += 4;
    }
  }
  return bytes;
}

export function hasZeroWidth(value: string): boolean {
  return ANY_ZERO_WIDTH.test(value);
}

export function hasFourByteUtf8(value: string): boolean {
  for (const ch of value) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && cp > 0xffff) {
      return true;
    }
  }
  return false;
}

export function validateTextSecurity(value: string): ValidationResult {
  if (value.length === 0) {
    return fail(value, "Empty string is not accepted as required text");
  }
  if (value.trim().length === 0) {
    return fail(value, "Whitespace-only text is not accepted as required text");
  }
  if (UNEXPECTED_ZERO_WIDTH.test(value)) {
    return fail(value, "Text contains zero-width or BOM characters");
  }
  if (value.length > 1024) {
    return fail(value, `Text length ${value.length} exceeds 1024`);
  }
  for (const pattern of SECURITY_PATTERNS) {
    if (pattern.re.test(value)) {
      return fail(value, `Security probe matched: ${pattern.name}`);
    }
  }
  return {
    domain: "text-security",
    value,
    valid: true,
    reason: "Text is non-empty, within length, and free of listed probes",
  };
}

function fail(value: string, reason: string): ValidationResult {
  return { domain: "text-security", value, valid: false, reason };
}
