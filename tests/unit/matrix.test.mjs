import assert from "node:assert/strict";
import test from "node:test";
import {
  DOMAINS,
  formatMatrix,
  generateAll,
  generateBatch,
  generateMatrix,
  idCardCheckDigit,
  validateValue,
} from "../../packages/core/dist/index.js";
import { sha256 } from "./helpers.mjs";

const OPTS = { seed: 42, asOf: "2026-12-29" };

test("every expectedValid true case passes reverse validation and every false case fails", () => {
  let assertions = 0;
  for (const domain of DOMAINS) {
    const matrix = generateMatrix(domain, OPTS);
    assert.ok(matrix.cases.length >= 8, `${domain} should emit enough cases`);
    assertions += 1;
    for (const item of matrix.cases) {
      const result = validateValue(domain, item.value);
      assert.equal(
        result.valid,
        item.expectedValid,
        `${item.id} ${item.label} value=${JSON.stringify(item.value)} reason=${result.reason}`,
      );
      assertions += 1;
    }
  }
  assert.ok(assertions >= 80, `expected many reverse-validation assertions, got ${assertions}`);
  console.log(`reverse-validation assertions: ${assertions}`);
});

test("required MVP fixtures exist for every domain", () => {
  const idcard = generateMatrix("idcard", OPTS);
  for (const tag of [
    "male",
    "female",
    "check-x",
    "legacy-15",
    "leap-year",
    "checksum",
    "area-code",
  ]) {
    assert.ok(
      idcard.cases.some((item) => item.tags.includes(tag)),
      `idcard missing tag ${tag}`,
    );
  }
  const phone = generateMatrix("phone", OPTS);
  for (const tag of ["cmcc", "cucc", "ctcc", "cbn", "mvno", "mnp", "e164", "formatted"]) {
    assert.ok(
      phone.cases.some((item) => item.tags.includes(tag)),
      `phone missing tag ${tag}`,
    );
  }
  assert.ok(phone.cases.some((item) => item.meta["carrierOverride"] === "CTCC"));
  const bank = generateMatrix("bankcard", OPTS);
  for (const tag of ["icbc", "abc", "boc", "ccb", "unionpay", "luhn", "formatted"]) {
    assert.ok(
      bank.cases.some((item) => item.tags.includes(tag)),
      `bankcard missing tag ${tag}`,
    );
  }
  const uscc = generateMatrix("uscc", OPTS);
  for (const tag of ["91", "92", "Y", "forbidden", "checksum", "length"]) {
    assert.ok(
      uscc.cases.some((item) => item.tags.includes(tag)),
      `uscc missing tag ${tag}`,
    );
  }
  const finance = generateMatrix("finance-time", OPTS);
  for (const value of [
    "0",
    "0.00",
    "0.01",
    "-0.01",
    "0.1+0.2",
    "19.99*100",
    "99999999.99",
    "90071992547409.91",
    "12.345",
    "2024-02-29T12:00:00+08:00",
    "2026-02-29",
    "2026-12-31T23:59:59+08:00",
    "2027-01-01T00:00:00+08:00",
    "2026-12-29T00:30:00+08:00",
    "2026-03-08T02:30:00",
  ]) {
    assert.ok(
      finance.cases.some((item) => item.value === value),
      `finance-time missing ${value}`,
    );
  }
  const text = generateMatrix("text-security", OPTS);
  for (const tag of ["empty", "cjk", "zwj", "zero-width", "xss", "sqli", "path-traversal"]) {
    assert.ok(
      text.cases.some((item) => item.tags.includes(tag)),
      `text-security missing tag ${tag}`,
    );
  }
  const usccEdge = uscc.cases.find((item) => item.id === "uscc-003");
  assert.ok(usccEdge);
  assert.match(usccEdge.value.slice(2, 8), /^\d{6}$/);
  assert.match(usccEdge.value.slice(8, 17), /[YWU]/);

  for (const id of ["idcard-013", "idcard-014", "idcard-015"]) {
    const item = idcard.cases.find((row) => row.id === id);
    assert.ok(item);
    assert.equal(item.value.slice(17), idCardCheckDigit(item.value.slice(0, 17)));
    const result = validateValue("idcard", item.value);
    assert.equal(result.valid, false);
    assert.match(result.reason, /birth date|Invalid birth date/i);
  }

  const card001 = bank.cases.find((item) => item.id === "bankcard-001")?.value;
  const card005 = bank.cases.find((item) => item.id === "bankcard-005")?.value;
  const card007 = bank.cases.find((item) => item.id === "bankcard-007")?.value;
  const card008 = bank.cases.find((item) => item.id === "bankcard-008")?.value;
  assert.ok(card001 && card005 && card007 && card008);
  assert.notEqual(card001, card008);
  assert.notEqual(card005, card007);

  assert.ok(text.cases.some((item) => item.tags.includes("authorized-testing-only")));
  assert.equal(text.cases.find((item) => item.tags.includes("length-255"))?.value.length, 255);
  assert.equal(text.cases.find((item) => item.tags.includes("length-256"))?.value.length, 256);
  assert.equal(text.cases.find((item) => item.tags.includes("length-1024"))?.value.length, 1024);
  assert.equal(text.cases.find((item) => item.tags.includes("length-65535"))?.value.length, 65535);
});

