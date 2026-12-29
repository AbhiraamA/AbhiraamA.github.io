// Floating objects for interests and projects, shown like found items.
import * as THREE from 'three';
import { Kit, glow, matte } from './kit.js';
import { sign } from './signs.js';

export const SKY = new THREE.Vector3(0, 24, 0); // where they float

// codemap: a call graph with requests moving down it
function map() {
  const group = new THREE.Group(), k = new Kit();
  const nodes = [
    [0, 1.7, 0, '#f0a04b'], [-1.1, 0.5, 0.5, '#c77dd6'], [1.1, 0.5, -0.4, '#e2718f'],
    [-1.8, -0.8, 0.1, '#4fb3b0'], [-0.5, -0.8, 0.9, '#79bf5a'], [0.7, -0.8, -0.9, '#79bf5a'], [1.8, -0.8, 0.1, '#e2718f'], [0.7, -1.9, 0.2, '#f0a04b'],
  ];
  const edges = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [5, 7], [6, 7]];
  for (const [a, b] of edges) k.bar(nodes[a], nodes[b], 0.05, '#3a3560');
  for (const [x, y, z, color] of nodes) k.box(0.74, 0.44, 0.44, color, [x, y - 0.22, z]);
  group.add(k.mesh());
  const pulses = edges.map(([a, b], i) => {
    const mesh = new Kit().add(new THREE.IcosahedronGeometry(0.13, 0), '#fff3c2').mesh(new THREE.MeshBasicMaterial({ vertexColors: true }));
    group.add(mesh);
    return { mesh, from: new THREE.Vector3(...nodes[a].slice(0, 3)), to: new THREE.Vector3(...nodes[b].slice(0, 3)), start: [0, 0, 1, 1, 1, 1, 2, 2][i] };
  });
  group.userData.tick = (t) => {
    const beat = (t * 1.5) % 3.6;
    for (const p of pulses) {
      const u = beat - p.start;
      p.mesh.visible = u >= 0 && u < 1;
      p.mesh.position.lerpVectors(p.from, p.to, u);
    }
  };
  return group;
}

// Ayus: a bill, a scanning bar and the one line that's wrong
function bill() {
  const group = new THREE.Group(), k = new Kit();
  k.box(2.4, 3.3, 0.08, '#fffdf6', [0, -1.65, 0]);
  k.box(1.1, 0.2, 0.12, '#3f5f9c', [-0.45, 1.15, 0]);
  for (let i = 0; i < 6; i++) {
    const y = 0.68 - i * 0.36, wrong = i === 3;
    k.box(1.1 - (i % 3) * 0.16, 0.1, 0.12, wrong ? '#d8412f' : '#8f9bb8', [-0.45 - (i % 3) * 0.08, y, 0]);
    k.box(0.4, 0.1, 0.12, wrong ? '#d8412f' : '#8f9bb8', [0.75, y, 0]);
  }
  k.box(1.9, 0.03, 0.12, '#8f9bb8', [0, -1.36, 0]);
  group.add(k.mesh());
  const scan = new Kit().box(2.8, 0.07, 0.34, '#ffb35c').mesh(new THREE.MeshBasicMaterial({ vertexColors: true }));
  const tick = new Kit()
    .add(new THREE.BoxGeometry(0.24, 0.62, 0.24), '#3c9562', [-0.24, 0.02, 0], [0, 0, 0.75])
    .add(new THREE.BoxGeometry(0.24, 1.15, 0.24), '#3c9562', [0.24, 0.2, 0], [0, 0, -0.6]).mesh();
  tick.position.set(1.15, -1.3, 0.35);
  group.add(scan, tick);
  group.userData.tick = (t) => {
    const u = (t * 0.45) % 2;
    scan.visible = u < 1;
    scan.position.y = 1.6 - u * 3.2;
    const s = Math.min(1, Math.max(0, (u - 1) * 5));
    tick.scale.setScalar(Math.max(0.001, s * (1 + 0.6 * Math.sin(s * Math.PI))));
  };
  return group;
}

