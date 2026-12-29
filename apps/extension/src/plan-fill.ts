import {
  type CaseCategory,
  type DomainName,
  type GenerateOptions,
  type MatrixCase,
  generateMatrix,
} from "@talonlabs/bvakit-core";

export type FillMode = "valid" | "boundary" | "invalid";

export function pickCaseForMode(
  domain: DomainName,
  mode: FillMode,
  opts: GenerateOptions = {},
): MatrixCase {
  const matrix = generateMatrix(domain, { ...opts, only: [mode as CaseCategory] });
  const picked = matrix.cases[0];
  if (!picked) {
    throw new Error(`No ${mode} cases for ${domain}`);
  }
  return picked;
}

export function valueForCaseId(
  domain: DomainName,
  caseId: string,
  opts: GenerateOptions = {},
): string {
  const matrix = generateMatrix(domain, opts);
  const picked = matrix.cases.find((item) => item.id === caseId);
  if (!picked) {
    throw new Error(`Unknown case ${caseId} in ${domain}`);
  }
  return picked.value;
}
