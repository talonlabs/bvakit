import {
  type CaseCategory,
  DEFAULT_AS_OF,
  DEFAULT_SEED,
  DOMAINS,
  DOMAIN_LABELS,
  type DomainName,
  type MatrixCase,
  type MatrixFormat,
  type MatrixOutput,
  type Region,
  domainsForRegion,
  formatMatrix,
  generateAll,
  generateMatrix,
  hasFourByteUtf8,
  hasZeroWidth,
  utf8ByteLength,
} from "@talonlabs/bvakit-core";

type DomainTab = DomainName | "all";

interface UiState {
  domain: DomainTab;
  seed: number;
  asOf: string;
  category: CaseCategory | "all";
}

const CATEGORY_LABELS: Array<{ id: CaseCategory | "all"; zh: string; en: string }> = [
  { id: "all", zh: "全部", en: "All" },
  { id: "valid", zh: "合法", en: "Valid" },
  { id: "boundary", zh: "边界", en: "Boundary" },
  { id: "invalid", zh: "反例", en: "Invalid" },
  { id: "security", zh: "安全", en: "Security" },
];

const REGION_GROUPS: Array<{ region: Region; zh: string; en: string }> = [
  { region: "cn", zh: "中国国内", en: "CN" },
  { region: "global", zh: "海外出海", en: "Global" },
  { region: "universal", zh: "通用与安全", en: "Universal" },
];

function parseHash(): Partial<UiState> {
  const raw = location.hash.startsWith("#") ? location.hash.slice(1) : location.hash;
  const params = new URLSearchParams(raw);
  const domain = params.get("domain");
  const seed = params.get("seed");
  const asOf = params.get("asOf");
  const next: Partial<UiState> = {};
  if (domain === "all" || (domain && (DOMAINS as readonly string[]).includes(domain))) {
    next.domain = domain as DomainTab;
  }
  if (seed && Number.isFinite(Number(seed))) {
    next.seed = Number(seed);
  }
  if (asOf && /^\d{4}-\d{2}-\d{2}$/.test(asOf)) {
    next.asOf = asOf;
  }
  return next;
}

function writeHash(state: UiState): void {
  const params = new URLSearchParams({
    domain: state.domain,
    seed: String(state.seed),
    asOf: state.asOf,
  });
  history.replaceState(null, "", `#${params.toString()}`);
}

function currentMatrix(state: UiState): MatrixOutput {
  const opts = { seed: state.seed, asOf: state.asOf };
  return state.domain === "all" ? generateAll(opts) : generateMatrix(state.domain, opts);
}

function visibleCases(matrix: MatrixOutput, category: UiState["category"]): MatrixCase[] {
  if (category === "all") {
    return matrix.cases;
  }
  return matrix.cases.filter((item) => item.category === category);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderValue(value: string): string {
  let html = "";
  for (const ch of value) {
    const encoded = escapeHtml(ch === "\t" ? "⇥" : ch === " " ? "·" : ch);
    const classes = [];
    if (hasZeroWidth(ch) || ch === "\u200B" || ch === "\uFEFF") {
      classes.push("zw");
      html += `<span class="${classes.join(" ")}" title="U+${ch.codePointAt(0)?.toString(16).toUpperCase()}">⟦ZW⟧</span>`;
      continue;
    }
    if ((ch.codePointAt(0) ?? 0) > 0xffff) {
      classes.push("u4");
    }
    html += classes.length ? `<span class="${classes.join(" ")}">${encoded}</span>` : encoded;
  }
  return html || "<em>empty</em>";
}

function download(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement("textarea");
  area.value = text;
  document.body.append(area);
  area.select();
  document.execCommand("copy");
  area.remove();
}

function showToast(message: string): void {
  const toast = document.querySelector<HTMLDivElement>("#toast");
  if (!toast) {
    return;
  }
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 1400);
}

function tabLabel(domain: DomainTab): string {
  if (domain === "all") {
    return "all";
  }
  return domain;
}

function renderTabs(state: UiState): string {
  return REGION_GROUPS.map((group) => {
    const domains = domainsForRegion(group.region);
    const extra = group.region === "universal" ? (["all"] as DomainTab[]) : [];
    const tabs = [...domains, ...extra]
      .map((domain) => {
        const label = domain === "all" ? "all" : `${tabLabel(domain)}`;
        const title = domain === "all" ? "All domains" : DOMAIN_LABELS[domain].zh;
        return `<button class="tab ${state.domain === domain ? "active" : ""}" data-domain="${domain}" title="${title}">${label}</button>`;
      })
      .join("");
    return `<section class="region-group"><h2>${group.zh} <span>(${group.en})</span></h2><div class="tabs">${tabs}</div></section>`;
  }).join("");
}

