export const DEFAULT_AS_OF = "2026-12-29";
export const DEFAULT_SEED = 42;

export const REGIONS = ["cn", "global", "universal"] as const;
export type Region = (typeof REGIONS)[number];

export const DOMAINS = [
  "idcard",
  "phone",
  "bankcard",
  "uscc",
  "cn_plate",
  "cn_travel_id",
  "intl_phone",
  "intl_payment",
  "intl_tax_id",
  "web_net",
  "i18n_locale",
  "finance-time",
  "text-security",
] as const;

export type DomainName = (typeof DOMAINS)[number];

export const DOMAIN_REGIONS: Record<DomainName, Region> = {
  idcard: "cn",
  phone: "cn",
  bankcard: "cn",
  uscc: "cn",
  cn_plate: "cn",
  cn_travel_id: "cn",
  intl_phone: "global",
  intl_payment: "global",
  intl_tax_id: "global",
  web_net: "global",
  i18n_locale: "global",
  "finance-time": "universal",
  "text-security": "universal",
};

export const DOMAIN_LABELS: Record<DomainName, { zh: string; en: string }> = {
  idcard: { zh: "身份证", en: "ID card" },
  phone: { zh: "手机号", en: "Mobile" },
  bankcard: { zh: "银行卡", en: "Bank card" },
  uscc: { zh: "统一社会信用代码", en: "USCC" },
  cn_plate: { zh: "机动车号牌", en: "CN plate" },
  cn_travel_id: { zh: "通行证/护照", en: "Travel ID" },
  intl_phone: { zh: "国际电话", en: "E.164 phone" },
  intl_payment: { zh: "国际支付", en: "Cards / IBAN / SWIFT" },
  intl_tax_id: { zh: "税号", en: "SSN / EIN / VAT" },
  web_net: { zh: "邮箱与网络", en: "Email / IP / URL" },
  i18n_locale: { zh: "货币与区域", en: "Currency / locale" },
  "finance-time": { zh: "金额与时间", en: "Money / time" },
  "text-security": { zh: "文本与安全", en: "Text / security" },
};

export const VALIDATORS = [
  "idcard",
  "phone",
  "bankcard",
  "uscc",
  "cn_plate",
  "cn_travel_id",
  "intl_phone",
  "intl_payment",
  "iban",
  "swift",
  "card",
  "intl_tax_id",
  "us_ssn",
  "us_ein",
  "eu_vat",
  "web_net",
  "email",
  "ip",
  "url",
  "i18n_locale",
  "finance-time",
  "text-security",
] as const;

export type ValidatorName = (typeof VALIDATORS)[number];

export type CaseCategory = "valid" | "boundary" | "invalid" | "security";

export const GENERATE_MODES = ["valid", "boundary", "invalid", "matrix"] as const;
export type GenerateMode = (typeof GENERATE_MODES)[number];

export type MatrixFormat = "table" | "json" | "csv" | "sql" | "playwright";

export interface MatrixCase {
  id: string;
  domain: DomainName;
  region: Region;
  category: CaseCategory;
  label: string;
  value: string;
  expectedValid: boolean;
  ruleRef: string;
  tags: string[];
  meta: Record<string, unknown>;
  caseId?: string;
  mode?: Exclude<GenerateMode, "matrix">;
  expectValid?: boolean;
  reason?: string;
}

export interface MatrixOutput {
  domain: DomainName | "all" | "form-killer";
  seed: number;
  asOf: string;
  generatedAt: string;
  region?: Region;
  mode?: GenerateMode;
  cases: MatrixCase[];
}

export interface GenerateOptions {
  seed?: number | string;
  asOf?: string;
  only?: CaseCategory[];
  region?: Region;
  mode?: GenerateMode;
}

export interface FormatOptions {
  table?: string;
}

export interface ValidationResult {
  domain: ValidatorName;
  value: string;
  valid: boolean;
  reason: string;
}

export type BatchFieldSchema =
  | DomainName
  | {
      domain: DomainName;
      category?: CaseCategory;
    };

export type BatchSchema = Record<string, BatchFieldSchema>;

export interface BatchRow {
  index: number;
  values: Record<string, string>;
}

export interface BatchOutput {
  seed: number;
  asOf: string;
  count: number;
  schema: BatchSchema;
  rows: BatchRow[];
}

export function isRegion(value: string): value is Region {
  return (REGIONS as readonly string[]).includes(value);
}

export function isDomainName(value: string): value is DomainName {
  return (DOMAINS as readonly string[]).includes(value);
}

export function isValidatorName(value: string): value is ValidatorName {
  return (VALIDATORS as readonly string[]).includes(value);
}

export function isGenerateMode(value: string): value is GenerateMode {
  return (GENERATE_MODES as readonly string[]).includes(value);
}

function aliasKeys(value: string): string[] {
  const lower = value.trim().toLowerCase();
  const hyphen = lower.replaceAll("_", "-");
  const underscore = lower.replaceAll("-", "_");
  return [...new Set([lower, hyphen, underscore])];
}

export function normalizeDomain(value: string): DomainName | "all" | undefined {
  for (const key of aliasKeys(value)) {
    if (key === "all") {
      return "all";
    }
    if (isDomainName(key)) {
      return key;
    }
  }
  return undefined;
}

export function normalizeValidator(value: string): ValidatorName | undefined {
  for (const key of aliasKeys(value)) {
    if (isValidatorName(key)) {
      return key;
    }
  }
  return undefined;
}

export function domainsForRegion(region?: Region): DomainName[] {
  if (!region) {
    return [...DOMAINS];
  }
  return DOMAINS.filter((domain) => DOMAIN_REGIONS[domain] === region);
}

export function regionForDomain(domain: DomainName): Region {
  return DOMAIN_REGIONS[domain];
}