// Pitch caller: a baseball with its real seam curve
function ball() {
  const group = new THREE.Group();
  group.add(new Kit().add(new THREE.IcosahedronGeometry(1.7, 3), '#fbf8ef').mesh(
    new THREE.MeshLambertMaterial({ vertexColors: true })));
  const seam = (t, r) => new THREE.Vector3(
    0.75 * Math.cos(t) + 0.25 * Math.cos(3 * t), 0.75 * Math.sin(t) - 0.25 * Math.sin(3 * t), 0.866 * Math.sin(2 * t),
  ).normalize().multiplyScalar(r);
  const k = new Kit(), n = 72;
  for (let i = 0; i < n; i++) {
    const a = seam((i / n) * Math.PI * 2, 1.71), b = seam(((i + 1) / n) * Math.PI * 2, 1.71);
    k.bar(a.toArray(), b.toArray(), 0.07, '#d8412f');
    const along = b.clone().sub(a).normalize(), side = along.clone().cross(a).normalize().multiplyScalar(0.17);
    if (i % 2) k.bar(a.clone().add(side).add(along.clone().multiplyScalar(0.1)).toArray(), a.clone().sub(side).add(along.multiplyScalar(0.1)).toArray(), 0.05, '#d8412f');
  }
  group.add(k.mesh());
  group.userData.spin = 1.6;
  group.userData.tick = (t) => { group.rotation.x = t * 1.1; };
  return group;
}

// AI Study Buddy: an open book and a question
function book() {
  const group = new THREE.Group(), k = new Kit();
  for (const s of [-1, 1]) {
    k.add(new THREE.BoxGeometry(1.75, 0.1, 2.3), '#3f5f9c', [s * 0.84, -1.35, 0], [0, 0, s * 0.16]);
    k.add(new THREE.BoxGeometry(1.6, 0.2, 2.1), '#fffdf6', [s * 0.8, -1.22, 0], [0, 0, s * 0.16]);
    for (let i = 0; i < 5; i++) k.add(new THREE.BoxGeometry(1.1, 0.04, 0.09), '#8f9bb8', [s * 0.8, -1.1, -0.7 + i * 0.35], [0, 0, s * 0.16]);
  }
  group.add(k.mesh());
  const mark = new Kit(), dots = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'];
  dots.forEach((row, y) => [...row].forEach((v, x) => { if (v === '#') mark.box(0.32, 0.32, 0.32, '#e98b2a', [(x - 2) * 0.33, (3 - y) * 0.33, 0]); }));
  const q = mark.mesh();
  group.add(q);
  group.userData.tick = (t) => { q.position.y = 0.55 + Math.sin(t * 2) * 0.1; q.rotation.y = -t * 0.7; };
  return group;
}

/* Interests */

function sports() {
  const group = new THREE.Group(), white = '#fbf8ef';
  const football = new Kit().add(new THREE.IcosahedronGeometry(1, 2), '#94512f', [0, 0, 0], [0, 0, 0], [1.55, 0.92, 0.92]).box(0.9, 0.06, 0.08, white, [0, 0.89, 0]);
  for (let i = 0; i < 5; i++) football.box(0.07, 0.07, 0.34, white, [-0.32 + i * 0.16, 0.89, 0]);
  const soccer = new Kit().add(new THREE.IcosahedronGeometry(0.88, 2), white), v = new THREE.IcosahedronGeometry(0.87, 0).attributes.position, seen = new Set();
  for (let i = 0; i < v.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(v, i), key = p.toArray().map((n) => n.toFixed(2)).join();
    if (seen.has(key)) continue;
    seen.add(key);
    const r = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize()));
    soccer.add(new THREE.CylinderGeometry(0.27, 0.27, 0.07, 5), '#20263c', p.toArray(), [r.x, r.y, r.z]);
  }
  const balls = [football.mesh(), soccer.mesh(), ball()];
  balls[0].position.set(0, 1.15, 0); balls[1].position.set(-1.25, -0.8, 0.2); balls[2].position.set(1.25, -0.8, 0.2);
  balls[2].scale.setScalar(0.5);
  group.add(...balls);
  group.userData.tick = (t) => balls.forEach((b, i) => { b.rotation.x = i ? t * 0.9 + i : 0.35; b.rotation.y = i ? 0 : t * 0.8; });
  return group;
}

