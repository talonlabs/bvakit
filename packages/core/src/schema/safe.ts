const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_WALK_DEPTH = 64;

export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

export function assertSafeValue(value: unknown, path = "$", depth = 0): void {
  if (depth > MAX_WALK_DEPTH) {
    throw new Error(`Schema exceeds maximum inspection depth at ${path}`);
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      assertSafeValue(value[i], `${path}[${i}]`, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const key of Object.keys(value)) {
    if (isDangerousKey(key)) {
      throw new Error(`Refusing prototype-polluting key "${key}" at ${path}`);
    }
    assertSafeValue((value as Record<string, unknown>)[key], `${path}.${key}`, depth + 1);
  }
}

export function parseSafeJson(text: string): unknown {
  const parsed: unknown = JSON.parse(text);
  assertSafeValue(parsed);
  return parsed;
}

export function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return undefined;
}
