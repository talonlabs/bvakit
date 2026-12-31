import {
  DEFAULT_AS_OF,
  DEFAULT_SEED,
  type DomainName,
  type GenerateOptions,
  type MatrixCase,
  generateFormKiller,
  generateMatrix,
  hashSeed,
} from "@talonlabs/bvakit-core";
import { type FieldMeta, type MatchedDomain, matchFieldDomain } from "./match-field.js";

export type FillMode = "valid" | "boundary" | "invalid";

export interface FieldFillPlan {
  index: number;
  value: string;
  domain: MatchedDomain | "form-killer" | "date" | "number" | null;
  source: "domain" | "form-killer" | "date" | "number" | "generic";
}

export interface DetectedFieldMapping {
  index: number;
  name: string;
  id: string;
  type: string;
  domain: MatchedDomain | null;
}

const DATE_TYPES = new Set(["date", "datetime-local", "month", "week", "time"]);

export function isFillMode(value: unknown): value is FillMode {
  return value === "valid" || value === "boundary" || value === "invalid";
}

function resolveSeed(opts: GenerateOptions): number {
  return hashSeed(opts.seed ?? DEFAULT_SEED);
}

function resolveAsOf(opts: GenerateOptions): string {
  return opts.asOf ?? DEFAULT_AS_OF;
}

function pickCase(cases: MatrixCase[], seed: number, salt: string): MatrixCase {
  const picked = cases[hashSeed(`${seed}:${salt}`) % cases.length];
  if (!picked) {
    throw new Error(`No cases available for ${salt}`);
  }
  return picked;
}

function fieldHaystack(meta: FieldMeta): string {
  return [
    meta.name,
    meta.id,
    meta.type,
    meta.placeholder,
    meta.autocomplete,
    meta.label,
    meta.ariaLabel,
  ]
    .filter((part): part is string => typeof part === "string" && part.length > 0)
    .join(" ")
    .toLowerCase();
}

function filterDomainCases(domain: DomainName, meta: FieldMeta, cases: MatrixCase[]): MatrixCase[] {
  if (domain !== "web_net") {
    return cases;
  }
  const text = fieldHaystack(meta);
  const type = (meta.type ?? "").toLowerCase();
  if (type === "email" || /e-?mail|邮箱/.test(text)) {
    const filtered = cases.filter((item) => item.tags.includes("email"));
    return filtered.length > 0 ? filtered : cases;
  }
  if (type === "url" || /\burl\b|网址|website|homepage/.test(text)) {
    const filtered = cases.filter((item) => item.tags.includes("url"));
    return filtered.length > 0 ? filtered : cases;
  }
  if (/\bipv6\b/.test(text)) {
    const filtered = cases.filter((item) => item.tags.includes("ipv6"));
    return filtered.length > 0 ? filtered : cases;
  }
  if (/\bipv4\b|\bip[\s_-]?addr|\bip\b/.test(text)) {
    const filtered = cases.filter(
      (item) => item.tags.includes("ipv4") || item.tags.includes("ipv6"),
    );
    return filtered.length > 0 ? filtered : cases;
  }
  return cases;
}

function dateValue(type: string, mode: FillMode, asOf: string): string {
  if (type === "datetime-local") {
    if (mode === "valid") {
      return `${asOf}T12:00`;
    }
    if (mode === "boundary") {
      return "2024-02-29T23:59";
    }
    return "2026-02-29T12:00";
  }
  if (type === "month") {
    if (mode === "valid") {
      return asOf.slice(0, 7);
    }
    if (mode === "boundary") {
      return "2024-02";
    }
    return "2026-13";
  }
  if (type === "week") {
    if (mode === "valid") {
      return "2026-W01";
    }
    if (mode === "boundary") {
      return "2026-W53";
    }
    return "2026-W99";
  }
  if (type === "time") {
    if (mode === "valid") {
      return "12:00";
    }
    if (mode === "boundary") {
      return "23:59";
    }
    return "25:61";
  }
  if (mode === "valid") {
    return asOf;
  }
  if (mode === "boundary") {
    return "2024-02-29";
  }
  return "2026-02-29";
}

function numberValue(mode: FillMode, seed: number, asOf: string, salt: string): string {
  const matrix = generateMatrix("finance-time", { seed, asOf, mode });
  const numeric = matrix.cases.filter((item) => /^-?\d+(?:\.\d+)?$/.test(item.value));
  const pool = numeric.length > 0 ? numeric : matrix.cases;
  return pickCase(pool, seed, `number:${salt}:${mode}`).value;
}

export function pickCaseForMode(
  domain: DomainName,
  mode: FillMode,
  opts: GenerateOptions = {},
): MatrixCase {
  const matrix = generateMatrix(domain, { ...opts, mode });
  const picked = matrix.cases[0];
  if (!picked) {
    throw new Error(`No ${mode} cases for ${domain}`);
  }
  return picked;
}

export function valueForCaseId(
  domain: DomainName,
  caseId: string,
  opts: GenerateOptions = {},
): string {
  const matrix = generateMatrix(domain, opts);
  const picked = matrix.cases.find((item) => item.id === caseId);
  if (!picked) {
    throw new Error(`Unknown case ${caseId} in ${domain}`);
  }
  return picked.value;
}

export function detectFieldMapping(fields: FieldMeta[]): DetectedFieldMapping[] {
  return fields.map((field, index) => ({
    index,
    name: field.name ?? "",
    id: field.id ?? "",
    type: field.type ?? "",
    domain: matchFieldDomain(field),
  }));
}

export function valueForField(
  meta: FieldMeta,
  mode: FillMode,
  opts: GenerateOptions = {},
  salt = "",
  mappedDomain?: MatchedDomain | null,
): FieldFillPlan {
  const seed = resolveSeed(opts);
  const asOf = resolveAsOf(opts);
  const type = (meta.type ?? "").toLowerCase();

  if (DATE_TYPES.has(type)) {
    return {
      index: 0,
      value: dateValue(type, mode, asOf),
      domain: "date",
      source: "date",
    };
  }
  if (type === "number") {
    return {
      index: 0,
      value: numberValue(mode, seed, asOf, salt),
      domain: "number",
      source: "number",
    };
  }

  const domain = mappedDomain === undefined ? matchFieldDomain(meta) : mappedDomain;
  if (domain) {
    const matrix = generateMatrix(domain, { seed, asOf, mode });
    const cases = filterDomainCases(domain, meta, matrix.cases);
    const picked = pickCase(cases, seed, `${domain}:${salt}:${mode}`);
    return { index: 0, value: picked.value, domain, source: "domain" };
  }

  if (mode === "valid") {
    const matrix = generateMatrix("text-security", { seed, asOf, mode: "valid" });
    const picked = pickCase(matrix.cases, seed, `generic:${salt}:${mode}`);
    return { index: 0, value: picked.value, domain: "text-security", source: "generic" };
  }

  const killers = generateFormKiller({ seed, asOf, mode });
  const picked = pickCase(killers.cases, seed, `form-killer:${salt}:${mode}`);
  return { index: 0, value: picked.value, domain: "form-killer", source: "form-killer" };
}

export function planFormFill(
  fields: FieldMeta[],
  mode: FillMode,
  opts: GenerateOptions = {},
  mapping?: DetectedFieldMapping[],
): FieldFillPlan[] {
  return fields.map((field, index) => {
    const mapped = mapping?.find((item) => item.index === index);
    const plan = valueForField(
      field,
      mode,
      opts,
      `${index}:${field.name}:${field.id}`,
      mapped?.domain,
    );
    return { ...plan, index };
  });
}