function movies() {
  const group = new THREE.Group(), k = new Kit(), dark = '#262b45', arm = new Kit();
  k.box(3.4, 2.1, 0.22, dark, [0, -1.5, 0]).box(3.4, 0.42, 0.24, '#fbf8ef', [0, 0.6, 0]);
  for (let i = 0; i < 4; i++) k.add(new THREE.BoxGeometry(0.42, 0.42, 0.26), dark, [-1.25 + i * 0.86, 0.81, 0]);
  for (const y of [0.12, -0.42]) k.box(3, 0.04, 0.26, '#fbf8ef', [0, y, 0]);
  for (const x of [-0.5, 0.55]) k.box(0.04, 0.54, 0.26, '#fbf8ef', [x, -0.42, 0]);
  k.box(1.6, 0.14, 0.26, '#e98b2a', [-0.6, -1.05, 0]);
  arm.box(3.4, 0.42, 0.24, '#fbf8ef', [1.7, 0, 0]);
  for (let i = 0; i < 4; i++) arm.add(new THREE.BoxGeometry(0.42, 0.42, 0.26), dark, [0.45 + i * 0.86, 0.21, 0]);
  const top = arm.mesh();
  top.position.set(-1.7, 1.04, 0);
  group.add(k.mesh(), top);
  group.userData.tick = (t) => { const u = t % 2.6; top.rotation.z = u < 0.12 ? 0.5 * (1 - u / 0.12) : u < 1.5 ? 0 : 0.5 * Math.min(1, (u - 1.5) * 1.6); };
  return group;
}

function music() {
  const group = new THREE.Group(), tilt = new THREE.Group(), k = new Kit();
  k.box(3.7, 0.5, 2.9, '#b5673f', [0, -0.5, 0]).box(3.5, 0.06, 2.7, '#2b3050', [0, 0, 0]);
  k.cone(0.16, 0.2, 0.3, 8, '#cfd5e2', [1.5, 0.06, -1]).bar([1.5, 0.34, -1], [1.15, 0.3, 0.75], 0.08, '#e8ebf2').box(0.18, 0.16, 0.34, '#fbf8ef', [1.12, 0.16, 0.85]);
  k.cone(0.13, 0.13, 0.12, 8, '#e98b2a', [1.5, 0.06, 1]);
  const disc = new Kit().cone(1.28, 1.28, 0.08, 28, '#15182a').cone(1.02, 1.02, 0.085, 28, '#2a2f4c').cone(0.98, 0.98, 0.09, 28, '#15182a').cone(0.72, 0.72, 0.095, 28, '#2a2f4c').cone(0.68, 0.68, 0.1, 28, '#15182a').cone(0.44, 0.44, 0.11, 16, '#d8412f').box(0.4, 0.115, 0.1, '#fbf8ef', [0.15, 0, 0.2]).cone(0.05, 0.05, 0.2, 6, '#fbf8ef').mesh();
  disc.position.set(-0.32, 0.08, 0);
  tilt.add(k.mesh(), disc);
  tilt.rotation.x = 0.62;
  group.add(tilt);
  group.userData.tick = (t) => { disc.rotation.y = -t * 2.6; };
  return group;
}

function trading() {
  const group = new THREE.Group(), n = 7, up = '#3c9562', down = '#d8412f';
  const candles = Array.from({ length: n }, (_, i) => {
    const make = (color) => new Kit().box(0.36, 1, 0.36, color, [0, -0.5, 0]).box(0.07, 1.7, 0.07, color, [0, -0.85, 0]).mesh();
    const pair = [make(up), make(down)];
    for (const c of pair) { c.position.x = (i - 3) * 0.56; group.add(c); }
    return pair;
  });
  group.add(new Kit().box(4.2, 0.08, 0.5, '#2b3050', [0, -1.75, 0]).mesh());
  const quote = sign(['YES 62%', 'NO 38%'], 3, 1.15, { back: '#15182a', ink: ['#6fd196', '#ff8f7d'] });
  const frame = new Kit().box(3.2, 1.35, 0.14, '#2b3050', [0, -0.675, 0]).mesh();
  quote.position.set(0, 1.95, 0.1); frame.position.set(0, 1.95, 0);
  group.add(quote, frame);
  let shown = 0;
  const price = (x) => Math.sin(x * 0.9) * 0.55 + Math.sin(x * 2.3) * 0.3;
  group.userData.tick = (t) => {
   const yes = Math.round(58 + price(t * 0.5 + 6) * 22);
   if (yes !== shown) quote.write(`YES ${shown = yes}%`, `NO ${100 - yes}%`);
   candles.forEach(([a, b], i) => {
    const x = t * 0.5 + i, open = price(x) * 0.8 + i * 0.13 - 0.75, close = price(x + 1) * 0.8 + (i + 1) * 0.13 - 0.75, size = Math.max(0.12, Math.abs(close - open));
    a.visible = close >= open; b.visible = !a.visible;
    for (const c of [a, b]) { c.position.y = (open + close) / 2; c.scale.y = size; }
   });
  };
  return group;
}

