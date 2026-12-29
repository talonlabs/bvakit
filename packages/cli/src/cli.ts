#!/usr/bin/env node
import {
  type CaseCategory,
  DEFAULT_AS_OF,
  DEFAULT_SEED,
  type MatrixFormat,
  type Region,
  formatMatrix,
  generateAll,
  generateMatrix,
  isRegion,
  normalizeDomain,
  validateValue,
} from "@talonlabs/bvakit-core";
import { flagBool, flagString, parseArgs } from "./args.js";
import { startMcpServer } from "./mcp.js";

const HELP = `bvakit 0.1.0 — QA equivalence / boundary / negative test-data factory

Usage:
  bvakit <domain|all> [--matrix] [--seed 42] [--as-of 2026-12-29]
         [--region cn|global|universal]
         [--only valid,boundary,invalid,security]
         [--format table|json|csv|sql|playwright] [--table test_data]
  bvakit validate <domain> <value> [--format json]
  bvakit mcp

Domains: idcard, phone, bankcard, uscc, cn_plate, cn_travel_id,
         intl_phone, intl_payment, intl_tax_id, web_net, i18n_locale,
         finance-time, text-security, all
Validators: idcard, phone, bankcard, uscc, cn_plate, cn_travel_id, intl_phone,
            iban, swift, card, us_ssn, us_ein, eu_vat, email, ip, url
`;

function parseOnly(value: string | undefined): CaseCategory[] | undefined {
  if (!value) {
    return undefined;
  }
  const allowed: CaseCategory[] = ["valid", "boundary", "invalid", "security"];
  const parts = value.split(",").map((item) => item.trim()) as CaseCategory[];
  for (const part of parts) {
    if (!allowed.includes(part)) {
      throw new Error(`Unknown category: ${part}`);
    }
  }
  return parts;
}

function parseFormat(value: string | undefined, fallback: MatrixFormat): MatrixFormat {
  const format = (value ?? fallback) as MatrixFormat;
  const allowed: MatrixFormat[] = ["table", "json", "csv", "sql", "playwright"];
  if (!allowed.includes(format)) {
    throw new Error(`Unknown format: ${format}`);
  }
  return format;
}

function main(argv: string[]): number {
  const parsed = parseArgs(argv);
  if (parsed.flags["help"] === true || parsed.flags["h"] === true || parsed.command === "help") {
    process.stdout.write(HELP);
    return 0;
  }
  if (!parsed.command) {
    process.stderr.write(HELP);
    return 1;
  }
  if (parsed.command === "mcp") {
    startMcpServer();
    return 0;
  }
  if (parsed.command === "validate") {
    const domain = parsed.positionals[1];
    const value = parsed.positionals[2];
    if (!domain || value === undefined) {
      process.stderr.write("Usage: bvakit validate <domain> <value>\n");
      return 1;
    }
    const result = validateValue(domain, value);
    const format = flagString(parsed.flags, "format");
    if (format === "json") {
      process.stdout.write(`${JSON.stringify(result)}\n`);
    } else {
      process.stdout.write(
        `${result.valid ? "VALID" : "INVALID"} ${result.domain}: ${result.reason}\n`,
      );
    }
    return result.valid ? 0 : 1;
  }

  const domain = normalizeDomain(parsed.command);
  if (!domain) {
    process.stderr.write(`Unknown command or domain: ${parsed.command}\n`);
    return 1;
  }

  const seedRaw = flagString(parsed.flags, "seed");
  const asOf = flagString(parsed.flags, "as-of") ?? DEFAULT_AS_OF;
  const only = parseOnly(flagString(parsed.flags, "only"));
  const format = parseFormat(flagString(parsed.flags, "format"), "table");
  const table = flagString(parsed.flags, "table") ?? "test_data";
  const regionRaw = flagString(parsed.flags, "region");
  if (regionRaw !== undefined && !isRegion(regionRaw)) {
    throw new Error(`Unknown region: ${regionRaw}`);
  }
  const region = regionRaw as Region | undefined;
  const seed =
    seedRaw === undefined
      ? DEFAULT_SEED
      : Number.isFinite(Number(seedRaw))
        ? Number(seedRaw)
        : seedRaw;
  const opts = {
    seed,
    asOf,
    ...(only ? { only } : {}),
    ...(region ? { region } : {}),
  };
  const matrix = domain === "all" ? generateAll(opts) : generateMatrix(domain, opts);
  void flagBool(parsed.flags, "matrix");
  process.stdout.write(formatMatrix(matrix, format, { table }));
  return 0;
}

try {
  const code = main(process.argv.slice(2));
  if (process.argv[2] !== "mcp") {
    process.exitCode = code;
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
