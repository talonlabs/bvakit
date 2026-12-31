import {
  type BatchSchema,
  type CaseCategory,
  DOMAINS,
  type GenerateOptions,
  type Region,
  VALIDATORS,
  generateAll,
  generateBatch,
  generateMatrix,
  isRegion,
  validateValue,
} from "@talonlabs/bvakit-core";

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: unknown;
}

const TOOLS = [
  {
    name: "bva_generate_matrix",
    description: "Generate a deterministic QA matrix for one domain or all domains.",
    inputSchema: {
      type: "object",
      properties: {
        domain: { type: "string", enum: [...DOMAINS, "all"] },
        seed: { type: ["number", "string"] },
        asOf: { type: "string" },
        only: { type: "array", items: { type: "string" } },
        region: { type: "string", enum: ["cn", "global", "universal"] },
      },
      required: ["domain"],
    },
  },
  {
    name: "bva_generate_batch",
    description: "Generate seedable synthetic rows from a field-to-domain schema.",
    inputSchema: {
      type: "object",
      properties: {
        schema: { type: "object" },
        count: { type: "number" },
        seed: { type: ["number", "string"] },
        asOf: { type: "string" },
        region: { type: "string", enum: ["cn", "global", "universal"] },
      },
      required: ["schema", "count"],
    },
  },
  {
    name: "bva_validate",
    description: "Validate a value with the independent reverse validator for a domain.",
    inputSchema: {
      type: "object",
      properties: {
        domain: { type: "string", enum: [...VALIDATORS] },
        value: { type: "string" },
      },
      required: ["domain", "value"],
    },
  },
];

function writeMessage(message: unknown): void {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function sendResult(id: string | number | null | undefined, result: unknown): void {
  if (id === undefined) {
    return;
  }
  writeMessage({ jsonrpc: "2.0", id, result });
}

function sendError(id: string | number | null | undefined, code: number, message: string): void {
  writeMessage({
    jsonrpc: "2.0",
    id: id ?? null,
    error: { code, message },
  });
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function readGenerateOptions(args: Record<string, unknown>): GenerateOptions {
  const opts: GenerateOptions = {};
  if (typeof args["seed"] === "number" || typeof args["seed"] === "string") {
    opts.seed = args["seed"];
  }
  if (typeof args["asOf"] === "string") {
    opts.asOf = args["asOf"];
  }
  if (Array.isArray(args["only"])) {
    opts.only = args["only"].map(String) as CaseCategory[];
  }
  if (typeof args["region"] === "string") {
    if (!isRegion(args["region"])) {
      throw new Error(`Unknown region: ${args["region"]}`);
    }
    opts.region = args["region"] as Region;
  }
  return opts;
}

function handleToolCall(name: string, args: Record<string, unknown>): unknown {
  if (name === "bva_generate_matrix") {
    const domain = String(args["domain"] ?? "");
    const opts = readGenerateOptions(args);
    const matrix = domain === "all" ? generateAll(opts) : generateMatrix(domain, opts);
    return { content: [{ type: "text", text: JSON.stringify(matrix) }] };
  }
  if (name === "bva_generate_batch") {
    const schema = asRecord(args["schema"]) as BatchSchema;
    const count = Number(args["count"]);
    const batch = generateBatch(schema, count, readGenerateOptions(args));
    return { content: [{ type: "text", text: JSON.stringify(batch) }] };
  }
  if (name === "bva_validate") {
    const result = validateValue(String(args["domain"] ?? ""), String(args["value"] ?? ""));
    return { content: [{ type: "text", text: JSON.stringify(result) }] };
  }
  throw new Error(`Unknown tool: ${name}`);
}

function handleMessage(raw: JsonRpcRequest): void {
  const method = raw.method ?? "";
  if (method === "initialize") {
    sendResult(raw.id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "bvakit", version: "0.2.0" },
    });
    return;
  }
  if (method === "notifications/initialized" || method === "initialized") {
    return;
  }
  if (method === "tools/list") {
    sendResult(raw.id, { tools: TOOLS });
    return;
  }
  if (method === "ping") {
    sendResult(raw.id, {});
    return;
  }
  if (method === "tools/call") {
    try {
      const params = asRecord(raw.params);
      const name = String(params["name"] ?? "");
      const args = asRecord(params["arguments"]);
      sendResult(raw.id, handleToolCall(name, args));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      sendError(raw.id, -32000, message);
    }
    return;
  }
  if (raw.id !== undefined) {
    sendError(raw.id, -32601, `Method not found: ${method}`);
  }
}

function dispatch(body: string): void {
  try {
    const parsed = JSON.parse(body) as JsonRpcRequest;
    handleMessage(parsed);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`bvakit MCP parse error: ${message}\n`);
    sendError(null, -32700, "Parse error");
  }
}

export function startMcpServer(): void {
  process.stderr.write("bvakit MCP stdio server ready\n");
  let buffer = Buffer.alloc(0);

  const tryParse = (): void => {
    while (true) {
      const headerEnd = buffer.indexOf("\r\n\r\n");
      const asText = buffer.toString("utf8");
      const looksLikeHeader = asText.startsWith("Content-Length:");
      if (looksLikeHeader) {
        if (headerEnd === -1) {
          return;
        }
        const header = buffer.subarray(0, headerEnd).toString("utf8");
        const match = /Content-Length:\s*(\d+)/i.exec(header);
        if (!match || match[1] === undefined) {
          process.stderr.write("bvakit MCP: missing Content-Length\n");
          buffer = buffer.subarray(headerEnd + 4);
          continue;
        }
        const length = Number(match[1]);
        const start = headerEnd + 4;
        if (buffer.length < start + length) {
          return;
        }
        const body = buffer.subarray(start, start + length).toString("utf8");
        buffer = buffer.subarray(start + length);
        dispatch(body);
        continue;
      }

      const nl = asText.indexOf("\n");
      if (nl < 0) {
        return;
      }
      const line = asText.slice(0, nl).trim();
      buffer = Buffer.from(asText.slice(nl + 1), "utf8");
      if (line.length > 0) {
        dispatch(line);
      }
    }
  };

  process.stdin.on("data", (chunk: Buffer | string) => {
    const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
    buffer = Buffer.concat([buffer, buf]);
    tryParse();
  });
  process.stdin.on("end", () => {
    process.exit(0);
  });
}
