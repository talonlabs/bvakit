import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { repoRoot } from "./helpers.mjs";

const dist = join(repoRoot, "apps", "extension", "dist");
const ALLOWED_PERMISSIONS = ["activeTab", "contextMenus", "scripting", "storage"];

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function collectReferencedFiles(manifest) {
  const files = new Set();
  if (manifest.background?.service_worker) {
    files.add(manifest.background.service_worker);
  }
  if (manifest.action?.default_popup) {
    files.add(manifest.action.default_popup);
  }
  for (const size of Object.values(manifest.icons ?? {})) {
    files.add(size);
  }
  for (const size of Object.values(manifest.action?.default_icon ?? {})) {
    files.add(size);
  }
  if (Array.isArray(manifest.content_scripts)) {
    for (const script of manifest.content_scripts) {
      for (const js of script.js ?? []) {
        files.add(js);
      }
      for (const css of script.css ?? []) {
        files.add(css);
      }
    }
  }
  return [...files];
}

test("extension source manifest is MV3 with zero broad host permissions", () => {
  const manifestPath = join(repoRoot, "apps", "extension", "manifest.json");
  assert.equal(existsSync(manifestPath), true, "apps/extension/manifest.json must exist");
  const manifest = readJson(manifestPath);
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual([...(manifest.permissions ?? [])].sort(), [...ALLOWED_PERMISSIONS].sort());
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.optional_host_permissions, undefined);
  const blob = JSON.stringify(manifest);
  assert.equal(blob.includes("<all_urls>"), false);
  assert.equal(blob.includes("*://*/*"), false);
  assert.equal(manifest.content_scripts, undefined);
});

test("built extension dist contains every manifest-referenced file", () => {
  const manifestPath = join(dist, "manifest.json");
  assert.equal(existsSync(manifestPath), true, "run pnpm run build:extension first");
  const manifest = readJson(manifestPath);
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual([...(manifest.permissions ?? [])].sort(), [...ALLOWED_PERMISSIONS].sort());
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(JSON.stringify(manifest).includes("<all_urls>"), false);
  for (const rel of collectReferencedFiles(manifest)) {
    assert.equal(existsSync(join(dist, rel)), true, `missing dist file ${rel}`);
  }
  for (const required of ["background.js", "popup.js", "popup.html", "popup.css"]) {
    assert.equal(existsSync(join(dist, required)), true, `missing ${required}`);
  }
  for (const helper of ["inject.js", "match-field.js", "plan-fill.js", ".build-ok"]) {
    assert.equal(existsSync(join(dist, helper)), false, `dist must omit ${helper}`);
  }
  const distNames = readdirSync(dist).sort();
  assert.deepEqual(distNames, [
    "background.js",
    "icons",
    "manifest.json",
    "popup.css",
    "popup.html",
    "popup.js",
  ]);
  const popupHtml = readFileSync(join(dist, "popup.html"), "utf8");
  assert.match(popupHtml, /popup\.js/);
  assert.match(popupHtml, /popup\.css/);
  assert.doesNotMatch(popupHtml, /https?:\/\//);
  const background = readFileSync(join(dist, "background.js"), "utf8");
  const popupJs = readFileSync(join(dist, "popup.js"), "utf8");
  for (const source of [background, popupJs, popupHtml]) {
    assert.doesNotMatch(source, /fonts\.googleapis|cdn\.|unpkg\.com|jsdelivr|chrome\.google\.com/i);
    assert.doesNotMatch(source, /<(?:script|link)[^>]+(?:src|href)=["']https?:\/\//i);
  }
});

function listZipNames(buffer) {
  const names = [];
  let offset = 0;
  while (offset + 30 <= buffer.length) {
    const signature = buffer.readUInt32LE(offset);
    if (signature !== 0x04034b50) {
      break;
    }
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const compressed = buffer.readUInt32LE(offset + 18);
    names.push(buffer.subarray(offset + 30, offset + 30 + nameLen).toString("utf8"));
    offset += 30 + nameLen + extraLen + compressed;
  }
  return names;
}

test("built extension zip artifact name is versioned and gitignored", () => {
  const gitignore = readFileSync(join(repoRoot, ".gitignore"), "utf8");
  assert.match(gitignore, /bvakit-extension-v.*\.zip|\*\.zip|apps\/extension\/\*\.zip/);
  const zipPath = join(repoRoot, "apps", "extension", "bvakit-extension-v0.2.0.zip");
  assert.equal(existsSync(zipPath), true, "build:extension must emit the zip archive");
  const names = listZipNames(readFileSync(zipPath)).sort();
  assert.equal(names.includes("manifest.json"), true);
  assert.equal(names.includes("background.js"), true);
  assert.equal(names.includes("popup.js"), true);
  assert.equal(names.includes("popup.html"), true);
  assert.equal(names.includes("popup.css"), true);
  assert.equal(
    names.some((name) => name.startsWith("icons/")),
    true,
  );
  for (const helper of ["inject.js", "match-field.js", "plan-fill.js", ".build-ok"]) {
    assert.equal(names.includes(helper), false, `zip must omit ${helper}`);
  }
});
