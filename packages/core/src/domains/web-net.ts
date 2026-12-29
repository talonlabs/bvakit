import type { MatrixCase } from "../types.js";
import { makeCase } from "./helpers.js";

function local64(): string {
  return "a".repeat(64);
}

function email254(): string {
  const local = "a".repeat(64);
  const domain = `${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(57)}.com`;
  return `${local}@${domain}`;
}

function email255(): string {
  return `${email254()}x`;
}

export function generateWebNetMatrix(): MatrixCase[] {
  const maxEmail = email254();
  return [
    makeCase("web_net", 1, "valid", "Standard email", "qa.bva@example.com", true, "RFC 5322", [
      "email",
    ]),
    makeCase(
      "web_net",
      2,
      "valid",
      "Plus-alias email",
      "qa+bva.test@example.com",
      true,
      "RFC 5322",
      ["email", "plus-alias"],
    ),
    makeCase(
      "web_net",
      3,
      "valid",
      "Multi-level subdomain email",
      "user@mail.qa.example.com",
      true,
      "RFC 5322",
      ["email", "subdomain"],
    ),
    makeCase("web_net", 4, "valid", "IPv4 RFC 5737 TEST-NET-1", "192.0.2.1", true, "RFC 5737", [
      "ipv4",
    ]),
    makeCase(
      "web_net",
      5,
      "valid",
      "IPv6 compressed documentation prefix",
      "2001:db8::1",
      true,
      "RFC 3849",
      ["ipv6"],
    ),
    makeCase("web_net", 6, "valid", "IPv4-mapped IPv6", "::ffff:192.0.2.1", true, "RFC 4291", [
      "ipv6",
      "ipv4-mapped",
    ]),
    makeCase(
      "web_net",
      7,
      "valid",
      "HTTPS URL with port, query, and fragment",
      "https://qa.example.com:8443/path?x=1#frag",
      true,
      "RFC 3986",
      ["url", "https"],
    ),
    makeCase(
      "web_net",
      8,
      "boundary",
      "64-character local-part email",
      `${local64()}@example.com`,
      true,
      "RFC 5321",
      ["email", "local-64"],
    ),
    makeCase("web_net", 9, "boundary", "254-character maximum email", maxEmail, true, "RFC 5321", [
      "email",
      "len-254",
    ]),
    makeCase(
      "web_net",
      10,
      "boundary",
      "Punycode IDN email",
      "user@xn--fsq.example",
      true,
      "RFC 5890",
      ["email", "punycode"],
    ),
    makeCase("web_net", 11, "boundary", "IPv4 unspecified 0.0.0.0", "0.0.0.0", true, "RFC 791", [
      "ipv4",
      "unspecified",
    ]),
    makeCase("web_net", 12, "boundary", "IPv4 loopback 127.0.0.1", "127.0.0.1", true, "RFC 1122", [
      "ipv4",
      "loopback",
    ]),
    makeCase(
      "web_net",
      13,
      "boundary",
      "IPv4 broadcast 255.255.255.255",
      "255.255.255.255",
      true,
      "RFC 919",
      ["ipv4", "broadcast"],
    ),
    makeCase("web_net", 14, "boundary", "IPv6 loopback ::1", "::1", true, "RFC 4291", [
      "ipv6",
      "loopback",
    ]),
    makeCase(
      "web_net",
      15,
      "boundary",
      "IPv6 full 8-group uncompressed",
      "2001:0db8:0000:0000:0000:0000:0000:0001",
      true,
      "RFC 4291",
      ["ipv6", "uncompressed"],
    ),
    makeCase(
      "web_net",
      16,
      "invalid",
      "Email with consecutive dots",
      "a..b@example.com",
      false,
      "RFC 5322",
      ["email", "dots"],
    ),
    makeCase("web_net", 17, "invalid", "Email missing @", "qa.bva.example.com", false, "RFC 5322", [
      "email",
      "missing-at",
    ]),
    makeCase(
      "web_net",
      18,
      "invalid",
      "255-character over-limit email",
      email255(),
      false,
      "RFC 5321",
      ["email", "len-255"],
    ),
    makeCase("web_net", 19, "invalid", "IPv4 octet 256", "256.0.0.1", false, "RFC 791", [
      "ipv4",
      "octet",
    ]),
    makeCase("web_net", 20, "invalid", "IPv6 double ::", "2001:db8::1::2", false, "RFC 4291", [
      "ipv6",
      "double-colon",
    ]),
    makeCase(
      "web_net",
      21,
      "invalid",
      "URL with illegal whitespace",
      "https://qa.example.com/path with space",
      false,
      "RFC 3986",
      ["url", "whitespace"],
    ),
    makeCase(
      "web_net",
      22,
      "invalid",
      "javascript: URL scheme",
      "javascript:alert(1)",
      false,
      "RFC 3986",
      ["url", "javascript"],
    ),
  ];
}

export function synthesizeValidWebNet(): string {
  return "qa.bva@example.com";
}
