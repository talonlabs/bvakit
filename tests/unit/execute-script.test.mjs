import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import vm from "node:vm";
import { repoRoot } from "./helpers.mjs";

const dist = join(repoRoot, "apps", "extension", "dist");

function createChromeMock(captured) {
  let onClicked;
  const chrome = {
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
    tabs: {
      async query() {
        return [{ id: 1 }];
      },
    },
    scripting: {
      async executeScript(injection) {
        captured.push(injection);
        return [{ result: injection.func.length === 0 ? [] : true }];
      },
    },
  };
  return {
    chrome,
    get onClicked() {
      return onClicked;
    },
  };
}

class FakeEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.bubbles = Boolean(init.bubbles);
  }
}

class FakeElement {
  constructor() {
    this.listeners = new Map();
    this.hidden = false;
    this.id = "";
    this.attributes = new Map();
  }
  addEventListener(type, handler) {
    const list = this.listeners.get(type) ?? [];
    list.push(handler);
    this.listeners.set(type, list);
  }
  dispatchEvent(event) {
    for (const handler of this.listeners.get(event.type) ?? []) {
      handler(event);
    }
    return true;
  }
  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }
  closest() {
    return null;
  }
  getBoundingClientRect() {
    return { width: 120, height: 24 };
  }
}

class FakeInputElement extends FakeElement {
  constructor() {
    super();
    this._value = "";
    this.disabled = false;
    this.readOnly = false;
    this.type = "text";
    this.name = "";
    this.placeholder = "";
    this.autocomplete = "";
  }
  matches(selector) {
    if (selector === ":disabled") {
      return this.disabled === true;
    }
    return false;
  }
  get value() {
    return this._value;
  }
  set value(next) {
    this._value = String(next);
  }
}

class FakeTextAreaElement extends FakeInputElement {}

function installDom(active) {
  const inputs = active.nodes;
  globalThis.Event = FakeEvent;
  globalThis.HTMLElement = FakeElement;
  globalThis.HTMLInputElement = FakeInputElement;
  globalThis.HTMLTextAreaElement = FakeTextAreaElement;
  globalThis.CSS = { escape: (value) => value };
  globalThis.getComputedStyle = () => ({ display: "block", visibility: "visible" });
  globalThis.document = {
    activeElement: active.focused,
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return inputs;
    },
  };
}

function runIsolated(func, args) {
  const isolated = new Function(`return (${func.toString()}).apply(null, arguments)`);
  return isolated(...args);
}

async function captureBackgroundFunc() {
  const backgroundPath = join(dist, "background.js");
  assert.equal(existsSync(backgroundPath), true, "run pnpm run build:extension first");
  const captured = [];
  const mock = createChromeMock(captured);
  vm.runInNewContext(readFileSync(backgroundPath, "utf8"), { chrome: mock.chrome, console });
  assert.equal(typeof mock.onClicked, "function");
  mock.onClicked({ menuItemId: "idcard-valid" }, { id: 1 });
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(captured.length > 0, true, "background did not call executeScript");
  return captured[0].func;
}

function createPopupDocument() {
  const app = {
    innerHTML: "",
    nodes: [],
    querySelector(selector) {
      return this.nodes.find((node) => node.matches(selector)) ?? null;
    },
    querySelectorAll(selector) {
      return this.nodes.filter((node) => node.matches(selector));
    },
  };

  function makeNode(tag, attrs) {
    const node = {
      tag,
      attrs,
      dataset: {},
      value: attrs.value ?? "",
      listeners: [],
      matches(selector) {
        if (selector === ":disabled") {
          return Boolean(this.disabled);
        }
        if (selector.startsWith("#")) {
          return attrs.id === selector.slice(1);
        }
        const data = selector.match(/^\[(data-[^\]]+)\]$/);
        if (data) {
          return attrs[data[1]] !== undefined;
        }
        return false;
      },
      addEventListener(_type, handler) {
        this.listeners.push(handler);
      },
      click() {
        for (const handler of this.listeners) {
          handler({ target: this });
        }
      },
    };
    for (const [key, value] of Object.entries(attrs)) {
      if (key.startsWith("data-")) {
        const camel = key.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        node.dataset[camel] = value;
      }
    }
    return node;
  }

  Object.defineProperty(app, "innerHTML", {
    get() {
      return this._html ?? "";
    },
    set(html) {
      this._html = html;
      this.nodes = [];
      const attrRe = /<([a-z0-9]+)([^>]*)>/gi;
      let match = attrRe.exec(html);
      while (match) {
        const attrs = {};
        const raw = match[2] ?? "";
        const pairRe = /([:@a-zA-Z0-9_-]+)="([^"]*)"/g;
        let pair = pairRe.exec(raw);
        while (pair) {
          attrs[pair[1]] = pair[2];
          pair = pairRe.exec(raw);
        }
        this.nodes.push(makeNode(match[1], attrs));
        match = attrRe.exec(html);
      }
    },
  });

  return {
    querySelector(selector) {
      if (selector === "#app") {
        return app;
      }
      return app.querySelector(selector);
    },
  };
}

