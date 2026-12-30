#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { assert, ensureOutDir, printCommand, runCli, runCliOrThrow } from "../lib/runtime.mjs";

const demoDir = dirname(fileURLToPath(import.meta.url));
const outDir = ensureOutDir(demoDir);

function parseCsv(text) {
  const rows = [];
  let current = "";
  let row = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ",") {
      row.push(current);
      current = "";
      continue;
    }
    if (ch === "\n") {
      row.push(current.replace(/\r$/, ""));
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.length > 0 || row.length > 0) {
    row.push(current.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows;
}

const csvArgs = ["phone", "--seed", "42", "--only", "valid,boundary", "--format", "csv"];
printCommand([...csvArgs, ">", "examples/05-csv-sql-export/out/phones.csv"]);
const csv = runCliOrThrow(csvArgs).stdout;
writeFileSync(join(outDir, "phones.csv"), csv);

const csvRows = parseCsv(csv);
assert(csvRows[0]?.[0] === "id", "CSV header should start with id");
assert(csvRows.length > 5, `expected several phone rows, got ${csvRows.length - 1}`);
const valueIndex = csvRows[0].indexOf("value");
const validIndex = csvRows[0].indexOf("expectedValid");
assert(valueIndex >= 0 && validIndex >= 0, "CSV is missing value/expectedValid columns");

let csvChecked = 0;
for (const row of csvRows.slice(1)) {
  const value = row[valueIndex];
  const expectedValid = row[validIndex] === "true";
  const checked = runCli(["validate", "phone", value]);
  assert(
    (checked.code === 0) === expectedValid,
    `CSV phone ${value} expectedValid=${expectedValid} but validate exited ${checked.code}`,
  );
  csvChecked += 1;
}

const sqlArgs = [
  "phone",
  "--seed",
  "42",
  "--only",
  "valid",
  "--format",
  "sql",
  "--table",
  "qa_phones",
];
printCommand([...sqlArgs, ">", "examples/05-csv-sql-export/out/phones.sql"]);
const sql = runCliOrThrow(sqlArgs).stdout;
writeFileSync(join(outDir, "phones.sql"), sql);
assert(sql.includes("INSERT INTO qa_phones"), "SQL export should target qa_phones");
assert(sql.includes("-- bvakit matrix domain=phone seed=42"), "SQL export should record seed");

const createTableSql = [
  "CREATE TABLE qa_phones (",
  "  id TEXT, domain TEXT, category TEXT, label TEXT, value TEXT,",
  "  expected_valid INTEGER, rule_ref TEXT, tags TEXT, meta TEXT",
  ");",
].join("\n");

async function loadSqlIntoSqlite(insertSql) {
  try {
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(":memory:");
    try {
      db.exec(createTableSql);
      db.exec(insertSql);
      const count = Number(db.prepare("SELECT COUNT(*) AS n FROM qa_phones").get()?.n ?? 0);
      const values = db
        .prepare("SELECT value FROM qa_phones ORDER BY id")
        .all()
        .map((row) => String(row.value));
      return { engine: "node:sqlite", count, values };
    } finally {
      db.close();
    }
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    const message = error instanceof Error ? error.message : String(error);
    const missingBuiltin =
      code === "ERR_UNKNOWN_BUILTIN_MODULE" ||
      code === "ERR_NO_SQLITE" ||
      message.includes("No such built-in module: node:sqlite");
    if (!missingBuiltin) {
      throw error;
    }
  }

  const sqlite = spawnSync("sqlite3", ["-batch", ":memory:"], {
    encoding: "utf8",
    input: [
      createTableSql,
      insertSql,
      "SELECT COUNT(*) FROM qa_phones;",
      "SELECT value FROM qa_phones ORDER BY id;",
    ].join("\n"),
  });
  if (sqlite.error || sqlite.status !== 0) {
    const detail = sqlite.error?.message || sqlite.stderr || "sqlite3 is not available";
    throw new Error(
      `SQL export was not loaded into SQLite (${detail}). Use Node.js with node:sqlite or install the sqlite3 CLI.`,
    );
  }
  const lines = sqlite.stdout.trim().split("\n");
  return {
    engine: "sqlite3",
    count: Number(lines[0]),
    values: lines.slice(1),
  };
}

const loaded = await loadSqlIntoSqlite(sql);
assert(
  loaded.count === loaded.values.length,
  `sqlite count ${loaded.count} != ${loaded.values.length} values`,
);
assert(loaded.count === 4, `expected 4 valid phone rows, got ${loaded.count}`);
const sqlValues = loaded.values;

for (const value of sqlValues) {
  const checked = runCli(["validate", "phone", value]);
  assert(checked.code === 0, `SQL phone ${value} should validate: ${checked.stdout}`);
}

process.stdout.write(
  [
    "demo ok: CSV and SQL export",
    `  CSV rows checked=${csvChecked}`,
    `  SQL values=${sqlValues.join(", ")}`,
    `  loaded INSERT statements into ${loaded.engine} :memory:`,
    "",
  ].join("\n"),
);
