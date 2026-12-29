import type { SeededRng } from "../prng.js";
import type { CaseCategory, DomainName, MatrixCase } from "../types.js";
import { regionForDomain } from "../types.js";

export const SAMPLE_AREAS = ["110101", "310101", "440106", "510104", "330106", "320102"] as const;

export function makeCase(
  domain: DomainName,
  index: number,
  category: CaseCategory,
  label: string,
  value: string,
  expectedValid: boolean,
  ruleRef: string,
  tags: string[] = [],
  meta: Record<string, unknown> = {},
): MatrixCase {
  return {
    id: `${domain}-${String(index).padStart(3, "0")}`,
    domain,
    region: regionForDomain(domain),
    category,
    label,
    value,
    expectedValid,
    ruleRef,
    tags,
    meta,
  };
}

export function pickArea(rng: SeededRng): string {
  return rng.pick(SAMPLE_AREAS);
}

export function offsetCheckDigit(check: string): string {
  if (check === "X") {
    return "0";
  }
  const n = Number(check);
  return String((n + 1) % 10);
}

export function groupByFour(value: string): string {
  return value.replace(/(.{4})/g, "$1 ").trim();
}

export function offsetLastDigit(value: string): string {
  const last = value.slice(-1);
  const next = String((Number(last) + 1) % 10);
  return `${value.slice(0, -1)}${next}`;
}
