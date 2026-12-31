<div align="center">

<p><a href="https://github.com/talonlabs"><img alt="Talon Labs" src="https://raw.githubusercontent.com/talonlabs/.github/main/assets/talonlabs-logo.png" width="32" height="32" align="absmiddle"> &nbsp;<b>TALON LABS</b></a></p>

<h1>bvakit</h1>

<p><b>Seeded equivalence-class, boundary-value, and negative test data for Chinese and global QA.</b></p>

<p>
  <a href="https://www.npmjs.com/package/@talonlabs/bvakit"><img alt="npm version" src="https://img.shields.io/npm/v/@talonlabs/bvakit?style=flat-square&amp;labelColor=24292f&amp;color=6D6AFE"></a>
  <a href="https://github.com/talonlabs/bvakit/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/talonlabs/bvakit/ci.yml?branch=main&amp;style=flat-square&amp;label=CI&amp;labelColor=24292f"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-57606a?style=flat-square&amp;labelColor=24292f"></a>
  <img alt="TypeScript" src="https://img.shields.io/badge/language-TypeScript-57606a?style=flat-square&amp;labelColor=24292f">
  <img alt="Node.js &gt;= 20" src="https://img.shields.io/badge/Node.js-%3E%3D%2020-57606a?style=flat-square&amp;labelColor=24292f">
</p>

<p>
  <a href="#quickstart">Quickstart</a> &nbsp;&middot;&nbsp;
  <a href="#architecture">Architecture</a> &nbsp;&middot;&nbsp;
  <a href="#proof">Proof</a> &nbsp;&middot;&nbsp;
  <a href="#documentation">Docs</a> &nbsp;&middot;&nbsp;
  <a href="#packages">Packages</a>
</p>
</div>

<p align="center">
  <img src="docs/assets/pwa-hero.png" alt="bvakit Web PWA showing a seeded boundary-value matrix with domain, region, seed, and as-of controls" width="840">
  <br>
  <sub>The bvakit Web PWA: 13 domains grouped by region, generated locally in the browser from a fixed seed and as-of date. <a href="https://talonlabs.github.io/bvakit/">Open the live PWA</a>.</sub>
</p>

| Deterministic by construction | Independent reverse validators | Four surfaces, one engine |
| --- | --- | --- |
| A seeded PRNG (never `Math.random()`) plus an explicit `--as-of` date. The same `--seed` and `--as-of` always produce byte-identical matrices. | Validators re-check generated and user-supplied values against GB 11643-1999, GA 36, GB 32100-2015, ISO/IEC 7812 Luhn, E.164, ISO 13616 IBAN, ISO 9362 SWIFT, SSA SSN, IRS EIN, EU VAT, RFC 5322 email, IP, and URL rules. | CLI, local stdio MCP server, installable zero-backend Web PWA, and a Chrome / Edge Manifest V3 extension, all backed by `@talonlabs/bvakit-core` with 0 runtime dependencies. |

bvakit is a QA-first test data factory. It generates equivalence-class, boundary-value, negative, and security cases across 13 domains for Chinese domestic and global products. Every value is algorithmically synthesized, so generated data contains **zero real personal information**.

## Quickstart

Requires Node.js >= 20. Run the published CLI without installing it:

```bash
npx --yes bvakit@0.2.0 idcard --seed 42 --as-of 2026-12-29 --format json
npx --yes @talonlabs/bvakit@0.2.0 all --region global --seed 42 --format table
```

