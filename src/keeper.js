// A keeper that learns where you shoot. The goal is six zones. It starts out
// expecting each one equally, then updates those odds after every shot (a
// Dirichlet prior with fading memory), both overall and by what you did last time.
export const COLS = 3, ROWS = 2, ZONES = COLS * ROWS;
export const NAMES = ['low left', 'low middle', 'low right', 'high left', 'high middle', 'high right'];
const EDGE = 1.35, MID = 1.3;  // where the zones split, in yards
const FADE = 0.9;              // old shots count a little less each time

export const zoneOf = (x, y) => (x < -EDGE ? 0 : x > EDGE ? 2 : 1) + (y > MID ? COLS : 0);

export function createBrain() {
  let overall, after, last, right, shots;
  const brain = {
    reset() {
      overall = Array(ZONES).fill(0); after = Array.from({ length: ZONES }, () => Array(ZONES).fill(0));
      last = null; right = shots = 0;
    },
    // Odds for the next shot, adding up to 1
    odds() {
      const prior = 0.6, sum = overall.reduce((a, b) => a + b, 0) + prior * ZONES;
      const base = overall.map((n) => (n + prior) / sum);
      if (last === null) return base;
      const trust = 2.5, row = after[last], total = row.reduce((a, b) => a + b, 0) + trust;
      return base.map((p, z) => (row[z] + trust * p) / total);
    },
    guess() { const o = brain.odds(); return o.indexOf(Math.max(...o)); },
    // Which way to lean: usually the likeliest side, but not always, or you'd learn it back
    lean(random = Math.random) {
      const o = brain.odds(), side = [0, 1, 2].map((c) => (o[c] + o[c + COLS]) ** 2.2), all = side.reduce((a, b) => a + b, 0);
      let r = random() * all;
      for (let c = 0; c < COLS; c++) { r -= side[c]; if (r <= 0) return c; }
      return 1;
    },
    learn(x, y) {
      const z = zoneOf(x, y);
      shots++;
      if (brain.guess() % COLS === z % COLS) right++;
      overall = overall.map((n) => n * FADE); overall[z]++;
      if (last !== null) { after[last] = after[last].map((n) => n * FADE); after[last][z]++; }
      last = z;
    },
    get record() { return { right, shots }; },
  };
  brain.reset();
  return brain;
}
