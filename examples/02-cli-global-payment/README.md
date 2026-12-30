# Demo 02 — Global CLI (`intl_payment`)

## Purpose

Generate Visa / Mastercard / Amex / JCB, IBAN, and SWIFT cases for the global `intl_payment` domain, validate the synthetic identifiers, then generate every global domain with `--region global`.

## Command

From the repository root, after `pnpm install && pnpm build`:

```bash
node packages/cli/dist/cli.js intl_payment --seed 42 --as-of 2026-12-29 --format json
node packages/cli/dist/cli.js validate iban DE80370400447717375462
node packages/cli/dist/cli.js validate swift DEUTDEFF
node packages/cli/dist/cli.js validate iban DE81370400447717375462
node packages/cli/dist/cli.js all --region global --seed 42 --format json
node examples/02-cli-global-payment/run.mjs
```

## Expected result

- `intl_payment` JSON contains **21** cases, all tagged `region: "global"`.
- `intl_payment-006` is German IBAN `DE80370400447717375462` (`VALID iban`, exit `0`).
- `intl_payment-010` is SWIFT `DEUTDEFF` (`VALID swift`, exit `0`).
- `intl_payment-017` is IBAN `DE81370400447717375462` with wrong Mod-97 digits (`INVALID iban`, exit `1`).
- `all --region global --seed 42` returns **90** cases across `intl_phone`, `intl_payment`, `intl_tax_id`, `web_net`, and `i18n_locale`.
- `run.mjs` prints `demo ok: global intl_payment matrix`.
