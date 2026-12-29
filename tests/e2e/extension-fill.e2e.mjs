import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = join(fileURLToPath(new URL(".", import.meta.url)), "..", "..");
const dist = join(repoRoot, "apps", "extension", "dist");
const backgroundPath = join(dist, "background.js");
if (!existsSync(backgroundPath)) {
  throw new Error("run pnpm run build:extension first");
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
try {
  await page.setContent(`
    <input id="reactish" />
    <textarea id="area"></textarea>
    <div id="edit" contenteditable="true"></div>
    <input id="locked" readonly />
  `);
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
  if (!funcSource) {
    throw new Error("failed to capture background executeScript func");
  }
  const result = await page.evaluate((serialized) => {
    const isolated = new Function(`return (${serialized}).apply(null, arguments)`);
    const input = document.querySelector("#reactish");
    const area = document.querySelector("#area");
    const edit = document.querySelector("#edit");
    const locked = document.querySelector("#locked");
    const events = [];
    input.addEventListener("input", (event) => events.push(event.type));
    input.addEventListener("change", (event) => events.push(event.type));
    let tracked = "";
    Object.defineProperty(input, "value", {
      configurable: true,
      get() {
        return tracked;
      },
      set(next) {
        tracked = `tracked:${next}`;
      },
    });
    input.focus();
    const filledInput = isolated("110101199003078515");
    area.focus();
    const filledArea = isolated("zero\u200bwidth");
    edit.focus();
    const filledEdit = isolated("𠮷");
    locked.focus();
    const filledLocked = isolated("should-not-write");
    return {
      filledInput,
      filledArea,
      filledEdit,
      filledLocked,
      nativeValue: Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").get.call(
        input,
      ),
      tracked,
      areaValue: area.value,
      editText: edit.textContent,
      lockedValue: locked.value,
      events,
    };
  }, funcSource);
  if (!result.filledInput || result.nativeValue !== "110101199003078515" || result.tracked !== "") {
    throw new Error(`react-style fill failed: ${JSON.stringify(result)}`);
  }
  if (result.areaValue !== "zero\u200bwidth" || result.editText !== "𠮷") {
    throw new Error(`textarea/contenteditable fill failed: ${JSON.stringify(result)}`);
  }
  if (result.filledLocked !== false || result.lockedValue !== "") {
    throw new Error("readonly input was overwritten");
  }
  if (result.events.join(",") !== "input,change") {
    throw new Error(`expected bubbling input/change, got ${result.events.join(",")}`);
  }
  console.log("extension fill e2e ok");
} finally {
  await browser.close();
}
