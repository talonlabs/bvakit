import {
  type CaseCategory,
  DOMAIN_LABELS,
  type DomainName,
  type MatrixCase,
  type Region,
  domainsForRegion,
  generateMatrix,
} from "@talonlabs/bvakit-core";
import {
  type CollectedField,
  applySmartFill,
  collectVisibleFields,
  fillActiveElement,
} from "./inject.js";
import { matchFieldDomain } from "./match-field.js";
import { type FillMode, pickCaseForMode } from "./plan-fill.js";
import { type PopupState, loadPopupState, savePopupState } from "./storage.js";

const REGION_TABS: Array<{ id: Region; label: string }> = [
  { id: "cn", label: "中国国内" },
  { id: "global", label: "海外出海" },
  { id: "universal", label: "通用与安全" },
];

const CATEGORY_TABS: Array<{ id: PopupState["category"]; label: string }> = [
  { id: "all", label: "全部" },
  { id: "valid", label: "合法" },
  { id: "boundary", label: "边界" },
  { id: "invalid", label: "反例" },
  { id: "security", label: "安全" },
];

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function activeTabId(): Promise<number> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tabId = tabs[0]?.id;
  if (tabId === undefined) {
    throw new Error("No active tab");
  }
  return tabId;
}

async function fillFocused(value: string): Promise<boolean> {
  const tabId = await activeTabId();
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    func: fillActiveElement,
    args: [value],
  });
  return results[0]?.result === true;
}

async function copyText(value: string): Promise<void> {
  await navigator.clipboard.writeText(value);
}

function visibleCases(cases: MatrixCase[], category: PopupState["category"]): MatrixCase[] {
  if (category === "all") {
    return cases;
  }
  return cases.filter((item) => item.category === category);
}

