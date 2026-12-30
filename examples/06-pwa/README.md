# Demo 06 — Offline Web PWA

## Purpose

Use the static Web UI / installable PWA to browse matrices in the browser. Computation stays local: the built site makes **0** external network requests and keeps working offline after the first load.

## Steps

From the repository root:

```bash
pnpm install
pnpm exec playwright install chromium
pnpm build
pnpm --filter @talonlabs/bvakit-web preview
```

The automated check needs Playwright Chromium. `pnpm install` does not download it.

1. Open the preview URL (Vite defaults to `http://127.0.0.1:4173/`).
2. Restore a shareable matrix with the URL hash:

   ```text
   http://127.0.0.1:4173/#domain=idcard&seed=42&asOf=2026-12-29
   ```

3. Confirm the **中国国内 (CN)** group is selected and the table starts with `idcard-001` / `44010619900512507X`.
4. Click **intl_payment** under **海外出海 (Global)** to switch domains. The hash updates to `domain=intl_payment`.
5. Use **Export JSON**, **Export CSV**, **Export SQL**, or **Export Playwright .ts**. **Copy Shareable URL** copies the hash link.
6. Optional install: in Chrome or Edge, use **Install bvakit** / **Install app**. After the first load, the same-origin service worker (`sw.js`) serves the precached shell offline.

Automated check (serves `apps/web/dist` on localhost, no preview server required). Install Chromium first if needed:

```bash
pnpm exec playwright install chromium
node examples/06-pwa/run.mjs
```

## Expected result

- Seed and asOf inputs restore from the hash (`42`, `2026-12-29`).
- Region headers **中国国内**, **海外出海**, and **通用与安全** are visible.
- Switching to `intl_payment` renders `intl_payment-` rows.
- **Export JSON** downloads `bvakit-intl_payment.json`.
- The service worker is ready; an offline reload still shows the matrix.
- The privacy footer reads **100% 本地浏览器计算 · 零后端请求 · 零真实个人信息**.
- `run.mjs` prints `demo ok: offline PWA`.
