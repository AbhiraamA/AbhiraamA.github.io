// The rules of the quarterback game. No drawing here, so tools/fit-passing.js can
// play thousands of throws and fit the model that says how open each receiver was.
// Distances are yards, times are seconds. y is downfield from the line of scrimmage.
import { random } from './random.js';

export const HALF = 12.5;          // half the width of the field the players use
export const QB = { x: 0, y: -6 };
export const SET = 1.1;            // time to look before the snap
const STARTS = [-11, -5.5, 5.5, 11];
const RUN = 7.6, BALL = 21, REACT = 0.28;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Routes as points to run through. in is toward the middle of the field.
const ROUTES = {
  go: () => [[0, 45]],
  slant: (r) => [[0, 2 + r * 2], [9, 10], [16, 16]],
  out: (r) => [[0, 7 + r * 5], [-7, 8 + r * 5]],
  dig: (r) => [[0, 8 + r * 4], [14, 9 + r * 4]],
  post: (r) => [[0, 9 + r * 3], [8, 26], [12, 40]],
  corner: (r) => [[0, 9 + r * 3], [-7, 20 + r * 4], [-7, 40]],
  curl: (r) => [[0, 9 + r * 4], [1, 7 + r * 4]],
  drag: (r) => [[0, 2 + r], [18, 4 + r * 2]],
};
const NAMES = Object.keys(ROUTES);

// How hard it is after n yards of driving. Safe to tune.
export function difficulty(n) {
  const k = Math.min(1, n / 280);
  return { pocket: 3.7 - k * 1.1, lag: 0.42 - k * 0.2, speed: 7.0 + k * 0.7, zone: 0.25 + k * 0.25 };
}

function runRoute(m, dt) {
  const to = m.path[m.at];
  if (!to) { m.vx *= 1 - Math.min(1, dt * 6); m.vy *= 1 - Math.min(1, dt * 6); }
  else {
    const dx = to[0] - m.x, dy = to[1] - m.y, l = Math.hypot(dx, dy);
    if (l < 0.7) m.at++;
    const k = 1 - Math.exp(-dt * 6);
    m.vx += ((dx / (l || 1)) * RUN - m.vx) * k; m.vy += ((dy / (l || 1)) * RUN - m.vy) * k;
  }
  m.x = clamp(m.x + m.vx * dt, -HALF, HALF); m.y += m.vy * dt;
}

// Where a receiver will be when a ball thrown now gets there
export function spot(m) {
  const ghost = { ...m };
  let t = 0;
  while (t < 3) {
    if (t >= gap(ghost, QB) / BALL + 0.18) break;
    runRoute(ghost, 1 / 30); t += 1 / 30;
  }
  return { x: ghost.x, y: ghost.y, time: t };
}

// What the model looks at for one receiver, using only what's known when the ball leaves
export function features(play, m) {
  const to = spot(m), far = gap(to, QB);
  let room = 20, now = 20, lane = 6;
  for (const f of play.foes) {
    room = Math.min(room, gap(f, to) - f.speed * Math.max(0, to.time - REACT)); // space left if he breaks on the ball
    now = Math.min(now, gap(f, m));
    const along = ((f.x - QB.x) * (to.x - QB.x) + (f.y - QB.y) * (to.y - QB.y)) / (far * far);
    if (along > 0.1 && along < 0.85 && far < 20) lane = Math.min(lane, Math.abs((f.x - QB.x) * (to.y - QB.y) - (f.y - QB.y) * (to.x - QB.x)) / far);
  }
  // Space matters most once there is some, then stops helping, so its effect may bend at three points
  const bend = (v, at) => Math.max(0, v - at);
  return [1, clamp(room, -4, 6), bend(clamp(room, -4, 6), -0.5), bend(clamp(room, -4, 6), 1), bend(clamp(room, -4, 6), 2.5), Math.min(now, 8), Math.min(lane, 1.2), Math.min(lane, 4), far / 10, (far / 10) ** 2, clamp(play.t / play.level.pocket, 0, 1)];
}
export const chance = (weights, x) => 1 / (1 + Math.exp(-x.reduce((s, v, i) => s + v * weights[i], 0)));

