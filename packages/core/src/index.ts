import { generateBankCardMatrix, synthesizeValidBankCard } from "./domains/bankcard.js";
import { generateCnPlateMatrix, synthesizeValidCnPlate } from "./domains/cn-plate.js";
import { generateCnTravelIdMatrix, synthesizeValidCnTravelId } from "./domains/cn-travel-id.js";
import { generateFinanceTimeMatrix } from "./domains/finance-time.js";
import { generateI18nLocaleMatrix, synthesizeValidI18nLocale } from "./domains/i18n-locale.js";
import { generateIdCardMatrix, synthesizeValidIdCard } from "./domains/idcard.js";
import { generateIntlPaymentMatrix, synthesizeValidIntlPayment } from "./domains/intl-payment.js";
import { generateIntlPhoneMatrix, synthesizeValidIntlPhone } from "./domains/intl-phone.js";
import { generateIntlTaxIdMatrix, synthesizeValidIntlTaxId } from "./domains/intl-tax-id.js";
import { generatePhoneMatrix, synthesizeValidPhone } from "./domains/phone.js";
import { generateTextSecurityMatrix } from "./domains/text-security.js";
import { generateUsccMatrix, synthesizeValidUscc } from "./domains/uscc.js";
import { generateWebNetMatrix, synthesizeValidWebNet } from "./domains/web-net.js";
import { formatCsv } from "./formatters/csv.js";
import { formatJson } from "./formatters/json.js";
import { formatPlaywright } from "./formatters/playwright.js";
import { formatSql } from "./formatters/sql.js";
import { formatTable } from "./formatters/table.js";
import { applyGenerateMode } from "./mode.js";
import { createRng, hashSeed } from "./prng.js";
import {
  type BatchOutput,
  type BatchSchema,
  type CaseCategory,
  DEFAULT_AS_OF,
  DEFAULT_SEED,
  DOMAINS,
  type DomainName,
  type FormatOptions,
  type GenerateMode,
  type GenerateOptions,
  type MatrixCase,
  type MatrixFormat,
  type MatrixOutput,
  type Region,
  type ValidationResult,
  domainsForRegion,
  isDomainName,
  isGenerateMode,
  isRegion,
  normalizeDomain,
  normalizeValidator,
} from "./types.js";
import { validateBankCard } from "./validators/bankcard.js";
import { validateCnPlate } from "./validators/cn-plate.js";
import { validateCnTravelId } from "./validators/cn-travel-id.js";
import { validateFinanceTime } from "./validators/finance-time.js";
import { validateI18nLocale } from "./validators/i18n-locale.js";
import { validateIdCard } from "./validators/idcard.js";
import {
  validateCard,
  validateIban,
  validateIntlPayment,
  validateSwift,
} from "./validators/intl-payment.js";
import { validateIntlPhone } from "./validators/intl-phone.js";
import {
  validateEuVat,
  validateIntlTaxId,
  validateUsEin,
  validateUsSsn,
} from "./validators/intl-tax-id.js";
import { validatePhone } from "./validators/phone.js";
import { validateTextSecurity } from "./validators/text-security.js";
import { validateUscc } from "./validators/uscc.js";
import { validateEmail, validateIp, validateUrl, validateWebNet } from "./validators/web-net.js";

export type {
  BatchFieldSchema,
  BatchOutput,
  BatchRow,
  BatchSchema,
  CaseCategory,
  DomainName,
  FormatOptions,
  GenerateMode,
  GenerateOptions,
  MatrixCase,
  MatrixFormat,
  MatrixOutput,
  Region,
  ValidationResult,
  ValidatorName,
} from "./types.js";
export type { FromSchemaOptions, FromSchemaOutput, SchemaFixtureCase } from "./schema/generate.js";
export {
  DEFAULT_AS_OF,
  DEFAULT_SEED,
  DOMAIN_LABELS,
  DOMAIN_REGIONS,
  DOMAINS,
  GENERATE_MODES,
  REGIONS,
  VALIDATORS,
  domainsForRegion,
  isDomainName,
  isGenerateMode,
  isRegion,
  isValidatorName,
  normalizeDomain,
  normalizeValidator,
  regionForDomain,
} from "./types.js";
export { generateFormKiller } from "./form-killer.js";
export { formatFromSchema, fromSchema, parseSchemaDocument } from "./schema/index.js";
export { createRng, hashSeed, SeededRng } from "./prng.js";
export {
  csvEscape,
  formatCsv,
  formatJson,
  formatPlaywright,
  formatSql,
  formatTable,
} from "./formatters/index.js";
export {
  cardBrand,
  composeIban,
  corruptIbanCheckDigits,
  dutchVatValid,
  frenchVatKey,
  germanVatCheckDigit,
  hasFourByteUtf8,
  hasZeroWidth,
  ibanCheckDigits,
  ibanMod97,
  idCardCheckDigit,
  luhnCheckDigit,
  luhnChecksumValid,
  usccCheckChar,
  utf8ByteLength,
  validateBankCard,
  validateCard,
  validateCnPlate,
  validateCnTravelId,
  validateEmail,
  validateEuVat,
  validateFinanceTime,
  validateI18nLocale,
  validateIban,
  validateIdCard,
  validateIntlPayment,
  validateIntlPhone,
  validateIntlTaxId,
  validateIp,
  validatePhone,
  validateSwift,
  validateTextSecurity,
  validateUrl,
  validateUsEin,
  validateUsSsn,
  validateUscc,
  validateWebNet,
} from "./validators/index.js";

