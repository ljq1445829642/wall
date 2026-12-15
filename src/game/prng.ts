/**
 * Deterministic seeded PRNG (mulberry32) and pure-TS 64-bit state hasher.
 * Shared across Node headless simulation and browser gameplay so identical seeds
 * and input sequences always yield bit-identical state hashes.
 */
export class SeededPrng {
  private state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 0x9e3779b9;
  }

  public getState(): number {
    return this.state >>> 0;
  }

  public setState(state: number): void {
    this.state = state >>> 0;
  }

  public next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public nextInt(maxExclusive: number): number {
    if (maxExclusive <= 1) return 0;
    return Math.floor(this.next() * maxExclusive);
  }

  public nextRange(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  public pick<T>(items: readonly T[]): T {
    return items[this.nextInt(items.length)];
  }
}

export function createMulberry32(seed: number): () => number {
  const rng = new SeededPrng(seed);
  return () => rng.next();
}

/**
 * Dual-lane 32-bit FNV-1a + Murmur-style finalizer -> 16-hex-char (64-bit) digest.
 * Pure TypeScript so browser WebGL runtime and Node simulation produce identical hashes.
 */
export class StateHasher {
  private h1 = 0x811c9dc5;
  private h2 = 0x9e3779b9;

  public u32(val: number): this {
    const v = val >>> 0;
    this.h1 ^= v;
    this.h1 = Math.imul(this.h1, 0x01000193);
    this.h2 ^= (v + 0x85ebca6b) >>> 0;
    this.h2 = Math.imul(this.h2, 0xc2b2ae35);
    return this;
  }

  public f64(val: number, precision = 1000): this {
    if (!Number.isFinite(val)) {
      return this.u32(0x7fffffff);
    }
    const q = Math.round(val * precision);
    return this.u32(q | 0);
  }

  public bool(val: boolean): this {
    return this.u32(val ? 1 : 0);
  }

  public str(val: string): this {
    this.u32(val.length);
    for (let i = 0; i < val.length; i++) {
      const code = val.charCodeAt(i);
      this.h1 ^= code;
      this.h1 = Math.imul(this.h1, 0x01000193);
      this.h2 ^= (code + i * 31) >>> 0;
      this.h2 = Math.imul(this.h2, 0x01000193);
    }
    return this;
  }

  public digest(): string {
    let a = this.h1 >>> 0;
    let b = this.h2 >>> 0;
    a ^= a >>> 16;
    a = Math.imul(a, 0x85ebca6b) >>> 0;
    a = (a ^ (a >>> 13)) >>> 0;
    b ^= b >>> 16;
    b = Math.imul(b, 0xc2b2ae35) >>> 0;
    b = (b ^ (b >>> 13)) >>> 0;
    return `${a.toString(16).padStart(8, '0')}${b.toString(16).padStart(8, '0')}`;
  }
}
