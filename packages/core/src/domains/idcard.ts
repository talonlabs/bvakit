import {
  type CivilDate,
  addDays,
  birthDateTurningAgeOn,
  findBirthDateTurningAgeNear,
  formatIsoDate,
  formatYyyymmdd,
  requireAsOf,
} from "../dates.js";
import type { SeededRng } from "../prng.js";
import type { MatrixCase } from "../types.js";
import { idCardCheckDigit } from "../validators/idcard.js";
import { makeCase, offsetCheckDigit, pickArea } from "./helpers.js";

function compose18(area: string, birth: CivilDate, sequence: string): string {
  const body = `${area}${formatYyyymmdd(birth)}${sequence}`;
  return `${body}${idCardCheckDigit(body)}`;
}

function findEndingX(area: string, birth: CivilDate, startSeq: number): string {
  for (let i = 0; i < 999; i += 1) {
    const seq = String(((startSeq + i - 1) % 999) + 1).padStart(3, "0");
    const value = compose18(area, birth, seq);
    if (value.endsWith("X")) {
      return value;
    }
  }
  throw new Error("Unable to synthesize an ID card ending in X");
}

function oddSeq(rng: SeededRng): string {
  return String(rng.int(0, 499) * 2 + 1).padStart(3, "0");
}

function evenSeq(rng: SeededRng): string {
  return String(rng.int(1, 499) * 2).padStart(3, "0");
}

