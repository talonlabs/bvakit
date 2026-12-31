# Changelog

## 0.2.0 — 2026-12-31

### Added

- Seven runnable offline usage demos under `examples/`, driven by `pnpm demo`.
- `--mode valid|boundary|invalid|matrix` for core generators and the CLI. Omitting `--mode` keeps the historical case IDs and appends the new variants, so the default `bvakit all` matrix grows from 216 to 231 cases.
- Additional Chinese business-rule variants for resident ID cards, mainland mobiles, USCC, and bank cards, including checksum, length, prefix, leap-day, and age edges.
- `generateFormKiller` / `bvakit form-killer` presets for overlong strings, whitespace, rare CJK, emoji, timezone and leap-year dates, and labeled XSS/SQLi test probes.
- `fromSchema` / `bvakit from-schema` for deterministic JSON Schema and OpenAPI 3.x fixtures, with safe YAML parsing, local `$ref` resolution, cycle detection, and prototype-pollution guards.
- Browser extension fill-mode switcher (`valid` / `boundary` / `invalid`), one-click **Fill Form**, and named form presets stored in `chrome.storage.local`.

### Fixed

- Safe YAML parsing now treats top-level and sequence-item flow collections as flow values, including unquoted scalars, and rejects `__proto__` / `constructor` / `prototype` keys in those positions.
- Demos `01-cli-cn-idcard` and `04-playwright-fixture` (and their READMEs) now expect the 22 `idcard` cases produced by `0.2.0` instead of the previous 15.

### Changed

- Unified Talon Labs flagship README layout with the Web PWA hero screenshot (`docs/assets/pwa-hero.png`), and refreshed the domain coverage table to the 231-case `0.2.0` counts.
- Public CI workflow runs lint, build, typecheck, tests, and pack checks, and now also runs `pnpm demo` so broken demos fail CI.
