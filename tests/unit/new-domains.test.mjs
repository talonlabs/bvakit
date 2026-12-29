import assert from "node:assert/strict";
import test from "node:test";
import {
  DOMAINS,
  generateAll,
  generateMatrix,
  ibanMod97,
  validateCnPlate,
  validateCnTravelId,
  validateEmail,
  validateEuVat,
  validateIban,
  validateIdCard,
  validateIntlPhone,
  validateIp,
  validateSwift,
  validateUrl,
  validateUsEin,
  validateUsSsn,
  validateValue,
} from "../../packages/core/dist/index.js";

const OPTS = { seed: 42, asOf: "2026-12-29" };

test("thirteen domains are registered with region tags", () => {
  assert.equal(DOMAINS.length, 13);
  const all = generateAll(OPTS);
  const regions = new Set(all.cases.map((item) => item.region));
  assert.deepEqual([...regions].sort(), ["cn", "global", "universal"]);
  for (const domain of DOMAINS) {
    const matrix = generateMatrix(domain, OPTS);
    assert.ok(matrix.cases.length >= 10, `${domain} should emit 10+ cases`);
    assert.ok(matrix.cases.every((item) => item.region));
  }
});

test("new domain reverse validators agree with expectedValid", () => {
  for (const domain of [
    "cn_plate",
    "cn_travel_id",
    "intl_phone",
    "intl_payment",
    "intl_tax_id",
    "web_net",
    "i18n_locale",
  ]) {
    const matrix = generateMatrix(domain, OPTS);
    for (const item of matrix.cases) {
      const result = validateValue(domain, item.value);
      assert.equal(
        result.valid,
        item.expectedValid,
        `${item.id} ${item.label} value=${JSON.stringify(item.value)} reason=${result.reason}`,
      );
    }
  }
});

test("GA 36 plate validator covers blue, NEV, cross-border, and forbidden letters", () => {
  const matrix = generateMatrix("cn_plate", OPTS);
  assert.ok(matrix.cases.some((item) => item.tags.includes("blue")));
  assert.ok(matrix.cases.some((item) => item.tags.includes("nev") && item.value.includes("D")));
  assert.ok(matrix.cases.some((item) => item.value.includes("港")));
  assert.ok(matrix.cases.some((item) => item.value.includes("·")));
  assert.equal(validateCnPlate("京A12345").valid, true);
  assert.equal(validateCnPlate("京A·12345").valid, true);
  assert.equal(validateCnPlate("沪AD12345").valid, true);
  assert.equal(validateCnPlate("苏A12345D").valid, true);
  assert.equal(validateCnPlate("粤Z1234港").valid, true);
  assert.equal(validateCnPlate("224578使").valid, true);
  assert.equal(validateCnPlate("使224578").valid, true);
  assert.equal(validateCnPlate("沪22478领").valid, true);
  assert.equal(validateCnPlate("沪A0365领").valid, false);
  assert.equal(validateCnPlate("粤BABC12").valid, false);
  assert.equal(validateCnPlate("沪AD12A45").valid, false);
  assert.equal(validateCnPlate("苏A12B45D").valid, false);
  assert.equal(validateCnPlate("粤ZABC1港").valid, false);
  assert.equal(validateCnPlate("京A12I45").valid, false);
  assert.equal(validateCnPlate("国A12345").valid, false);
  for (const item of matrix.cases.filter((row) => row.expectedValid)) {
    assert.equal(validateCnPlate(item.value).valid, true, item.value);
  }
});

test("travel ID validator covers permits, passports, and GB 11643 residence permits", () => {
  assert.equal(validateCnTravelId("H12345678").valid, true);
  assert.equal(validateCnTravelId("M12345678").valid, true);
  assert.equal(validateCnTravelId("12345678").valid, true);
  assert.equal(validateCnTravelId("E12345678").valid, true);
  assert.equal(validateCnTravelId("EA1234567").valid, true);
  assert.equal(validateCnTravelId("EI1234567").valid, false);
  assert.equal(validateCnTravelId("G12345678").valid, true);
  assert.equal(validateCnTravelId("H1234567801").valid, true);
  const residence = generateMatrix("cn_travel_id", OPTS).cases.find((item) =>
    item.tags.includes("810000"),
  );
  assert.ok(residence);
  assert.equal(validateCnTravelId(residence.value).valid, true);
  assert.equal(validateCnTravelId("K12345678").valid, false);
  assert.equal(validateCnTravelId("E1234567").valid, false);
  const bad = generateMatrix("cn_travel_id", OPTS).cases.find((item) =>
    item.tags.includes("checksum"),
  );
  assert.ok(bad);
  assert.equal(validateCnTravelId(bad.value).valid, false);
});

