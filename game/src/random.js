// A small seeded random number generator (mulberry32): the same seed always
// deals the same farmyard, which is what makes the screenshot scenes and any
// replay of a run repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random integer in [min, max] drawn from a createRandom stream. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}
