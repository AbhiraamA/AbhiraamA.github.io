// The player's eyes and brain. The same file runs in training and in the browser.
//
// It is a network with one hidden layer. It never sees the screen, only numbers about
// itself and the six tacklers who could reach it soonest.
import { MOVES } from '../tv-game/src/game.js';

export const NEAR = 6;            // tacklers it can see
const SELF = 10, EACH = 8;        // numbers about itself, numbers about each tackler
export const INPUTS = SELF + NEAR * EACH;
export const HIDDEN = 24;
export const OUTPUTS = 3 + MOVES.length; // steer x, steer y, "no move", then one per move
export const SIZE = (INPUTS + 1) * HIDDEN + (HIDDEN + 1) * OUTPUTS; // every weight and bias
export const EVERY_FRAMES = 4;    // it decides 15 times a second of game time
const MARGIN = 2;                 // a move must beat "no move" by this much to be used

const seen = new Float64Array(INPUTS), hidden = new Float64Array(HIDDEN), out = new Float64Array(OUTPUTS);

// Describe the game as numbers, each scaled to roughly -1..1
export function look(game) {
  const me = game.me;
  seen.fill(0);
  seen[0] = me.x / 20;
  seen[1] = me.vx / 10;
  seen[2] = me.vy / 10;
  seen[3] = me.pips / 3;
  MOVES.forEach((name, i) => { seen[4 + i] = me.move === name ? 1 : 0; });
  seen[8] = Math.min(2, game.yards / 500);
  seen[9] = me.top > 30 ? 1 : 0;  // past here, no blockers

  // Rank tacklers by how soon they could get here
  const threats = [];
  for (const p of game.them) {
    if (p.state === 'down' || p.beaten || p.y < me.y - 3) continue;
    const dx = p.x - me.x, dy = p.y - me.y, distance = Math.hypot(dx, dy);
    if (distance > 32) continue;
    const closing = -(dx * (p.vx - me.vx) + dy * (p.vy - me.vy)) / (distance || 1);
    threats.push({ p, dx, dy, distance, soon: distance / Math.max(2, closing) });
  }
  threats.sort((a, b) => a.soon - b.soon);
  threats.slice(0, NEAR).forEach(({ p, dx, dy, distance }, i) => {
    const at = SELF + i * EACH;
    seen[at] = dx / 10;
    seen[at + 1] = dy / 15;
    seen[at + 2] = p.vx / 10;
    seen[at + 3] = p.vy / 10;
    seen[at + 4] = 1 / (1 + distance / 4);
    seen[at + 5] = p.state === 'dive' ? 1 : 0;
    seen[at + 6] = p.big ? 1 : 0;
    seen[at + 7] = p.state === 'held' || p.state === 'fooled' ? 1 : 0;
  });
  return seen;
}

// One pass through the network: what to press right now
export function think(weights, game) {
  look(game);
  let k = 0;
  for (let h = 0; h < HIDDEN; h++) {
    let sum = weights[k++];
    for (let i = 0; i < INPUTS; i++) sum += weights[k++] * seen[i];
    hidden[h] = Math.tanh(sum);
  }
  for (let o = 0; o < OUTPUTS; o++) {
    let sum = weights[k++];
    for (let h = 0; h < HIDDEN; h++) sum += weights[k++] * hidden[h];
    out[o] = sum;
  }
  const input = { x: Math.tanh(out[0]), y: Math.tanh(out[1] + 1) }; // starts out running forward
  let best = MARGIN, pick = null;
  MOVES.forEach((name, i) => { const edge = out[3 + i] - out[2]; if (edge > best) { best = edge; pick = name; } });
  if (pick) input[pick] = true;
  return input;
}
