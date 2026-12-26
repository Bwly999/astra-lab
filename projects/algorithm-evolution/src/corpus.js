/* Synthetic jobs. Independent streams keep case identity stable across search settings. */
(function (root, make) {
  'use strict';
  if (typeof module === 'object') module.exports = make();
  else root.AECorpus = make();
})(globalThis, function () {
  'use strict';
  const regular = Object.freeze(['mixed', 'tight', 'loose']);
  const shifted = Object.freeze(['cluster', 'uneven', 'linked', 'long']);
  const families = Object.freeze([...regular, ...shifted]);
  const counts = Object.freeze({ train: 12, validation: 8, test: 16, tiny: 16 });

  function seedValue(seed) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new RangeError('Seed must be an unsigned 32-bit integer');
    }
    return seed;
  }

  // FNV-1a stream labels with Mulberry32 draws. No ambient random state.
  function stream(seed, label) {
    let state = seedValue(seed) ^ 0x811c9dc5;
    for (const ch of label) state = Math.imul(state ^ ch.charCodeAt(0), 0x01000193);
    function next() {
      state = (state + 0x6d2b79f5) | 0;
      let x = Math.imul(state ^ (state >>> 15), 1 | state);
      x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    }
    const int = (min, max) => min + Math.floor(next() * (max - min + 1));
    const pick = list => list[int(0, list.length - 1)];
    return { next, int, pick };
  }

  function generate(seed, split, family, serial) {
    const id = split + '-' + family + '-' + String(serial + 1).padStart(2, '0');
    const { next, int, pick } = stream(seed, 'jobs/' + id);
    const n = split === 'tiny' ? int(7, 12) : family === 'long' ? int(52, 76) : int(18, 36);
    const jobs = Array.from({ length: n }, () => {
      const p = family === 'uneven' ? (next() < 0.78 ? int(1, 5) : int(40, 85)) : int(1, 24);
      const w = family === 'linked' ? 1 + Math.floor(p * 0.75) + int(0, 2) : int(1, 10);
      return { p, d: 0, w };
    });
    const total = jobs.reduce((s, j) => s + j.p, 0);
    const center = family === 'tight' ? int(18, 40) :
      family === 'loose' ? int(70, 93) : int(35, 75);
    const span = int(20, 65);
    for (const job of jobs) {
      const duePercent = family === 'cluster' ? pick([22, 51, 86]) + int(-2, 2) :
        center + int(-span, span);
      job.d = Math.max(0, Math.round(total * duePercent / 100));
      Object.freeze(job);
    }
    return Object.freeze({ id, family, split, jobs: Object.freeze(jobs) });
  }

  function partition(seed, split) {
    seedValue(seed);
    if (!Object.hasOwn(counts, split)) throw new RangeError('Unknown partition');
    if (split === 'tiny') {
      return Array.from({ length: counts.tiny }, (_, i) => generate(seed, split, families[i % 6], i));
    }
    return (split === 'test' ? families : regular).flatMap(family =>
      Array.from({ length: counts[split] }, (_, i) => generate(seed, split, family, i)));
  }

  return Object.freeze({ regular, shifted, families, counts, seedValue, stream, partition });
});