async function capturePopupFuncs() {
  const popupPath = join(dist, "popup.js");
  assert.equal(existsSync(popupPath), true, "run pnpm run build:extension first");
  const captured = [];
  const mock = createChromeMock(captured);
  const document = createPopupDocument();
  vm.runInNewContext(readFileSync(popupPath, "utf8"), {
    chrome: mock.chrome,
    document,
    console,
    crypto: { getRandomValues: (arr) => arr },
    navigator: { clipboard: { writeText: async () => {} } },
  });
  const app = document.querySelector("#app");
  const started = Date.now();
  while ((!app.innerHTML || app.nodes.length === 0) && Date.now() - started < 1000) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  const fillButton = app.querySelector("[data-fill]");
  assert.ok(fillButton, "popup did not render fill buttons");
  fillButton.click();
  await new Promise((resolve) => setTimeout(resolve, 30));
  const smartButton = app.querySelector("[data-smart]");
  assert.ok(smartButton, "popup did not render smart-fill buttons");
  smartButton.click();
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(captured.length >= 2, true, "popup did not call executeScript");
  return captured.map((item) => item.func);
}

test("serialized background executeScript func fills inputs without bundle scope", async () => {
  const func = await captureBackgroundFunc();
  const input = new FakeInputElement();
  const events = [];
  input.addEventListener("input", (event) => events.push(event));
  input.addEventListener("change", (event) => events.push(event));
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
  installDom({ focused: input, nodes: [input] });
  const result = runIsolated(func, ["110101199003078515"]);
  assert.equal(result, true);
  assert.equal(
    Object.getOwnPropertyDescriptor(FakeInputElement.prototype, "value").get.call(input),
    "110101199003078515",
  );
  assert.equal(tracked, "");
  assert.deepEqual(
    events.map((event) => event.type),
    ["input", "change"],
  );
  assert.equal(
    events.every((event) => event.bubbles === true),
    true,
  );
});

test("serialized fillActiveElement refuses disabled and readOnly inputs", async () => {
  const func = await captureBackgroundFunc();
  const disabled = new FakeInputElement();
  disabled.disabled = true;
  installDom({ focused: disabled, nodes: [disabled] });
  assert.equal(runIsolated(func, ["blocked"]), false);
  assert.equal(disabled.value, "");

  const readOnly = new FakeInputElement();
  readOnly.readOnly = true;
  installDom({ focused: readOnly, nodes: [readOnly] });
  assert.equal(runIsolated(func, ["blocked"]), false);
  assert.equal(readOnly.value, "");
});

test("serialized popup executeScript funcs collect and fill without bundle scope", async () => {
  const funcs = await capturePopupFuncs();
  const idNo = new FakeInputElement();
  idNo.id = "idNo";
  idNo.name = "idcard";
  const mobile = new FakeInputElement();
  mobile.placeholder = "请输入手机号";
  installDom({ focused: idNo, nodes: [idNo, mobile] });

  const fillFunc = funcs.find((func) => func.length === 1 && /activeElement/.test(func.toString()));
  const collectFunc = funcs.find((func) => func.length === 0);
  const applyFunc = funcs.find((func) => func.length === 1 && func !== fillFunc);
  assert.ok(fillFunc, "missing serialized fillActiveElement");
  assert.ok(collectFunc, "missing serialized collectVisibleFields");
  assert.ok(applyFunc, "missing serialized applySmartFill");

  assert.equal(runIsolated(fillFunc, ["popup-fill"]), true);
  assert.equal(idNo.value, "popup-fill");

  const fields = runIsolated(collectFunc, []);
  assert.equal(Array.isArray(fields), true);
  assert.equal(fields.length, 2);
  assert.equal(fields[0].name, "idcard");

  const filled = runIsolated(applyFunc, [[{ index: 1, value: "13800138000" }]]);
  assert.equal(filled, 1);
  assert.equal(mobile.value, "13800138000");
});
