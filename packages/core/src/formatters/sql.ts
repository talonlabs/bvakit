import type { MatrixOutput } from "../types.js";

function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function ident(name: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    throw new Error(`Unsafe SQL table identifier: ${name}`);
  }
  return name;
}

export function formatSql(matrix: MatrixOutput, table = "test_data"): string {
  const tableName = ident(table);
  const lines = [
    `-- bvakit matrix domain=${matrix.domain} seed=${matrix.seed} asOf=${matrix.asOf}`,
    `INSERT INTO ${tableName} (id, domain, category, label, value, expected_valid, rule_ref, tags, meta) VALUES`,
  ];
  matrix.cases.forEach((item, index) => {
    const suffix = index === matrix.cases.length - 1 ? ";" : ",";
    const values = [
      sqlString(item.id),
      sqlString(item.domain),
      sqlString(item.category),
      sqlString(item.label),
      sqlString(item.value),
      item.expectedValid ? "TRUE" : "FALSE",
      sqlString(item.ruleRef),
      sqlString(item.tags.join("|")),
      sqlString(JSON.stringify(item.meta)),
    ];
    lines.push(`  (${values.join(", ")})${suffix}`);
  });
  return `${lines.join("\n")}\n`;
}
