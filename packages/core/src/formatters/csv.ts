import type { MatrixCase, MatrixOutput } from "../types.js";

const HEADERS = [
  "id",
  "domain",
  "region",
  "category",
  "label",
  "value",
  "expectedValid",
  "ruleRef",
  "tags",
  "meta",
] as const;

export function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

function rowFor(item: MatrixCase): string {
  const cells = [
    item.id,
    item.domain,
    item.region,
    item.category,
    item.label,
    item.value,
    item.expectedValid ? "true" : "false",
    item.ruleRef,
    item.tags.join("|"),
    JSON.stringify(item.meta),
  ];
  return cells.map(csvEscape).join(",");
}

export function formatCsv(matrix: MatrixOutput): string {
  const lines = [HEADERS.join(","), ...matrix.cases.map(rowFor)];
  return `${lines.join("\r\n")}\r\n`;
}
