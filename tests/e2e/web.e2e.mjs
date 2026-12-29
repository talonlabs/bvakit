import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..", "..", "apps", "web", "dist");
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
    let file = join(root, url.pathname === "/" ? "index.html" : url.pathname);
    if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) {
      file = join(root, "index.html");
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
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  acceptDownloads: true,
  permissions: ["clipboard-read", "clipboard-write"],
});
const page = await context.newPage();
const external = [];
page.on("request", (request) => {
  const url = request.url();
  if (
    !url.startsWith(`http://127.0.0.1:${port}`) &&
    !url.startsWith("blob:") &&
    !url.startsWith("data:")
  ) {
    external.push(url);
  }
});

try {
  await page.goto(`http://127.0.0.1:${port}/#domain=idcard&seed=42&asOf=2026-12-29`, {
    waitUntil: "networkidle",
  });
  await page.waitForSelector("table tbody tr");
  const firstId = await page.locator("table tbody tr td").first().innerText();
  if (!firstId.includes("idcard-")) {
    throw new Error(`expected idcard rows, got ${firstId}`);
  }

  const bodyText = await page.locator("body").innerText();
  for (const header of ["中国国内", "海外出海", "通用与安全"]) {
    if (!bodyText.includes(header)) {
      throw new Error(`missing region header ${header}`);
    }
  }

  await page.getByRole("button", { name: "phone", exact: true }).click();
  await page.waitForFunction(() => document.body.innerText.includes("phone-"));
  if (!page.url().includes("domain=phone")) {
    throw new Error(`hash did not update: ${page.url()}`);
  }

  await page.getByRole("button", { name: "cn_plate", exact: true }).click();
  await page.waitForFunction(() => document.body.innerText.includes("cn_plate-"));
  if (!page.url().includes("domain=cn_plate")) {
    throw new Error(`hash did not update for cn_plate: ${page.url()}`);
  }

  await page.getByRole("button", { name: "intl_payment", exact: true }).click();
  await page.waitForFunction(() => document.body.innerText.includes("intl_payment-"));

  await page.goto(`http://127.0.0.1:${port}/#domain=uscc&seed=99&asOf=2026-01-02`, {
    waitUntil: "networkidle",
  });
  const seedValue = await page.locator("#seed").inputValue();
  const asOfValue = await page.locator("#asof").inputValue();
  if (seedValue !== "99" || asOfValue !== "2026-01-02") {
    throw new Error(`hash restore failed seed=${seedValue} asOf=${asOfValue}`);
  }

  await page.locator("table tbody tr button", { hasText: "Copy" }).first().click();
  await page.waitForSelector(".toast.show");

  for (const label of ["Export JSON", "Export CSV", "Export SQL", "Export Playwright .ts"]) {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: label }).click(),
    ]);
    const name = download.suggestedFilename();
    if (!name.startsWith("bvakit-")) {
      throw new Error(`unexpected download ${name}`);
    }
  }

  if (external.length > 0) {
    throw new Error(`external requests detected: ${external.join(", ")}`);
  }
  const footer = await page.locator("footer").innerText();
  if (!footer.includes("100% 本地浏览器计算")) {
    throw new Error("privacy footer missing");
  }
  console.log("e2e ok: 0 external requests, domain switch, hash restore, copy, 4 exports");
} finally {
  await browser.close();
  server.close();
}
