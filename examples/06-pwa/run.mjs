#!/usr/bin/env node
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { chromium } from "playwright";
import { assert, ensurePlaywrightChromium, ensureWebBuilt, webDist } from "../lib/runtime.mjs";

ensureWebBuilt();
await ensurePlaywrightChromium();

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

function startStatic() {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    let file = join(webDist, url.pathname === "/" ? "index.html" : url.pathname);
    if (!file.startsWith(webDist) || !existsSync(file) || statSync(file).isDirectory()) {
      file = join(webDist, "index.html");
    }
    res.writeHead(200, { "content-type": mime[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({ server, port: address.port });
    });
  });
}

const { server, port } = await startStatic();
const origin = `http://127.0.0.1:${port}`;
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ acceptDownloads: true });
const page = await context.newPage();
const external = [];
page.on("request", (request) => {
  const url = request.url();
  if (!url.startsWith(origin) && !url.startsWith("blob:") && !url.startsWith("data:")) {
    external.push(url);
  }
});

try {
  const demoUrl = `${origin}/#domain=idcard&seed=42&asOf=2026-12-29`;
  process.stdout.write(`$ open ${demoUrl}\n`);
  await page.goto(demoUrl, { waitUntil: "networkidle" });
  await page.waitForSelector("table tbody tr");

  const firstId = await page.locator("table tbody tr td").first().innerText();
  assert(firstId.includes("idcard-"), `expected idcard rows, got ${firstId}`);
  assert((await page.locator("#seed").inputValue()) === "42", "hash seed was not restored");
  assert((await page.locator("#asof").inputValue()) === "2026-12-29", "hash asOf was not restored");

  const bodyText = await page.locator("body").innerText();
  for (const header of ["中国国内", "海外出海", "通用与安全"]) {
    assert(bodyText.includes(header), `missing region header ${header}`);
  }
  assert(
    bodyText.includes("44010619900512507X"),
    "seed 42 idcard-001 value missing from the table",
  );

  await page.getByRole("button", { name: "intl_payment", exact: true }).click();
  await page.waitForFunction(() => document.body.innerText.includes("intl_payment-"));
  assert(page.url().includes("domain=intl_payment"), `hash did not switch domain: ${page.url()}`);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export JSON" }).click(),
  ]);
  assert(
    download.suggestedFilename() === "bvakit-intl_payment.json",
    `unexpected download ${download.suggestedFilename()}`,
  );

  const swReady = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) {
      return false;
    }
    const registration = await navigator.serviceWorker.ready;
    return Boolean(registration.active);
  });
  assert(swReady, "PWA service worker did not become ready");

  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("table tbody tr");
  const offlineText = await page.locator("body").innerText();
  assert(
    offlineText.includes("intl_payment-") || offlineText.includes("idcard-"),
    "offline reload lost the matrix",
  );

  assert(external.length === 0, `PWA made external requests: ${external.join(", ")}`);
  const footer = await page.locator("footer").innerText();
  assert(footer.includes("100% 本地浏览器计算"), "privacy footer missing");

  process.stdout.write(
    [
      "demo ok: offline PWA",
      `  opened ${demoUrl}`,
      "  restored seed=42 asOf=2026-12-29 and rendered the idcard matrix",
      "  switched to intl_payment and exported JSON",
      "  service worker ready, offline reload succeeded, 0 external requests",
      "",
    ].join("\n"),
  );
} finally {
  await browser.close();
  server.close();
}
