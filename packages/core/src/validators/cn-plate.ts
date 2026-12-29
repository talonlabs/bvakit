import type { ValidationResult } from "../types.js";

export const CN_PLATE_PROVINCES = "京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼";
const PLATE_ALNUM = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789";
const PLATE_LETTER = "ABCDEFGHJKLMNPQRSTUVWXYZ";

export function normalizeCnPlate(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .replaceAll("·", "")
    .replaceAll("•", "")
    .replaceAll(".", "")
    .replaceAll(" ", "")
    .replaceAll("-", "");
}

function isPlateAlnum(ch: string): boolean {
  return PLATE_ALNUM.includes(ch);
}

function isPlateLetter(ch: string): boolean {
  return PLATE_LETTER.includes(ch);
}

function letterCount(value: string): number {
  let count = 0;
  for (const ch of value) {
    if (isPlateLetter(ch)) {
      count += 1;
    }
  }
  return count;
}

function fail(value: string, reason: string): ValidationResult {
  return { domain: "cn_plate", value, valid: false, reason };
}

function ok(value: string, reason: string): ValidationResult {
  return { domain: "cn_plate", value, valid: true, reason };
}

export function validateCnPlate(value: string): ValidationResult {
  const raw = normalizeCnPlate(value);
  if (raw.length < 6 || raw.length > 9) {
    return fail(value, `Plate length ${raw.length} is outside GA 36 bounds`);
  }
  if (/[IO]/.test(raw)) {
    return fail(value, "GA 36 prohibits letters I and O in the alphanumeric body");
  }

  if (/^\d{6}使$/.test(raw)) {
    return ok(value, "GA 36-2018 embassy plate is valid");
  }
  if (raw.startsWith("使") && raw.length === 7 && /^\d{6}$/.test(raw.slice(1))) {
    return ok(value, "Legacy embassy plate is valid");
  }
  if (raw.endsWith("领") && raw.length === 7) {
    const province = raw[0] ?? "";
    const serial = raw.slice(1, 6);
    if (CN_PLATE_PROVINCES.includes(province) && /^\d{5}$/.test(serial)) {
      return ok(value, "GA 36-2018 consulate plate is valid");
    }
    return fail(value, "Consulate plate must be <province><5 digits>领");
  }
  if (raw.endsWith("警")) {
    const body = raw.slice(0, -1);
    if (
      (body.length === 6 || body.length === 7) &&
      CN_PLATE_PROVINCES.includes(body[0] ?? "") &&
      isPlateLetter(body[1] ?? "") &&
      [...body.slice(2)].every(isPlateAlnum)
    ) {
      return ok(value, "Police plate is valid");
    }
  }
  if (raw.startsWith("粤Z") && (raw.endsWith("港") || raw.endsWith("澳")) && raw.length === 7) {
    const serial = raw.slice(2, 6);
    if ([...serial].every(isPlateAlnum) && letterCount(serial) <= 2) {
      return ok(value, "HK/Macao cross-border plate is valid");
    }
    return fail(value, "HK/Macao serial must be 4 chars with at most 2 letters");
  }

  const province = raw[0] ?? "";
  if (!CN_PLATE_PROVINCES.includes(province)) {
    return fail(value, `Invalid province prefix ${province}`);
  }
  const authority = raw[1] ?? "";
  if (!isPlateLetter(authority)) {
    return fail(value, "Issuing authority must be a letter excluding I and O");
  }

  if (raw.length === 7) {
    const serial = raw.slice(2);
    if (serial.length === 5 && [...serial].every(isPlateAlnum) && letterCount(serial) <= 2) {
      return ok(value, "Standard 7-character blue passenger plate is valid");
    }
    return fail(value, "Standard plate serial must have at most 2 letters and no I/O");
  }

  if (raw.length === 8) {
    const third = raw[2] ?? "";
    const last = raw[7] ?? "";
    if (
      (third === "D" || third === "F") &&
      isPlateAlnum(raw[3] ?? "") &&
      /^\d{4}$/.test(raw.slice(4))
    ) {
      return ok(value, "8-character green NEV small passenger plate is valid");
    }
    if ((last === "D" || last === "F") && /^\d{5}$/.test(raw.slice(2, 7))) {
      return ok(value, "8-character green NEV large commercial plate is valid");
    }
    return fail(value, "8-character plate is not a recognized GA 36-2018 NEV layout");
  }

  return fail(value, `Unsupported plate length ${raw.length}`);
}
