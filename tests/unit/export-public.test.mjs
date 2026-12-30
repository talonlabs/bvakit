import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import test from "node:test";
import { repoRoot } from "./helpers.mjs";

const exporter = join(repoRoot, "scripts", "export-public.mjs");

function dummyGithubPat() {
  return ["ghp", "abcdefghijklmnopqrstuvwxyz12"].join("_");
}

function withTempDirs(run) {
  const dirs = [];
  const makeTemp = (prefix) => {
    const dir = mkdtempSync(join(tmpdir(), prefix));
    dirs.push(dir);
    return dir;
  };
  try {
    return run(makeTemp);
  } finally {
    for (const dir of dirs) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

function initRepo(makeTemp) {
  const root = makeTemp("bvakit-export-src-");
  spawnSync("git", ["init"], { cwd: root, encoding: "utf8" });
  spawnSync("git", ["config", "user.email", "export-test@example.com"], { cwd: root });
  spawnSync("git", ["config", "user.name", "Export Test"], { cwd: root });
  return root;
}

function commitAll(root) {
  spawnSync("git", ["add", "-A"], { cwd: root });
  const commit = spawnSync("git", ["commit", "-m", "fixture"], { cwd: root, encoding: "utf8" });
  assert.equal(commit.status, 0, commit.stderr);
}

function runExport(root, dest) {
  return spawnSync(process.execPath, [exporter, dest, "--root", root], { encoding: "utf8" });
}

const COPY_SKIP_DIR_NAMES = new Set([
  "node_modules",
  "dist",
  ".git",
  "coverage",
  ".vite",
  "playwright-report",
  "test-results",
  ".tmp-pack",
]);

function shouldSkipCopy(relPath) {
  const parts = relPath.split(sep).filter((part) => part.length > 0);
  if (parts.some((part) => COPY_SKIP_DIR_NAMES.has(part))) {
    return true;
  }
  if (parts[0] === "examples" && parts.includes(".tmp")) {
    return true;
  }
  if (parts[0] === "examples" && parts.includes("out")) {
    return true;
  }
  const base = parts[parts.length - 1] ?? "";
  if (base === ".DS_Store" || base.endsWith(".tsbuildinfo") || base.endsWith(".tgz")) {
    return true;
  }
  return parts[0] === "apps" && parts[1] === "extension" && base.endsWith(".zip");
}

function isOwnGitWorkTree(root) {
  const toplevel = spawnSync("git", ["-C", root, "rev-parse", "--show-toplevel"], {
    encoding: "utf8",
  });
  if (toplevel.status !== 0) {
    return false;
  }
  try {
    return realpathSync(toplevel.stdout.trim()) === realpathSync(root);
  } catch {
    return false;
  }
}

function copyRepoContents(src, dest) {
  for (const name of readdirSync(src)) {
    if (shouldSkipCopy(name)) {
      continue;
    }
    cpSync(join(src, name), join(dest, name), {
      recursive: true,
      filter: (source) => !shouldSkipCopy(relative(src, source)),
    });
  }
}

test("export-public copies tracked files and skips untracked files", () => {
  withTempDirs((makeTemp) => {
    const root = initRepo(makeTemp);
    writeFileSync(join(root, "README.md"), "public fixture\n");
    commitAll(root);
    writeFileSync(join(root, "secret-untracked.txt"), "should not export\n");
    const dest = makeTemp("bvakit-export-dest-");
    const result = runExport(root, dest);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(join(dest, "README.md"), "utf8"), "public fixture\n");
    assert.throws(() => readFileSync(join(dest, "secret-untracked.txt"), "utf8"));
  });
});

test("export-public fails closed when a tracked file contains the private owner id", () => {
  withTempDirs((makeTemp) => {
    const owner = ["ZCHILL", "AXY"].join("");
    const root = initRepo(makeTemp);
    writeFileSync(join(root, "README.md"), `owner ${owner} private\n`);
    commitAll(root);
    const destParent = makeTemp("bvakit-export-dest-");
    const dest = join(destParent, "out");
    mkdirSync(dest, { recursive: true });
    writeFileSync(join(dest, "keep.txt"), "original\n");
    const result = runExport(root, dest);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /fail-closed/);
    assert.doesNotMatch(result.stderr, new RegExp(owner, "i"));
    assert.equal(readFileSync(join(dest, "keep.txt"), "utf8"), "original\n");
  });
});

test("export-public rejects a secret in a filename and redacts it", () => {
  withTempDirs((makeTemp) => {
    const root = initRepo(makeTemp);
    const leaked = dummyGithubPat();
    writeFileSync(join(root, `${leaked}.txt`), "ok\n");
    commitAll(root);
    const dest = makeTemp("bvakit-export-dest-");
    const result = runExport(root, dest);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /fail-closed/);
    assert.match(result.stderr, /REDACTED/);
    assert.doesNotMatch(result.stderr, new RegExp(leaked));
  });
});

test("export-public succeeds on the real repository root", () => {
  withTempDirs((makeTemp) => {
    const dest = makeTemp("bvakit-self-export-");
    if (isOwnGitWorkTree(repoRoot)) {
      const result = spawnSync(process.execPath, [exporter, dest], { encoding: "utf8" });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /export-public ok/);
      return;
    }

    const tempRoot = makeTemp("bvakit-self-export-src-");
    copyRepoContents(repoRoot, tempRoot);
    const init = spawnSync("git", ["init"], { cwd: tempRoot, encoding: "utf8" });
    assert.equal(init.status, 0, init.stderr);
    const add = spawnSync("git", ["add", "-A"], { cwd: tempRoot, encoding: "utf8" });
    assert.equal(add.status, 0, add.stderr);
    const result = spawnSync(process.execPath, [exporter, dest, "--root", tempRoot], {
      encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /export-public ok/);
  });
});
