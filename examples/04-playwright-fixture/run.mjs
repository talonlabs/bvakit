#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ensureOutDir, printCommand, runCliOrThrow } from "../lib/runtime.mjs";

const demoDir = dirname(fileURLToPath(import.meta.url));
const outDir = ensureOutDir(demoDir);
const fixturePath = join(outDir, "bvakit-idcard.ts");

const args = ["idcard", "--seed", "42", "--as-of", "2026-12-29", "--format", "playwright"];
printCommand([...args, ">", "examples/04-playwright-fixture/out/bvakit-idcard.ts"]);
const generated = runCliOrThrow(args);
writeFileSync(fixturePath, generated.stdout);

const consumer = spawnSync(process.execPath, [join(demoDir, "consume-fixture.mjs")], {
  encoding: "utf8",
  stdio: "inherit",
});
if ((consumer.status ?? 1) !== 0) {
  process.exit(consumer.status ?? 1);
}