test("domain case counts meet the MVP minima", () => {
  assert.ok(generateMatrix("idcard", OPTS).cases.length >= 13);
  assert.ok(generateMatrix("phone", OPTS).cases.length >= 12);
  assert.ok(generateMatrix("bankcard", OPTS).cases.length >= 9);
  assert.ok(generateMatrix("uscc", OPTS).cases.length >= 8);
  assert.ok(generateMatrix("finance-time", OPTS).cases.length >= 14);
  assert.ok(generateMatrix("text-security", OPTS).cases.length >= 14);
  assert.ok(generateMatrix("cn_plate", OPTS).cases.length >= 10);
  assert.ok(generateMatrix("cn_travel_id", OPTS).cases.length >= 10);
  assert.ok(generateMatrix("intl_phone", OPTS).cases.length >= 10);
  assert.ok(generateMatrix("intl_payment", OPTS).cases.length >= 14);
  assert.ok(generateMatrix("intl_tax_id", OPTS).cases.length >= 11);
  assert.ok(generateMatrix("web_net", OPTS).cases.length >= 14);
  assert.ok(generateMatrix("i18n_locale", OPTS).cases.length >= 12);
});

test("idcard matrix covers required labels and asOf-locked ages", () => {
  const matrix = generateMatrix("idcard", OPTS);
  const labels = matrix.cases.map((item) => item.label).join(" | ");
  assert.match(labels, /male/i);
  assert.match(labels, /female/i);
  assert.match(labels, /ending in X/i);
  assert.match(labels, /before 18th/i);
  assert.match(labels, /Exact 18th/i);
  assert.match(labels, /after 18th/i);
  assert.match(labels, /60th/);
  assert.match(labels, /65th/);
  assert.ok(matrix.cases.some((item) => item.tags.includes("legacy-15")));
  assert.ok(matrix.cases.some((item) => item.value.includes("20000229")));
  const before = matrix.cases.find((item) => item.label.includes("before 18th"));
  const exact = matrix.cases.find((item) => item.label.includes("Exact 18th"));
  const after = matrix.cases.find((item) => item.label.includes("after 18th"));
  assert.equal(before?.value.slice(6, 14), "20081230");
  assert.equal(exact?.value.slice(6, 14), "20081229");
  assert.equal(after?.value.slice(6, 14), "20081228");
});

test("generateAll concatenates every domain and respects --only filters", () => {
  const all = generateAll(OPTS);
  assert.equal(all.domain, "all");
  assert.ok(all.cases.length >= 150);
  assert.equal(DOMAINS.length, 13);
  const onlyValid = generateMatrix("phone", { ...OPTS, only: ["valid"] });
  assert.ok(onlyValid.cases.every((item) => item.category === "valid"));
  const security = generateMatrix("text-security", { ...OPTS, only: ["security"] });
  assert.equal(security.cases.length, 4);
});

test("same seed and asOf are byte-identical across runs", () => {
  const a = JSON.stringify(generateAll(OPTS));
  const b = JSON.stringify(generateAll(OPTS));
  assert.equal(a, b);
  assert.equal(sha256(a), sha256(b));
  const other = JSON.stringify(generateAll({ seed: 43, asOf: "2026-12-29" }));
  assert.notEqual(sha256(a), sha256(other));
});

test("changing asOf changes idcard age-boundary values", () => {
  const a = generateMatrix("idcard", { seed: 42, asOf: "2026-12-29" });
  const b = generateMatrix("idcard", { seed: 42, asOf: "2026-12-30" });
  const birthA = a.cases.find((item) => item.label.includes("Exact 18th"))?.value.slice(6, 14);
  const birthB = b.cases.find((item) => item.label.includes("Exact 18th"))?.value.slice(6, 14);
  assert.equal(birthA, "20081229");
  assert.equal(birthB, "20081230");
});

test("formatters emit JSON, RFC 4180 CSV, SQL, and Playwright fixtures", () => {
  const matrix = generateMatrix("text-security", OPTS);
  const json = formatMatrix(matrix, "json");
  assert.equal(JSON.parse(json).domain, "text-security");

  const csv = formatMatrix(matrix, "csv");
  assert.match(csv, /^id,domain,region,category,label,value/);
  assert.ok(csv.includes("\r\n"));
  assert.ok(
    csv.includes('"<script>alert(1)</script>"') || csv.includes("<script>alert(1)</script>"),
  );

  const sql = formatMatrix(matrix, "sql", { table: "qa_cases" });
  assert.match(sql, /INSERT INTO qa_cases/);
  assert.ok(sql.includes("'' OR ''1''=''1'") || sql.includes("' OR '1'='1"));

  const fixture = formatMatrix(matrix, "playwright");
  assert.match(fixture, /export const bvakitMatrix/);
  assert.match(fixture, /as const/);
});

test("CSV escaping doubles quotes and wraps commas", () => {
  const matrix = generateMatrix("text-security", OPTS);
  const csv = formatMatrix(matrix, "csv");
  const withMeta = matrix.cases.find((item) => Object.keys(item.meta).length > 0);
  assert.ok(withMeta);
  const metaJson = JSON.stringify(withMeta.meta);
  assert.ok(metaJson.includes('"'));
  assert.ok(csv.includes(`"${metaJson.replaceAll('"', '""')}"`));
});

test("generateBatch is deterministic and synthesizes valid field values", () => {
  const schema = { id: "idcard", mobile: "phone", pan: "bankcard", credit: "uscc" };
  const a = generateBatch(schema, 5, OPTS);
  const b = generateBatch(schema, 5, OPTS);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.equal(a.rows.length, 5);
  for (const row of a.rows) {
    assert.equal(validateValue("idcard", row.values.id).valid, true);
    assert.equal(validateValue("phone", row.values.mobile).valid, true);
    assert.equal(validateValue("bankcard", row.values.pan).valid, true);
    assert.equal(validateValue("uscc", row.values.credit).valid, true);
  }
});

test("validateValue rejects unknown domains", () => {
  assert.throws(() => validateValue("unknown", "x"));
});
