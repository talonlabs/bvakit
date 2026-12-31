import { assertSafeValue, isDangerousKey } from "./safe.js";

interface YamlLine {
  indent: number;
  content: string;
  lineNo: number;
}

function stripComment(line: string): string {
  let quote: "'" | '"' | undefined;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\" && quote === '"') {
        i += 1;
        continue;
      }
      if (ch === quote) {
        quote = undefined;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === "#") {
      return line.slice(0, i).trimEnd();
    }
  }
  return line.trimEnd();
}

function rejectUnsafeYaml(text: string): void {
  if (/!!js\b/i.test(text) || /!<[^>]*>/.test(text) || /!include\b/i.test(text)) {
    throw new Error("Refusing unsafe YAML tag");
  }
  const lines = text.split(/\r?\n/);
  for (const raw of lines) {
    const stripped = stripComment(raw);
    if (/(^|[\s:[,{])![A-Za-z/]/.test(stripped) || /(^|[\s:[,{])!!/.test(stripped)) {
      throw new Error("Refusing unsafe YAML tag");
    }
    if (/(^|\s)[&*][A-Za-z0-9_-]+/.test(stripped)) {
      throw new Error("Refusing YAML anchors and aliases");
    }
  }
}

function measureIndent(line: string): number {
  let indent = 0;
  while (indent < line.length && line[indent] === " ") {
    indent += 1;
  }
  if (line[indent] === "\t") {
    throw new Error("YAML tabs are not supported; use spaces");
  }
  return indent;
}

function preprocess(text: string): YamlLine[] {
  const lines: YamlLine[] = [];
  const rawLines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  for (let i = 0; i < rawLines.length; i += 1) {
    const raw = rawLines[i] ?? "";
    const stripped = stripComment(raw);
    if (stripped.trim() === "" || stripped.trim() === "---" || stripped.trim() === "...") {
      continue;
    }
    lines.push({
      indent: measureIndent(stripped),
      content: stripped.trim(),
      lineNo: i + 1,
    });
  }
  return lines;
}

function parseQuoted(text: string, quote: "'" | '"'): { value: string; rest: string } {
  let out = "";
  for (let i = 1; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === undefined) {
      break;
    }
    if (quote === '"' && ch === "\\") {
      const next = text[i + 1];
      if (next === undefined) {
        throw new Error("Unterminated YAML escape");
      }
      const escaped: Record<string, string> = {
        n: "\n",
        t: "\t",
        r: "\r",
        '"': '"',
        "\\": "\\",
        "/": "/",
      };
      out += escaped[next] ?? next;
      i += 1;
      continue;
    }
    if (quote === "'" && ch === "'" && text[i + 1] === "'") {
      out += "'";
      i += 1;
      continue;
    }
    if (ch === quote) {
      return { value: out, rest: text.slice(i + 1).trim() };
    }
    out += ch;
  }
  throw new Error("Unterminated YAML quoted string");
}

function parseScalar(text: string): unknown {
  const trimmed = text.trim();
  if (
    trimmed === "" ||
    trimmed === "~" ||
    trimmed === "null" ||
    trimmed === "Null" ||
    trimmed === "NULL"
  ) {
    return null;
  }
  if (trimmed === "true" || trimmed === "True" || trimmed === "TRUE") {
    return true;
  }
  if (trimmed === "false" || trimmed === "False" || trimmed === "FALSE") {
    return false;
  }
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    const quote = trimmed[0] as "'" | '"';
    const parsed = parseQuoted(trimmed, quote);
    if (parsed.rest !== "") {
      throw new Error(`Unexpected YAML trailing content: ${parsed.rest}`);
    }
    return parsed.value;
  }
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  return trimmed;
}

function splitKeyValue(content: string): { key: string; rest: string } | undefined {
  if (content.startsWith('"') || content.startsWith("'")) {
    const quote = content[0] as "'" | '"';
    const parsed = parseQuoted(content, quote);
    if (!parsed.rest.startsWith(":")) {
      return undefined;
    }
    return { key: parsed.value, rest: parsed.rest.slice(1).trim() };
  }
  const colon = content.indexOf(":");
  if (colon <= 0) {
    return undefined;
  }
  const after = content[colon + 1];
  if (after !== undefined && after !== " ") {
    return undefined;
  }
  return { key: content.slice(0, colon).trim(), rest: content.slice(colon + 1).trim() };
}

function assignMappingValue(
  out: Record<string, unknown>,
  key: string,
  value: unknown,
  lineNo: number,
): void {
  if (isDangerousKey(key)) {
    throw new Error(`Refusing prototype-polluting key "${key}" at line ${lineNo}`);
  }
  Object.defineProperty(out, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

class FlowParser {
  private index = 0;

  constructor(private readonly text: string) {}

  parse(): unknown {
    this.skipWs();
    const value = this.parseValue();
    this.skipWs();
    if (this.index !== this.text.length) {
      throw new Error(`Unexpected YAML trailing content: ${this.text.slice(this.index)}`);
    }
    return value;
  }

  private peek(): string | undefined {
    return this.text[this.index];
  }

  private skipWs(): void {
    while (this.peek() === " " || this.peek() === "\t") {
      this.index += 1;
    }
  }

  private expect(ch: string): void {
    if (this.peek() !== ch) {
      throw new Error(`Expected "${ch}" in YAML flow`);
    }
    this.index += 1;
  }

  private parseValue(): unknown {
    this.skipWs();
    const ch = this.peek();
    if (ch === "{") {
      return this.parseObject();
    }
    if (ch === "[") {
      return this.parseArray();
    }
    if (ch === '"' || ch === "'") {
      return this.parseQuotedValue(ch);
    }
    return parseScalar(this.parsePlain(":,]}"));
  }

  private parseKey(): string {
    this.skipWs();
    const ch = this.peek();
    if (ch === '"' || ch === "'") {
      return this.parseQuotedValue(ch);
    }
    const key = this.parsePlain(":").trim();
    if (key === "") {
      throw new Error("Empty YAML flow key");
    }
    return key;
  }

  private parseQuotedValue(quote: "'" | '"'): string {
    const start = this.index;
    let cursor = start + 1;
    while (cursor < this.text.length) {
      const ch = this.text[cursor];
      if (quote === '"' && ch === "\\") {
        cursor += 2;
        continue;
      }
      if (quote === "'" && ch === "'" && this.text[cursor + 1] === "'") {
        cursor += 2;
        continue;
      }
      if (ch === quote) {
        const parsed = parseQuoted(this.text.slice(start, cursor + 1), quote);
        this.index = cursor + 1;
        return parsed.value;
      }
      cursor += 1;
    }
    throw new Error("Unterminated YAML quoted string");
  }

  private parsePlain(stopChars: string): string {
    const start = this.index;
    while (this.index < this.text.length) {
      const ch = this.text[this.index];
      if (ch === undefined || stopChars.includes(ch)) {
        break;
      }
      this.index += 1;
    }
    return this.text.slice(start, this.index).trim();
  }

  private parseObject(): Record<string, unknown> {
    this.expect("{");
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    this.skipWs();
    if (this.peek() === "}") {
      this.index += 1;
      return out;
    }
    while (this.index < this.text.length) {
      const key = this.parseKey();
      this.skipWs();
      this.expect(":");
      const value = this.parseValue();
      assignMappingValue(out, key, value, 0);
      this.skipWs();
      if (this.peek() === ",") {
        this.index += 1;
        this.skipWs();
        if (this.peek() === "}") {
          this.index += 1;
          return out;
        }
        continue;
      }
      if (this.peek() === "}") {
        this.index += 1;
        return out;
      }
      throw new Error("Unterminated YAML flow object");
    }
    throw new Error("Unterminated YAML flow object");
  }

  private parseArray(): unknown[] {
    this.expect("[");
    const items: unknown[] = [];
    this.skipWs();
    if (this.peek() === "]") {
      this.index += 1;
      return items;
    }
    while (this.index < this.text.length) {
      items.push(this.parseValue());
      this.skipWs();
      if (this.peek() === ",") {
        this.index += 1;
        this.skipWs();
        if (this.peek() === "]") {
          this.index += 1;
          return items;
        }
        continue;
      }
      if (this.peek() === "]") {
        this.index += 1;
        return items;
      }
      throw new Error("Unterminated YAML flow array");
    }
    throw new Error("Unterminated YAML flow array");
  }
}

function parseFlow(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    const parsed = new FlowParser(trimmed).parse();
    assertSafeValue(parsed);
    return parsed;
  }
  return parseScalar(trimmed);
}

function isFlowCollection(content: string): boolean {
  return content.startsWith("{") || content.startsWith("[");
}

function parseBlock(
  lines: YamlLine[],
  start: number,
  indent: number,
): { value: unknown; next: number } {
  const first = lines[start];
  if (!first) {
    return { value: null, next: start };
  }
  if (first.content.startsWith("- ") || first.content === "-") {
    return parseSequence(lines, start, indent);
  }
  if (isFlowCollection(first.content)) {
    return { value: parseFlow(first.content), next: start + 1 };
  }
  if (splitKeyValue(first.content)) {
    return parseMapping(lines, start, indent);
  }
  return { value: parseFlow(first.content), next: start + 1 };
}

function parseSequence(
  lines: YamlLine[],
  start: number,
  indent: number,
): { value: unknown[]; next: number } {
  const items: unknown[] = [];
  let index = start;
  while (index < lines.length) {
    const line = lines[index];
    if (!line || line.indent < indent) {
      break;
    }
    if (line.indent > indent) {
      throw new Error(`Unexpected YAML indent at line ${line.lineNo}`);
    }
    if (!(line.content.startsWith("- ") || line.content === "-")) {
      break;
    }
    const rest = line.content === "-" ? "" : line.content.slice(2).trim();
    if (rest === "") {
      const nextLine = lines[index + 1];
      if (nextLine && nextLine.indent > indent) {
        const nested = parseBlock(lines, index + 1, nextLine.indent);
        items.push(nested.value);
        index = nested.next;
        continue;
      }
      items.push(null);
      index += 1;
      continue;
    }
    if (isFlowCollection(rest)) {
      items.push(parseFlow(rest));
      index += 1;
      continue;
    }
    const kv = splitKeyValue(rest);
    if (kv) {
      const synthetic: YamlLine[] = [
        { indent: indent + 2, content: rest, lineNo: line.lineNo },
        ...lines.slice(index + 1),
      ];
      const nested = parseMapping(synthetic, 0, indent + 2);
      items.push(nested.value);
      index = index + nested.next;
      continue;
    }
    items.push(parseFlow(rest));
    index += 1;
  }
  return { value: items, next: index };
}

function parseMapping(
  lines: YamlLine[],
  start: number,
  indent: number,
): { value: Record<string, unknown>; next: number } {
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  let index = start;
  while (index < lines.length) {
    const line = lines[index];
    if (!line || line.indent < indent) {
      break;
    }
    if (line.indent > indent) {
      throw new Error(`Unexpected YAML indent at line ${line.lineNo}`);
    }
    const kv = splitKeyValue(line.content);
    if (!kv) {
      break;
    }
    if (kv.rest === "|" || kv.rest === ">") {
      const collected: string[] = [];
      let cursor = index + 1;
      while (cursor < lines.length) {
        const next = lines[cursor];
        if (!next || next.indent <= indent) {
          break;
        }
        collected.push(next.content);
        cursor += 1;
      }
      assignMappingValue(
        out,
        kv.key,
        kv.rest === "|" ? collected.join("\n") : collected.join(" "),
        line.lineNo,
      );
      index = cursor;
      continue;
    }
    if (kv.rest !== "") {
      assignMappingValue(out, kv.key, parseFlow(kv.rest), line.lineNo);
      index += 1;
      continue;
    }
    const nextLine = lines[index + 1];
    if (nextLine && nextLine.indent > indent) {
      const nested = parseBlock(lines, index + 1, nextLine.indent);
      assignMappingValue(out, kv.key, nested.value, line.lineNo);
      index = nested.next;
      continue;
    }
    assignMappingValue(out, kv.key, null, line.lineNo);
    index += 1;
  }
  return { value: out, next: index };
}

export function parseSafeYaml(text: string): unknown {
  rejectUnsafeYaml(text);
  const lines = preprocess(text);
  if (lines.length === 0) {
    return null;
  }
  const first = lines[0];
  if (!first) {
    return null;
  }
  const parsed = parseBlock(lines, 0, first.indent);
  if (parsed.next !== lines.length) {
    const leftover = lines[parsed.next];
    throw new Error(`Unable to parse YAML near line ${leftover?.lineNo ?? "?"}`);
  }
  assertSafeValue(parsed.value);
  return parsed.value;
}
