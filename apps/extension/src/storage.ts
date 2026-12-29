import { DEFAULT_AS_OF, DEFAULT_SEED, type DomainName, type Region } from "@talonlabs/bvakit-core";

export interface PopupState {
  seed: number;
  asOf: string;
  region: Region;
  domain: DomainName;
  category: "all" | "valid" | "boundary" | "invalid" | "security";
}

export const DEFAULT_POPUP_STATE: PopupState = {
  seed: DEFAULT_SEED,
  asOf: DEFAULT_AS_OF,
  region: "cn",
  domain: "idcard",
  category: "all",
};

const STORAGE_KEY = "bvakitPopupState";

export async function loadPopupState(): Promise<PopupState> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const raw = stored[STORAGE_KEY];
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
  };
}

export async function savePopupState(state: PopupState): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
}
