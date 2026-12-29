// The quarterback game in 3D. The rules are in passing.js; this file draws them.
// One unit is one yard. The line of scrimmage stays at z = 0 and the field slides under it.
import * as THREE from 'three';
import { Kit, glow, random } from './kit.js';
import { createFigure } from './figure.js';
import { crowd, sign } from './signs.js';
import { HALF, QB, SET, createDrive, features, chance } from './passing.js';
import { WEIGHTS } from './passing-model.js';

export const FOOTBALL = new THREE.Vector3(170, 0, 0);
const BLUE = '#0085ca', BLACK = '#14181f', SILVER = '#bfc6cc';
const LOOP = 110;       // 100 yards of field and a 10-yard end zone
const EDGE = 16.5;      // sideline
const TALL = 0.46;      // yards per figure foot: a bit larger than life
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ordinal = ['1st', '2nd', '3rd', '4th', '4th'];

function field() {
  const group = new THREE.Group(), k = new Kit(), lit = new Kit();
  const flat = (w, d, color, x, y, z) => k.add(new THREE.PlaneGeometry(w, d), color, [x, y, z], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 10; i++) flat(EDGE * 2 + 6, 10, i % 2 ? '#3f9650' : '#358a48', 0, 0, -5 - i * 10);
  flat(EDGE * 2 + 6, 10, BLUE, 0, 0, -105);
  for (let y = 0; y <= 100; y += 5) flat(EDGE * 2, y % 100 ? 0.22 : 0.5, '#ffffff', 0, 0.02, -y);
  for (let y = 1; y < 100; y++) for (const x of [-4, 4]) if (y % 5) flat(0.7, 0.14, '#e8f2ea', x, 0.02, -y);
  for (const s of [-1, 1]) {
    flat(0.5, LOOP, '#ffffff', s * EDGE, 0.03, -LOOP / 2);
    k.box(0.5, 1.5, LOOP, BLACK, [s * (EDGE + 3.4), 0, -LOOP / 2]);
    k.box(0.6, 0.16, LOOP, BLUE, [s * (EDGE + 3.4), 1.5, -LOOP / 2]);
    for (const z of [-28, -83]) {
      k.box(0.7, 17, 0.7, '#5d6880', [s * (EDGE + 15), 0, z]).box(6.4, 3, 0.5, '#39435c', [s * (EDGE + 14), 16, z]);
      for (let i = 0; i < 10; i++) lit.box(0.9, 0.9, 0.2, '#fffbe6', [s * (EDGE + 14) - 2.4 + (i % 5) * 1.2, 16.4 + (i > 4 ? 1.3 : 0), z + 0.3]);
    }
  }
  // Goalposts you run under
  for (const x of [-5, 5]) k.box(0.3, 9, 0.3, '#f3cf45', [x, 0, -110]);
  k.box(10.3, 0.3, 0.3, '#f3cf45', [0, 3.6, -110]);
  group.add(k.mesh(), lit.mesh(glow));

  const lay = (mesh, x, z) => { mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, 0.035, z); group.add(mesh); };
  lay(sign('PANTHERS', 28, 7.6, { clear: true, lit: false }), 0, -105);
  lay(sign('CAROLINA', 17, 5, { clear: true, ink: '#8fd3f7', lit: false }), 0, -52.6);
  for (let y = 10; y < 100; y += 10) for (const x of [-11.5, 11.5]) {
    lay(sign(String(y > 50 ? 100 - y : y), 3.8, 2.6, { clear: true, lit: false }), x, -y + 1.6);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const banner = sign('KEEP POUNDING', 13, 1.25, { back: i % 2 ? BLACK : BLUE });
      banner.rotation.y = -s * Math.PI / 2;
      banner.position.set(s * (EDGE + 3.1), 0.78, -14 - i * 27);
      group.add(banner);
    }
    const fans = crowd(LOOP, 15, [BLUE, BLUE, BLUE, BLACK, '#4db4ea', SILVER], 8 + s);
    fans.rotation.order = 'YXZ';
    fans.rotation.set(-0.95, -s * Math.PI / 2, 0);
    fans.position.set(s * (EDGE + 9.9), 5.9, -LOOP / 2);
    group.add(fans);
  }
  return group;
}

