# Demo 05 — CSV and SQL export

## Purpose

Export mainland mobile cases as CSV for a spreadsheet or data-driven test, and as SQL `INSERT` statements for a local fixture table. Values stay synthetic and seedable.

## Command

From the repository root, after `pnpm install && pnpm build`:

```bash
mkdir -p examples/05-csv-sql-export/out
node packages/cli/dist/cli.js phone --seed 42 --only valid,boundary --format csv \
  > examples/05-csv-sql-export/out/phones.csv
node packages/cli/dist/cli.js phone --seed 42 --only valid --format sql --table qa_phones \
  > examples/05-csv-sql-export/out/phones.sql
node examples/05-csv-sql-export/run.mjs
```

`run.mjs` loads the generated `INSERT` statements into an in-memory SQLite database. It uses Node.js `node:sqlite` when that built-in is available, otherwise the `sqlite3` CLI. If neither can load the SQL, the demo fails.

Optional manual load with the `sqlite3` CLI:

```bash
sqlite3 :memory: <<'SQL'
CREATE TABLE qa_phones (
  id TEXT, domain TEXT, category TEXT, label TEXT, value TEXT,
  expected_valid INTEGER, rule_ref TEXT, tags TEXT, meta TEXT
);
.read examples/05-csv-sql-export/out/phones.sql
SELECT id, value, expected_valid FROM qa_phones;
SQL
```

## Expected result

- CSV header is `id,domain,region,category,label,value,expectedValid,ruleRef,tags,meta`.
- The first valid rows include:
  - `phone-001` CMCC `13846834722`
  - `phone-002` CUCC `13055444652`
  - `phone-003` CTCC `13364625114`
  - `phone-004` CBN `19238442647`
- Every CSV `value` validates according to its `expectedValid` flag (`bvakit validate phone` exits `0` or `1`).
- SQL starts with `-- bvakit matrix domain=phone seed=42 asOf=2026-12-29` and `INSERT INTO qa_phones`.
- `--only valid` SQL inserts **4** rows; SQLite `SELECT COUNT(*)` returns `4`.
- `run.mjs` loads those statements into SQLite and prints `demo ok: CSV and SQL export`. It does not report success from reading the SQL as text.
