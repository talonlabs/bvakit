import type { ValidationResult } from "../types.js";

function fail(domain: ValidationResult["domain"], value: string, reason: string): ValidationResult {
  return { domain, value, valid: false, reason };
}

function ok(domain: ValidationResult["domain"], value: string, reason: string): ValidationResult {
  return { domain, value, valid: true, reason };
}

function hasLoneSurrogate(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) {
        return true;
      }
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

export function validateEmail(value: string): ValidationResult {
  const raw = value.trim();
  if (hasLoneSurrogate(raw)) {
    return fail("email", value, "Email contains a malformed surrogate");
  }
  if (raw.length === 0 || raw.length > 254) {
    return fail("email", value, `Email length ${raw.length} is outside 1..254`);
  }
  if (raw.includes("..")) {
    return fail("email", value, "Email must not contain consecutive dots");
  }
  const at = raw.lastIndexOf("@");
  if (at <= 0 || at === raw.length - 1) {
    return fail("email", value, "Email must contain a local part and domain separated by @");
  }
  const local = raw.slice(0, at);
  const domain = raw.slice(at + 1);
  if (local.length > 64) {
    return fail("email", value, `Email local part length ${local.length} exceeds 64`);
  }
  if (local.startsWith(".") || local.endsWith(".")) {
    return fail("email", value, "Email local part must not start or end with a dot");
  }
  if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) {
    return fail("email", value, "Email local part contains illegal characters");
  }
  const labels = domain.split(".");
  if (labels.length < 2 || labels.some((label) => label.length === 0 || label.length > 63)) {
    return fail("email", value, "Email domain labels are invalid");
  }
  if (!labels.every((label) => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label))) {
    return fail("email", value, "Email domain contains an illegal label");
  }
  return ok("email", value, "Email address is structurally valid");
}

function parseIpv4(value: string): number[] | undefined {
  const parts = value.split(".");
  if (parts.length !== 4) {
    return undefined;
  }
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return undefined;
    }
    if (part.length > 1 && part.startsWith("0")) {
      return undefined;
    }
    const n = Number(part);
    if (n > 255) {
      return undefined;
    }
    octets.push(n);
  }
  return octets;
}

function parseIpv6(value: string): boolean {
  const raw = value.toLowerCase();
  if (raw.includes(":::")) {
    return false;
  }
  const halves = raw.split("::");
  if (halves.length > 2) {
    return false;
  }
  const expand = (chunk: string): string[] | undefined => {
    if (chunk.length === 0) {
      return [];
    }
    const groups = chunk.split(":");
    const out: string[] = [];
    for (let i = 0; i < groups.length; i += 1) {
      const group = groups[i] ?? "";
      if (group.includes(".")) {
        if (i !== groups.length - 1) {
          return undefined;
        }
        const v4 = parseIpv4(group);
        if (!v4) {
          return undefined;
        }
        out.push("v4", "v4");
        continue;
      }
      if (!/^[0-9a-f]{1,4}$/.test(group)) {
        return undefined;
      }
      out.push(group);
    }
    return out;
  };
  if (halves.length === 1) {
    const groups = expand(halves[0] ?? "");
    return groups !== undefined && groups.length === 8;
  }
  const leftChunk = halves[0] ?? "";
  const rightChunk = halves[1] ?? "";
  if (leftChunk.includes(".")) {
    return false;
  }
  const left = expand(leftChunk);
  const right = expand(rightChunk);
  if (!left || !right) {
    return false;
  }
  return left.length + right.length < 8;
}

export function validateIp(value: string): ValidationResult {
  const raw = value.trim();
  if (parseIpv4(raw)) {
    return ok("ip", value, "IPv4 address is valid");
  }
  if (raw.includes(":") && parseIpv6(raw)) {
    return ok("ip", value, "IPv6 address is valid");
  }
  return fail("ip", value, "Value is not a valid IPv4 or IPv6 address");
}

export function validateUrl(value: string): ValidationResult {
  const raw = value.trim();
  if (/\s/.test(raw)) {
    return fail("url", value, "URL must not contain whitespace");
  }
  const match = /^(https?):\/\/([^/?#]+)([^#]*)?(#.*)?$/i.exec(raw);
  if (!match) {
    const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(raw);
    if (scheme) {
      return fail("url", value, `URL scheme ${scheme[1]}: is not allowed`);
    }
    return fail("url", value, "URL could not be parsed");
  }
  const authority = match[2] ?? "";
  if (authority.length === 0 || authority.includes(" ") || authority.startsWith(":")) {
    return fail("url", value, "URL hostname is missing");
  }
  let hostname = authority;
  let port: string | undefined;
  if (authority.startsWith("[")) {
    const close = authority.indexOf("]");
    if (close < 0) {
      return fail("url", value, "URL IPv6 hostname is malformed");
    }
    hostname = authority.slice(1, close);
    const rest = authority.slice(close + 1);
    if (rest.startsWith(":")) {
      port = rest.slice(1);
    } else if (rest.length > 0) {
      return fail("url", value, "URL hostname is malformed");
    }
    if (!parseIpv6(hostname)) {
      return fail("url", value, "URL IPv6 hostname is invalid");
    }
  } else {
    const colon = authority.lastIndexOf(":");
    if (colon >= 0) {
      hostname = authority.slice(0, colon);
      port = authority.slice(colon + 1);
    }
    if (hostname.length === 0) {
      return fail("url", value, "URL hostname is missing");
    }
    const labels = hostname.split(".");
    const looksLikeDomain =
      labels.length >= 1 &&
      labels.every((label) => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label));
    if (!parseIpv4(hostname) && !looksLikeDomain) {
      return fail("url", value, "URL hostname is invalid");
    }
  }
  if (port !== undefined) {
    if (!/^\d+$/.test(port)) {
      return fail("url", value, "URL port is invalid");
    }
    const portNumber = Number(port);
    if (portNumber < 1 || portNumber > 65535) {
      return fail("url", value, `URL port ${port} is outside 1..65535`);
    }
  }
  return ok("url", value, "HTTP(S) URL is valid");
}

export function validateWebNet(value: string): ValidationResult {
  const raw = value.trim();
  if (raw.includes("@")) {
    const result = validateEmail(raw);
    return { ...result, domain: "web_net" };
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw) || /\s/.test(value)) {
    const result = validateUrl(value);
    return { ...result, domain: "web_net" };
  }
  const result = validateIp(raw);
  return { ...result, domain: "web_net" };
}
