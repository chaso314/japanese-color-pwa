import { describe, expect, it } from "vitest";
import { createSeededRandom, shuffleWithSeed } from "./prng";

describe("prng", () => {
  it("produces deterministic sequences for the same seed", () => {
    const rngA = createSeededRandom(42);
    const rngB = createSeededRandom(42);
    const seqA = Array.from({ length: 5 }, () => rngA());
    const seqB = Array.from({ length: 5 }, () => rngB());
    expect(seqA).toEqual(seqB);
    for (const value of seqA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("shuffles arrays deterministically without mutating the source array", () => {
    const source = [1, 2, 3, 4, 5, 6, 7, 8];
    const snapshot = [...source];
    const shuffled1 = shuffleWithSeed(source, 12345);
    const shuffled2 = shuffleWithSeed(source, 12345);
    const shuffledOther = shuffleWithSeed(source, 67890);

    expect(source).toEqual(snapshot);
    expect(shuffled1).toEqual(shuffled2);
    expect([...shuffled1].sort((a, b) => a - b)).toEqual(source);
    expect(shuffledOther).not.toEqual(shuffled1);
  });
});
