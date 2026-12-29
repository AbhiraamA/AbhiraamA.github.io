// Batting. Swing as the ball reaches you: better timing, more runs. One wicket.
// One unit is one yard. You bat at z = 0, the bowler comes from -z.
import * as THREE from 'three';
import { Kit, glow } from './kit.js';
import { createFigure } from './figure.js';
import { crowd, sign } from './signs.js';

export const CRICKET = new THREE.Vector3(-170, 0, 400);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const RUNUP = 1.15, ROPE = 46;

// The next ball, after n balls faced. Safe to tune.
export function delivery(n) {
  const kinds = n < 3 ? ['straight'] : n < 8 ? ['straight', 'swing', 'slower'] : ['straight', 'swing', 'slower', 'spin', 'yorker'];
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  const pace = Math.max(0.62, 1.32 - n * 0.022) * (1 + Math.random() * 0.1);
  return {
    kind,
    time: pace * ({ slower: 1.35, spin: 1.45 }[kind] ?? 1),              // seconds from hand to bat
    bounce: kind === 'yorker' ? 0.95 : 0.7 + Math.random() * 0.1,         // where it pitches, 1 is at your feet
    bend: kind === 'swing' ? (Math.random() < 0.5 ? -1 : 1) * 1.1 : 0,    // curve through the air
    turn: kind === 'spin' ? (Math.random() < 0.5 ? -1 : 1) * 0.75 : 0,    // change of line off the pitch
    straight: n > 1 && Math.random() < 0.68,                              // would it hit the stumps? Not for the first two
  };
}
// Runs for a swing that is off by e seconds
export function runs(e) {
  const off = Math.abs(e);
  return off < 0.042 ? 6 : off < 0.082 ? 4 : off < 0.12 ? 2 : off < 0.165 ? 1 : 0;
}

function oval() {
  const group = new THREE.Group(), k = new Kit(), lit = new Kit();
  const cz = -10;
  for (let i = 6; i > 0; i--) k.add(new THREE.CircleGeometry(i * 9, 40), i % 2 ? '#4a9f50' : '#55ac58', [0, -0.03 + (6 - i) * 0.004, cz], [-Math.PI / 2, 0, 0]);
  k.add(new THREE.PlaneGeometry(3.3, 25), '#d9bd86', [0, 0.005, -9.5], [-Math.PI / 2, 0, 0]);
  const line = (w, d, x, z) => k.add(new THREE.PlaneGeometry(w, d), '#ffffff', [x, 0.015, z], [-Math.PI / 2, 0, 0]);
  for (const z of [-0.9, -18.1]) line(3.4, 0.09, 0, z);
  for (const s of [-1, 1]) { line(0.08, 2.2, s * 1.3, 0.2); line(0.08, 2.2, s * 1.3, -19.2); }
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    k.box(6.2, 0.22, 0.3, '#ffffff', [Math.sin(a) * ROPE, 0, cz + Math.cos(a) * ROPE], [0, a, 0]);
  }
  for (const x of [-0.16, 0, 0.16]) k.box(0.06, 0.85, 0.06, '#f0d9a6', [x, 0, -19.4]);
  k.box(9, 5.4, 0.3, '#ffffff', [0, 0.2, cz - ROPE - 2]); // sight screen
  for (const [x, z] of [[-34, -52], [34, -52], [-50, -20], [50, -20]]) {
    k.box(0.8, 20, 0.8, '#5d6880', [x, 0, z]).box(7, 4.4, 0.5, '#39435c', [x, 19, z]);
    for (let i = 0; i < 15; i++) lit.box(0.95, 0.95, 0.2, '#fffbe6', [x - 2.6 + (i % 5) * 1.3, 19.5 + Math.floor(i / 5) * 1.35, z + 0.3]);
  }
  group.add(k.mesh(), lit.mesh(glow));
  const stands = [];
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.42, r = ROPE + 12;
    const c = crowd(25, 15, ['#f3b23c', '#ffffff', '#3f77c4', '#d8412f', '#3c9562', '#ffffff'], 20 + i);
    c.rotation.order = 'YXZ';
    c.rotation.set(-0.7, -a, 0);
    c.position.set(Math.sin(a) * r, 7, cz - Math.cos(a) * r);
    group.add(c);
    stands.push(c);
    if (!i) continue;
    const b = sign(i % 2 ? 'HOWZAT' : 'RALEIGH CC', 13, 1.5, { back: i % 2 ? '#1f3f7d' : '#12613f' });
    b.rotation.y = -a;
    b.position.set(Math.sin(a) * (ROPE + 3), 0.9, cz - Math.cos(a) * (ROPE + 3));
    group.add(b);
  }
  return { group, stands };
}