const glowless = new THREE.MeshBasicMaterial({ vertexColors: true });
const rivals = [
  { shirt: '#f4f4f0', shorts: '#c8323a', socks: '#c8323a', helmet: '#c8323a', stripe: '#ffffff' },
  { shirt: '#e9a13b', shorts: '#f4f4f0', socks: '#7a2f86', helmet: '#7a2f86', stripe: '#e9a13b' },
  { shirt: '#f4f4f0', shorts: '#2c6e4f', socks: '#2c6e4f', helmet: '#e8d36a', stripe: '#2c6e4f' },
];

export function createFootball(events) {
  const group = new THREE.Group();
  group.position.copy(FOOTBALL);
  const ground = field(), behind = ground.clone();
  const stand = crowd(EDGE * 2 + 36, 15, [BLUE, BLUE, BLUE, BLACK, '#4db4ea', SILVER], 21); // behind the end zone
  stand.rotation.x = -0.6; stand.position.set(0, 6, -124);
  ground.add(stand);
  group.add(ground, behind);

  const add = (look) => { const f = createFigure({ pads: 0.5, ...look }); f.group.scale.setScalar(TALL); f.step = Math.random(); group.add(f.group); return f; };
  const home = { shirt: BLACK, sleeves: BLUE, shorts: SILVER, socks: BLUE, helmet: SILVER, stripe: BLACK, gloves: '#ffffff' };
  const qb = add(home), men = [0, 1, 2, 3].map(() => add(home)), line = [-2, -1, 0, 1, 2].map(() => add(home));
  const number = sign('0', 1.1, 1.2, { clear: true, lit: false });
  number.position.set(0, 4.05, 0.59);
  qb.body.add(number);
  const teams = rivals.map((look) => ({ backs: Array.from({ length: 5 }, () => add(look)), rush: Array.from({ length: 4 }, () => add(look)) }));

  const ball = new Kit().add(new THREE.IcosahedronGeometry(0.26, 1), '#8a4b2a', [0, 0, 0], [0, 0, 0], [0.75, 0.75, 1.35]).box(0.07, 0.07, 0.36, '#ffffff', [0, 0.16, 0]).mesh();
  const flat = (w, d, color) => { const m = new Kit().add(new THREE.PlaneGeometry(w, d), color, [0, 0, 0], [-Math.PI / 2, 0, 0]).mesh(glowless); m.position.y = 0.05; group.add(m); return m; };
  const scrimmage = flat(EDGE * 2, 0.24, '#3aa7ff'), marker = flat(EDGE * 2, 0.3, '#ffd23f');
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 20), new THREE.MeshBasicMaterial({ color: '#ffd23f' }));
  ring.rotation.x = -Math.PI / 2;
  group.add(ball, ring);

  // Over each receiver: his key while you decide, how open he was once you've thrown
  const labels = men.map((_, i) => {
    const s = sign(String(i + 1), 2, 1.4, { back: '#0a1028', size: 20 });
    s.shown = String(i + 1);
    group.add(s);
    return s;
  });
  const write = (s, text, ink) => { if (s.shown !== text + ink) { s.shown = text + ink; s.write(text); s.material.color.set(ink); } };

  let drive = null, state = 'idle', shake = 0, clock = 0, plan = 0, lastCaught = 0;
  const rnd = random((Date.now() % 1e6) | 0);
  const deal = () => { drive = createDrive((rnd() * 1e9) | 0, { weights: WEIGHTS }); plan = 1.2 + rnd() * 1.4; };
  deal();

  function hear(list) {
    const say = (text) => events.note('football', text);
    for (const e of list) {
      if (e.type === 'snap') plan = 1.2 + rnd() * 1.4;
      if (e.type === 'caught') lastCaught = clock;
      if (e.type === 'first') say(`First down, +${e.yards}`);
      if (e.type === 'catch') say(e.yards > 0 ? `+${e.yards}` : e.yards ? String(e.yards) : 'No gain');
      if (e.type === 'touchdown') { say('Touchdown'); shake = 0.3; }
      if (e.type === 'broken') say('Broken up');
      if (e.type === 'missed') say('Incomplete');
      if (e.type === 'picked') { say('Picked off'); shake = 0.4; }
      if (e.type === 'sack') { say('Sacked'); shake = 0.5; }
      if (e.type === 'over') { if (state === 'play') { state = 'over'; events.over('football', e.yards, stats()); } else deal(); }
    }
  }
  const stats = () => ({ throws: drive.throws, caught: drive.caught, expected: drive.expected, bestPick: drive.bestPick });

  const pose = (f, p, dt, low = 0) => {
    f.group.position.set(p.x, 0, -p.y);
    const fast = Math.hypot(p.vx, p.vy);
    if (fast > 0.8) { f.run(p.step, 0.22); f.group.rotation.set(0, Math.atan2(-p.vx, p.vy), 0); }
    else { f.stand(clock + p.x); f.body.rotation.x = -low; }
  };

  return {
    group,
    still: false,
    get state() { return state; },
    get camera() { return (Math.random() - 0.5) * shake; },
    get score() { return drive.total; },
    get status() {
      const goal = drive.los + drive.togo >= 100;
      const left = drive.phase === 'live' ? 1 - drive.t / drive.level.pocket : drive.phase === 'set' ? 1 : 0;
      const text = drive.result?.touchdown ? 'Touchdown' : drive.result?.last ? 'Drive over' : drive.togo <= 0 ? 'First down' : `${ordinal[drive.down - 1]} & ${goal ? 'Goal' : drive.togo}`;
      return { text, bar: clamp(left, 0, 1) };
    },
    start() { deal(); state = 'play'; shake = 0; },
    stop() { deal(); state = 'idle'; shake = 0; },
    // Throw to a receiver by number, or to whoever is closest to a line from the camera
    throwTo(i) { return state === 'play' && drive.throwTo(i); },
    throwAt(ray) {
      let best = -1, near = 3;
      men.forEach((f, i) => {
        const at = f.group.getWorldPosition(new THREE.Vector3());
        for (const h of [1, 3, 5.5]) { const d = ray.distanceToPoint(at.clone().setY(h)); if (d < near) { near = d; best = i; } }
      });
      return best >= 0 && this.throwTo(best);
    },
    update(dt, camera) {
      if (state === 'idle' && this.still) dt = 0;
      clock += dt;
      if (state !== 'over') hear(drive.step(dt));
      // Nobody playing: the quarterback runs his own drive
      if (state === 'idle' && drive.phase === 'live' && drive.t > Math.min(plan, drive.level.pocket - 0.2)) {
        const odds = drive.men.map((m) => chance(WEIGHTS, features(drive, m)));
        drive.throwTo(odds.indexOf(Math.max(...odds)));
      }
      shake *= Math.exp(-dt * 6);

      const small = camera?.aspect < 0.8, tall = TALL * (small ? 1.4 : 1); // phones: bigger players, easier to tap
      if (qb.group.scale.x !== tall) for (const f of [qb, ...men, ...line, ...teams.flatMap((t) => [...t.backs, ...t.rush])]) f.group.scale.setScalar(tall);

      const g = drive, after = g.phase === 'after' || g.phase === 'over' || state === 'over', live = g.phase !== 'set';
      ground.position.z = g.result?.type === 'catch' ? g.los - g.result.yards : g.result?.type === 'sack' ? g.los + 6 : g.los;
      const from = ground.position.z;
      behind.position.z = from + LOOP;
      scrimmage.visible = marker.visible = from + 0 < 100;
      const goTo = g.result ? this.stick ?? 10 : (this.stick = g.togo);
      marker.position.z = -goTo; marker.visible = from + goTo < 100;

      g.men.forEach((m, i) => pose(men[i], after ? { ...m, vx: i === g.pick && g.result?.type === 'catch' ? m.vx : 0, vy: 0 } : m, dt, live ? 0 : 0.4));
      if (!live) men.forEach((f) => f.group.rotation.set(0, 0, 0));
      const side = Math.floor(g.total / 60) % teams.length;
      teams.forEach((t, n) => [...t.backs, ...t.rush].forEach((f) => { f.group.visible = n === side; }));
      g.foes.forEach((f, i) => {
        const b = teams[side].backs[i];
        pose(b, after ? { ...f, vx: 0, vy: 0 } : f, dt, live ? 0 : 0.3);
        if (!live || Math.hypot(f.vx, f.vy) < 0.8) b.group.rotation.set(0, Math.PI, 0);
      });

      // The pocket: linemen give ground as time runs out, then one rusher breaks through
      const u = g.phase === 'set' ? 0 : g.result?.type === 'sack' ? 1 : clamp((g.phase === 'live' ? g.t : g.ball?.at ?? 0) / g.level.pocket, 0, 0.96), give = u * u * 2.6;
      line.forEach((f, i) => { f.group.position.set((i - 2) * 1.5, 0, 0.9 + give * (0.7 + (i % 2) * 0.3)); f.group.rotation.y = 0; f.stand(clock * 3 + i); f.body.rotation.x = -(live ? 0.25 : 0.75); if (live) f.arms.forEach((a) => { a.rotation.x = 1.4; }); });
      teams[side].rush.forEach((f, i) => {
        const free = i === g.throws % 4 ? clamp((u - 0.6) / 0.4, 0, 1) : 0, x = (i - 1.5) * 1.9, z = -0.75 + give * (0.7 + (i % 2) * 0.3);
        f.group.position.set(x + (Math.sign(x) * 1.8 * Math.sin(free * Math.PI)) - x * free * 0.9, 0, z + (-QB.y - 0.7 - z) * free);
        f.group.rotation.y = Math.PI; if (live && !after) f.run(clock * 2 + i * 0.3, 0.3); else f.stand(clock); f.body.rotation.x = -(live ? 0.3 : 0.75);
      });

      const thrown = g.ball ? g.t - g.ball.at : 0, sacked = g.result?.type === 'sack';
      qb.group.position.set(QB.x, 0, -QB.y - (g.phase === 'set' ? 1.4 * Math.max(0, 1 - g.t / SET) : 0));
      qb.stand(clock); qb.group.rotation.set(sacked ? clamp(g.t * 5, 0, 1) * 1.45 : 0, 0, 0);
      qb.arms[1].rotation.x = g.phase === 'air' && thrown < 0.35 ? 2.8 - thrown * 7 : g.phase === 'live' ? 2.1 : 0.9;

      const hold = g.men[g.pick];
      if (g.phase === 'air') { ball.position.set(g.ball.x, g.ball.h, -g.ball.y); ball.rotation.set(0, Math.atan2(-(g.ball.to.x - QB.x), g.ball.to.y - QB.y), clock * 18); }
      else if (hold && (g.phase === 'run' || g.result?.type === 'catch')) { ball.position.set(hold.x + 0.55, 1.6, -hold.y); ball.rotation.set(0, 0, 0); }
      else if (g.ball && g.result) ball.position.set(g.ball.x, Math.max(0.2, 1.6 - g.t * 5), -g.ball.y);
      else ball.position.set(QB.x + 0.5, g.phase === 'live' ? 2.4 : 1.5, -QB.y + (g.phase === 'set' ? 1.2 * Math.max(0, 1 - g.t / SET) : 0));
      ball.visible = !sacked;
      ring.visible = g.phase === 'air';
      if (ring.visible) ring.position.set(g.ball.to.x, 0.07, -g.ball.to.y);

      labels.forEach((s, i) => {
        const m = g.men[i], odds = g.chances?.[i], show = after && odds != null;
        s.visible = state !== 'idle' || after;
        if (show) write(s, `${Math.round(odds * 100)}%`, odds > 0.66 ? '#7df0a0' : odds > 0.4 ? '#ffe27a' : '#ff9a8c');
        else write(s, String(i + 1), i === g.pick ? '#ffd23f' : '#ffffff');
        if (g.phase === 'air' || g.phase === 'run') s.visible = s.visible && i === g.pick;
        if (sacked) s.visible = false;
        const far = camera ? camera.position.distanceTo(men[i].group.getWorldPosition(new THREE.Vector3())) : 24, size = clamp(far / (small ? 32 : 24), 0.8, 2) * (after && i === g.pick ? 1.25 : 1);
        s.position.set(m.x, tall * 6.6 + size * 0.75, -m.y);
        s.scale.setScalar(size);
        if (camera) s.quaternion.copy(camera.quaternion);
      });
    },
  };
}