function games() {
  const group = new THREE.Group(), tilt = new THREE.Group(), k = new Kit(), body = '#e9ecf4', dark = '#2b3050';
  k.box(2.6, 0.55, 1.25, body, [0, -0.28, 0]);
  for (const s of [-1, 1]) {
    k.add(new THREE.CylinderGeometry(0.72, 0.72, 0.56, 12), body, [s * 1.25, 0, 0.05]);
    k.add(new THREE.BoxGeometry(0.62, 0.5, 1.3), body, [s * 1.5, -0.04, 0.72], [0.12, s * 0.3, 0]);
    k.cone(0.24, 0.28, 0.24, 10, dark, [s * 0.52, 0.26, 0.42]).cone(0.3, 0.26, 0.08, 10, '#4a5178', [s * 0.52, 0.46, 0.42]);
    k.box(0.7, 0.16, 0.3, dark, [s * 1.2, -0.02, -0.68]);
  }
  k.box(0.62, 0.12, 0.2, dark, [-1.25, 0.26, -0.05]).box(0.2, 0.12, 0.62, dark, [-1.25, 0.26, -0.05]);
  const tints = ['#3c9562', '#d8412f', '#3f77c4', '#f0c63c'];
  const buttons = [[0, 0.27], [0.27, 0], [-0.27, 0], [0, -0.27]].map(([x, z], i) => {
    const b = new Kit().cone(0.12, 0.13, 0.14, 8, tints[i]).mesh();
    b.position.set(1.25 + x, 0.26, -0.05 + z);
    return b;
  });
  tilt.add(k.mesh(), ...buttons);
  tilt.rotation.x = 0.8;
  tilt.scale.setScalar(1.1);
  group.add(tilt);
  group.userData.tick = (t) => buttons.forEach((b, i) => { b.position.y = Math.floor(t * 4) % 6 === [0, 3, 1, 4][i] ? 0.18 : 0.26; });
  return group;
}

function cooking() {
  const group = new THREE.Group(), tilt = new THREE.Group();
  const pan = new Kit().cone(1.45, 1.2, 0.36, 18, '#2b3050', [-0.4, -0.36, 0]).cone(1.3, 1.3, 0.03, 18, '#454c72', [-0.4, -0.02, 0]).box(1.9, 0.16, 0.34, '#b5673f', [1.85, -0.2, 0]).mesh();
  const egg = new Kit().cone(0.78, 0.84, 0.1, 9, '#fffdf6').cone(0.4, 0.42, 0.1, 7, '#fffdf6', [0.6, 0, 0.3]).add(new THREE.SphereGeometry(0.32, 9, 5), '#f5a623', [0, 0.1, 0], [0, 0, 0], [1, 0.62, 1]).mesh();
  tilt.add(pan, egg);
  tilt.rotation.x = 0.5;
  group.add(tilt);
  group.userData.tick = (t) => {
    const u = Math.min(1, (t % 2.8) / 1.1), air = Math.sin(u * Math.PI);
    egg.position.set(-0.4, 0.03 + air * 1.9, 0);
    egg.rotation.x = -u * Math.PI * 2;
    pan.rotation.z = u < 0.18 ? u * 0.9 : Math.max(0, 0.16 - (u - 0.18) * 0.6);
  };
  return group;
}

export function createItems() {
  const group = new THREE.Group();
  group.position.copy(SKY);
  const items = {
    sports: sports(), movies: movies(), music: music(), trading: trading(), games: games(), cooking: cooking(),
    map: map(), bill: bill(), ball: ball(), book: book(), // for the projects draft
  };
  const size = {};
  for (const [name, item] of Object.entries(items)) {
    size[name] = 0;
    group.add(item);
  }
  return {
    group,
    update(t, dt, active, still) {
      for (const [name, item] of Object.entries(items)) {
        const goal = name === active ? 1 : 0;
        size[name] = still ? goal : size[name] + (goal - size[name]) * (1 - Math.exp(-dt * (goal ? 7 : 14)));
        item.visible = size[name] > 0.02;
        if (!item.visible) continue;
        item.scale.setScalar(size[name]);
        // Spins in fast, then sways so the front stays readable
        const sway = item.userData.spin ? t * 0.5 : Math.sin(t * 0.7) * 0.55;
        item.rotation.y = sway + (1 - size[name]) * 5;
        item.position.y = Math.sin(t * 1.3) * 0.12;
        item.userData.tick(t);
      }
    },
  };
}
export { glow, matte };
