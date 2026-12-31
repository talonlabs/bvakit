# Demo 07 — Chrome / Edge extension

## Purpose

Fill a local QA form with synthetic boundary values from the Manifest V3 extension. Permissions stay limited to `activeTab`, `contextMenus`, `scripting`, and `storage`. The extension talks to the current tab only after a user gesture and makes no network requests.

## Steps

From the repository root:

```bash
pnpm install
pnpm exec playwright install chromium
pnpm run build:extension
python3 -m http.server 4174 --directory examples/07-extension
```

The automated check needs Playwright Chromium. `pnpm install` does not download it. The check launches Chromium headless with `channel: "chromium"` so it does not depend on `DISPLAY`.

1. Open `chrome://extensions` or `edge://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `apps/extension/dist`.
4. Open `http://127.0.0.1:4174/form.html`.
5. Click the **身份证** field, then either:
   - Open the toolbar popup, keep seed `42` / asOf `2026-12-29`, and click **填入焦点框** on `idcard-001`, or
   - Right-click the field and choose **bvakit 填入边界值 / Fill Boundary Value → 身份证 → 合法18位**.
6. Optional: choose **Valid**, **Boundary**, or **Invalid**, then click **Fill Form**. The extension matches labels such as 身份证, 手机号, 银行卡, and 邮箱, fills generic text/date/number/password fields, and can save that mapping as a named preset.

Automated check:

```bash
pnpm exec playwright install chromium
node examples/07-extension/run.mjs
```

`run.mjs` exercises:

- Load unpacked `apps/extension/dist` in headless Chromium (`channel: "chromium"`), including when `DISPLAY` is unset
- Open `popup.html` and confirm the seed `42` China domestic matrix, including `idcard-001` = `44010619900512507X`
- Serve `form.html` on localhost
- Replay the `fillActiveElement` routine extracted from the built `background.js` into the focused **身份证** field

`run.mjs` does not exercise:

- Clicking the toolbar icon
- Clicking **填入焦点框** or **Fill Form**
- The context menu **bvakit 填入边界值 / Fill Boundary Value**

Those actions need a user gesture so Chrome grants `activeTab` on the form page. Playwright can open the popup document, but it cannot complete that gesture-gated fill. Use the manual steps above for the real popup and context-menu path.

## Expected result

Manual path:

- The popup lists **中国国内** domains and, with default seed `42`, shows `idcard-001` = `44010619900512507X`.
- Filling **身份证** from the popup or context menu writes that synthetic 18-digit value and fires `input` + `change`.
- **Fill Form** writes synthetic values into 身份证 / 手机号 / 银行卡 / 邮箱 using the selected mode.

Automated path:

- `run.mjs` prints `demo ok: Chrome/Edge extension` after the popup matrix check and the replayed `fillActiveElement` write.
