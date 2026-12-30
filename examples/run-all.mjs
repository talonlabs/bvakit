#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ensurePlaywrightChromium } from "./lib/runtime.mjs";

const examplesDir = dirname(fileURLToPath(import.meta.url));
const demos = [
  "01-cli-cn-idcard/run.mjs",
  "02-cli-global-payment/run.mjs",
  "03-seeded-reproducibility/run.mjs",
  "04-playwright-fixture/run.mjs",
  "05-csv-sql-export/run.mjs",
  "06-pwa/run.mjs",
  "07-extension/run.mjs",
];

await ensurePlaywrightChromium();

let failed = 0;
for (const demo of demos) {
  process.stdout.write(`\n=== ${demo} ===\n`);
  const result = spawnSync(process.execPath, [join(examplesDir, demo)], {
    stdio: "inherit",
    cwd: join(examplesDir, ".."),
  });
  if ((result.status ?? 1) !== 0) {
    failed += 1;
    process.stderr.write(`FAILED ${demo}\n`);
  }
}

if (failed > 0) {
  process.stderr.write(`\n${failed} demo(s) failed\n`);
  process.exit(1);
}
process.stdout.write("\nall usage demos passed\n");
