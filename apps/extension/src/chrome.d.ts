interface ChromeTab {
  id?: number;
}

interface ChromeStorageArea {
  get(keys: string | string[] | Record<string, unknown>): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

interface ChromeContextMenus {
  removeAll(): Promise<void>;
  create(properties: {
    id: string;
    title: string;
    parentId?: string;
    contexts?: string[];
  }): void;
  onClicked: {
    addListener(callback: (info: { menuItemId: string | number }, tab?: ChromeTab) => void): void;
  };
}

interface ChromeScripting {
  executeScript(injection: {
    target: { tabId: number };
    func: CallableFunction;
    args?: unknown[];
  }): Promise<Array<{ result?: unknown }>>;
}

interface ChromeApi {
  runtime: {
    onInstalled: { addListener(callback: () => void): void };
  };
  contextMenus: ChromeContextMenus;
  scripting: ChromeScripting;
  storage: { local: ChromeStorageArea };
  tabs: {
    query(query: { active: boolean; currentWindow: boolean }): Promise<ChromeTab[]>;
  };
}

declare const chrome: ChromeApi;
