import type { CaseCategory, GenerateMode, MatrixCase, MatrixOutput } from "./types.js";

export function caseMode(category: CaseCategory): Exclude<GenerateMode, "matrix"> {
  if (category === "security") {
    return "invalid";
  }
  return category;
}

export function filterCasesByMode(cases: MatrixCase[], mode: GenerateMode): MatrixCase[] {
  if (mode === "matrix") {
    return cases;
  }
  if (mode === "invalid") {
    return cases.filter((item) => item.category === "invalid" || item.category === "security");
  }
  return cases.filter((item) => item.category === mode);
}

export function decorateCases(cases: MatrixCase[]): MatrixCase[] {
  return cases.map((item) => ({
    ...item,
    caseId: item.id,
    mode: caseMode(item.category),
    expectValid: item.expectedValid,
    reason: item.label,
  }));
}

export function applyGenerateMode(output: MatrixOutput, mode?: GenerateMode): MatrixOutput {
  if (!mode) {
    return output;
  }
  return {
    ...output,
    mode,
    cases: decorateCases(filterCasesByMode(output.cases, mode)),
  };
}
