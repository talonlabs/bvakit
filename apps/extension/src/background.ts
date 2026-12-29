import { DEFAULT_AS_OF, DEFAULT_SEED } from "@talonlabs/bvakit-core";
import { fillActiveElement } from "./inject.js";
import { MENU_GROUPS, MENU_ROOT_ID, MENU_ROOT_TITLE, findMenuLeaf } from "./menu.js";
import { valueForCaseId } from "./plan-fill.js";

async function currentSeedAsOf(): Promise<{ seed: number; asOf: string }> {
  const stored = await chrome.storage.local.get("bvakitPopupState");
  const raw = stored["bvakitPopupState"];
  if (!raw || typeof raw !== "object") {
    return { seed: DEFAULT_SEED, asOf: DEFAULT_AS_OF };
  }
  const value = raw as { seed?: unknown; asOf?: unknown };
  return {
    seed: typeof value.seed === "number" && Number.isFinite(value.seed) ? value.seed : DEFAULT_SEED,
    asOf: typeof value.asOf === "string" ? value.asOf : DEFAULT_AS_OF,
  };
}

async function installMenus(): Promise<void> {
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({
    id: MENU_ROOT_ID,
    title: MENU_ROOT_TITLE,
    contexts: ["editable"],
  });
  for (const group of MENU_GROUPS) {
    chrome.contextMenus.create({
      id: `group-${group.id}`,
      parentId: MENU_ROOT_ID,
      title: group.title,
      contexts: ["editable"],
    });
    for (const item of group.items) {
      chrome.contextMenus.create({
        id: item.id,
        parentId: `group-${group.id}`,
        title: item.title,
        contexts: ["editable"],
      });
    }
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void installMenus();
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  void (async () => {
    const leaf = findMenuLeaf(String(info.menuItemId));
    if (!leaf || tab?.id === undefined) {
      return;
    }
    const opts = await currentSeedAsOf();
    let value = valueForCaseId(leaf.domain, leaf.caseId, opts);
    if (leaf.composeWith) {
      value = `${value}${valueForCaseId(leaf.composeWith.domain, leaf.composeWith.caseId, opts)}`;
    }
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: fillActiveElement,
      args: [value],
    });
  })();
});
