import { DEFAULT_AS_OF, DEFAULT_SEED, type DomainName, type Region } from "@talonlabs/bvakit-core";
import { type FillMode, isFillMode } from "./plan-fill.js";
import type { KeyValueStore } from "./presets.js";

export interface PopupState {
  seed: number;
  asOf: string;
  region: Region;
  domain: DomainName;
  category: "all" | "valid" | "boundary" | "invalid" | "security";
  fillMode: FillMode;
}

export const DEFAULT_POPUP_STATE: PopupState = {
  seed: DEFAULT_SEED,
  asOf: DEFAULT_AS_OF,
  region: "cn",
  domain: "idcard",
  category: "all",
  fillMode: "valid",
};

const STORAGE_KEY = "bvakitPopupState";
const memory = new Map<string, unknown>();

const memoryStore: KeyValueStore = {
  async get(key) {
    return memory.get(key);
  },
  async set(key, value) {
    memory.set(key, value);
  },
};

export function getExtensionStore(): KeyValueStore {
  const chromeApi = (
    globalThis as {
      chrome?: {
        storage?: {
          local?: {
            get(keys: string): Promise<Record<string, unknown>>;
            set(items: Record<string, unknown>): Promise<void>;
          };
        };
      };
    }
  ).chrome;
  const local = chromeApi?.storage?.local;
  if (!local) {
    return memoryStore;
  }
  return {
    async get(key) {
      const stored = await local.get(key);
      return stored[key];
    },
    async set(key, value) {
      await local.set({ [key]: value });
    },
  };
}

export async function loadPopupState(): Promise<PopupState> {
  const raw = await getExtensionStore().get(STORAGE_KEY);
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_POPUP_STATE };
  }
  const value = raw as Partial<PopupState>;
  return {
    seed: typeof value.seed === "number" && Number.isFinite(value.seed) ? value.seed : DEFAULT_SEED,
    asOf:
      typeof value.asOf === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.asOf)
        ? value.asOf
        : DEFAULT_AS_OF,
    region:
      value.region === "global" || value.region === "universal" || value.region === "cn"
        ? value.region
        : "cn",
    domain: typeof value.domain === "string" ? (value.domain as DomainName) : "idcard",
    category:
      value.category === "valid" ||
      value.category === "boundary" ||
      value.category === "invalid" ||
      value.category === "security" ||
      value.category === "all"
        ? value.category
        : "all",
    fillMode: isFillMode(value.fillMode) ? value.fillMode : "valid",
  };
}

export async function savePopupState(state: PopupState): Promise<void> {
  await getExtensionStore().set(STORAGE_KEY, state);
}
