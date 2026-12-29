import type { MatrixOutput } from "../types.js";

function pad(value: string, width: number): string {
  if (value.length >= width) {
    return value;
  }
  return `${value}${" ".repeat(width - value.length)}`;
}

export function formatTable(matrix: MatrixOutput): string {
  const header = `${pad("ID", 22)} ${pad("CAT", 10)} ${pad("OK", 5)} LABEL | VALUE`;
  const lines = [
    `bvakit ${matrix.domain}  seed=${matrix.seed}  asOf=${matrix.asOf}  cases=${matrix.cases.length}`,
    header,
    "-".repeat(Math.min(100, header.length + 20)),
  ];
  for (const item of matrix.cases) {
    const valuePreview = item.value.length > 48 ? `${item.value.slice(0, 45)}...` : item.value;
    lines.push(
      `${pad(item.id, 22)} ${pad(item.category, 10)} ${pad(item.expectedValid ? "yes" : "no", 5)} ${item.label} | ${JSON.stringify(valuePreview)}`,
    );
  }
  return `${lines.join("\n")}\n`;
}
