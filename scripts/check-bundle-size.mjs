#!/usr/bin/env node
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "apps", "web", "dist");
const assetsDir = join(dist, "assets");
let total = 0;
const files = [];

function consider(file) {
  if (!file.endsWith(".js") && !file.endsWith(".css")) return;
  const gz = gzipSync(readFileSync(file)).length;
  total += gz;
  files.push({ file, gz });
}

consider(join(dist, "index.html"));
try {
  for (const name of readdirSync(assetsDir)) {
    consider(join(assetsDir, name));
  }
} catch {
  for (const name of readdirSync(dist)) {
    consider(join(dist, name));
  }
}

const limit = 45 * 1024;
console.log(
  `${files.map((item) => `${item.file}: ${item.gz} gzip bytes`).join("\n")}\nTOTAL gzip JS+CSS: ${total} bytes (limit ${limit})`,
);
if (total >= limit) {
  throw new Error(`gzipped JS+CSS bundle is ${total} bytes, limit is ${limit}`);
}
