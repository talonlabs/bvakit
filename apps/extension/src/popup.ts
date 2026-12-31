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
import {
  type DetectedFieldMapping,
  type FillMode,
  detectFieldMapping,
  planFormFill,
} from "./plan-fill.js";
import {
  type FormPreset,
  createPreset,
  deletePreset,
  loadPresets,
  upsertPreset,
} from "./presets.js";
import { type PopupState, getExtensionStore, loadPopupState, savePopupState } from "./storage.js";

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

const FILL_MODES: Array<{ id: FillMode; label: string }> = [
  { id: "valid", label: "Valid (合法值)" },
  { id: "boundary", label: "Boundary (边界超长)" },
  { id: "invalid", label: "Invalid (逆向异常)" },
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

async function collectActiveFields(): Promise<CollectedField[]> {
  const tabId = await activeTabId();
  const collected = await chrome.scripting.executeScript({
    target: { tabId },
    func: collectVisibleFields,
  });
  return (Array.isArray(collected[0]?.result) ? collected[0].result : []) as CollectedField[];
}

async function applyAssignments(
  assignments: Array<{ index: number; value: string }>,
): Promise<number> {
  const tabId = await activeTabId();
  const filled = await chrome.scripting.executeScript({
    target: { tabId },
    func: applySmartFill,
    args: [assignments],
  });
  return typeof filled[0]?.result === "number" ? filled[0].result : 0;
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
  const store = getExtensionStore();
  const state = await loadPopupState();
  let presets = await loadPresets(store);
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

  const fillForm = async (mapping?: DetectedFieldMapping[]): Promise<number> => {
    const fields = await collectActiveFields();
    const plans = planFormFill(
      fields,
      state.fillMode,
      { seed: state.seed, asOf: state.asOf },
      mapping,
    );
    return applyAssignments(plans.map((item) => ({ index: item.index, value: item.value })));
  };

  const render = (): void => {
    const matrix = generateMatrix(state.domain, { seed: state.seed, asOf: state.asOf });
    const rows = visibleCases(matrix.cases, state.category);
    const domains = domainsForRegion(state.region);
    root.innerHTML = `
      <header>
        <h1>bvakit</h1>
        <p>Right-click or popup fill · current tab only · zero network</p>
      </header>
      <div class="toolbar">
        <label>Seed <input id="seed" type="number" value="${state.seed}" /></label>
        <button id="random-seed" type="button">Random Seed</button>
        <label>asOf <input id="asof" type="date" value="${state.asOf}" /></label>
      </div>
      <div class="mode-switch" role="group" aria-label="Fill mode">
        ${FILL_MODES.map(
          (item) =>
            `<button class="pill ${state.fillMode === item.id ? "active" : ""}" data-mode="${item.id}" type="button">${item.label}</button>`,
        ).join("")}
      </div>
      <div class="smart">
        <button class="primary" id="fill-form" data-fill-form="${state.fillMode}" data-smart="${state.fillMode}" type="button">Fill Form</button>
      </div>
      <section class="presets">
        <label>Saved presets
          <input id="preset-name" type="text" maxlength="64" placeholder="Preset name" />
        </label>
        <button id="save-preset" type="button">Save preset</button>
        <div id="preset-list">
          ${
            presets.length === 0
              ? `<p class="meta">No saved presets yet.</p>`
              : presets
                  .map(
                    (preset) => `<article class="preset">
                      <div>${escapeHtml(preset.name)}</div>
                      <div class="meta">${escapeHtml(preset.mode)} · seed ${preset.seed} · ${preset.fields.length} fields</div>
                      <button data-apply-preset="${escapeHtml(preset.id)}" type="button">Apply</button>
                      <button data-delete-preset="${escapeHtml(preset.id)}" type="button">Delete</button>
                    </article>`,
                  )
                  .join("")
          }
        </div>
      </section>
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
      <footer>100% local compute · zero backend requests · zero real personal data</footer>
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
    root.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        const mode = button.dataset["mode"];
        if (mode === "valid" || mode === "boundary" || mode === "invalid") {
          state.fillMode = mode;
          void persist().then(render);
        }
      });
    });
    root.querySelector("#fill-form")?.addEventListener("click", async () => {
      const count = await fillForm();
      setStatus(`Filled ${count} fields in ${state.fillMode} mode`);
    });
    root.querySelector("#save-preset")?.addEventListener("click", async () => {
      const input = root.querySelector<HTMLInputElement>("#preset-name");
      const name = input?.value ?? "";
      try {
        const fields = await collectActiveFields();
        const preset = createPreset({
          name,
          mode: state.fillMode,
          seed: state.seed,
          asOf: state.asOf,
          fields: detectFieldMapping(fields),
        });
        presets = await upsertPreset(store, preset);
        render();
        setStatus(`Saved preset ${preset.name}`);
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Unable to save preset");
      }
    });
    root.querySelectorAll<HTMLButtonElement>("[data-apply-preset]").forEach((button) => {
      button.addEventListener("click", async () => {
        const preset = presets.find((item) => item.id === button.dataset["applyPreset"]);
        if (!preset) {
          return;
        }
        await applyPreset(preset);
      });
    });
    root.querySelectorAll<HTMLButtonElement>("[data-delete-preset]").forEach((button) => {
      button.addEventListener("click", async () => {
        const id = button.dataset["deletePreset"];
        if (!id) {
          return;
        }
        presets = await deletePreset(store, id);
        render();
        setStatus("Deleted preset");
      });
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
        setStatus(`Copied ${item.id}`);
      });
    });
    root.querySelectorAll<HTMLButtonElement>("[data-fill]").forEach((button) => {
      button.addEventListener("click", async () => {
        const item = matrix.cases.find((row) => row.id === button.dataset["fill"]);
        if (!item) {
          return;
        }
        const ok = await fillFocused(item.value);
        setStatus(ok ? `Filled ${item.id}` : "No focused field on the current page");
      });
    });
  };

  const applyPreset = async (preset: FormPreset): Promise<void> => {
    state.fillMode = preset.mode;
    state.seed = preset.seed;
    state.asOf = preset.asOf;
    await persist();
    const count = await fillForm(preset.fields);
    render();
    setStatus(`Applied preset ${preset.name} to ${count} fields`);
  };

  render();
}

void mount();
