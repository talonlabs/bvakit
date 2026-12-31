import { DEFAULT_AS_OF, DEFAULT_SEED } from "@talonlabs/bvakit-core";
import type { MatchedDomain } from "./match-field.js";
import { type DetectedFieldMapping, type FillMode, isFillMode } from "./plan-fill.js";

export const PRESET_STORAGE_KEY = "bvakitFormPresets";
export const MAX_PRESETS = 40;
export const MAX_PRESET_NAME = 64;

const MATCHED_DOMAINS = new Set<MatchedDomain>([
  "idcard",
  "phone",
  "bankcard",
  "uscc",
  "cn_plate",
  "intl_phone",
  "intl_payment",
  "intl_tax_id",
  "web_net",
  "finance-time",
  "text-security",
]);

export interface FormPreset {
  id: string;
  name: string;
  mode: FillMode;
  seed: number;
  asOf: string;
  fields: DetectedFieldMapping[];
}

export interface KeyValueStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasDangerousKey(value: Record<string, unknown>): boolean {
  return Object.keys(value).some(
    (key) => key === "__proto__" || key === "constructor" || key === "prototype",
  );
}

function asSafeString(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > max) {
    return undefined;
  }
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code < 32 || code === 127) {
      return undefined;
    }
  }
  return trimmed;
}

function validateField(raw: unknown): DetectedFieldMapping | undefined {
  if (!isRecord(raw) || hasDangerousKey(raw)) {
    return undefined;
  }
  if (typeof raw["index"] !== "number" || !Number.isInteger(raw["index"]) || raw["index"] < 0) {
    return undefined;
  }
  const domain = raw["domain"];
  if (
    domain !== null &&
    (typeof domain !== "string" || !MATCHED_DOMAINS.has(domain as MatchedDomain))
  ) {
    return undefined;
  }
  return {
    index: raw["index"],
    name: typeof raw["name"] === "string" ? raw["name"] : "",
    id: typeof raw["id"] === "string" ? raw["id"] : "",
    type: typeof raw["type"] === "string" ? raw["type"] : "",
    domain: domain === null ? null : (domain as MatchedDomain),
  };
}

export function validatePreset(raw: unknown): FormPreset | undefined {
  if (!isRecord(raw) || hasDangerousKey(raw)) {
    return undefined;
  }
  const id = asSafeString(raw["id"], 80);
  const name = asSafeString(raw["name"], MAX_PRESET_NAME);
  if (!id || !name || !isFillMode(raw["mode"])) {
    return undefined;
  }
  if (typeof raw["seed"] !== "number" || !Number.isFinite(raw["seed"])) {
    return undefined;
  }
  const asOf =
    typeof raw["asOf"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw["asOf"])
      ? raw["asOf"]
      : DEFAULT_AS_OF;
  if (!Array.isArray(raw["fields"])) {
    return undefined;
  }
  const fields: DetectedFieldMapping[] = [];
  for (const item of raw["fields"]) {
    const field = validateField(item);
    if (!field) {
      return undefined;
    }
    fields.push(field);
  }
  return {
    id,
    name,
    mode: raw["mode"],
    seed: raw["seed"],
    asOf,
    fields,
  };
}

export function serializePreset(preset: FormPreset): FormPreset {
  const validated = validatePreset(preset);
  if (!validated) {
    throw new Error("Invalid form preset");
  }
  return {
    id: validated.id,
    name: validated.name,
    mode: validated.mode,
    seed: validated.seed,
    asOf: validated.asOf,
    fields: validated.fields.map((field) => ({ ...field })),
  };
}

export function validatePresetStore(raw: unknown): FormPreset[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const presets: FormPreset[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const preset = validatePreset(item);
    if (!preset || seen.has(preset.id)) {
      continue;
    }
    seen.add(preset.id);
    presets.push(preset);
    if (presets.length >= MAX_PRESETS) {
      break;
    }
  }
  return presets;
}

export function createPreset(input: {
  name: string;
  mode: FillMode;
  seed: number;
  asOf: string;
  fields: DetectedFieldMapping[];
  id?: string;
}): FormPreset {
  const name = asSafeString(input.name, MAX_PRESET_NAME);
  if (!name) {
    throw new Error("Preset name is required");
  }
  return serializePreset({
    id: input.id ?? `preset-${Date.now().toString(36)}-${Math.abs(input.seed).toString(36)}`,
    name,
    mode: input.mode,
    seed: Number.isFinite(input.seed) ? input.seed : DEFAULT_SEED,
    asOf: input.asOf,
    fields: input.fields,
  });
}

export async function loadPresets(store: KeyValueStore): Promise<FormPreset[]> {
  return validatePresetStore(await store.get(PRESET_STORAGE_KEY));
}

export async function savePresets(
  store: KeyValueStore,
  presets: FormPreset[],
): Promise<FormPreset[]> {
  const next = validatePresetStore(presets.map((preset) => serializePreset(preset)));
  await store.set(PRESET_STORAGE_KEY, next);
  return next;
}

export async function upsertPreset(
  store: KeyValueStore,
  preset: FormPreset,
): Promise<FormPreset[]> {
  const current = await loadPresets(store);
  const serialized = serializePreset(preset);
  const without = current.filter(
    (item) => item.id !== serialized.id && item.name !== serialized.name,
  );
  return savePresets(store, [serialized, ...without].slice(0, MAX_PRESETS));
}

export async function deletePreset(store: KeyValueStore, id: string): Promise<FormPreset[]> {
  const current = await loadPresets(store);
  return savePresets(
    store,
    current.filter((item) => item.id !== id),
  );
}
