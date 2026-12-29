// node tools/fit-passing.mjs
// Plays thousands of random throws, fits a logistic regression for "will this be caught?"
// from what's known when the ball leaves, then checks it on throws it never saw.
import fs from 'node:fs';
import { chance, createDrive, difficulty } from '../src/passing.js';
import { random } from '../src/random.js';

function throws(count, start) {
  const rows = [], rnd = random(start);
  for (let seed = start; rows.length < count; seed++) {
    const g = createDrive(seed);
    g.total = rnd() * 450; g.level = difficulty(g.total); // every difficulty
    const when = 0.5 + rnd() * (g.level.pocket - 0.6), who = Math.floor(rnd() * 4);
    let sample = null;
    while (!g.result) {
      g.step(1 / 60);
      if (g.phase === 'live' && g.t >= when && g.throwTo(who)) sample = g.sample;
      if (g.phase === 'run') break;
    }
    if (sample) rows.push({ x: sample, y: g.phase === 'run' ? 1 : 0, picked: g.result?.type === 'picked' });
  }
  return rows;
}
const train = throws(40000, 1), test = throws(10000, 5_000_000), n = train[0].x.length;

// Newton's method, with a touch of ridge
let w = new Array(n).fill(0);
for (let round = 0; round < 12; round++) {
  const grad = new Array(n).fill(0), H = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (const { x, y } of train) {
    const p = chance(w, x), s = p * (1 - p);
    for (let i = 0; i < n; i++) { grad[i] += (y - p) * x[i]; for (let j = 0; j < n; j++) H[i][j] += s * x[i] * x[j]; }
  }
  const M = H.map((row, i) => [...row, grad[i] - w[i]]);
  for (let i = 0; i < n; i++) { const d = M[i][i]; for (let j = i; j <= n; j++) M[i][j] /= d; for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i]; for (let j = i; j <= n; j++) M[r][j] -= f * M[i][j]; } }
  w = w.map((v, i) => v + M[i][n]);
}

const base = train.reduce((s, r) => s + r.y, 0) / train.length;
const brier = (f) => test.reduce((s, r) => s + (f(r) - r.y) ** 2, 0) / test.length;
const scored = test.map((r) => ({ p: chance(w, r.x), y: r.y })).sort((a, b) => a.p - b.p);
const bins = Array.from({ length: 10 }, (_, i) => scored.filter((r) => Math.min(9, Math.floor(r.p * 10)) === i)).map((b, i) => b.length && ({ said: +(b.reduce((s, r) => s + r.p, 0) / b.length).toFixed(3), caught: +(b.reduce((s, r) => s + r.y, 0) / b.length).toFixed(3), throws: b.length })).filter(Boolean);
let wins = 0, pos = 0, neg = 0; for (const r of scored) { if (r.y) { wins += neg; pos++; } else neg++; }
const report = { trained: train.length, tested: test.length, catchRate: +base.toFixed(3), brier: +brier((r) => chance(w, r.x)).toFixed(4), brierGuessingAverage: +brier(() => base).toFixed(4), auc: +(wins / (pos * neg)).toFixed(3), calibration: bins };
console.log(report, 'interceptions', (test.filter((r) => r.picked).length / test.length).toFixed(3));
fs.writeFileSync(new URL('../src/passing-model.js', import.meta.url), `// Made by tools/fit-passing.mjs. One weight per number returned by features() in passing.js.\nexport const WEIGHTS = [${w.map((v) => v.toFixed(4)).join(', ')}];\nexport const REPORT = ${JSON.stringify(report)};\n`);