test("E.164 validator enforces plus prefix, length, and formatting", () => {
  assert.equal(validateIntlPhone("+14155550199").valid, true);
  assert.equal(validateIntlPhone("+1 (415) 555-0199").valid, true);
  assert.equal(validateIntlPhone("+123456789012345").valid, true);
  assert.equal(validateIntlPhone("+1234567").valid, true);
  assert.equal(validateIntlPhone("+1234567890123456").valid, false);
  assert.equal(validateIntlPhone("+0123456789").valid, false);
  assert.equal(validateIntlPhone("14155550199").valid, false);
  assert.equal(validateIntlPhone("+1415555ABCD").valid, false);
});

test("ISO 13616 IBAN Mod-97 and ISO 9362 SWIFT validators", () => {
  const matrix = generateMatrix("intl_payment", OPTS);
  for (const country of ["DE", "GB", "FR", "NL"]) {
    const item = matrix.cases.find((row) => row.tags.includes(country) && row.expectedValid);
    assert.ok(item, `missing IBAN ${country}`);
    assert.equal(validateIban(item.value).valid, true);
    assert.equal(ibanMod97(item.value), 1);
  }
  const spaced = matrix.cases.find(
    (item) => item.tags.includes("formatted") && item.tags.includes("iban"),
  );
  assert.ok(spaced);
  assert.equal(validateIban(spaced.value).valid, true);
  assert.equal(validateSwift("DEUTDEFF").valid, true);
  assert.equal(validateSwift("CHASUS33XXX").valid, true);
  assert.equal(validateSwift("DEUTDEFFX").valid, false);
  assert.equal(validateSwift("deutdeff").valid, false);
  assert.equal(validateSwift("DEU1DEFF").valid, false);
  const amex = matrix.cases.find((item) => item.tags.includes("amex") && item.expectedValid);
  assert.equal(amex?.meta["cvvLength"], 4);
  const expiry = matrix.cases.find((item) => item.tags.includes("current-month"));
  assert.equal(expiry?.meta["asOf"], "2026-12-29");
  assert.equal(expiry?.meta["expiryMonth"], 12);
});

test("SSA SSN, IRS EIN, and EU VAT reverse validators", () => {
  assert.equal(validateUsSsn("123-45-6789").valid, true);
  assert.equal(validateUsSsn("123456789").valid, true);
  assert.equal(validateUsSsn("000-12-3456").valid, false);
  assert.equal(validateUsSsn("666-12-3456").valid, false);
  assert.equal(validateUsSsn("900-12-3456").valid, false);
  assert.equal(validateUsSsn("123-00-4567").valid, false);
  assert.equal(validateUsSsn("123-45-0000").valid, false);
  assert.equal(validateUsEin("12-3456789").valid, true);
  assert.equal(validateUsEin("00-1234567").valid, false);
  const vat = generateMatrix("intl_tax_id", OPTS);
  const de = vat.cases.find((item) => item.tags.includes("DE") && item.expectedValid);
  const fr = vat.cases.find((item) => item.tags.includes("FR") && item.expectedValid);
  const nl = vat.cases.find((item) => item.tags.includes("NL") && item.expectedValid);
  assert.ok(de && fr && nl);
  assert.equal(validateEuVat(de.value).valid, true);
  assert.equal(validateEuVat(de.value.toLowerCase()).valid, true);
  assert.equal(validateEuVat(fr.value).valid, true);
  assert.equal(validateEuVat(nl.value).valid, true);
  assert.equal(validateEuVat("DE12345678").valid, false);
  assert.equal(validateEuVat("XX123456789").valid, false);
});

test("email, IP, and URL reverse validators", () => {
  assert.equal(validateEmail("qa+bva.test@example.com").valid, true);
  assert.equal(validateEmail(`${"a".repeat(64)}@example.com`).valid, true);
  assert.equal(validateEmail("user@xn--fsq.example").valid, true);
  assert.equal(validateEmail("a..b@example.com").valid, false);
  assert.equal(validateEmail("qa.bva.example.com").valid, false);
  assert.equal(validateIp("192.0.2.1").valid, true);
  assert.equal(validateIp("2001:db8::1").valid, true);
  assert.equal(validateIp("::ffff:192.0.2.1").valid, true);
  assert.equal(validateIp("::1").valid, true);
  assert.equal(validateIp("255.255.255.255").valid, true);
  assert.equal(validateIp("256.0.0.1").valid, false);
  assert.equal(validateIp("2001:db8::1::2").valid, false);
  assert.equal(validateIp("192.0.2.1::1").valid, false);
  assert.equal(validateUrl("https://qa.example.com:8443/path?x=1#frag").valid, true);
  assert.equal(validateUrl("https://qa.example.com/path with space").valid, false);
  assert.equal(validateUrl("javascript:alert(1)").valid, false);
  assert.equal(validateUrl("https://:99999").valid, false);
  const maxEmail = generateMatrix("web_net", OPTS).cases.find((item) =>
    item.tags.includes("len-254"),
  );
  assert.equal(maxEmail?.value.length, 254);
  assert.equal(validateEmail(maxEmail.value).valid, true);
});

