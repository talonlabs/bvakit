import { asRecord, isDangerousKey } from "./safe.js";

const MAX_REF_DEPTH = 24;

export interface RefContext {
  root: Record<string, unknown>;
  stack: string[];
  depth: number;
}

function decodePointer(token: string): string {
  return token.replaceAll("~1", "/").replaceAll("~0", "~");
}

export function assertLocalRef(ref: string): void {
  if (!ref.startsWith("#")) {
    throw new Error(`Refusing external or remote $ref: ${ref}`);
  }
  if (ref.includes("://") || ref.includes("..") || ref.includes("\\") || /^#[A-Za-z]:/.test(ref)) {
    throw new Error(`Refusing file-traversal or remote $ref: ${ref}`);
  }
  if (ref !== "#" && !ref.startsWith("#/")) {
    throw new Error(`Refusing non-local $ref: ${ref}`);
  }
}

export function resolvePointer(root: unknown, ref: string): unknown {
  assertLocalRef(ref);
  if (ref === "#") {
    return root;
  }
  const parts = ref
    .slice(2)
    .split("/")
    .map((part) => decodePointer(part));
  let current: unknown = root;
  for (const part of parts) {
    if (isDangerousKey(part)) {
      throw new Error(`Refusing prototype-polluting $ref segment "${part}"`);
    }
    if (Array.isArray(current)) {
      const index = Number(part);
      if (!Number.isInteger(index) || index < 0 || index >= current.length) {
        throw new Error(`Unresolvable $ref: ${ref}`);
      }
      current = current[index];
      continue;
    }
    const record = asRecord(current);
    if (!record || !Object.hasOwn(record, part)) {
      throw new Error(`Unresolvable $ref: ${ref}`);
    }
    current = record[part];
  }
  return current;
}

export function resolveSchema(schema: unknown, ctx: RefContext): Record<string, unknown> {
  if (ctx.depth > MAX_REF_DEPTH) {
    return { type: "object", properties: {}, "x-bvakit-depthCapped": true };
  }
  const record = asRecord(schema);
  if (!record) {
    throw new Error("Schema node must be an object");
  }
  const ref = record["$ref"];
  if (typeof ref !== "string") {
    return record;
  }
  assertLocalRef(ref);
  if (ctx.stack.includes(ref)) {
    return { type: "object", properties: {}, "x-bvakit-circular": true };
  }
  const resolved = resolveSchema(resolvePointer(ctx.root, ref), {
    root: ctx.root,
    stack: [...ctx.stack, ref],
    depth: ctx.depth + 1,
  });
  const merged: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(resolved)) {
    if (isDangerousKey(key)) {
      throw new Error(`Refusing prototype-polluting key "${key}"`);
    }
    merged[key] = value;
  }
  for (const [key, value] of Object.entries(record)) {
    if (key === "$ref") {
      continue;
    }
    if (isDangerousKey(key)) {
      throw new Error(`Refusing prototype-polluting key "${key}"`);
    }
    merged[key] = value;
  }
  return merged;
}
