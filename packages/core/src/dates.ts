/** Timezone-independent civil date math. Never constructs Date from local TZ. */

export interface CivilDate {
  year: number;
  month: number;
  day: number;
}

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return DAYS_IN_MONTH[month - 1] ?? 0;
}

export function isValidCivilDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1) {
    return false;
  }
  return day <= daysInMonth(year, month);
}

export function parseIsoDate(value: string): CivilDate | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return undefined;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCivilDate(year, month, day)) {
    return undefined;
  }
  return { year, month, day };
}

export function formatIsoDate(date: CivilDate): string {
  const y = String(date.year).padStart(4, "0");
  const m = String(date.month).padStart(2, "0");
  const d = String(date.day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatYyyymmdd(date: CivilDate): string {
  return formatIsoDate(date).replaceAll("-", "");
}

/** Days since Unix epoch using a civil calendar algorithm (Howard Hinnant). */
export function toEpochDays(date: CivilDate): number {
  let y = date.year;
  const m = date.month;
  y -= m <= 2 ? 1 : 0;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = m + (m > 2 ? -3 : 9);
  const doy = Math.floor((153 * mp + 2) / 5) + date.day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function fromEpochDays(epochDays: number): CivilDate {
  const z = epochDays + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  let y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  y += m <= 2 ? 1 : 0;
  return { year: y, month: m, day: d };
}

export function addDays(date: CivilDate, delta: number): CivilDate {
  return fromEpochDays(toEpochDays(date) + delta);
}

export function addYears(date: CivilDate, years: number): CivilDate {
  const year = date.year + years;
  const day = Math.min(date.day, daysInMonth(year, date.month));
  return { year, month: date.month, day };
}

/**
 * Subtract whole calendar years without clamping. Returns undefined when the
 * resulting civil date does not exist (for example 2028-02-29 minus 18 years
 * would be 2010-02-29).
 */
export function subtractYearsExact(date: CivilDate, years: number): CivilDate | undefined {
  const year = date.year - years;
  if (!isValidCivilDate(year, date.month, date.day)) {
    return undefined;
  }
  return { year, month: date.month, day: date.day };
}

/**
 * Birth date of a person whose Nth birthday falls on `onDate`.
 * Undefined when that birth date is not a real civil day.
 */
export function birthDateTurningAgeOn(onDate: CivilDate, age: number): CivilDate | undefined {
  return subtractYearsExact(onDate, age);
}

export interface AgeBirthdayMatch {
  birth: CivilDate;
  birthday: CivilDate;
}

/**
 * Find a real civil birth date whose Nth birthday falls on `target`, walking
 * `step` days when `target` itself is a leap day with no matching birth date.
 */
export function findBirthDateTurningAgeNear(
  target: CivilDate,
  age: number,
  step: number,
): AgeBirthdayMatch {
  let cursor = target;
  for (let i = 0; i < 8; i += 1) {
    const birth = birthDateTurningAgeOn(cursor, age);
    if (birth) {
      return { birth, birthday: cursor };
    }
    cursor = addDays(cursor, step);
  }
  throw new Error(
    `Unable to derive a civil birth date near ${formatIsoDate(target)} for age ${age}`,
  );
}

export function compareCivil(a: CivilDate, b: CivilDate): number {
  return toEpochDays(a) - toEpochDays(b);
}

export function parseYyyymmdd(value: string): CivilDate | undefined {
  if (!/^\d{8}$/.test(value)) {
    return undefined;
  }
  return parseIsoDate(`${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`);
}

export function requireAsOf(asOf: string): CivilDate {
  const parsed = parseIsoDate(asOf);
  if (!parsed) {
    throw new Error(`Invalid asOf date: ${asOf}. Expected YYYY-MM-DD.`);
  }
  return parsed;
}

/**
 * US daylight-saving spring-forward gap: second Sunday in March, 02:00 local
 * clocks jump to 03:00. Local times 02:00:00–02:59:59 do not exist.
 */
export function isNewYorkDstGap(localIso: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(localIso);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  if (month !== 3 || hour !== 2) {
    return false;
  }
  return day === nthWeekdayOfMonth(year, 3, 0, 2);
}

function nthWeekdayOfMonth(year: number, month: number, weekday: number, n: number): number {
  // weekday: 0 = Sunday. Use UTC Date solely as a calendar helper with explicit UTC.
  const first = new Date(Date.UTC(year, month - 1, 1));
  const firstWeekday = first.getUTCDay();
  const delta = (weekday - firstWeekday + 7) % 7;
  return 1 + delta + (n - 1) * 7;
}

export function isValidIsoDateTime(value: string): boolean {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})?)?$/.exec(
      value,
    );
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCivilDate(year, month, day)) {
    return false;
  }
  if (match[4] === undefined) {
    return true;
  }
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] === undefined ? 0 : Number(match[6]);
  if (hour > 23 || minute > 59 || second > 59) {
    return false;
  }
  if (
    isNewYorkDstGap(
      `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6] ?? "00"}`,
    )
  ) {
    return false;
  }
  return true;
}
