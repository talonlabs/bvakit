import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const cliBin = join(repoRoot, "packages", "cli", "dist", "cli.js");

export function sha256(text) {
  return createHash("sha256").update(text).digest("hex");
}

export function runCli(args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cliBin, ...args], {
      env: { ...process.env, ...options.env },
      cwd: repoRoot,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

export function startMcp() {
  const child = spawn(process.execPath, [cliBin, "mcp"], {
    cwd: repoRoot,
    stdio: ["pipe", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    stdout += chunk;
  });
  child.stderr.on("data", (chunk) => {
    stderr += chunk;
  });

  const waitForLines = async (count, timeoutMs = 4000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const lines = stdout.split("\n").filter((line) => line.trim().length > 0);
      if (lines.length >= count) {
        return lines;
      }
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error(`MCP timeout waiting for ${count} lines. stdout=${stdout} stderr=${stderr}`);
  };

  return {
    child,
    get stdout() {
      return stdout;
    },
    get stderr() {
      return stderr;
    },
    send(message) {
      child.stdin.write(`${JSON.stringify(message)}\n`);
    },
    waitForLines,
    async close() {
      child.stdin.end();
      await new Promise((resolve) => child.on("close", resolve));
    },
  };
}
