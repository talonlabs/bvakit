# Demo 03 — Seeded reproducibility

## Purpose

Show that bvakit is deterministic: the same `--seed` and `--as-of` always produce byte-identical output, including across `TZ=UTC` and `TZ=Asia/Shanghai`. A different seed changes the matrix.

## Command

From the repository root, after `pnpm install && pnpm build`:

```bash
node packages/cli/dist/cli.js idcard --seed 42 --as-of 2026-12-29 --format json | sha256sum
node packages/cli/dist/cli.js idcard --seed 42 --as-of 2026-12-29 --format json | sha256sum
node packages/cli/dist/cli.js idcard --seed 99 --as-of 2026-12-29 --format json | sha256sum
TZ=UTC node packages/cli/dist/cli.js idcard --seed 42 --as-of 2026-12-29 --format json | sha256sum
TZ=Asia/Shanghai node packages/cli/dist/cli.js idcard --seed 42 --as-of 2026-12-29 --format json | sha256sum
node examples/03-seeded-reproducibility/run.mjs
```

## Expected result

- Both seed `42` runs print the same SHA-256: `cb42430bd81e99234e136319326ca6a87d3f7f0c6959233d8bfe375a4232e5bf`.
- Seed `99` prints a different hash: `f2a80daed77afa6f39b4f56b3e4d96530a97168660ee9df213e2affcaa501e89`.
- `TZ=UTC` and `TZ=Asia/Shanghai` match the seed `42` hash.
- The first seed `42` value is `44010619900512507X`.
- `run.mjs` prints `demo ok: seeded reproducibility`.
