import type { MatrixOutput } from "../types.js";

export function formatJson(matrix: MatrixOutput): string {
  return `${JSON.stringify(matrix, null, 2)}\n`;
}