export function createDrive(seed = 1, { weights = null } = {}) {
  const rnd = random(seed), bell = () => rnd() + rnd() + rnd() - 1.5;
  const g = { phase: 'set', t: 0, los: 25, down: 1, togo: 10, total: 0, throws: 0, caught: 0, expected: 0, bestPick: 0, men: [], foes: [], ball: null, chances: null, result: null, events: [] };
  const tell = (type, data = {}) => g.events.push({ type, ...data });

  function line() {
    const d = g.level = difficulty(g.total), room = 100 - g.los; // yards to the end zone, plus ten inside it
    g.phase = 'set'; g.t = 0; g.ball = g.chances = g.result = null; g.pick = -1;
    g.zone = rnd() < d.zone;
    const used = [];
    g.men = STARTS.map((x) => {
      let name; do name = NAMES[Math.floor(rnd() * NAMES.length)]; while (used.filter((n) => n === name).length > 0);
      used.push(name);
      const inward = -Math.sign(x), path = ROUTES[name](rnd()).map(([dx, y]) => [clamp(x + dx * inward, -HALF + 0.6, HALF - 0.6), Math.min(y, room + 8.5)]);
      return { x, y: -0.5, vx: 0, vy: 0, at: 0, path, route: name, step: rnd() };
    });
    g.foes = STARTS.map((x, i) => {
      const cushion = Math.min(room + 6, 2.5 + rnd() * 5);
      return { x: x + bell() * 0.8, y: cushion, vx: 0, vy: 0, mark: i, home: { x: STARTS[i] * 0.85, y: Math.min(room + 6, i % 3 ? 7 : 11) }, lag: d.lag * (0.7 + rnd() * 0.7), speed: d.speed * (0.94 + rnd() * 0.1), trail: [], step: rnd() };
    });
    g.foes.push({ x: bell() * 3, y: Math.min(room + 8, 15), vx: 0, vy: 0, deep: true, lag: d.lag, speed: d.speed, trail: [], step: rnd() });
  }

  function chase(f, tx, ty, dt, speed = f.speed) {
    const dx = tx - f.x, dy = ty - f.y, l = Math.hypot(dx, dy) || 1, pace = Math.min(speed, l * 5), k = 1 - Math.exp(-dt * 5.5);
    f.vx += ((dx / l) * pace - f.vx) * k; f.vy += ((dy / l) * pace - f.vy) * k;
    f.x = clamp(f.x + f.vx * dt, -HALF - 1, HALF + 1); f.y += f.vy * dt;
  }
  function defend(dt) {
    for (const f of g.foes) {
      if (g.phase === 'air' && g.t - g.ball.at > REACT) { chase(f, g.ball.to.x, g.ball.to.y, dt); continue; } // break on the ball
      if (f.deep) { // help over the top of whoever is deepest
        const m = g.men.reduce((a, b) => (b.y > a.y ? b : a));
        chase(f, m.x * 0.55, Math.max(12, m.y + 4), dt, f.speed * 0.95);
      } else if (g.zone) {
        const m = g.men.reduce((a, b) => (gap(b, f.home) < gap(a, f.home) ? b : a)), near = gap(m, f.home) < 6.5;
        chase(f, near ? m.x * 0.75 + f.home.x * 0.25 : f.home.x, near ? m.y * 0.75 + f.home.y * 0.25 + 0.6 : f.home.y, dt);
      } else { // man to man, a beat behind
        const m = g.men[f.mark];
        f.trail.push({ t: g.t, x: m.x, y: m.y, vx: m.vx, vy: m.vy });
        while (f.trail.length > 2 && f.trail[1].t <= g.t - f.lag) f.trail.shift();
        const o = f.trail[0];
        chase(f, o.x + o.vx * f.lag * 0.6, Math.max(o.y + o.vy * f.lag * 0.6 + 0.7, 1), dt);
      }
    }
  }

  g.throwTo = (i) => {
    if (g.phase !== 'live' || !g.men[i]) return false;
    const m = g.men[i], to = spot(m), far = gap(to, QB), off = (0.25 + far * 0.022) * (1 + 0.5 * clamp(g.t / g.level.pocket - 0.6, 0, 0.4));
    g.sample = features(g, m);
    if (weights) {
      g.chances = g.men.map((r) => chance(weights, features(g, r)));
      g.throws++; g.expected += g.chances[i];
      if (g.chances[i] >= Math.max(...g.chances) - 0.03) g.bestPick++;
    }
    to.x += bell() * off; to.y += bell() * off;
    g.ball = { at: g.t, to, far, x: QB.x, y: QB.y, h: 2, lob: far < 12 ? 0.5 : (far - 8) * 0.16 };
    g.pick = i; g.phase = 'air';
    tell('throw');
    return true;
  };

  function finish(result, yards = 0) {
    const m = g.men[g.pick];
    g.result = { type: result, yards, target: g.pick };
    g.phase = 'after'; g.t = 0;
    if (result === 'catch') {
      g.caught++;
      g.los += yards; g.total = Math.max(0, g.total + yards); g.togo -= yards;
      if (g.los >= 100) { g.result.touchdown = true; tell('touchdown', { x: m.x }); }
      else if (g.togo <= 0) tell('first', { yards }); else { g.down++; tell('catch', { yards }); }
    } else {
      if (result === 'sack') { g.los = Math.max(1, g.los - 6); g.togo += 6; }
      g.down++;
      tell(result);
    }
    g.result.last = result === 'picked' || (g.down > 4 && !(result === 'catch' && (g.togo <= 0 || g.result.touchdown)));
  }

  g.step = (dt) => {
    g.events = [];
    g.t += dt;
    if (g.phase === 'set') { if (g.t >= SET) { g.phase = 'live'; g.t = 0; tell('snap'); } return g.events; }
    if (g.phase === 'live' || g.phase === 'air') {
      g.men.forEach((m, i) => { if (!(g.phase === 'air' && i === g.pick && g.ball.done)) runRoute(m, dt); m.step += dt * (0.4 + Math.hypot(m.vx, m.vy) * 0.2); });
      defend(dt);
      for (const f of g.foes) f.step += dt * (0.3 + Math.hypot(f.vx, f.vy) * 0.2);
    }
    if (g.phase === 'live' && g.t >= g.level.pocket) { finish('sack'); return g.events; }
    if (g.phase === 'air') {
      const b = g.ball, u = Math.min(1, (g.t - b.at) / Math.max(0.2, b.to.time));
      b.x = QB.x + (b.to.x - QB.x) * u; b.y = QB.y + (b.to.y - QB.y) * u;
      b.h = 2 - u * 0.4 + Math.sin(u * Math.PI) * b.lob;
      // A low ball can be cut off on the way
      if (u > 0.15 && u < 0.88 && b.h < 2.7) for (const f of g.foes) if (!f.tried && gap(f, b) < 0.9) {
        f.tried = true;
        if (rnd() < 0.55) { finish(rnd() < 0.18 ? 'picked' : 'broken'); return g.events; }
      }
      if (u >= 1) {
        const m = g.men[g.pick], near = Math.min(...g.foes.map((f) => gap(f, b))), miss = gap(m, b);
        const catches = clamp(0.2 + near * 0.33, 0.12, 0.96) * clamp(1.35 - miss * 0.45, 0.1, 1);
        if (rnd() < catches) { g.phase = 'run'; g.t = 0; tell('caught'); }
        else finish(near < 1 && rnd() < 0.16 ? 'picked' : near < 1.6 ? 'broken' : 'missed');
      }
      return g.events;
    }
    if (g.phase === 'run') { // catch and go until someone gets there
      const m = g.men[g.pick], room = 100 - g.los;
      m.vx *= 1 - dt * 3; m.vy += (RUN - m.vy) * dt * 3.5;
      m.x += m.vx * dt; m.y += m.vy * dt; m.step += dt * 1.6;
      for (const f of g.foes) { chase(f, m.x + m.vx * 0.2, m.y + m.vy * 0.25, dt, f.speed * 1.05); f.step += dt * 1.5; }
      if (m.y >= room) finish('catch', 100 - g.los);
      else if ((g.t > 0.15 && g.foes.some((f) => gap(f, m) < 1.15)) || g.t > 6) finish('catch', Math.round(m.y));
      return g.events;
    }
    if (g.phase === 'after' && g.t > (g.result.type === 'sack' ? 1.4 : 2.3)) {
      if (g.result.last) { g.phase = 'over'; tell('over', { yards: g.total }); return g.events; }
      if (g.result.touchdown) { g.los = 25; g.down = 1; g.togo = 10; } else if (g.togo <= 0) { g.down = 1; g.togo = Math.min(10, 100 - g.los); }
      line();
    }
    return g.events;
  };
  line();
  return g;
}
