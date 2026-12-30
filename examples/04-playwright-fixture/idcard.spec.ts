/**
 * Illustrative Playwright Test file. Copy the generated fixture next to your spec:
 *
 *   node packages/cli/dist/cli.js idcard --seed 42 --as-of 2026-12-29 --format playwright \
 *     > tests/fixtures/bvakit-idcard.ts
 *
 * This repository does not depend on @playwright/test; run.mjs consumes the same
 * fixture with Node and the core validator.
 */
import { expect, test } from "@playwright/test";
import { bvakitMatrix } from "./out/bvakit-idcard";

for (const row of bvakitMatrix.cases) {
  test(`${row.id} ${row.label}`, async ({ page }) => {
    await page.setContent('<label>身份证 <input id="idcard" name="idcard" /></label>');
    await page.fill("#idcard", row.value);
    await expect(page.locator("#idcard")).toHaveValue(row.value);
    if (!row.expectedValid) {
      await expect(page.locator("#idcard")).not.toHaveValue("");
    }
  });
}
