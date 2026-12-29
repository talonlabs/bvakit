#!/usr/bin/env node
/**
 * Generate self-contained PNG/SVG icons for the extension and Web PWA.
 * No network, no canvas dependency.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(size, paint) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x += 1) {
      const [r, g, b, a] = paint(x, y, size);
      const i = row + 1 + x * 4;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
      raw[i + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function inRoundedRect(x, y, size, radius) {
  const max = size - 1;
  const cx = x < radius ? radius : x > max - radius ? max - radius : x;
  const cy = y < radius ? radius : y > max - radius ? max - radius : y;
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

function paintIcon(x, y, size) {
  const radius = Math.max(2, Math.round(size * 0.18));
  if (!inRoundedRect(x, y, size, radius)) {
    return [0, 0, 0, 0];
  }
  const nx = x / (size - 1);
  const ny = y / (size - 1);
  const ink = [15, 110, 86, 255];
  const paper = [255, 253, 248, 255];
  const accent = [180, 83, 9, 255];
  const barTop = ny > 0.28 && ny < 0.4 && nx > 0.22 && nx < 0.78;
  const barMid = ny > 0.46 && ny < 0.58 && nx > 0.22 && nx < 0.62;
  const barBot = ny > 0.64 && ny < 0.76 && nx > 0.22 && nx < 0.7;
  if (barTop || barMid || barBot) {
    return paper;
  }
  if (nx > 0.78 && ny > 0.18 && ny < 0.82) {
    return accent;
  }
  return ink;
}

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="bvakit">
  <rect x="4" y="4" width="120" height="120" rx="24" fill="#0f6e56"/>
  <rect x="28" y="36" width="72" height="12" rx="4" fill="#fffdf8"/>
  <rect x="28" y="58" width="52" height="12" rx="4" fill="#fffdf8"/>
  <rect x="28" y="80" width="60" height="12" rx="4" fill="#fffdf8"/>
  <rect x="100" y="24" width="8" height="80" rx="3" fill="#b45309"/>
</svg>
`;

function writeIcons(dir, sizes) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "icon.svg"), svg);
  for (const size of sizes) {
    writeFileSync(join(dir, `icon-${size}.png`), encodePng(size, paintIcon));
  }
}

writeIcons(join(repoRoot, "apps", "extension", "icons"), [16, 32, 48, 128]);
writeIcons(join(repoRoot, "apps", "web", "public", "icons"), [192, 512]);
writeFileSync(join(repoRoot, "apps", "web", "public", "favicon.svg"), svg);
console.log("generated bvakit icons");