test("leap-day asOf 2028-02-29 locks 18th birthday neighbors to real civil dates", () => {
  const matrix = generateMatrix("idcard", { seed: 42, asOf: "2028-02-29" });
  const before = matrix.cases.find((item) => item.label.includes("before 18th"));
  const exact = matrix.cases.find(
    (item) => item.tags.includes("age-18") && item.id.endsWith("005"),
  );
  const after = matrix.cases.find((item) => item.label.includes("after 18th"));
  assert.equal(before?.value.slice(6, 14), "20100301");
  assert.equal(after?.value.slice(6, 14), "20100228");
  assert.equal(exact?.value.slice(6, 14), "20100228");
  assert.match(exact?.label ?? "", /Leap-day asOf/);
  assert.equal(before?.meta["ageNote"], "turns 18 tomorrow");
  assert.equal(after?.meta["ageNote"], "turned 18 yesterday");
});

test("idcard and cn_travel_id succeed on leap-adjacent asOf dates", () => {
  const dates = [
    "2026-02-28",
    "2026-03-01",
    "2028-02-27",
    "2028-02-28",
    "2028-02-29",
    "2028-03-01",
    "2028-03-02",
  ];
  for (const asOf of dates) {
    for (const domain of ["idcard", "cn_travel_id"]) {
      const matrix = generateMatrix(domain, { seed: 42, asOf });
      assert.ok(matrix.cases.length >= 10, `${domain} ${asOf}`);
      for (const item of matrix.cases) {
        if (domain === "idcard" && item.expectedValid && /^\d{17}[\dX]$/.test(item.value)) {
          assert.equal(validateIdCard(item.value).valid, true, `${item.id} ${asOf} ${item.value}`);
        }
        if (domain === "cn_travel_id" && item.tags.includes("residence") && item.expectedValid) {
          assert.equal(
            validateCnTravelId(item.value).valid,
            true,
            `${item.id} ${asOf} ${item.value}`,
          );
        }
      }
    }
    assert.doesNotThrow(() => generateAll({ seed: 42, asOf }));
  }
});

test("every calendar day from 2026-01-01 through 2029-12-31 generates idcard and travel IDs", () => {
  const start = Date.UTC(2026, 0, 1);
  const end = Date.UTC(2029, 11, 31);
  for (let ts = start; ts <= end; ts += 86400000) {
    const date = new Date(ts);
    const asOf = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
    const idcard = generateMatrix("idcard", { seed: 7, asOf });
    const travel = generateMatrix("cn_travel_id", { seed: 7, asOf });
    const id = idcard.cases.find((item) => item.expectedValid && item.value.length === 18);
    const residence = travel.cases.find(
      (item) => item.tags.includes("residence") && item.expectedValid,
    );
    assert.ok(id && validateIdCard(id.value).valid, asOf);
    assert.ok(residence && validateCnTravelId(residence.value).valid, asOf);
  }
});

test("intl_payment IBAN cases stay consistent across seeds 1..100", () => {
  for (let seed = 1; seed <= 100; seed += 1) {
    const matrix = generateMatrix("intl_payment", { seed, asOf: "2026-12-29" });
    const validIbans = matrix.cases.filter(
      (item) => item.tags.includes("iban") && item.expectedValid,
    );
    const invalidIbans = matrix.cases.filter(
      (item) => item.tags.includes("iban") && !item.expectedValid,
    );
    assert.ok(validIbans.length >= 4, `seed ${seed} missing valid IBANs`);
    assert.ok(invalidIbans.length >= 1, `seed ${seed} missing invalid IBANs`);
    for (const item of validIbans) {
      assert.equal(validateIban(item.value).valid, true, `seed ${seed} ${item.value}`);
      const check = Number(item.value.replaceAll(" ", "").slice(2, 4));
      assert.ok(check >= 2 && check <= 98, `seed ${seed} check digits ${check}`);
    }
    for (const item of invalidIbans) {
      assert.equal(validateIban(item.value).valid, false, `seed ${seed} ${item.value}`);
    }
  }
  assert.equal(validateIban("DE00370400440532013000").valid, false);
  assert.equal(validateIban("DE01370400440532013000").valid, false);
  assert.equal(validateIban("DE99370400440532013000").valid, false);
});

test("French VAT fixtures use Luhn-valid SIREN numbers", () => {
  const fr = generateMatrix("intl_tax_id", OPTS).cases.find(
    (item) => item.tags.includes("FR") && item.expectedValid,
  );
  assert.ok(fr);
  assert.equal(validateEuVat(fr.value).valid, true);
  assert.match(fr.value, /^FR\d{11}$/);
});

test("generateAll region filters keep cn and universal partitions", () => {
  const cn = generateAll({ ...OPTS, region: "cn" });
  const universal = generateAll({ ...OPTS, region: "universal" });
  assert.ok(cn.cases.every((item) => item.region === "cn"));
  assert.ok(universal.cases.every((item) => item.region === "universal"));
  assert.ok(cn.cases.some((item) => item.domain === "cn_plate"));
  assert.ok(universal.cases.some((item) => item.domain === "finance-time"));
});