async function mount(): Promise<void> {
  const root = document.querySelector("#app");
  if (!root) {
    return;
  }
  const state = await loadPopupState();
  if (!domainsForRegion(state.region).includes(state.domain)) {
    state.domain = domainsForRegion(state.region)[0] ?? "idcard";
  }

  const setStatus = (message: string): void => {
    const node = root.querySelector("#status");
    if (node) {
      node.textContent = message;
    }
  };

  const persist = async (): Promise<void> => {
    await savePopupState(state);
  };

  const render = (): void => {
    const matrix = generateMatrix(state.domain, { seed: state.seed, asOf: state.asOf });
    const rows = visibleCases(matrix.cases, state.category);
    const domains = domainsForRegion(state.region);
    root.innerHTML = `
      <header>
        <h1>bvakit</h1>
        <p>右键或弹窗填入边界值 · 仅当前标签页 · 零网络</p>
      </header>
      <div class="toolbar">
        <label>Seed <input id="seed" type="number" value="${state.seed}" /></label>
        <button id="random-seed" type="button">Random Seed</button>
        <label>asOf <input id="asof" type="date" value="${state.asOf}" /></label>
      </div>
      <div class="tabs">
        ${REGION_TABS.map(
          (item) =>
            `<button class="tab ${state.region === item.id ? "active" : ""}" data-region="${item.id}" type="button">${item.label}</button>`,
        ).join("")}
      </div>
      <label>Domain
        <select id="domain">
          ${domains
            .map(
              (domain) =>
                `<option value="${domain}" ${state.domain === domain ? "selected" : ""}>${DOMAIN_LABELS[domain].zh} · ${domain}</option>`,
            )
            .join("")}
        </select>
      </label>
      <div class="filters">
        ${CATEGORY_TABS.map(
          (item) =>
            `<button class="pill ${state.category === item.id ? "active" : ""}" data-cat="${item.id}" type="button">${item.label}</button>`,
        ).join("")}
      </div>
      <div class="smart">
        <button class="primary" data-smart="valid" type="button">一键智能填表 · 合法</button>
        <button data-smart="boundary" type="button">边界</button>
        <button data-smart="invalid" type="button">反例</button>
      </div>
      <div id="cases">
        ${rows
          .map(
            (item) => `<article class="case">
              <div><span class="badge ${item.category}">${item.category}</span> ${escapeHtml(item.label)}</div>
              <div class="value">${escapeHtml(item.value) || "<em>empty</em>"}</div>
              <div class="meta">${escapeHtml(item.id)} · ${escapeHtml(item.ruleRef)}</div>
              <button data-fill="${escapeHtml(item.id)}" type="button">填入焦点框</button>
              <button data-copy="${escapeHtml(item.id)}" type="button">复制</button>
            </article>`,
          )
          .join("")}
      </div>
      <div class="status" id="status"></div>
      <footer>100% 本地计算 · 零后端请求 · 零真实个人信息</footer>
    `;

    root.querySelector("#random-seed")?.addEventListener("click", () => {
      const bytes = new Uint32Array(1);
      crypto.getRandomValues(bytes);
      state.seed = bytes[0] ?? state.seed;
      void persist().then(render);
    });
    root.querySelector<HTMLInputElement>("#seed")?.addEventListener("change", (event) => {
      const input = event.target as HTMLInputElement;
      state.seed = Number(input.value) || state.seed;
      void persist().then(render);
    });
    root.querySelector<HTMLInputElement>("#asof")?.addEventListener("change", (event) => {
      const input = event.target as HTMLInputElement;
      state.asOf = input.value || state.asOf;
      void persist().then(render);
    });
    root.querySelectorAll<HTMLButtonElement>("[data-region]").forEach((button) => {
      button.addEventListener("click", () => {
        state.region = button.dataset["region"] as Region;
        const next = domainsForRegion(state.region)[0];
        if (next) {
          state.domain = next;
        }
        void persist().then(render);
      });
    });
    root.querySelector<HTMLSelectElement>("#domain")?.addEventListener("change", (event) => {
      const select = event.target as HTMLSelectElement;
      state.domain = select.value as DomainName;
      void persist().then(render);
    });
    root.querySelectorAll<HTMLButtonElement>("[data-cat]").forEach((button) => {
      button.addEventListener("click", () => {
        state.category = button.dataset["cat"] as CaseCategory | "all";
        void persist().then(render);
      });
    });
    root.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((button) => {
      button.addEventListener("click", async () => {
        const item = matrix.cases.find((row) => row.id === button.dataset["copy"]);
        if (!item) {
          return;
        }
        await copyText(item.value);
        setStatus(`已复制 ${item.id}`);
      });
    });
    root.querySelectorAll<HTMLButtonElement>("[data-fill]").forEach((button) => {
      button.addEventListener("click", async () => {
        const item = matrix.cases.find((row) => row.id === button.dataset["fill"]);
        if (!item) {
          return;
        }
        const ok = await fillFocused(item.value);
        setStatus(ok ? `已填入 ${item.id}` : "当前页没有可填入的焦点框");
      });
    });
    root.querySelectorAll<HTMLButtonElement>("[data-smart]").forEach((button) => {
      button.addEventListener("click", async () => {
        const mode = button.dataset["smart"] as FillMode;
        const tabId = await activeTabId();
        const collected = await chrome.scripting.executeScript({
          target: { tabId },
          func: collectVisibleFields,
        });
        const fields = (
          Array.isArray(collected[0]?.result) ? collected[0].result : []
        ) as CollectedField[];
        const assignments: Array<{ index: number; value: string }> = [];
        for (let index = 0; index < fields.length; index += 1) {
          const meta = fields[index];
          if (!meta) {
            continue;
          }
          const domain = matchFieldDomain(meta);
          if (!domain) {
            continue;
          }
          try {
            const picked = pickCaseForMode(domain, mode, { seed: state.seed, asOf: state.asOf });
            assignments.push({ index, value: picked.value });
          } catch {
            // Domain has no cases for this mode.
          }
        }
        const filled = await chrome.scripting.executeScript({
          target: { tabId },
          func: applySmartFill,
          args: [assignments],
        });
        const count = typeof filled[0]?.result === "number" ? filled[0].result : 0;
        setStatus(`已填入 ${count} 个字段`);
      });
    });
  };

  render();
}

void mount();