`bvakit` is an alias for [`@talonlabs/bvakit`](https://www.npmjs.com/package/@talonlabs/bvakit); both install the same `bvakit` binary.

Prefer a browser? Open the live Web PWA at [talonlabs.github.io/bvakit](https://talonlabs.github.io/bvakit/). It computes everything locally and makes no backend requests.

Install globally, or add the core library to a test project:

```bash
npm install --global @talonlabs/bvakit@0.2.0
bvakit phone --format sql --table qa_phones

npm install --save-dev @talonlabs/bvakit-core@0.2.0
```

## Architecture

```mermaid
flowchart LR
    Input["Seed + as-of date<br/>domain or region"] --> Core["Matrix engine<br/>@talonlabs/bvakit-core"]
    Core --> Matrix["Equivalence, boundary,<br/>negative, security cases"]
    Matrix --> CLI["CLI<br/>table / json / csv / sql / playwright"]
    Matrix --> MCP["stdio MCP<br/>bvakit mcp"]
    Matrix --> PWA["Web PWA<br/>local browser compute"]
    Matrix --> Ext["Chrome / Edge extension<br/>fill boundary values"]
    Validators["Reverse validators<br/>validateValue()"] -.->|"check generated or user values"| Matrix

    classDef base fill:#f6f8fa,stroke:#57606a,color:#1f2328;
    classDef core fill:#24292f,stroke:#24292f,color:#ffffff;
    class Input,Matrix,CLI,MCP,PWA,Ext,Validators base;
    class Core core;
```

The core engine turns a domain, a seed, and an as-of date into a matrix of labeled cases. Each case records its region, category (`valid`, `boundary`, `invalid`, or `security`), expected validity, and the rule it exercises. Formatters render the same matrix as a table, JSON, CSV, SQL, or a Playwright fixture.

### CLI

```bash
bvakit idcard --seed 42 --as-of 2026-12-29 --format json
bvakit idcard --seed 42 --mode valid --format json
bvakit uscc --seed 42 --mode invalid --format json
bvakit all --mode matrix --seed 42 --format json
bvakit all --only valid,boundary --format csv
bvakit all --region global --seed 42 --format json
bvakit form-killer --seed 42 --mode matrix --format json
bvakit from-schema ./user.schema.json --seed 42 --mode matrix --format json
bvakit from-schema ./openapi.yaml --schema CreateUser --seed 42 --mode invalid --format jsonl
bvakit cn_plate --format json
bvakit phone --format sql --table qa_phones
bvakit bankcard --format playwright
bvakit validate idcard 110101199003078515
bvakit validate iban "DE89 3704 0044 0532 0130 00"
bvakit validate email qa+bva.test@example.com
bvakit mcp
```

Domains: `idcard`, `phone`, `bankcard`, `uscc`, `cn_plate`, `cn_travel_id`, `intl_phone`, `intl_payment`, `intl_tax_id`, `web_net`, `i18n_locale`, `finance-time`, `text-security`, `all`.

Validators: `idcard`, `phone`, `bankcard`, `uscc`, `cn_plate`, `cn_travel_id`, `intl_phone`, `iban`, `swift`, `card`, `us_ssn`, `us_ein`, `eu_vat`, `email`, `ip`, `url`.

`--mode valid|boundary|invalid|matrix` filters or labels a domain matrix. Omitting `--mode` keeps the historical full-matrix output so existing scripts stay byte-identical for a given `--seed`. `from-schema` defaults to `--mode valid` and accepts JSON Schema draft-07 / 2020-12 or OpenAPI 3.x (`.json`, `.yaml`, `.yml`). Select an OpenAPI schema with `--schema`, `--operation`, or `--path`. Local `$ref` values are resolved with cycle detection; remote and file-traversal `$ref` values are rejected.

### MCP

`bvakit mcp` speaks JSON-RPC 2.0 on stdio (NDJSON or Content-Length). Diagnostics go to stderr only.

- `bva_generate_matrix` (`domain`, optional `region`)
- `bva_generate_batch`
- `bva_validate`

### Library

```ts
import {
  generateMatrix,
  generateBatch,
  generateAll,
  generateFormKiller,
  fromSchema,
  validateValue,
  formatMatrix,
} from "@talonlabs/bvakit-core";

const matrix = generateMatrix("cn_plate", { seed: 42, asOf: "2026-12-29" });
const invalidIds = generateMatrix("idcard", { seed: 42, mode: "invalid" });
const killers = generateFormKiller({ seed: 42, mode: "matrix" });
const fixtures = fromSchema(
  { type: "object", required: ["email"], properties: { email: { type: "string", format: "email" } } },
  { seed: 42, mode: "matrix" },
);
const global = generateAll({ seed: 42, region: "global" });
console.log(formatMatrix(matrix, "json"));
console.log(validateValue("iban", matrix.cases[0]?.value ?? ""));
console.log(invalidIds.cases.length, killers.cases.length, fixtures.cases.length, global.cases.length);
```

### Web PWA and extension

The static site groups the 13 domains under China domestic (CN), Global, and Universal, and restores state from the URL hash, for example `#domain=cn_plate&seed=42&asOf=2026-12-29`. The installable PWA ships a same-origin service worker, a web manifest, and local icons, and stays offline after the first load.

The Chrome / Edge Manifest V3 extension fills boundary values into forms. Permissions are limited to `activeTab`, `contextMenus`, `scripting`, and `storage`, so page access is granted only for the active tab after a user gesture. Fills use the native value setter and dispatch `input` and `change` events so React, Vue, Angular, and native forms observe the update. Build it from source with `pnpm run build:extension`, or download `bvakit-extension-v0.2.0.zip` from the [v0.2.0 release](https://github.com/talonlabs/bvakit/releases/tag/v0.2.0).

- Right-click any `<input>`, `<textarea>`, or `[contenteditable]` and choose **Fill Boundary Value**.
- Open the toolbar popup to browse CN / Global / Universal matrices, copy a case, or fill the focused field.
- Use the **Valid / Boundary / Invalid** mode switcher and **Fill Form** to write mode-aware values into detected inputs, including ID card, mobile, USCC, bank card, email, date, number, password, and generic text fields.
- Save the current page field mapping, mode, and seed as a named preset in `chrome.storage.local`, then apply or delete that preset later.

## Proof

### Domain coverage

Every domain carries a `region` tag: `cn`, `global`, or `universal`. Case counts are from `bvakit all --seed 42 --as-of 2026-12-29` on `@talonlabs/bvakit@0.2.0`.

| Region | Domain | Cases | Coverage |
| --- | --- | ---: | --- |
| `cn` | `idcard` | 22 | GB 11643-1999 ID cards, as-of-locked 18/60/65 ages, leap-day `asOf` |
| `cn` | `phone` | 18 | Mainland mobile prefixes, MVNO, number portability, `+86` formatting |
| `cn` | `bankcard` | 13 | ISO/IEC 7812 Luhn 16/19 digit UnionPay-style test BINs |
| `cn` | `uscc` | 13 | GB 32100-2015 unified social credit codes |
| `cn` | `cn_plate` | 24 | GA 36 blue and new-energy plates, cross-border, embassy, and police plates, plus `validateCnPlate` |
| `cn` | `cn_travel_id` | 16 | Mainland travel permits, Taiwan compatriot permits, residence permits, E/G passports, plus `validateCnTravelId` |
| `global` | `intl_phone` | 14 | E.164 US/UK/JP/DE/SG/AU, plus `validateIntlPhone` |
| `global` | `intl_payment` | 21 | Visa/MC/Amex/JCB, IBAN DE/GB/FR/NL, SWIFT 8/11, plus `validateIban` / `validateSwift` |
| `global` | `intl_tax_id` | 15 | US SSN, US EIN, EU VAT DE/FR/NL, plus `validateUsSsn` / `validateUsEin` / `validateEuVat` |
| `global` | `web_net` | 22 | Email, IPv4, IPv6, URL, plus `validateEmail` / `validateIp` / `validateUrl` |
| `global` | `i18n_locale` | 18 | ISO 4217 precision, RTL/BiDi, case-fold, NFC/NFD traps |
| `universal` | `finance-time` | 15 | CNY fen, IEEE floating-point traps, leap day, time zone and DST edges |
| `universal` | `text-security` | 20 | Empty, CJK, ZWJ, zero-width, and length edges; XSS/SQLi/path probes for authorized testing only |
| | **Total** | **231** | 69 valid, 84 boundary, 74 invalid, 4 security |

The [v0.1.0 release notes](https://github.com/talonlabs/bvakit/releases/tag/v0.1.0) describe "209 boundary cases". The published `0.1.0` CLI reports 216 cases in total across all four categories, of which 76 are in the `boundary` category. `0.2.0` reports 231 cases, of which 84 are in the `boundary` category.

### Reproducibility and demos

- The same `--seed` and `--as-of` always produce byte-identical matrices, including under `TZ=UTC` and `TZ=Asia/Shanghai`.
- Leap-day `asOf` handling: on `2028-02-29`, a person born `2010-03-01` turns 18 on `2028-03-01`, while `2010-02-28` already turned 18 on `2028-02-28`. There is no civil date exactly 18 years before `2028-02-29`.
- Security probes in `text-security` are intended **only for systems you own or are authorized to test**.

Seven runnable offline demos live in [`examples/`](examples/README.md). They generate synthetic data only.

| Demo | What it shows |
| --- | --- |
| [01-cli-cn-idcard](examples/01-cli-cn-idcard/README.md) | CLI generation for the China domestic `idcard` domain, plus `validate` |
| [02-cli-global-payment](examples/02-cli-global-payment/README.md) | CLI generation for the global `intl_payment` domain and `--region global` |
| [03-seeded-reproducibility](examples/03-seeded-reproducibility/README.md) | The same `--seed` and `--as-of` always emit the same matrix |
| [04-playwright-fixture](examples/04-playwright-fixture/README.md) | Export a Playwright fixture and consume it in a test workflow |
| [05-csv-sql-export](examples/05-csv-sql-export/README.md) | Export CSV/SQL and load the SQL into a local table |
| [06-pwa](examples/06-pwa/README.md) | Use the offline Web PWA: hash URL, export, service worker |
| [07-extension](examples/07-extension/README.md) | Load the Chrome/Edge extension and fill a local form |

## Documentation

- [Usage demos](examples/README.md)
- [Live Web PWA](https://talonlabs.github.io/bvakit/)
- [v0.1.0 release](https://github.com/talonlabs/bvakit/releases/tag/v0.1.0)
- [`@talonlabs/bvakit-core` on npm](https://www.npmjs.com/package/@talonlabs/bvakit-core)
- [`bvakit` alias on npm](https://www.npmjs.com/package/bvakit)

## Packages

| Package | Published | Role |
| --- | --- | --- |
| [`@talonlabs/bvakit-core`](packages/core/README.md) | [npm](https://www.npmjs.com/package/@talonlabs/bvakit-core) | Zero runtime dependency matrix engine and validators |
| [`@talonlabs/bvakit`](packages/cli/README.md) | [npm](https://www.npmjs.com/package/@talonlabs/bvakit) | CLI (`bvakit`) and `bvakit mcp` |
| [`bvakit`](https://www.npmjs.com/package/bvakit) | [npm](https://www.npmjs.com/package/bvakit) | Alias for `@talonlabs/bvakit` |
| `@talonlabs/bvakit-web` | Source only | Vite static site (`apps/web`), deployed as the live PWA |
| `@talonlabs/bvakit-extension` | Source and release zip | Chrome / Edge Manifest V3 QA filler (`apps/extension`) |

### Development

From the repository root, with pnpm 10:

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm build
pnpm test
pnpm test:e2e
pnpm run build:extension
pnpm run check:pack
```

To run every demo from a clone:

```bash
pnpm exec playwright install chromium
pnpm build
pnpm run build:extension
node examples/run-all.mjs
```

## License

[MIT](LICENSE). Maintained by Talon Labs Contributors.

## Brand & Trademark Notice

The source code and documentation in this repository are licensed under the MIT License. The **Talon Labs** name, logos, and brand visual assets are reserved. They may not be used to imply official endorsement or for unauthorized commercial promotion. Ordinary linking and attribution are welcome.

---

## Part of Talon Labs

Deterministic QA & Verification Infrastructure for Software and AI Agents.

| Project | What it does | Install |
| --- | --- | --- |
| [RIFT](https://github.com/talonlabs/rift) | AI explores missing end-to-end test paths; humans confirm; compiled regressions run with zero LLM calls. | [`@talonlabs/rift`](https://www.npmjs.com/package/@talonlabs/rift) |
| [VTB](https://github.com/talonlabs/vtb-middleware) | Turns streaming English and Chinese voice commands into confidence-gated browser actions for Playwright, CDP, and Agent Browser. | [`@talonlabs/sdk`](https://www.npmjs.com/package/@talonlabs/sdk) &middot; [`@talonlabs/mcp`](https://www.npmjs.com/package/@talonlabs/mcp) |
| [bvakit](https://github.com/talonlabs/bvakit) | Seeded equivalence-class, boundary-value, and negative test data across Chinese and global domains. | [`@talonlabs/bvakit`](https://www.npmjs.com/package/@talonlabs/bvakit) &middot; [Web PWA](https://talonlabs.github.io/bvakit/) |
| [TraceProof](https://github.com/talonlabs/traceproof) | Deterministic 4-layer QA SOP and CI verification for AI agents and MCP servers. | [`@talonlabs/traceproof`](https://www.npmjs.com/package/@talonlabs/traceproof) |

[All Talon Labs projects](https://github.com/talonlabs) | [X](https://x.com/TalonLabsx) | [Juejin](https://juejin.cn/user/3198905484062489)
