import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { repoRoot } from "./helpers.mjs";

const require = createRequire(join(repoRoot, "apps", "extension", "package.json"));
const esbuild = require("esbuild");

async function loadModule(entry) {
  const dir = mkdtempSync(join(tmpdir(), "bvakit-ext-test-"));
  const outfile = join(dir, "mod.js");
  await esbuild.build({
    entryPoints: [join(repoRoot, "apps", "extension", "src", entry)],
    outfile,
    bundle: true,
    format: "esm",
    platform: "neutral",
    logLevel: "silent",
  });
  try {
    return await import(outfile);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("matchFieldDomain maps Chinese labels and placeholders", async () => {
  const { matchFieldDomain } = await loadModule("match-field.ts");
  assert.equal(matchFieldDomain({ label: "身份证号" }), "idcard");
  assert.equal(matchFieldDomain({ placeholder: "请输入手机号" }), "phone");
  assert.equal(matchFieldDomain({ name: "bankcard" }), "bankcard");
  assert.equal(matchFieldDomain({ label: "银行卡号" }), "bankcard");
  assert.equal(matchFieldDomain({ placeholder: "车牌号" }), "cn_plate");
  assert.equal(matchFieldDomain({ label: "统一社会信用代码" }), "uscc");
  assert.equal(matchFieldDomain({ label: "金额" }), "finance-time");
  assert.equal(matchFieldDomain({ placeholder: "邮箱" }), "web_net");
});

test("matchFieldDomain maps English names, types, and autocomplete", async () => {
  const { matchFieldDomain } = await loadModule("match-field.ts");
  assert.equal(matchFieldDomain({ type: "email" }), "web_net");
  assert.equal(matchFieldDomain({ name: "email" }), "web_net");
  assert.equal(matchFieldDomain({ autocomplete: "email" }), "web_net");
  assert.equal(matchFieldDomain({ name: "phone" }), "phone");
  assert.equal(matchFieldDomain({ type: "tel", placeholder: "+1 415 555 0100" }), "intl_phone");
  assert.equal(matchFieldDomain({ name: "iban" }), "intl_payment");
  assert.equal(matchFieldDomain({ label: "Credit card" }), "intl_payment");
  assert.equal(matchFieldDomain({ name: "ssn" }), "intl_tax_id");
  assert.equal(matchFieldDomain({ type: "url" }), "web_net");
  assert.equal(matchFieldDomain({ name: "ipv4" }), "web_net");
  assert.equal(matchFieldDomain({ name: "fullName", label: "Name" }), "text-security");
  assert.equal(matchFieldDomain({ name: "unrelated_token" }), null);
});

test("pickCaseForMode returns category-aligned matrix values", async () => {
  const { pickCaseForMode } = await loadModule("plan-fill.ts");
  const valid = pickCaseForMode("idcard", "valid", { seed: 42, asOf: "2026-12-29" });
  const boundary = pickCaseForMode("idcard", "boundary", { seed: 42, asOf: "2026-12-29" });
  const invalid = pickCaseForMode("idcard", "invalid", { seed: 42, asOf: "2026-12-29" });
  assert.equal(valid.category, "valid");
  assert.equal(boundary.category, "boundary");
  assert.equal(invalid.category, "invalid");
  assert.equal(valid.value.length, 18);
  assert.notEqual(valid.value, invalid.value);
});
