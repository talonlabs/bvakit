import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import test from "node:test";
import { DOMAINS, generateAll, generateMatrix } from "../../packages/core/dist/index.js";
import { cliBin, runCli, sha256, startMcp } from "./helpers.mjs";

test("CLI emits JSON matrices and honors seed/as-of/format", async () => {
  const result = await runCli([
    "idcard",
    "--seed",
    "42",
    "--as-of",
    "2026-12-29",
    "--format",
    "json",
  ]);
  assert.equal(result.code, 0, result.stderr);
  const matrix = JSON.parse(result.stdout);
  assert.equal(matrix.domain, "idcard");
  assert.equal(matrix.seed, 42);
  assert.ok(matrix.cases.length >= 13);
});

test("CLI validate exits 0 for valid values and 1 for invalid values", async () => {
  const matrix = JSON.parse((await runCli(["idcard", "--seed", "42", "--format", "json"])).stdout);
  const valid = matrix.cases.find((item) => item.expectedValid && item.value.length === 18);
  const invalid = matrix.cases.find((item) => !item.expectedValid);
  assert.ok(valid && invalid);
  const ok = await runCli(["validate", "idcard", valid.value, "--format", "json"]);
  assert.equal(ok.code, 0);
  assert.equal(JSON.parse(ok.stdout).valid, true);
  const bad = await runCli(["validate", "idcard", invalid.value]);
  assert.equal(bad.code, 1);
  assert.match(bad.stdout, /INVALID/);
});

test("CLI --only filters categories", async () => {
  const result = await runCli(["phone", "--only", "invalid", "--format", "json", "--seed", "42"]);
  const matrix = JSON.parse(result.stdout);
  assert.ok(matrix.cases.length >= 4);
  assert.ok(matrix.cases.every((item) => item.category === "invalid"));
});

test("cross-timezone SHA-256 of generateAll is identical", () => {
  const script = `
    import { DOMAINS, generateAll, generateMatrix } from ${JSON.stringify(new URL("../../packages/core/dist/index.js", import.meta.url).href)};
    import { createHash } from "node:crypto";
    const opts = { seed: 42, asOf: "2026-12-29" };
    const payload = {
      all: generateAll(opts),
      domains: Object.fromEntries(DOMAINS.map((domain) => [domain, generateMatrix(domain, opts)])),
    };
    process.stdout.write(createHash("sha256").update(JSON.stringify(payload)).digest("hex"));
  `;
  const utc = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    encoding: "utf8",
    env: { ...process.env, TZ: "UTC" },
  });
  const shanghai = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    encoding: "utf8",
    env: { ...process.env, TZ: "Asia/Shanghai" },
  });
  assert.equal(utc.status, 0, utc.stderr);
  assert.equal(shanghai.status, 0, shanghai.stderr);
  assert.equal(utc.stdout, shanghai.stdout);
  const opts = { seed: 42, asOf: "2026-12-29" };
  const local = sha256(
    JSON.stringify({
      all: generateAll(opts),
      domains: Object.fromEntries(DOMAINS.map((domain) => [domain, generateMatrix(domain, opts)])),
    }),
  );
  assert.equal(utc.stdout, local);
});

test("MCP stdio stdout contains only JSON-RPC 2.0 frames", async () => {
  const mcp = startMcp();
  try {
    mcp.send({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "test", version: "0" },
      },
    });
    mcp.send({ jsonrpc: "2.0", method: "notifications/initialized" });
    mcp.send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    mcp.send({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "bva_generate_matrix",
        arguments: { domain: "uscc", seed: 42, asOf: "2026-12-29" },
      },
    });
    mcp.send({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "bva_generate_batch",
        arguments: { schema: { mobile: "phone" }, count: 2, seed: 42 },
      },
    });
    mcp.send({
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "bva_validate", arguments: { domain: "phone", value: "19212345678" } },
    });

    const lines = await mcp.waitForLines(5);
    for (const line of lines) {
      const msg = JSON.parse(line);
      assert.equal(msg.jsonrpc, "2.0");
      assert.ok("id" in msg);
      assert.ok("result" in msg || "error" in msg);
    }
    const leftover = mcp.stdout
      .split("\n")
      .filter((line) => line.trim().length > 0)
      .filter((line) => {
        try {
          const msg = JSON.parse(line);
          return msg.jsonrpc !== "2.0";
        } catch {
          return true;
        }
      });
    assert.deepEqual(leftover, []);
    const listed = JSON.parse(lines[1]);
    const names = listed.result.tools.map((tool) => tool.name).sort();
    assert.deepEqual(names, ["bva_generate_batch", "bva_generate_matrix", "bva_validate"]);
    assert.match(mcp.stderr, /MCP/);
  } finally {
    await mcp.close();
  }
});

test("CLI binary path exists after build", async () => {
  assert.ok(cliBin.endsWith("cli.js"));
});

test("CLI does not truncate large piped JSON output", async () => {
  const child = spawn(
    process.execPath,
    [cliBin, "all", "--seed", "42", "--as-of", "2026-12-29", "--format", "json"],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  child.stdout.pause();
  await new Promise((resolve) => setTimeout(resolve, 40));
  const chunks = [];
  child.stdout.on("data", (chunk) => {
    chunks.push(chunk);
  });
  child.stdout.resume();
  const code = await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
  const stdout = Buffer.concat(chunks);
  assert.equal(code, 0);
  assert.ok(stdout.length > 65536, `expected >65536 bytes, got ${stdout.length}`);
  const matrix = JSON.parse(stdout.toString("utf8"));
  assert.equal(matrix.domain, "all");
  assert.ok(matrix.cases.length > 86, `expected expanded matrix, got ${matrix.cases.length}`);
});

test("CLI --region filters generateAll", async () => {
  const result = await runCli(["all", "--region", "global", "--seed", "42", "--format", "json"]);
  assert.equal(result.code, 0, result.stderr);
  const matrix = JSON.parse(result.stdout);
  assert.equal(matrix.region, "global");
  assert.ok(matrix.cases.length >= 50);
  assert.ok(matrix.cases.every((item) => item.region === "global"));
});
