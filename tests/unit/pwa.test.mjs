import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { gzipSync } from "node:zlib";
import { repoRoot } from "./helpers.mjs";

const webRoot = join(repoRoot, "apps", "web");
const dist = join(webRoot, "dist");

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      walk(full, acc);
    } else {
      acc.push(full);
    }
  }
  return acc;
}

test("web source includes PWA manifest, theme color, and offline service worker", () => {
  const html = readFileSync(join(webRoot, "index.html"), "utf8");
  assert.match(html, /rel="manifest"/);
  assert.match(html, /name="theme-color"/);
  assert.match(html, /apple-touch-icon|rel="icon"/);
  const manifestPath = join(webRoot, "public", "manifest.webmanifest");
  assert.equal(existsSync(manifestPath), true);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.display, "standalone");
  assert.equal(typeof manifest.name, "string");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);
  const swPath = join(webRoot, "public", "sw.js");
  assert.equal(existsSync(swPath), true);
  const sw = readFileSync(swPath, "utf8");
  assert.match(sw, /skipWaiting/);
  assert.match(sw, /clients\.claim/);
  assert.match(sw, /index\.html/);
  assert.match(sw, /manifest\.webmanifest/);
  assert.match(sw, /\/assets\//);
  assert.match(sw, /networkFirst|network-first|fetch\(request\)/);
  assert.doesNotMatch(sw, /https?:\/\//);
  const main = readFileSync(join(webRoot, "src", "main.ts"), "utf8");
  assert.match(main, /serviceWorker/);
});

test("built PWA dist is offline, same-origin, and under 50 KB total", () => {
  assert.equal(existsSync(join(dist, "index.html")), true, "run pnpm build first");
  assert.equal(existsSync(join(dist, "manifest.webmanifest")), true);
  assert.equal(existsSync(join(dist, "sw.js")), true);
  const html = readFileSync(join(dist, "index.html"), "utf8");
  assert.match(html, /manifest\.webmanifest/);
  assert.match(html, /theme-color/);
  assert.doesNotMatch(html, /https?:\/\//);
  const files = walk(dist);
  let total = 0;
  let gzipTotal = 0;
  let gzipJsCss = 0;
  for (const file of files) {
    const bytes = readFileSync(file);
    total += bytes.length;
    gzipTotal += gzipSync(bytes).length;
    const text = bytes.toString("utf8");
    if (
      file.endsWith(".html") ||
      file.endsWith(".css") ||
      file.endsWith(".webmanifest") ||
      file.endsWith("sw.js")
    ) {
      assert.doesNotMatch(text, /https?:\/\//);
    }
    if (file.endsWith(".js") || file.endsWith(".css") || file.endsWith(".html")) {
      assert.doesNotMatch(text, /fonts\.googleapis|cdn\.|unpkg\.com|jsdelivr/i);
    }
    if (file.endsWith(".js") || file.endsWith(".css")) {
      gzipJsCss += gzipSync(bytes).length;
    }
  }
  assert.ok(gzipTotal < 50 * 1024, `gzipped PWA dist is ${gzipTotal} bytes, limit 51200`);
  assert.ok(gzipJsCss < 45 * 1024, `gzip JS+CSS is ${gzipJsCss} bytes, limit 46080`);
  assert.ok(total < 80 * 1024, `PWA dist is ${total} bytes`);
  const sw = readFileSync(join(dist, "sw.js"), "utf8");
  assert.match(sw, /url\.origin !== self\.location\.origin|origin !==/);
  assert.match(sw, /mode === "navigate"|request\.mode/);
  assert.match(sw, /\/assets\//);
  assert.match(sw, /cache\.addAll|caches\.open[\s\S]*addAll/);
  const emitted = [
    ...readdirSync(join(dist, "assets")).map((name) => `./assets/${name}`),
    ...readdirSync(join(dist, "icons")).map((name) => `./icons/${name}`),
  ];
  for (const url of ["./", "./index.html", "./manifest.webmanifest", ...emitted]) {
    assert.equal(
      sw.includes(`"${url}"`) || sw.includes(`'${url}'`),
      true,
      `precache missing ${url}`,
    );
  }
});
