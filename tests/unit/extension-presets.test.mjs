import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  generateFormKiller,
  generateMatrix,
  validateEmail,
  validateIdCard,
} from "../../packages/core/dist/index.js";
import { repoRoot } from "./helpers.mjs";

const require = createRequire(join(repoRoot, "apps", "extension", "package.json"));
const esbuild = require("esbuild");

async function loadModule(entry) {
  const dir = mkdtempSync(join(tmpdir(), "bvakit-ext-preset-"));
  const outfile = join(dir, "mod.js");
  await esbuild.build({
    entryPoints: [join(repoRoot, "apps", "extension", "src", entry)],
    outfile,
    bundle: true,
    format: "esm",
    platform: "neutral",
    logLevel: "silent",
  });
  try {
    return await import(`${outfile}?t=${Date.now()}-${Math.random()}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function memoryStore(initial = {}) {
  const data = { ...initial };
  return {
    data,
    async get(key) {
      return data[key];
    },
    async set(key, value) {
      data[key] = value;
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
    return selector === ":disabled" ? this.disabled === true : false;
  }
  get value() {
    return this._value;
  }
  set value(next) {
    this._value = String(next);
  }
}

class FakeTextAreaElement extends FakeInputElement {}

function installDom(nodes) {
  globalThis.Event = FakeEvent;
  globalThis.HTMLElement = FakeElement;
  globalThis.HTMLInputElement = FakeInputElement;
  globalThis.HTMLTextAreaElement = FakeTextAreaElement;
  globalThis.CSS = { escape: (value) => value };
  globalThis.getComputedStyle = () => ({ display: "block", visibility: "visible" });
  globalThis.document = {
    activeElement: nodes[0] ?? null,
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return nodes;
    },
  };
}

test("preset serialization round-trips a valid mapping and rejects unsafe payloads", async () => {
  const { createPreset, serializePreset, validatePreset, validatePresetStore } =
    await loadModule("presets.ts");
  const preset = createPreset({
    name: "Checkout form",
    mode: "boundary",
    seed: 42,
    asOf: "2026-12-29",
    fields: [
      { index: 0, name: "idcard", id: "idNo", type: "text", domain: "idcard" },
      { index: 1, name: "email", id: "email", type: "email", domain: "web_net" },
    ],
    id: "preset-checkout",
  });
  const serialized = serializePreset(preset);
  assert.deepEqual(validatePreset(serialized), serialized);
  assert.equal(serialized.mode, "boundary");
  assert.equal(serialized.fields[0].domain, "idcard");

  assert.equal(validatePreset({ ...serialized, name: "" }), undefined);
  assert.equal(validatePreset({ ...serialized, mode: "matrix" }), undefined);
  assert.equal(validatePreset({ ...serialized, seed: Number.NaN }), undefined);
  assert.equal(
    validatePreset({
      ...serialized,
      fields: [{ index: 0, name: "x", id: "x", type: "text", domain: "not-a-domain" }],
    }),
    undefined,
  );
  const polluted = JSON.parse(
    '{"id":"preset-x","name":"x","mode":"valid","seed":42,"asOf":"2026-12-29","fields":[],"__proto__":{"polluted":true}}',
  );
  assert.equal(validatePreset(polluted), undefined);
  assert.equal(Object.prototype.polluted, undefined);
  assert.deepEqual(validatePresetStore([{ nope: true }, serialized, serialized]), [serialized]);
});

test("preset store can save, list, apply identity, and delete", async () => {
  const { createPreset, deletePreset, loadPresets, upsertPreset } = await loadModule("presets.ts");
  const store = memoryStore();
  const first = createPreset({
    name: "Login",
    mode: "valid",
    seed: 7,
    asOf: "2026-12-29",
    fields: [{ index: 0, name: "mobile", id: "phone", type: "tel", domain: "phone" }],
    id: "preset-login",
  });
  await upsertPreset(store, first);
  const listed = await loadPresets(store);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].name, "Login");
  const remaining = await deletePreset(store, "preset-login");
  assert.deepEqual(remaining, []);
  assert.deepEqual(await loadPresets(store), []);
});

test("mode-aware field generation uses core mode, seed, and form-killer vectors", async () => {
  const { planFormFill, valueForField } = await loadModule("plan-fill.ts");
  const opts = { seed: 42, asOf: "2026-12-29" };
  const idcard = valueForField({ name: "idcard", label: "身份证" }, "valid", opts, "id");
  const idcardAgain = valueForField({ name: "idcard", label: "身份证" }, "valid", opts, "id");
  assert.equal(idcard.value, idcardAgain.value);
  assert.equal(validateIdCard(idcard.value).valid, true, idcard.value);

  const boundaryId = valueForField({ name: "idcard" }, "boundary", opts, "id");
  const invalidId = valueForField({ name: "idcard" }, "invalid", opts, "id");
  const boundaryMatrix = generateMatrix("idcard", { ...opts, mode: "boundary" });
  const invalidMatrix = generateMatrix("idcard", { ...opts, mode: "invalid" });
  assert.equal(
    boundaryMatrix.cases.some((item) => item.value === boundaryId.value),
    true,
  );
  assert.equal(
    invalidMatrix.cases.some((item) => item.value === invalidId.value),
    true,
  );

  const email = valueForField({ type: "email", name: "email" }, "valid", opts, "email");
  assert.equal(validateEmail(email.value).valid, true, email.value);

  const dateValid = valueForField({ type: "date", name: "birthday" }, "valid", opts, "date");
  const dateBoundary = valueForField({ type: "date", name: "birthday" }, "boundary", opts, "date");
  const dateInvalid = valueForField({ type: "date", name: "birthday" }, "invalid", opts, "date");
  assert.equal(dateValid.value, "2026-12-29");
  assert.equal(dateBoundary.value, "2024-02-29");
  assert.equal(dateInvalid.value, "2026-02-29");

  const numberInvalid = valueForField(
    { type: "number", name: "amount" },
    "invalid",
    opts,
    "amount",
  );
  assert.match(numberInvalid.value, /^-?\d+(?:\.\d+)?$/);

  const genericBoundary = valueForField({ type: "text", name: "notes" }, "boundary", opts, "notes");
  const genericInvalid = valueForField(
    { type: "textarea", name: "comment" },
    "invalid",
    opts,
    "comment",
  );
  const passwordInvalid = valueForField(
    { type: "password", name: "password" },
    "invalid",
    opts,
    "pw",
  );
  const killerBoundary = generateFormKiller({ ...opts, mode: "boundary" }).cases.map(
    (item) => item.value,
  );
  const killerInvalid = generateFormKiller({ ...opts, mode: "invalid" }).cases.map(
    (item) => item.value,
  );
  assert.equal(killerBoundary.includes(genericBoundary.value), true);
  assert.equal(killerInvalid.includes(genericInvalid.value), true);
  assert.equal(killerInvalid.includes(passwordInvalid.value), true);

  const otherSeed = valueForField(
    { name: "idcard" },
    "valid",
    { seed: 99, asOf: "2026-12-29" },
    "id",
  );
  assert.notEqual(otherSeed.value, idcard.value);

  const plans = planFormFill(
    [
      { name: "idcard", type: "text" },
      { name: "notes", type: "text" },
    ],
    "boundary",
    opts,
  );
  assert.equal(plans.length, 2);
  assert.equal(plans[0].domain, "idcard");
  assert.equal(plans[1].source, "form-killer");
});

test("DOM form-fill writes values through the native setter and dispatches input/change", async () => {
  const { applySmartFill, collectVisibleFields } = await loadModule("inject.ts");
  const idNo = new FakeInputElement();
  idNo.id = "idNo";
  idNo.name = "idcard";
  const notes = new FakeTextAreaElement();
  notes.name = "notes";
  const events = [];
  idNo.addEventListener("input", (event) => events.push(`id:${event.type}:${event.bubbles}`));
  idNo.addEventListener("change", (event) => events.push(`id:${event.type}:${event.bubbles}`));
  notes.addEventListener("input", (event) => events.push(`notes:${event.type}:${event.bubbles}`));
  notes.addEventListener("change", (event) => events.push(`notes:${event.type}:${event.bubbles}`));
  let tracked = "";
  Object.defineProperty(idNo, "value", {
    configurable: true,
    get() {
      return tracked;
    },
    set(next) {
      tracked = `tracked:${next}`;
    },
  });
  installDom([idNo, notes]);
  const fields = collectVisibleFields();
  assert.equal(fields.length, 2);
  assert.equal(fields[0].name, "idcard");
  const filled = applySmartFill([
    { index: 0, value: "110101199003078515" },
    { index: 1, value: "a".repeat(256) },
  ]);
  assert.equal(filled, 2);
  assert.equal(
    Object.getOwnPropertyDescriptor(FakeInputElement.prototype, "value").get.call(idNo),
    "110101199003078515",
  );
  assert.equal(tracked, "");
  assert.equal(notes.value, "a".repeat(256));
  assert.deepEqual(events, [
    "id:input:true",
    "id:change:true",
    "notes:input:true",
    "notes:change:true",
  ]);
});

test("storage falls back to memory when chrome.storage is unavailable", async () => {
  const previous = globalThis.chrome;
  globalThis.chrome = undefined;
  try {
    const { loadPopupState, savePopupState } = await loadModule("storage.ts");
    const loaded = await loadPopupState();
    assert.equal(loaded.fillMode, "valid");
    await savePopupState({ ...loaded, fillMode: "invalid", seed: 99 });
    const again = await loadPopupState();
    assert.equal(again.fillMode, "invalid");
    assert.equal(again.seed, 99);
  } finally {
    globalThis.chrome = previous;
  }
});
