/**
 * Deterministic seeded PRNG. Never uses Math.random().
 * Mulberry32 plus a small xoshiro128** mixer for extra diffusion.
 */

export function hashSeed(input: number | string): number {
  if (typeof input === "number" && Number.isFinite(input)) {
    return input >>> 0;
  }
  const text = String(input);
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class SeededRng {
  private mulberry: number;
  private s0: number;
  private s1: number;
  private s2: number;
  private s3: number;

  constructor(seed: number | string) {
    const hashed = hashSeed(seed);
    this.mulberry = hashed === 0 ? 0x9e3779b9 : hashed;
    this.s0 = hashed || 1;
    this.s1 = Math.imul(hashed ^ 0xa5a5a5a5, 0x85ebca6b) >>> 0 || 2;
    this.s2 = Math.imul(hashed ^ 0x3c6ef372, 0xc2b2ae35) >>> 0 || 3;
    this.s3 = Math.imul(hashed ^ 0x1b873593, 0x27d4eb2f) >>> 0 || 4;
  }

  /** Uniform float in [0, 1). */
  next(): number {
    this.mulberry = (this.mulberry + 0x6d2b79f5) >>> 0;
    let t = this.mulberry;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const mul = ((t ^ (t >>> 14)) >>> 0) / 4294967296;

    const x = this.rotl(Math.imul(this.s1, 5) >>> 0, 7);
    const result = Math.imul(x, 9) >>> 0;
    const mixed = this.s1 << 9;
    this.s2 ^= this.s0;
    this.s3 ^= this.s1;
    this.s1 ^= this.s2;
    this.s0 ^= this.s3;
    this.s2 ^= mixed >>> 0;
    this.s3 = this.rotl(this.s3, 11);

    const xo = result / 4294967296;
    return (mul + xo) / 2;
  }

  int(minInclusive: number, maxInclusive: number): number {
    if (maxInclusive < minInclusive) {
      throw new Error("int() max must be >= min");
    }
    const span = maxInclusive - minInclusive + 1;
    return minInclusive + Math.floor(this.next() * span);
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new Error("pick() requires a non-empty array");
    }
    const item = items[this.int(0, items.length - 1)];
    if (item === undefined) {
      throw new Error("pick() produced an empty slot");
    }
    return item;
  }

  digits(length: number): string {
    let out = "";
    for (let i = 0; i < length; i += 1) {
      out += String(this.int(0, 9));
    }
    return out;
  }

  private rotl(x: number, k: number): number {
    return ((x << k) | (x >>> (32 - k))) >>> 0;
  }
}

export function createRng(seed: number | string): SeededRng {
  return new SeededRng(seed);
}
