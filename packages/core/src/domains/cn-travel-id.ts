import {
  addDays,
  findBirthDateTurningAgeNear,
  formatIsoDate,
  formatYyyymmdd,
  requireAsOf,
} from "../dates.js";
import type { SeededRng } from "../prng.js";
import type { MatrixCase } from "../types.js";
import { idCardCheckDigit } from "../validators/idcard.js";
import { makeCase, offsetCheckDigit } from "./helpers.js";

function residence(area: string, birth: string, seq: string): string {
  const body = `${area}${birth}${seq}`;
  return `${body}${idCardCheckDigit(body)}`;
}

export function generateCnTravelIdMatrix(rng: SeededRng, asOf: string): MatrixCase[] {
  const asOfDate = requireAsOf(asOf);
  const hk = `H${rng.digits(8)}`;
  const mo = `M${rng.digits(8)}`;
  const tw = rng.digits(8);
  const epass = `E${rng.digits(8)}`;
  const epassNew = `E${rng.pick("ABCDEFGHJKLMNPQRSTUVWXYZ".split(""))}${rng.digits(7)}`;
  const gpass = `G${rng.digits(8)}`;
  const hkBirth = "19900307";
  const moBirth = "19881212";
  const twBirth = "19951108";
  const hkRes = residence("810000", hkBirth, "011");
  const moRes = residence("820000", moBirth, "022");
  const twRes = residence("830000", twBirth, "033");
  const hk10 = `H${rng.digits(8)}${rng.digits(2)}`;
  const mo10 = `M${rng.digits(8)}${rng.digits(2)}`;
  const tomorrow = addDays(asOfDate, 1);
  const before18Match = findBirthDateTurningAgeNear(tomorrow, 18, 1);
  const before18 = residence("810000", formatYyyymmdd(before18Match.birth), "044");
  const badCheck = `${hkRes.slice(0, 17)}${offsetCheckDigit(hkRes.slice(17))}`;

  return [
    makeCase(
      "cn_travel_id",
      1,
      "valid",
      "HK Home Return Permit H + 8 digits",
      hk,
      true,
      "Exit-Entry",
      ["hk", "home-return"],
    ),
    makeCase(
      "cn_travel_id",
      2,
      "valid",
      "Macao Home Return Permit M + 8 digits",
      mo,
      true,
      "Exit-Entry",
      ["macao", "home-return"],
    ),
    makeCase(
      "cn_travel_id",
      3,
      "valid",
      "Taiwan Compatriot Permit 8 digits",
      tw,
      true,
      "Exit-Entry",
      ["taiwan", "compatriot"],
    ),
    makeCase(
      "cn_travel_id",
      4,
      "valid",
      "HK Mainland Residence Permit 810000",
      hkRes,
      true,
      "GB 11643-1999",
      ["residence", "810000"],
      { birth: "1990-03-07" },
    ),
    makeCase(
      "cn_travel_id",
      5,
      "valid",
      "Macao Mainland Residence Permit 820000",
      moRes,
      true,
      "GB 11643-1999",
      ["residence", "820000"],
      { birth: "1988-12-12" },
    ),
    makeCase(
      "cn_travel_id",
      6,
      "valid",
      "Taiwan Mainland Residence Permit 830000",
      twRes,
      true,
      "GB 11643-1999",
      ["residence", "830000"],
      { birth: "1995-11-08" },
    ),
    makeCase(
      "cn_travel_id",
      7,
      "valid",
      "Chinese e-passport E + 8 digits",
      epass,
      true,
      "ICAO 9303",
      ["passport", "E"],
    ),
    makeCase(
      "cn_travel_id",
      8,
      "valid",
      "Legacy Chinese passport G + 8 digits",
      gpass,
      true,
      "ICAO 9303",
      ["passport", "G"],
    ),
    makeCase(
      "cn_travel_id",
      16,
      "valid",
      "Newer Chinese e-passport E + letter + 7 digits",
      epassNew,
      true,
      "ICAO 9303",
      ["passport", "E", "e-passport-letter"],
    ),
    makeCase(
      "cn_travel_id",
      9,
      "boundary",
      "HK Home Return Permit with 2-digit issue count",
      hk10,
      true,
      "Exit-Entry",
      ["hk", "issue-count"],
    ),
    makeCase(
      "cn_travel_id",
      10,
      "boundary",
      "Macao Home Return Permit with 2-digit issue count",
      mo10,
      true,
      "Exit-Entry",
      ["macao", "issue-count"],
    ),
    makeCase(
      "cn_travel_id",
      11,
      "boundary",
      "Residence permit born 1 day before 18th birthday",
      before18,
      true,
      "GB 11643-1999",
      ["residence", "age-18", "as-of"],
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
      "cn_travel_id",
      12,
      "invalid",
      "Residence permit with wrong GB 11643 check digit",
      badCheck,
      false,
      "GB 11643-1999",
      ["checksum"],
      { original: hkRes },
    ),
    makeCase(
      "cn_travel_id",
      13,
      "invalid",
      "HK permit starting with invalid letter K",
      `K${rng.digits(8)}`,
      false,
      "Exit-Entry",
      ["prefix"],
    ),
    makeCase(
      "cn_travel_id",
      14,
      "invalid",
      "Passport E + 7 digits",
      `E${rng.digits(7)}`,
      false,
      "ICAO 9303",
      ["length"],
    ),
    makeCase(
      "cn_travel_id",
      15,
      "invalid",
      "Passport E + 9 digits",
      `E${rng.digits(9)}`,
      false,
      "ICAO 9303",
      ["length"],
    ),
  ];
}

export function synthesizeValidCnTravelId(rng: SeededRng): string {
  return `H${rng.digits(8)}`;
}
