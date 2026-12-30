# bvakit

**QA-first Equivalence Class, Boundary Value, Negative Case & Seedable Test Data Factory**  
面向中文 QA / SDET 与出海业务的等价类、边界值、反例与可复现测试数据工厂：中国国内 + 全球海外边界值矩阵。

- 100% algorithmically synthesized data — **zero real PII**
- Deterministic seeded PRNG (never `Math.random()`)
- Independent reverse validators for GB 11643-1999, GA 36 plates, mainland mobile, ISO/IEC 7812 Luhn, GB 32100-2015, E.164, ISO 13616 IBAN, ISO 9362 SWIFT, SSA SSN, IRS EIN, EU VAT, RFC 5322 email, IPv4/IPv6, and HTTP(S) URLs
- CLI + local stdio MCP + zero-backend static Web UI
- MIT License · Node.js >= 20 · TypeScript strict · pnpm workspace
- `packages/core` has **0 runtime dependencies**

## Try it

[Open the live Web PWA](https://talonlabs.github.io/bvakit/) · [npm](https://www.npmjs.com/package/@talonlabs/bvakit)

Run the published CLI:

~~~bash
npx --yes bvakit@0.1.0 idcard --seed 42 --format json
~~~

在线试用：[bvakit Web PWA](https://talonlabs.github.io/bvakit/)

## Packages

| Package | Role |
| --- | --- |
| `@talonlabs/bvakit-core` | Zero runtime dependency matrix engine |
| `@talonlabs/bvakit` | CLI (`bvakit`) and `bvakit mcp` |
| `@talonlabs/bvakit-web` | Vite static site (`apps/web`) |
| `@talonlabs/bvakit-extension` | Chrome / Edge Manifest V3 QA filler (`apps/extension`) |

## Domain coverage

Every domain carries a `region` tag: `cn`, `global`, or `universal`.

| Region | Domain | Coverage |
| --- | --- | --- |
| 中国国内 `cn` | `idcard` | GB 11643-1999 ID cards, asOf-locked 18/60/65 ages, leap-day `asOf` |
| 中国国内 `cn` | `phone` | Mainland mobile prefixes, MVNO, MNP, `+86` formatting |
| 中国国内 `cn` | `bankcard` | ISO/IEC 7812 Luhn 16/19 digit UnionPay-style test BINs |
| 中国国内 `cn` | `uscc` | GB 32100-2015 unified social credit codes |
| 中国国内 `cn` | `cn_plate` | GA 36 blue / NEV / 粤Z 港澳 / 使领 / 警 plates + `validateCnPlate` |
| 中国国内 `cn` | `cn_travel_id` | 回乡证、台胞证、港澳台居住证、E/G 护照 + `validateCnTravelId` |
| 海外出海 `global` | `intl_phone` | E.164 US/UK/JP/DE/SG/AU + `validateIntlPhone` |
| 海外出海 `global` | `intl_payment` | Visa/MC/Amex/JCB, IBAN DE/GB/FR/NL, SWIFT 8/11 + `validateIban` / `validateSwift` |
| 海外出海 `global` | `intl_tax_id` | US SSN, US EIN, EU VAT DE/FR/NL + `validateUsSsn` / `validateUsEin` / `validateEuVat` |
| 海外出海 `global` | `web_net` | Email, IPv4, IPv6, URL + `validateEmail` / `validateIp` / `validateUrl` |
| 海外出海 `global` | `i18n_locale` | ISO 4217 precision, RTL/BiDi, case-fold, NFC/NFD traps |
| 通用与安全 `universal` | `finance-time` | CNY fen, IEEE traps, leap day, TZ/DST |
| 通用与安全 `universal` | `text-security` | Empty/CJK/ZWJ/zero-width/length, authorized XSS/SQLi/path probes |

## Quick start

```bash
pnpm install
pnpm build
pnpm test
```

## Usage demos

Runnable demos live in [`examples/`](examples/README.md). They cover CLI generation for a China domestic domain and a global domain, seeded reproducibility, Playwright / CSV / SQL export, the offline PWA, and the Chrome / Edge extension. All values are synthetic.

用法演示见 [`examples/`](examples/README.md)。

```bash
pnpm install
pnpm exec playwright install chromium
pnpm build
pnpm run build:extension
node examples/run-all.mjs
```

## CLI

```bash
bvakit idcard --seed 42 --as-of 2026-12-29 --format json
bvakit all --only valid,boundary --format csv
bvakit all --region global --seed 42 --format json
bvakit cn_plate --format json
bvakit phone --format sql --table qa_phones
bvakit bankcard --format playwright
bvakit validate idcard 110101199003078515
bvakit validate cn_plate 京A12345 --format json
bvakit validate iban "DE89 3704 0044 0532 0130 00"
bvakit validate email qa+bva.test@example.com
bvakit mcp
```

Domains: `idcard`, `phone`, `bankcard`, `uscc`, `cn_plate`, `cn_travel_id`, `intl_phone`, `intl_payment`, `intl_tax_id`, `web_net`, `i18n_locale`, `finance-time`, `text-security`, `all`.

Validators: `idcard`, `phone`, `bankcard`, `uscc`, `cn_plate`, `cn_travel_id`, `intl_phone`, `iban`, `swift`, `card`, `us_ssn`, `us_ein`, `eu_vat`, `email`, `ip`, `url`.

The same `--seed` and `--as-of` always produce byte-identical matrices, including under `TZ=UTC` and `TZ=Asia/Shanghai`.

Leap-day `asOf` handling: on `2028-02-29`, a person born `2010-03-01` turns 18 on `2028-03-01`, while `2010-02-28` already turned 18 on `2028-02-28`. There is no civil date exactly 18 years before `2028-02-29`.

## MCP

`bvakit mcp` speaks JSON-RPC 2.0 on stdio (NDJSON or Content-Length). Diagnostics go to stderr only.

Tools:

- `bva_generate_matrix` (`domain`, optional `region`)
- `bva_generate_batch`
- `bva_validate`

## Web UI

```bash
pnpm --filter @talonlabs/bvakit-web build
pnpm --filter @talonlabs/bvakit-web preview
```

The static site groups 13 domains under **中国国内 (CN)**, **海外出海 (Global)**, and **通用与安全 (Universal)**, and restores state from the URL hash, for example:

```text
#domain=cn_plate&seed=42&asOf=2026-12-29
```

Privacy footer: **100% 本地浏览器计算 · 零后端请求 · 零真实个人信息**

### Install the Web PWA

After `pnpm --filter @talonlabs/bvakit-web build` (or `pnpm build`), serve `apps/web/dist` over HTTP, for example:

```bash
pnpm --filter @talonlabs/bvakit-web preview
```

In Chrome or Edge, open the preview URL and use **Install bvakit** / **Install app**. The installable PWA ships a same-origin service worker, a web manifest, and local icons. It stays offline after the first load with a precached, network-first HTML service worker and makes **0 external network requests**.

## Chrome / Edge extension

```bash
pnpm run build:extension
```

This writes an unpacked Manifest V3 build to `apps/extension/dist` and a release zip at `apps/extension/bvakit-extension-v0.1.0.zip` (gitignored).

Load it locally:

1. Open `chrome://extensions` or `edge://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select `apps/extension/dist`

Permissions are limited to `activeTab`, `contextMenus`, `scripting`, and `storage`, so Chrome and Edge grant page access only for the active tab after a user gesture.

- Right-click any `<input>`, `<textarea>`, or `[contenteditable]` and choose **bvakit 填入边界值 / Fill Boundary Value**
- Open the toolbar popup to browse CN / Global / Universal matrices, copy a case, fill the focused field, or run **一键智能填表** (`valid` / `boundary` / `invalid`)

Fills use the native `HTMLInputElement` / `HTMLTextAreaElement` value setter and bubble `input` + `change` events so React, Vue, Angular, and native forms observe the update.

## Boundary examples

- ID card age gates locked to `asOf` (default `2026-12-29`): day before / exact / day after 18th birthday, exact 60th and 65th, leap day `2000-02-29`, leap-day `asOf` `2028-02-29`, legacy 15-digit.
- Phone: CMCC / CUCC / CTCC / CBN `192`, MVNO `170/171/165`, MNP `carrierOverride`, `+86` / spaces / hyphens.
- Bank card: Luhn-valid 16/19 digit test BINs and 4-digit grouping.
- USCC: enterprise `91`, sole proprietor `92`, charset edges `Y/W/U`.
- CN plates: `京A` / `粤B` blue, `沪AD` / `京AF` NEV, `粤Z…港`, `使` / `领` / `警`, middle dot `·`.
- Travel IDs: `H`/`M` + 8/10, 台胞证 8 digits, residence permits `810000/820000/830000`.
- International: E.164 max 15, IBAN Mod-97, SWIFT 8/11, SSA-invalid SSN areas, 0/2/3 decimal currencies, NFC vs NFD `café`.
- Money & time: `0.01`, `-0.01`, `0.1+0.2`, leap day, year rollover, UTC+8/UTC crossing, America/New_York DST gap.
- Text: empty, rare CJK, ZWJ emoji, zero-width, exact lengths, authorized-testing-only XSS/SQLi/path probes.

## Library

```ts
import { generateMatrix, generateBatch, generateAll, validateValue, formatMatrix } from "@talonlabs/bvakit-core";

const matrix = generateMatrix("cn_plate", { seed: 42, asOf: "2026-12-29" });
const global = generateAll({ seed: 42, region: "global" });
console.log(formatMatrix(matrix, "json"));
console.log(validateValue("iban", matrix.cases[0]?.value ?? ""));
console.log(global.cases.length);
```

## Scripts

```bash
pnpm lint
pnpm typecheck
pnpm build
pnpm test
pnpm test:e2e
pnpm run build:extension
pnpm run check:pack
```

## License

MIT © Talon Labs Contributors

## Brand & Trademark Notice

The source code and documentation in this repository are licensed under the MIT License. The **Talon Labs** name, logos, and brand visual assets are reserved. They may not be used to imply official endorsement or for unauthorized commercial promotion. Ordinary linking and attribution are welcome.

本仓库的源代码与文档以 MIT 许可证授权。**Talon Labs** 名称、标识与品牌视觉资产予以保留，不得用于暗示官方背书或未经授权的商业推广。欢迎正常链接与署名引用。

---

## Part of Talon Labs

Deterministic QA & Verification Infrastructure for Software and AI Agents.

[RIFT](https://github.com/talonlabs/rift) | [VTB](https://github.com/talonlabs/vtb-middleware) | [TraceProof](https://github.com/talonlabs/traceproof)

[All Talon Labs projects](https://github.com/talonlabs) | [X](https://x.com/TalonLabsx) | [Juejin](https://juejin.cn/user/3198905484062489)
