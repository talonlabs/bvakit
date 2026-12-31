import { type RefContext, resolveSchema } from "./ref.js";
import { asRecord } from "./safe.js";

export interface SchemaSelection {
  schema?: string;
  operation?: string;
  path?: string;
}

export interface SelectedSchema {
  name: string;
  schema: Record<string, unknown>;
}

function isOpenApi(doc: Record<string, unknown>): boolean {
  return typeof doc["openapi"] === "string" && String(doc["openapi"]).startsWith("3");
}

function componentSchemas(doc: Record<string, unknown>): Record<string, unknown> {
  const components = asRecord(doc["components"]);
  return asRecord(components?.["schemas"]) ?? {};
}

function listAvailable(doc: Record<string, unknown>): string[] {
  const names = Object.keys(componentSchemas(doc)).map((name) => `schema:${name}`);
  const paths = asRecord(doc["paths"]) ?? {};
  for (const [path, item] of Object.entries(paths)) {
    const pathItem = asRecord(item);
    if (!pathItem) {
      continue;
    }
    names.push(`path:${path}`);
    for (const method of ["get", "post", "put", "patch", "delete"]) {
      const op = asRecord(pathItem[method]);
      if (op && typeof op["operationId"] === "string") {
        names.push(`operation:${op["operationId"]}`);
      }
    }
  }
  return names;
}

function schemaFromContent(content: unknown, ctx: RefContext): Record<string, unknown> | undefined {
  const media = asRecord(content);
  if (!media) {
    return undefined;
  }
  const preferred =
    media["application/json"] ?? media["application/*+json"] ?? Object.values(media)[0];
  const entry = asRecord(preferred);
  if (!entry) {
    return undefined;
  }
  if (entry["schema"] !== undefined) {
    return resolveSchema(entry["schema"], ctx);
  }
  return undefined;
}

function schemaFromOperation(
  op: Record<string, unknown>,
  ctx: RefContext,
): Record<string, unknown> | undefined {
  const body = op["requestBody"];
  if (body !== undefined) {
    const resolvedBody = resolveSchema(body, ctx);
    const fromBody = schemaFromContent(resolvedBody["content"], ctx);
    if (fromBody) {
      return fromBody;
    }
  }
  const responses = asRecord(op["responses"]);
  if (!responses) {
    return undefined;
  }
  for (const response of Object.values(responses)) {
    const resolved = asRecord(response) ? resolveSchema(response, ctx) : undefined;
    const fromResponse = schemaFromContent(resolved?.["content"], ctx);
    if (fromResponse) {
      return fromResponse;
    }
  }
  return undefined;
}

function findOperation(
  doc: Record<string, unknown>,
  operationId: string,
): Record<string, unknown> | undefined {
  const paths = asRecord(doc["paths"]) ?? {};
  for (const item of Object.values(paths)) {
    const pathItem = asRecord(item);
    if (!pathItem) {
      continue;
    }
    for (const method of ["get", "post", "put", "patch", "delete", "head", "options"]) {
      const op = asRecord(pathItem[method]);
      if (op && op["operationId"] === operationId) {
        return op;
      }
    }
  }
  return undefined;
}

function firstRequestBodySchema(
  doc: Record<string, unknown>,
  ctx: RefContext,
): SelectedSchema | undefined {
  const paths = asRecord(doc["paths"]) ?? {};
  const found: SelectedSchema[] = [];
  for (const [path, item] of Object.entries(paths)) {
    const pathItem = asRecord(item);
    if (!pathItem) {
      continue;
    }
    for (const method of ["post", "put", "patch", "get"]) {
      const op = asRecord(pathItem[method]);
      if (!op) {
        continue;
      }
      const schema = schemaFromOperation(op, ctx);
      if (schema && op["requestBody"] !== undefined) {
        const name =
          typeof op["operationId"] === "string"
            ? op["operationId"]
            : `${method.toUpperCase()} ${path}`;
        found.push({ name, schema });
      }
    }
  }
  if (found.length === 1) {
    return found[0];
  }
  return undefined;
}

export function selectSchema(document: unknown, selection: SchemaSelection = {}): SelectedSchema {
  const doc = asRecord(document);
  if (!doc) {
    throw new Error("Schema document must be a JSON object");
  }
  const ctx: RefContext = { root: doc, stack: [], depth: 0 };

  if (!isOpenApi(doc)) {
    return {
      name: typeof doc["title"] === "string" ? doc["title"] : "root",
      schema: resolveSchema(doc, ctx),
    };
  }

  if (selection.schema) {
    const schemas = componentSchemas(doc);
    const node = schemas[selection.schema];
    if (node === undefined) {
      throw new Error(
        `Unknown OpenAPI schema "${selection.schema}". Available: ${Object.keys(schemas).join(", ") || "(none)"}`,
      );
    }
    return { name: selection.schema, schema: resolveSchema(node, ctx) };
  }

  if (selection.operation) {
    const op = findOperation(doc, selection.operation);
    if (!op) {
      throw new Error(
        `Unknown operationId "${selection.operation}". Available: ${listAvailable(doc).join(", ") || "(none)"}`,
      );
    }
    const schema = schemaFromOperation(op, ctx);
    if (!schema) {
      throw new Error(`Operation "${selection.operation}" has no request or response schema`);
    }
    return { name: selection.operation, schema };
  }

  if (selection.path) {
    const paths = asRecord(doc["paths"]) ?? {};
    const item = asRecord(paths[selection.path]);
    if (!item) {
      throw new Error(
        `Unknown path "${selection.path}". Available: ${Object.keys(paths).join(", ") || "(none)"}`,
      );
    }
    for (const method of ["post", "put", "patch", "get"]) {
      const op = asRecord(item[method]);
      if (!op) {
        continue;
      }
      const schema = schemaFromOperation(op, ctx);
      if (schema) {
        return { name: `${method.toUpperCase()} ${selection.path}`, schema };
      }
    }
    throw new Error(`Path "${selection.path}" has no request or response schema`);
  }

  const uniqueBody = firstRequestBodySchema(doc, ctx);
  if (uniqueBody) {
    return uniqueBody;
  }
  const schemas = componentSchemas(doc);
  const schemaNames = Object.keys(schemas);
  if (schemaNames.length === 1 && schemaNames[0]) {
    const only = schemaNames[0];
    return { name: only, schema: resolveSchema(schemas[only], ctx) };
  }
  throw new Error(
    `OpenAPI schema selection is ambiguous. Pass --schema, --operation, or --path. Available: ${listAvailable(doc).join(", ") || "(none)"}`,
  );
}

export function isOpenApiDocument(document: unknown): boolean {
  const doc = asRecord(document);
  return Boolean(doc && isOpenApi(doc));
}