interface ResolvedOptions {
  seed: number;
  asOf: string;
  only?: CaseCategory[];
  region?: Region;
  mode?: GenerateMode;
}

function resolveOptions(opts: GenerateOptions = {}): ResolvedOptions {
  const seed = hashSeed(opts.seed ?? DEFAULT_SEED);
  const asOf = opts.asOf ?? DEFAULT_AS_OF;
  const resolved: ResolvedOptions = { seed, asOf };
  if (opts.only) {
    resolved.only = opts.only;
  }
  if (opts.region) {
    resolved.region = opts.region;
  }
  if (opts.mode) {
    if (!isGenerateMode(opts.mode)) {
      throw new Error(`Unknown mode: ${opts.mode}`);
    }
    resolved.mode = opts.mode;
  }
  return resolved;
}

function filterCases(cases: MatrixCase[], only?: CaseCategory[]): MatrixCase[] {
  if (!only || only.length === 0) {
    return cases;
  }
  const allow = new Set(only);
  return cases.filter((item) => allow.has(item.category));
}

function matrixFor(domain: DomainName, resolved: ResolvedOptions): MatrixOutput {
  const rng = createRng(`${resolved.seed}:${domain}:${resolved.asOf}`);
  let cases: MatrixCase[];
  switch (domain) {
    case "idcard":
      cases = generateIdCardMatrix(rng, resolved.asOf);
      break;
    case "phone":
      cases = generatePhoneMatrix(rng);
      break;
    case "bankcard":
      cases = generateBankCardMatrix(rng);
      break;
    case "uscc":
      cases = generateUsccMatrix(rng);
      break;
    case "cn_plate":
      cases = generateCnPlateMatrix(rng);
      break;
    case "cn_travel_id":
      cases = generateCnTravelIdMatrix(rng, resolved.asOf);
      break;
    case "intl_phone":
      cases = generateIntlPhoneMatrix(rng);
      break;
    case "intl_payment":
      cases = generateIntlPaymentMatrix(rng, resolved.asOf);
      break;
    case "intl_tax_id":
      cases = generateIntlTaxIdMatrix(rng);
      break;
    case "web_net":
      cases = generateWebNetMatrix();
      break;
    case "i18n_locale":
      cases = generateI18nLocaleMatrix();
      break;
    case "finance-time":
      cases = generateFinanceTimeMatrix(resolved.asOf);
      break;
    case "text-security":
      cases = generateTextSecurityMatrix();
      break;
    default: {
      const exhaustive: never = domain;
      throw new Error(`Unsupported domain: ${exhaustive}`);
    }
  }
  const output: MatrixOutput = {
    domain,
    seed: resolved.seed,
    asOf: resolved.asOf,
    generatedAt: `${resolved.asOf}T00:00:00.000Z`,
    cases: filterCases(cases, resolved.only),
  };
  return applyGenerateMode(output, resolved.mode);
}

export function generateMatrix(domain: string, opts: GenerateOptions = {}): MatrixOutput {
  const normalized = normalizeDomain(domain);
  if (!normalized || normalized === "all") {
    throw new Error(`Unknown domain: ${domain}`);
  }
  return matrixFor(normalized, resolveOptions(opts));
}

export function generateAll(opts: GenerateOptions = {}): MatrixOutput {
  const resolved = resolveOptions(opts);
  if (resolved.region && !isRegion(resolved.region)) {
    throw new Error(`Unknown region: ${resolved.region}`);
  }
  const domains = domainsForRegion(resolved.region);
  const cases = domains.flatMap((domain) => matrixFor(domain, resolved).cases);
  const output: MatrixOutput = {
    domain: "all",
    seed: resolved.seed,
    asOf: resolved.asOf,
    generatedAt: `${resolved.asOf}T00:00:00.000Z`,
    cases,
  };
  if (resolved.region) {
    output.region = resolved.region;
  }
  return applyGenerateMode(output, resolved.mode);
}

function fieldDomain(schemaValue: BatchSchema[string]): {
  domain: DomainName;
  category?: CaseCategory;
} {
  if (typeof schemaValue === "string") {
    const normalized = normalizeDomain(schemaValue);
    if (!normalized || normalized === "all") {
      throw new Error(`Unknown batch domain: ${schemaValue}`);
    }
    return { domain: normalized };
  }
  return schemaValue;
}

