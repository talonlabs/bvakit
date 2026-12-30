#!/usr/bin/env node
import { assert, printCommand, runCliOrThrow, sha256 } from "../lib/runtime.mjs";

const args = ["idcard", "--seed", "42", "--as-of", "2026-12-29", "--format", "json"];
printCommand(args);
const first = runCliOrThrow(args).stdout;
printCommand(args);
const second = runCliOrThrow(args).stdout;
assert(first === second, "the same --seed and --as-of must produce byte-identical JSON");

const otherSeedArgs = ["idcard", "--seed", "99", "--as-of", "2026-12-29", "--format", "json"];
printCommand(otherSeedArgs);
const otherSeed = runCliOrThrow(otherSeedArgs).stdout;
assert(first !== otherSeed, "a different --seed must change the matrix");

printCommand([...args, "# TZ=UTC"]);
const utc = runCliOrThrow(args, { env: { TZ: "UTC" } }).stdout;
printCommand([...args, "# TZ=Asia/Shanghai"]);
const shanghai = runCliOrThrow(args, { env: { TZ: "Asia/Shanghai" } }).stdout;
assert(utc === shanghai, "TZ=UTC and TZ=Asia/Shanghai must produce the same matrix");
assert(utc === first, "timezone must not change the default seeded matrix");

const matrix = JSON.parse(first);
process.stdout.write(
  [
    "demo ok: seeded reproducibility",
    `  seed 42 sha256=${sha256(first)}`,
    `  seed 99 sha256=${sha256(otherSeed)}`,
    `  first value=${matrix.cases[0]?.value}`,
    "  TZ=UTC and TZ=Asia/Shanghai hashes match",
    "",
  ].join("\n"),
);
