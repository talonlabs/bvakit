import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const cliBin = join(repoRoot, "packages", "cli", "dist", "cli.js");
export const webDist = join(repoRoot, "apps", "web", "dist");
export const extensionDist = join(repoRoot, "apps", "extension", "dist");

export function sha256(text) {
  return createHash("sha256").update(text).digest("hex");
}

export function fail(message) {
  throw new Error(message);
}

export function exitWithError(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

export function assert(condition, message) {
  if (!condition) {
    fail(message);
  }
}

export function ensureCliBuilt() {
  if (!existsSync(cliBin)) {
    fail("CLI is not built. From the repo root run: pnpm install && pnpm build");
  }
}

export function ensureWebBuilt() {
  if (!existsSync(join(webDist, "index.html"))) {
    fail("Web UI is not built. From the repo root run: pnpm build");
  }
}

export function ensureExtensionBuilt() {
  if (!existsSync(join(extensionDist, "manifest.json"))) {
    fail("Extension is not built. From the repo root run: pnpm run build:extension");
  }
}

export const PLAYWRIGHT_CHROMIUM_INSTALL = "pnpm exec playwright install chromium";

export async function ensurePlaywrightChromium() {
  let chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    exitWithError(
      `Playwright is not installed. From the repo root run: pnpm install && ${PLAYWRIGHT_CHROMIUM_INSTALL}`,
    );
  }
  try {
    const browser = await chromium.launch({ headless: true });
    await browser.close();
    const fullChromium = await chromium.launch({ channel: "chromium", headless: true });
    await fullChromium.close();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (
      message.includes("Executable doesn't exist") ||
      message.includes("playwright install") ||
      message.includes("Chromium distribution") ||
      !existsSync(chromium.executablePath())
    ) {
      exitWithError(
        `Playwright Chromium is missing. From the repo root run: ${PLAYWRIGHT_CHROMIUM_INSTALL}`,
      );
    }
    throw error;
  }
}

export function runCli(args, options = {}) {
  ensureCliBuilt();
  const result = spawnSync(process.execPath, [cliBin, ...args], {
    cwd: repoRoot,
    encoding: "utf8",
    env: { ...process.env, ...options.env },
  });
  return {
    code: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

export function runCliOrThrow(args, options = {}) {
  const result = runCli(args, options);
  if (result.code !== 0) {
    fail(`bvakit ${args.join(" ")} failed (${result.code}): ${result.stderr || result.stdout}`);
  }
  return result;
}

export function ensureOutDir(demoDir) {
  const outDir = join(demoDir, "out");
  mkdirSync(outDir, { recursive: true });
  return outDir;
}

export function printCommand(args) {
  process.stdout.write(`$ node packages/cli/dist/cli.js ${args.join(" ")}\n`);
}
