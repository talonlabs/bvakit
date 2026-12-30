# bvakit usage demos

These demos show how to use bvakit from a local clone. They generate **synthetic** QA data only, run offline after install/build, and contain no real personal data or secrets.

The commands below call the workspace CLI at `packages/cli/dist/cli.js`. After a public npm install, the same flags work with the `bvakit` binary.

## Prerequisites

```bash
pnpm install
pnpm exec playwright install chromium
pnpm build
pnpm run build:extension
```

`pnpm install` does not download Playwright Chromium. Demos 06 and 07 need that browser. If it is missing, `node examples/run-all.mjs` fails and prints `pnpm exec playwright install chromium`. Demo 07 launches headless Chromium and does not need `DISPLAY`.

Run every automated demo:

```bash
node examples/run-all.mjs
```

Each demo directory has its own README with the purpose, exact command, and expected result.

| Demo | What it shows |
| --- | --- |
| [01-cli-cn-idcard](01-cli-cn-idcard/README.md) | CLI generation for the China domestic `idcard` domain, plus `validate` |
| [02-cli-global-payment](02-cli-global-payment/README.md) | CLI generation for the global `intl_payment` domain and `--region global` |
| [03-seeded-reproducibility](03-seeded-reproducibility/README.md) | The same `--seed` and `--as-of` always emit the same matrix |
| [04-playwright-fixture](04-playwright-fixture/README.md) | Export a Playwright fixture and consume it in a test workflow |
| [05-csv-sql-export](05-csv-sql-export/README.md) | Export CSV/SQL and load the SQL into a local table |
| [06-pwa](06-pwa/README.md) | Use the offline Web PWA: hash URL, export, service worker |
| [07-extension](07-extension/README.md) | Load the Chrome/Edge extension and fill a local form |

Generated files are written under each demo's `out/` directory and are gitignored.

## Brand & Trademark Notice

The source code and documentation in this repository are licensed under the MIT License. The **Talon Labs** name, logos, and brand visual assets are reserved. They may not be used to imply official endorsement or for unauthorized commercial promotion. Ordinary linking and attribution are welcome.

本仓库的源代码与文档以 MIT 许可证授权。**Talon Labs** 名称、标识与品牌视觉资产予以保留，不得用于暗示官方背书或未经授权的商业推广。欢迎正常链接与署名引用。
