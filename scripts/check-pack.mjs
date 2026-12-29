#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function run(command, args, cwd = repoRoot) {
  const result = spawnSync(command, args, { cwd, encoding: "utf8", stdio: "pipe" });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed:\n${result.stdout}\n${result.stderr}`);
  }
  return result;
}

const corePkg = JSON.parse(readFileSync(join(repoRoot, "packages/core/package.json"), "utf8"));
const deps = corePkg.dependencies ?? {};
if (Object.keys(deps).length !== 0) {
  throw new Error(
    `@talonlabs/bvakit-core must have zero runtime dependencies, found: ${JSON.stringify(deps)}`,
  );
}

const temp = mkdtempSync(join(tmpdir(), "bvakit-pack-"));
try {
  run("pnpm", ["--filter", "@talonlabs/bvakit-core", "pack", "--pack-destination", temp]);
  run("pnpm", ["--filter", "@talonlabs/bvakit", "pack", "--pack-destination", temp]);
  const coreTgz = join(temp, "talonlabs-bvakit-core-0.1.0.tgz");
  const cliTgz = join(temp, "talonlabs-bvakit-0.1.0.tgz");
  writeFileSync(
    join(temp, "package.json"),
    JSON.stringify({ name: "bvakit-pack-smoke", private: true, type: "module" }, null, 2),
  );
  run("npm", ["install", coreTgz, cliTgz], temp);

  const cli = join(temp, "node_modules", ".bin", "bvakit");
  const matrix = run(
    cli,
    ["idcard", "--seed", "42", "--as-of", "2026-12-29", "--format", "json"],
    temp,
  );
  const parsed = JSON.parse(matrix.stdout);
  if (parsed.domain !== "idcard" || parsed.cases.length < 13) {
    throw new Error("packed CLI smoke test produced an unexpected matrix");
  }

  const mcp = spawnSync(cli, ["mcp"], {
    cwd: temp,
    encoding: "utf8",
    input: `${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "pack", version: "0" } } })}\n${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" })}\n`,
    timeout: 5000,
  });
  const lines = mcp.stdout.split("\n").filter((line) => line.trim());
  if (lines.length < 2) {
    throw new Error(`packed MCP smoke failed stdout=${mcp.stdout} stderr=${mcp.stderr}`);
  }
  for (const line of lines) {
    const msg = JSON.parse(line);
    if (msg.jsonrpc !== "2.0") {
      throw new Error(`non JSON-RPC MCP stdout: ${line}`);
    }
  }
  console.log("check:pack ok — zero core runtime deps, CLI + MCP smoke passed");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