function synthesizeField(
  domain: DomainName,
  seed: number,
  asOf: string,
  category?: CaseCategory,
): string {
  const rng = createRng(seed);
  if (category && category !== "valid") {
    const matrix = generateMatrix(domain, { seed, asOf, only: [category] });
    const picked = matrix.cases[rng.int(0, Math.max(0, matrix.cases.length - 1))];
    if (!picked) {
      throw new Error(`No cases for ${domain}/${category}`);
    }
    return picked.value;
  }
  switch (domain) {
    case "idcard":
      return synthesizeValidIdCard(rng);
    case "phone":
      return synthesizeValidPhone(rng);
    case "bankcard":
      return synthesizeValidBankCard(rng);
    case "uscc":
      return synthesizeValidUscc(rng);
    case "cn_plate":
      return synthesizeValidCnPlate(rng);
    case "cn_travel_id":
      return synthesizeValidCnTravelId(rng);
    case "intl_phone":
      return synthesizeValidIntlPhone(rng);
    case "intl_payment":
      return synthesizeValidIntlPayment(rng);
    case "intl_tax_id":
      return synthesizeValidIntlTaxId(rng);
    case "web_net":
      return synthesizeValidWebNet();
    case "i18n_locale":
      return synthesizeValidI18nLocale();
    case "finance-time":
      return rng.pick(["0.00", "0.01", "19.99", "100.00"]);
    case "text-security":
      return rng.pick(["测试用户", "Ada Lovelace", "𠮷田", "Order-42"]);
    default: {
      const exhaustive: never = domain;
      throw new Error(`Unsupported domain: ${exhaustive}`);
    }
  }
}

export function generateBatch(
  schema: BatchSchema,
  count: number,
  opts: GenerateOptions = {},
): BatchOutput {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error("generateBatch count must be a positive integer");
  }
  const resolved = resolveOptions(opts);
  const fields = Object.keys(schema);
  const rows = [];
  for (let index = 0; index < count; index += 1) {
    const values: Record<string, string> = {};
    for (const field of fields) {
      const spec = schema[field];
      if (spec === undefined) {
        throw new Error(`Missing schema for field ${field}`);
      }
      const parsed = fieldDomain(spec);
      const fieldSeed = hashSeed(`${resolved.seed}:${index}:${field}:${parsed.domain}`);
      values[field] = synthesizeField(parsed.domain, fieldSeed, resolved.asOf, parsed.category);
    }
    rows.push({ index, values });
  }
  return {
    seed: resolved.seed,
    asOf: resolved.asOf,
    count,
    schema,
    rows,
  };
}

export function validateValue(domain: string, value: string): ValidationResult {
  const normalized = normalizeValidator(domain);
  if (!normalized) {
    throw new Error(`Unknown domain: ${domain}`);
  }
  switch (normalized) {
    case "idcard":
      return validateIdCard(value);
    case "phone":
      return validatePhone(value);
    case "bankcard":
      return validateBankCard(value);
    case "uscc":
      return validateUscc(value);
    case "cn_plate":
      return validateCnPlate(value);
    case "cn_travel_id":
      return validateCnTravelId(value);
    case "intl_phone":
      return validateIntlPhone(value);
    case "intl_payment":
      return validateIntlPayment(value);
    case "iban":
      return validateIban(value);
    case "swift":
      return validateSwift(value);
    case "card":
      return validateCard(value);
    case "intl_tax_id":
      return validateIntlTaxId(value);
    case "us_ssn":
      return validateUsSsn(value);
    case "us_ein":
      return validateUsEin(value);
    case "eu_vat":
      return validateEuVat(value);
    case "web_net":
      return validateWebNet(value);
    case "email":
      return validateEmail(value);
    case "ip":
      return validateIp(value);
    case "url":
      return validateUrl(value);
    case "i18n_locale":
      return validateI18nLocale(value);
    case "finance-time":
      return validateFinanceTime(value);
    case "text-security":
      return validateTextSecurity(value);
    default: {
      const exhaustive: never = normalized;
      throw new Error(`Unsupported domain: ${exhaustive}`);
    }
  }
}

export function formatMatrix(
  matrix: MatrixOutput,
  format: MatrixFormat,
  opts: FormatOptions = {},
): string {
  switch (format) {
    case "json":
      return formatJson(matrix);
    case "csv":
      return formatCsv(matrix);
    case "sql":
      return formatSql(matrix, opts.table ?? "test_data");
    case "playwright":
      return formatPlaywright(matrix);
    case "table":
      return formatTable(matrix);
    default: {
      const exhaustive: never = format;
      throw new Error(`Unsupported format: ${exhaustive}`);
    }
  }
}
