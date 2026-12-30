# Demo 01 — China domestic CLI (`idcard`)

## Purpose

Generate a GB 11643-1999 ID card matrix locked to `--as-of 2026-12-29`, then validate one synthetic valid value and one synthetic invalid check digit.

## Command

From the repository root, after `pnpm install && pnpm build`:

```bash
node packages/cli/dist/cli.js idcard --seed 42 --as-of 2026-12-29 --format json
node packages/cli/dist/cli.js validate idcard 44010619900512507X
node packages/cli/dist/cli.js validate idcard 440106199511080119
node examples/01-cli-cn-idcard/run.mjs
```

`--format table` is the default if you omit `--format`.

## Expected result

- JSON `domain` is `idcard`, `seed` is `42`, `asOf` is `2026-12-29`, and there are **15** cases, all tagged `region: "cn"`.
- `idcard-001` is the valid male 18-digit value `44010619900512507X`.
- Age gates locked to `asOf`:
  - `idcard-004` one day before the 18th birthday: `440106200812307916`
  - `idcard-005` exact 18th birthday: `440106200812296460`
  - `idcard-006` one day after the 18th birthday: `440106200812283299`
- `validate` of `44010619900512507X` prints `VALID idcard: ...` and exits `0`.
- `validate` of `440106199511080119` prints `INVALID idcard: ...` and exits `1`.
- `run.mjs` prints `demo ok: China domestic idcard matrix`.