export function createCricket(events) {
  const group = new THREE.Group();
  group.position.copy(CRICKET);
  const { group: land, stands } = oval();
  group.add(land);

  const whites = { shirt: '#fbfaf3', shorts: '#fbfaf3', socks: '#fbfaf3', boots: '#ffffff' };
  const batter = createFigure({ ...whites, helmet: '#1f3f7d', stripe: '#1f3f7d', gloves: '#ffffff', skin: '#8a5a3a' });
  batter.group.scale.setScalar(0.34);
  for (const leg of batter.legs) leg.add(new Kit().box(0.72, 1.6, 0.35, '#ffffff', [0, -2.5, -0.35]).mesh());
  const bat = new THREE.Group();
  bat.add(new Kit().box(0.16, 1.0, 0.16, '#2b3050', [0, -1, 0]).box(0.52, 2.4, 0.2, '#ecc98c', [0, -3.3, 0]).box(0.54, 0.5, 0.22, '#d8412f', [0, -1.7, 0]).mesh());
  bat.position.set(0.45, 3.5, -0.75);
  batter.body.add(bat);
  group.add(batter.group);

  const stumps = [-0.16, 0, 0.16].map((x) => {
    const s = new Kit().box(0.07, 0.9, 0.07, '#f0d9a6').mesh();
    s.position.set(x, 0, 0.9);
    group.add(s);
    return s;
  });
  const bails = new Kit().box(0.4, 0.04, 0.05, '#f0d9a6').mesh();
  group.add(bails);

  const bowler = createFigure({ ...whites, cap: '#12613f' });
  bowler.group.scale.setScalar(0.36);
  group.add(bowler.group);
  for (const [x, z] of [[-11, -10], [12, -12], [-17, -28], [16, -30], [-26, -14], [27, -20], [5, -34]]) {
    const f = createFigure({ ...whites, cap: '#12613f', skin: ['#8a5a3a', '#c99a76', '#5e3d2a'][Math.abs(x) % 3] });
    f.group.scale.setScalar(0.36);
    f.group.position.set(x, 0, z);
    f.group.rotation.y = Math.PI + Math.atan2(x, -z) * -1;
    f.stand();
    f.legs[0].rotation.z = -0.25; f.legs[1].rotation.z = 0.25; f.body.rotation.x = -0.35;
    group.add(f.group);
  }

  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), new THREE.MeshLambertMaterial({ color: '#d1202c', emissive: '#5a0a10' }));
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.16, 10), new THREE.MeshBasicMaterial({ color: '#7d6a45' }));
  shadow.rotation.x = -Math.PI / 2;
  group.add(ball, shadow);

  let state = 'idle', phase = 'run', t = 0, clock = 0, faced = 0, total = 0, swing = 9, swungAt = null, cheer = 0, out = false, result = 0, side = 1;
  let b = delivery(0), line = 0, recent = [];
  const hand = new THREE.Vector3(0.35, 2.15, -18), hit = new THREE.Vector3();

  function next() {
    b = delivery(state === 'play' ? faced : 0);
    line = b.straight ? (Math.random() - 0.5) * 0.22 : (Math.random() < 0.65 ? 1 : -1) * (0.42 + Math.random() * 0.25);
    phase = 'run'; clock = 0; swungAt = null; result = 0;
  }
  // Path of the ball, u: 0 at the hand, 1 at the bat, a little past 1 at the stumps
  function path(u, at) {
    const p = b.bounce, turn = u > p ? ((u - p) / (1 - p)) * b.turn : 0;
    at.x = hand.x + (line - b.turn - hand.x) * u + b.bend * Math.sin(Math.min(1, u) * Math.PI) * 0.6 + turn;
    at.z = hand.z * (1 - u);
    at.y = u < p ? hand.y * (1 - (u / p) ** 2) + 0.12 : 0.12 + Math.sin(Math.min(1, (u - p) / 0.62) * Math.PI * 0.72) * 0.85 * (p > 0.9 ? 0.35 : 1);
    return at;
  }

  return {
    group,
    get state() { return state; },
    get score() { return total; },
    get status() { return { text: recent.length ? `Last balls: ${recent.join(' ')}` : 'One wicket. Make it count.', bar: null }; },
    // Seconds until the ball reaches the bat, for testing
    get due() { return phase === 'ball' ? b.time - clock : null; },
    start() { state = 'play'; faced = total = 0; recent = []; out = false; cheer = 0; next(); },
    stop() { state = 'idle'; out = false; recent = []; next(); },
    update(dt, input) {
      t += dt; clock += dt; swing += dt;
      cheer = Math.max(0, cheer - dt);
      const hop = cheer > 0 ? Math.floor(Math.abs(Math.sin(t * 14)) * 2) / 32 : 0;
      for (const s of stands) s.material.map.offset.y = hop;

      const demo = state === 'idle' && phase === 'ball' && clock >= b.time - 0.02 && swungAt === null;
      if ((state === 'play' && input.action && phase === 'ball' && swungAt === null) || demo) {
        swungAt = clock; swing = 0;
        const e = clock - b.time;
        result = demo ? 4 : runs(e);
        side = e < 0 ? -1 : 1; // early drags it to the leg side, late slices it to the off side
      }

      if (phase === 'run') {
        ball.visible = clock > RUNUP * 0.2;
        const u = clamp(clock / RUNUP, 0, 1);
        bowler.group.position.set(1.0, 0, -28 + u * 9.4);
        bowler.group.rotation.y = Math.PI;
        bowler.run(clock * 2.3, 0.25);
        if (u > 0.72) bowler.arms[0].rotation.x = 0.6 + ((u - 0.72) / 0.28) * 2.6;
        ball.position.set(1.0 - 0.3, u > 0.72 ? 1.2 + ((u - 0.72) / 0.28) * 0.95 : 1.1, bowler.group.position.z + 0.2);
        if (u >= 1) { phase = 'ball'; clock = 0; }
      } else {
        const f = clamp(1 - clock * 1.6, 0, 1);
        bowler.stand(t);
        bowler.arms[0].rotation.x = f * 0.9; bowler.body.rotation.x = -f * 0.6;
      }

      if (phase === 'ball') {
        path(clock / b.time, ball.position);
        const contact = swungAt !== null && result && clock >= Math.max(b.time - 0.03, swungAt);
        const past = b.time * (1 + 0.9 / 18);
        if (contact) {
          hit.copy(ball.position); phase = 'hit'; clock = 0;
          if (state === 'play') { total += result; faced++; recent = [...recent, result].slice(-6); events.note('cricket', { 6: 'Six', 4: 'Four', 2: 'Two', 1: 'One' }[result]); }
          if (result >= 4) cheer = 1.5;
        } else if (clock > past) {
          const bowled = b.straight && state === 'play';
          phase = 'past'; clock = 0; hit.copy(ball.position);
          if (state === 'play') {
            faced++;
            if (bowled) { out = true; state = 'over'; events.note('cricket', 'Bowled'); setTimeout(() => state === 'over' && events.over('cricket', total), 1100); }
            else { recent = [...recent, '.'].slice(-6); events.note('cricket', swungAt === null ? 'Left it' : swungAt < b.time ? 'Too early' : 'Too late'); }
          }
        }
      } else if (phase === 'hit') {
        const power = { 6: 34, 4: 30, 2: 17, 1: 10 }[result], rise = { 6: 15.5, 4: 3.2, 2: 3, 1: 1.6 }[result];
        const angle = side * (0.25 + (6 - result) * 0.13), go = Math.min(clock, 1.7);
        ball.position.set(hit.x + Math.sin(angle) * power * go, Math.max(0.12, hit.y + rise * go - 6.6 * go * go), hit.z - Math.cos(angle) * power * go);
        if (clock > 1.7) next();
      } else if (phase === 'past') {
        ball.position.set(hit.x * (1 + clock * 0.4), Math.max(0.12, hit.y - clock * 1.2), hit.z + clock * (out ? 5 : 14));
        ball.visible = clock < 0.5;
        if (clock > 0.8 && !out) next();
      }
      shadow.visible = ball.visible && phase !== 'run';
      shadow.position.set(ball.position.x, 0.02, ball.position.z);

      stumps.forEach((s, i) => { const f = out ? clamp(clock * 3, 0, 1) : 0; s.rotation.set(f * (0.8 + i * 0.25), 0, f * (i - 1) * 0.6); s.position.z = 0.9 + f * 0.25; });
      bails.position.set(out ? 0.3 * clock : 0, out ? Math.max(0.05, 0.92 + clock * 1.6 - clock * clock * 4) : 0.92, 0.9 + (out ? clock * 1.2 : 0));

      // Stance and swing
      batter.stand(t);
      batter.group.position.set(-0.62, 0, -0.1);
      batter.group.rotation.y = -0.55;
      batter.body.rotation.x = -0.16;
      const s = swing < 0.3 ? swing / 0.3 : swing < 0.75 ? 1 : 0;
      const ready = phase === 'ball' && swungAt === null ? clamp(clock / b.time * 1.6, 0, 1) : 0;
      bat.rotation.set(-0.35 - ready * 0.9 * (1 - s) + s * 2.6, 0, -0.35 * (1 - s) + s * 0.5);
      for (const arm of batter.arms) arm.rotation.x = 0.55 + s * 1.7 - ready * 0.3;
      batter.arms[0].rotation.z = 0.35; batter.arms[1].rotation.z = -0.2;
    },
  };
}