function mount(): void {
  const root = document.querySelector("#app");
  if (!root) {
    return;
  }
  const fromHash = parseHash();
  const state: UiState = {
    domain: fromHash.domain ?? "idcard",
    seed: fromHash.seed ?? DEFAULT_SEED,
    asOf: fromHash.asOf ?? DEFAULT_AS_OF,
    category: "all",
  };

  const render = (): void => {
    writeHash(state);
    const matrix = currentMatrix(state);
    const rows = visibleCases(matrix, state.category);
    root.innerHTML = `
      <header>
        <h1>bvakit</h1>
        <p>QA 等价类 / 边界值 / 反例 / 可复现种子数据 · Equivalence, boundary, negative & seedable fixtures</p>
      </header>
      <div class="regions" id="tabs">
        ${renderTabs(state)}
      </div>
      <div class="toolbar">
        <label>Seed <input id="seed" type="number" value="${state.seed}" /></label>
        <button id="random-seed" type="button">Random Seed</button>
        <label>asOf <input id="asof" type="date" value="${state.asOf}" /></label>
        <button id="share" type="button">Copy Shareable URL</button>
      </div>
      <div class="filters" id="filters">
        ${CATEGORY_LABELS.map(
          (item) =>
            `<button class="pill ${state.category === item.id ? "active" : ""}" data-cat="${item.id}">${item.zh} / ${item.en}</button>`,
        ).join("")}
      </div>
      <div class="exports">
        <button class="primary" id="copy-all" type="button">Copy full matrix</button>
        <button data-export="json" type="button">Export JSON</button>
        <button data-export="csv" type="button">Export CSV</button>
        <button data-export="sql" type="button">Export SQL</button>
        <button data-export="playwright" type="button">Export Playwright .ts</button>
      </div>
      <div class="panel">
        <table>
          <thead>
            <tr>
              <th>ID</th><th>Category</th><th>Label</th><th>Value</th><th>Len</th><th></th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map((item) => {
                const chars = [...item.value].length;
                const bytes = utf8ByteLength(item.value);
                const flags = [
                  hasZeroWidth(item.value) ? "zero-width" : "",
                  hasFourByteUtf8(item.value) ? "4-byte UTF-8" : "",
                ]
                  .filter(Boolean)
                  .join(" · ");
                return `<tr>
                  <td>${escapeHtml(item.id)}<div class="meta">${escapeHtml(item.ruleRef)} · ${item.region}</div></td>
                  <td><span class="badge ${item.category}">${item.category}</span></td>
                  <td>${escapeHtml(item.label)}<div class="meta">${item.expectedValid ? "expected valid" : "expected invalid"}</div></td>
                  <td class="value">${renderValue(item.value)}</td>
                  <td>${chars} ch / ${bytes} B<div class="meta">${flags}</div></td>
                  <td><button data-copy="${escapeHtml(item.id)}" type="button">Copy</button></td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>
      <footer>100% 本地浏览器计算 · 零后端请求 · 零真实个人信息</footer>
      <div class="toast" id="toast"></div>
    `;

    root.querySelectorAll<HTMLButtonElement>("[data-domain]").forEach((button) => {
      button.addEventListener("click", () => {
        state.domain = button.dataset["domain"] as DomainTab;
        render();
      });
    });
    root.querySelectorAll<HTMLButtonElement>("[data-cat]").forEach((button) => {
      button.addEventListener("click", () => {
        state.category = button.dataset["cat"] as UiState["category"];
        render();
      });
    });
    root.querySelector<HTMLInputElement>("#seed")?.addEventListener("change", (event) => {
      const input = event.target as HTMLInputElement;
      state.seed = Number(input.value) || DEFAULT_SEED;
      render();
    });
    root.querySelector("#random-seed")?.addEventListener("click", () => {
      const bytes = new Uint32Array(1);
      crypto.getRandomValues(bytes);
      state.seed = bytes[0] ?? DEFAULT_SEED;
      render();
    });
    root.querySelector<HTMLInputElement>("#asof")?.addEventListener("change", (event) => {
      const input = event.target as HTMLInputElement;
      state.asOf = input.value || DEFAULT_AS_OF;
      render();
    });
    root.querySelector("#share")?.addEventListener("click", async () => {
      await copyText(location.href);
      showToast("Shareable URL copied");
    });
    root.querySelector("#copy-all")?.addEventListener("click", async () => {
      await copyText(formatMatrix(matrix, "json"));
      showToast("Full matrix copied");
    });
    root.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((button) => {
      button.addEventListener("click", async () => {
        const id = button.dataset["copy"];
        const item = matrix.cases.find((row) => row.id === id);
        if (!item) {
          return;
        }
        await copyText(item.value);
        showToast(`Copied ${item.id}`);
      });
    });
    root.querySelectorAll<HTMLButtonElement>("[data-export]").forEach((button) => {
      button.addEventListener("click", () => {
        const format = button.dataset["export"] as MatrixFormat;
        const ext = format === "playwright" ? "ts" : format;
        download(`bvakit-${state.domain}.${ext}`, formatMatrix(matrix, format), "text/plain");
        showToast(`Exported ${format}`);
      });
    });
  };

  window.addEventListener("hashchange", () => {
    const next = parseHash();
    if (next.domain) state.domain = next.domain;
    if (next.seed !== undefined) state.seed = next.seed;
    if (next.asOf) state.asOf = next.asOf;
    render();
  });

  render();
}

mount();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("./sw.js");
  });
}