export function generateIdCardMatrix(rng: SeededRng, asOf: string): MatrixCase[] {
  const asOfDate = requireAsOf(asOf);
  const area = pickArea(rng);
  const maleBirth: CivilDate = { year: 1990, month: 5, day: 12 };
  const femaleBirth: CivilDate = { year: 1992, month: 8, day: 23 };
  const male = compose18(area, maleBirth, oddSeq(rng));
  const female = compose18(pickArea(rng), femaleBirth, evenSeq(rng));
  const endingX = findEndingX(pickArea(rng), { year: 1988, month: 3, day: 15 }, rng.int(1, 200));

  const tomorrow = addDays(asOfDate, 1);
  const yesterday = addDays(asOfDate, -1);
  const before18Match = findBirthDateTurningAgeNear(tomorrow, 18, 1);
  const after18Match = findBirthDateTurningAgeNear(yesterday, 18, -1);
  const turns18Today = birthDateTurningAgeOn(asOfDate, 18);
  const turns60Today = birthDateTurningAgeOn(asOfDate, 60);
  const turns65Today = birthDateTurningAgeOn(asOfDate, 65);
  const leap2000: CivilDate = { year: 2000, month: 2, day: 29 };

  const before18 = compose18(area, before18Match.birth, oddSeq(rng));
  const exact18Birth = turns18Today ?? after18Match.birth;
  const exact18 = compose18(area, exact18Birth, evenSeq(rng));
  const after18 = compose18(area, after18Match.birth, oddSeq(rng));
  const exact60Birth = turns60Today ?? findBirthDateTurningAgeNear(yesterday, 60, -1).birth;
  const exact65Birth = turns65Today ?? findBirthDateTurningAgeNear(yesterday, 65, -1).birth;
  const exact60 = compose18(area, exact60Birth, evenSeq(rng));
  const exact65 = compose18(area, exact65Birth, oddSeq(rng));
  const leap = compose18(area, leap2000, evenSeq(rng));

  const legacyBirth = "900512";
  const legacy = `${area}${legacyBirth}${oddSeq(rng)}`;

  const validForTamper = compose18(area, { year: 1995, month: 11, day: 8 }, "011");
  const badCheck = `${validForTamper.slice(0, 17)}${offsetCheckDigit(validForTamper.slice(17))}`;
  const badAreaBody = "99999919950512011";
  const badArea = `${badAreaBody}${idCardCheckDigit(badAreaBody)}`;
  const invalidDateBody = (birth: string): string => {
    const body = `110101${birth}011`;
    return `${body}${idCardCheckDigit(body)}`;
  };

  const cases: MatrixCase[] = [
    makeCase(
      "idcard",
      1,
      "valid",
      "Valid male 18-digit ID",
      male,
      true,
      "GB 11643-1999",
      ["male"],
      {
        sex: "M",
        birth: formatIsoDate(maleBirth),
      },
    ),
    makeCase(
      "idcard",
      2,
      "valid",
      "Valid female 18-digit ID",
      female,
      true,
      "GB 11643-1999",
      ["female"],
      { sex: "F", birth: formatIsoDate(femaleBirth) },
    ),
    makeCase(
      "idcard",
      3,
      "valid",
      "Valid ID ending in X",
      endingX,
      true,
      "GB 11643-1999",
      ["check-x"],
      { checkDigit: "X" },
    ),
    makeCase(
      "idcard",
      4,
      "boundary",
      "One day before 18th birthday",
      before18,
      true,
      "GB 11643-1999",
      ["age-18", "as-of"],
      {
        asOf,
        birth: formatIsoDate(before18Match.birth),
        turns18On: formatIsoDate(before18Match.birthday),
        ageNote:
          formatIsoDate(before18Match.birthday) === formatIsoDate(tomorrow)
            ? "turns 18 tomorrow"
            : `turns 18 on ${formatIsoDate(before18Match.birthday)} after a leap-day gap`,
      },
    ),
    makeCase(
      "idcard",
      5,
      "boundary",
      turns18Today
        ? "Exact 18th birthday"
        : `Leap-day asOf ${asOf}: no civil birth date exactly 18 years earlier`,
      exact18,
      true,
      "GB 11643-1999",
      ["age-18", "as-of", ...(turns18Today ? [] : ["leap-day-asof"])],
      turns18Today
        ? { asOf, birth: formatIsoDate(turns18Today), turns18On: asOf }
        : {
            asOf,
            birth: formatIsoDate(exact18Birth),
            turns18On: formatIsoDate(after18Match.birthday),
            ageNote:
              "Leap-day asOf has no matching 18-years-ago civil date; this birth date already turned 18 on the previous civil birthday",
            leapDayAsOf: true,
          },
    ),
    makeCase(
      "idcard",
      6,
      "boundary",
      "One day after 18th birthday",
      after18,
      true,
      "GB 11643-1999",
      ["age-18", "as-of"],
      {
        asOf,
        birth: formatIsoDate(after18Match.birth),
        turns18On: formatIsoDate(after18Match.birthday),
        ageNote:
          formatIsoDate(after18Match.birthday) === formatIsoDate(yesterday)
            ? "turned 18 yesterday"
            : `turned 18 on ${formatIsoDate(after18Match.birthday)} before a leap-day gap`,
      },
    ),
    makeCase(
      "idcard",
      7,
      "boundary",
      turns60Today
        ? "Exact 60th birthday"
        : `Leap-day asOf ${asOf}: no civil birth date exactly 60 years earlier`,
      exact60,
      true,
      "GB 11643-1999",
      ["age-60", "as-of", ...(turns60Today ? [] : ["leap-day-asof"])],
      { asOf, birth: formatIsoDate(exact60Birth) },
    ),
    makeCase(
      "idcard",
      8,
      "boundary",
      turns65Today
        ? "Exact 65th birthday"
        : `Leap-day asOf ${asOf}: no civil birth date exactly 65 years earlier`,
      exact65,
      true,
      "GB 11643-1999",
      ["age-65", "as-of", ...(turns65Today ? [] : ["leap-day-asof"])],
      { asOf, birth: formatIsoDate(exact65Birth) },
    ),
    makeCase(
      "idcard",
      9,
      "boundary",
      "Leap-year birthday 2000-02-29",
      leap,
      true,
      "GB 11643-1999",
      ["leap-year"],
      { birth: "2000-02-29" },
    ),
    makeCase(
      "idcard",
      10,
      "boundary",
      "Legacy 15-digit ID format",
      legacy,
      true,
      "GB 11643-1999",
      ["legacy-15"],
      { format: "15-digit" },
    ),
    makeCase(
      "idcard",
      11,
      "invalid",
      "Wrong check digit (+1 offset)",
      badCheck,
      false,
      "GB 11643-1999",
      ["checksum"],
      { original: validForTamper },
    ),
    makeCase(
      "idcard",
      12,
      "invalid",
      "Invalid area code 999999",
      badArea,
      false,
      "GB 11643-1999",
      ["area-code"],
      { area: "999999" },
    ),
    makeCase(
      "idcard",
      13,
      "invalid",
      "Invalid calendar date 2026-02-30",
      invalidDateBody("20260230"),
      false,
      "GB 11643-1999",
      ["invalid-date"],
      { birth: "20260230" },
    ),
    makeCase(
      "idcard",
      14,
      "invalid",
      "Non-leap 2025-02-29",
      invalidDateBody("20250229"),
      false,
      "GB 11643-1999",
      ["invalid-date", "non-leap"],
      { birth: "20250229" },
    ),
    makeCase(
      "idcard",
      15,
      "invalid",
      "Invalid date 2026-13-32",
      invalidDateBody("20261332"),
      false,
      "GB 11643-1999",
      ["invalid-date"],
      { birth: "20261332" },
    ),
  ];

  const newbornBirth = birthDateTurningAgeOn(asOfDate, 0) ?? asOfDate;
  const centenarianBirth =
    birthDateTurningAgeOn(asOfDate, 100) ?? findBirthDateTurningAgeNear(asOfDate, 100, -1).birth;
  const newborn = compose18(area, newbornBirth, oddSeq(rng));
  const centenarian = compose18(area, centenarianBirth, evenSeq(rng));
  const edgeRegion = compose18("810000", { year: 1991, month: 7, day: 1 }, oddSeq(rng));
  const valid18 = compose18(area, { year: 1993, month: 4, day: 9 }, "021");
  const month13Body = "11010119901301011";
  const month13 = `${month13Body}${idCardCheckDigit(month13Body)}`;

  cases.push(
    makeCase(
      "idcard",
      16,
      "boundary",
      "Age 0 newborn locked to asOf",
      newborn,
      true,
      "GB 11643-1999",
      ["age-0", "as-of"],
      { asOf, birth: formatIsoDate(newbornBirth) },
    ),
    makeCase(
      "idcard",
      17,
      "boundary",
      "Age 100+ locked to asOf",
      centenarian,
      true,
      "GB 11643-1999",
      ["age-100", "as-of"],
      { asOf, birth: formatIsoDate(centenarianBirth) },
    ),
    makeCase(
      "idcard",
      18,
      "boundary",
      "Edge region code 810000",
      edgeRegion,
      true,
      "GB 11643-1999",
      ["edge-region"],
      { area: "810000" },
    ),
    makeCase(
      "idcard",
      19,
      "invalid",
      "Wrong length 17",
      valid18.slice(0, 17),
      false,
      "GB 11643-1999",
      ["length"],
    ),
    makeCase("idcard", 20, "invalid", "Wrong length 19", `${valid18}0`, false, "GB 11643-1999", [
      "length",
    ]),
    makeCase(
      "idcard",
      21,
      "invalid",
      "Non-digit body",
      `${valid18.slice(0, 16)}A${valid18.slice(17)}`,
      false,
      "GB 11643-1999",
      ["charset"],
    ),
    makeCase(
      "idcard",
      22,
      "invalid",
      "Impossible month 13",
      month13,
      false,
      "GB 11643-1999",
      ["invalid-date", "month-13"],
      { birth: "19901301" },
    ),
  );

  return cases;
}

export function synthesizeValidIdCard(rng: SeededRng): string {
  const year = rng.int(1965, 2005);
  const month = rng.int(1, 12);
  const day = rng.int(1, 28);
  const seq = String(rng.int(1, 999)).padStart(3, "0");
  return compose18(pickArea(rng), { year, month, day }, seq);
}
