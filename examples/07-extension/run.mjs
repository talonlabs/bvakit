#!/usr/bin/env node
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import {
  assert,
  ensureExtensionBuilt,
  ensurePlaywrightChromium,
  extensionDist,
} from "../lib/runtime.mjs";

ensureExtensionBuilt();
await ensurePlaywrightChromium();

const demoDir = fileURLToPath(new URL(".", import.meta.url));
const formPath = join(demoDir, "form.html");

function startStatic() {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const file = url.pathname === "/" ? formPath : join(demoDir, url.pathname);
    if (!file.startsWith(demoDir) || !existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    const types = { ".html": "text/html; charset=utf-8" };
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function fillWithExtensionRoutine(page, backgroundPath) {
  const source = readFileSync(backgroundPath, "utf8");
  const funcSource = await page.evaluate(async (bundle) => {
    let onClicked;
    const captured = [];
    globalThis.chrome = {
      runtime: { onInstalled: { addListener() {} } },
      contextMenus: {
        async removeAll() {},
        create() {},
        onClicked: {
          addListener(callback) {
            onClicked = callback;
          },
        },
      },
      storage: {
        local: {
          async get() {
            return {};
          },
          async set() {},
        },
      },
      scripting: {
        async executeScript(injection) {
          captured.push(injection.func.toString());
          return [{ result: true }];
        },
      },
    };
    const runner = new Function(bundle);
    runner();
    onClicked({ menuItemId: "idcard-valid" }, { id: 1 });
    await new Promise((resolve) => setTimeout(resolve, 30));
    return captured[0];
  }, source);
  assert(funcSource, "failed to capture the extension fill routine");
  return page.evaluate((serialized) => {
    const isolated = new Function(`return (${serialized}).apply(null, arguments)`);
    const input = document.querySelector("#idcard");
    input.focus();
    return isolated("44010619900512507X");
  }, funcSource);
}

const { server, port } = await startStatic();
const userData = mkdtempSync(join(tmpdir(), "bvakit-ext-demo-"));
// Full Chromium headless loads MV3 extensions; Playwright's default headless shell does not.
const context = await chromium.launchPersistentContext(userData, {
  channel: "chromium",
  headless: true,
  args: [
    `--disable-extensions-except=${extensionDist}`,
    `--load-extension=${extensionDist}`,
    "--no-first-run",
  ],
});

try {
  let [worker] = context.serviceWorkers();
  if (!worker) {
    worker = await context.waitForEvent("serviceworker", { timeout: 15000 });
  }
  const extensionId = new URL(worker.url()).host;
  process.stdout.write(`loaded unpacked extension ${extensionId}\n`);

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.waitForSelector("h1");
  const popupText = await popup.locator("body").innerText();
  assert(popupText.includes("44010619900512507X"), "popup should show seed 42 idcard-001");
  assert(popupText.includes("Fill Form"), "popup should expose Fill Form");
  assert(popupText.includes("Valid"), "popup should expose the fill mode switcher");
  assert(popupText.includes("中国国内"), "popup should group China domestic domains");

  const form = await context.newPage();
  const formUrl = `http://127.0.0.1:${port}/`;
  process.stdout.write(`$ open ${formUrl}\n`);
  await form.goto(formUrl);
  await form.locator("#idcard").click();
  const filled = await fillWithExtensionRoutine(form, join(extensionDist, "background.js"));
  assert(filled === true, "extension fill routine did not update the focused field");
  const idcardValue = await form.locator("#idcard").inputValue();
  assert(
    idcardValue === "44010619900512507X",
    `expected filled idcard 44010619900512507X, got ${idcardValue}`,
  );

  process.stdout.write(
    [
      "demo ok: Chrome/Edge extension",
      `  unpacked dist=${extensionDist}`,
      "  popup rendered the seed 42 China domestic idcard matrix",
      `  replayed fillActiveElement wrote synthetic value ${idcardValue} into #idcard`,
      "  did not click the popup fill button or context menu; those need a user gesture for activeTab",
      "  manual steps: Load unpacked apps/extension/dist, open form.html, use the popup or context menu",
      "",
    ].join("\n"),
  );
} finally {
  await context.close();
  rmSync(userData, { recursive: true, force: true });
  server.close();
}
