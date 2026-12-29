// Free kicks. Pick a spot, beat the keeper, keep the streak going.
// One unit is one yard. The goal is at z = -18, the ball starts at the origin.
import * as THREE from 'three';
import { Kit, glow } from './kit.js';
import { createFigure } from './figure.js';
import { crowd, sign } from './signs.js';
import { COLS, NAMES, ZONES, createBrain } from './keeper.js';

export const SOCCER = new THREE.Vector3(-170, 0, 0);
const RED = '#db0a16', FAR = 18, HALF = 4, BAR = 2.67, FLIGHT = 0.78;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function ground() {
  const group = new THREE.Group(), k = new Kit(), lit = new Kit();
  const flat = (w, d, color, x, y, z) => k.add(new THREE.PlaneGeometry(w, d), color, [x, y, z], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 9; i++) flat(64, 6, i % 2 ? '#4da653' : '#419a4a', 0, 0, 15 - i * 6);
  const line = (w, d, x, z) => flat(w, d, '#ffffff', x, 0.02, z);
  line(60, 0.16, 0, -FAR);
  line(44, 0.16, 0, 0.6); line(20, 0.16, 0, -FAR + 6);
  for (const s of [-1, 1]) { line(0.16, 18.6, s * 22, -FAR + 9.3); line(0.16, 6, s * 10, -FAR + 3); }
  line(0.3, 0.3, 0, -FAR + 12);
  // Goal
  const post = 0.16;
  for (const s of [-1, 1]) {
    k.box(post, BAR, post, '#ffffff', [s * HALF, 0, -FAR]);
    k.bar([s * HALF, BAR, -FAR], [s * HALF, BAR, -FAR - 1], 0.07, '#dfe4ea').bar([s * HALF, BAR, -FAR - 1], [s * HALF, 0, -FAR - 2.2], 0.07, '#dfe4ea');
  }
  k.box(HALF * 2 + post, post, post, '#ffffff', [0, BAR - 0.05, -FAR]);
  // Net
  for (let i = 0; i <= 16; i++) k.bar([-HALF + i * 0.5, BAR, -FAR - 1], [-HALF + i * 0.5, 0, -FAR - 2.2], 0.025, '#c9d3dc');
  for (let i = 0; i < 6; i++) k.bar([-HALF, i * 0.48, -FAR - 2.2 + i * 0.22], [HALF, i * 0.48, -FAR - 2.2 + i * 0.22], 0.025, '#c9d3dc');
  for (const s of [-1, 1]) {
    k.box(0.6, 15, 0.6, '#5d6880', [s * 27, 0, -FAR - 10]).box(6, 3, 0.5, '#39435c', [s * 26, 14, -FAR - 10]);
    for (let i = 0; i < 10; i++) lit.box(0.85, 0.85, 0.2, '#fffbe6', [s * 26 - 2.3 + (i % 5) * 1.15, 14.4 + (i > 4 ? 1.25 : 0), -FAR - 9.7]);
  }
  group.add(k.mesh(), lit.mesh(glow));

  const boards = ['NORTH LONDON', 'ARSENAL', 'NORTH LONDON'];
  boards.forEach((text, i) => {
    const b = sign(text, 14, 1.5, i % 2 ? { back: '#ffffff', ink: RED } : { back: RED });
    b.position.set((i - 1) * 14.2, 0.8, -FAR - 5);
    group.add(b);
  });
  const end = crowd(76, 14, [RED, RED, RED, '#ffffff', '#f3d9da', '#1d2b52'], 4);
  end.rotation.x = -0.75;
  end.position.set(0, 6.6, -FAR - 11);
  group.add(end);
  const name = sign('ARSENAL', 24, 3.6, { clear: true });
  name.position.set(0, 13.4, -FAR - 15.4);
  group.add(name);
  return { group, end };
}

export function createSoccer(events) {
  const group = new THREE.Group();
  group.position.copy(SOCCER);
  const { group: land, end } = ground();
  group.add(land);

  const striker = createFigure({ shirt: RED, sleeves: '#ffffff', shorts: '#ffffff', socks: RED, skin: '#8a5a3a' });
  const keeper = createFigure({ shirt: '#f0c63c', sleeves: '#f0c63c', shorts: '#2c3350', socks: '#f0c63c', gloves: '#ffffff', skin: '#d5a27d' });
  striker.group.scale.setScalar(0.36);
  keeper.group.scale.setScalar(0.37);
  const seven = sign('14', 1.2, 1.1, { clear: true, lit: false });
  seven.position.set(0, 4.05, 0.45);
  striker.body.add(seven);
  group.add(striker.group, keeper.group);

  const ballKit = new Kit().add(new THREE.IcosahedronGeometry(0.24, 1), '#ffffff');
  const spots = new THREE.IcosahedronGeometry(0.235, 0).attributes.position;
  for (let i = 0; i < spots.count; i += 2) ballKit.add(new THREE.BoxGeometry(0.11, 0.11, 0.11), '#20263c', [spots.getX(i) * 0.86, spots.getY(i) * 0.86, spots.getZ(i) * 0.86]);
  const ball = ballKit.mesh();
  group.add(ball);

  const mark = new THREE.Group(), white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (const [w, h, x, y] of [[0.5, 0.09, -0.42, 0], [0.5, 0.09, 0.42, 0], [0.09, 0.5, 0, -0.42], [0.09, 0.5, 0, 0.42]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), white);
    bar.position.set(x, y, 0);
    mark.add(bar);
  }
  group.add(mark);

  // What the keeper expects, painted on the goal: redder means likelier
  const brain = createBrain();
  const tiles = Array.from({ length: ZONES }, (_, z) => {
    const w = (HALF * 2) / COLS, high = z >= COLS, h = high ? BAR - 1.3 : 1.3;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, h - 0.06), new THREE.MeshBasicMaterial({ color: '#ff3b1f', transparent: true, opacity: 0, depthWrite: false }));
    mesh.position.set((z % COLS - 1) * w, high ? 1.3 + h / 2 : h / 2, -FAR - 0.05);
    group.add(mesh);
    return mesh;
  });
  let lean = 1;

  let state = 'ready', clock = 0, t = 0, streak = 0, result = '', cheer = 0;
  let from = 0, to = 0, bend = 0;
  const aim = new THREE.Vector2(2.4, 1.6), hit = new THREE.Vector2();

  return {
    group,
    get streak() { return streak; },
    get mind() { const odds = brain.odds(), z = brain.guess(); return { zone: NAMES[z], chance: odds[z], ...brain.record }; },
    forget() { brain.reset(); },
    aimAt(ray) {
      const p = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), FAR), new THREE.Vector3());
      if (!p) return false;
      const x = p.x - SOCCER.x, y = p.y;
      if (Math.abs(x) > HALF + 2.5 || y > BAR + 2 || y < -1.5) return false;
      this.move(x - aim.x, y - aim.y);
      return true;
    },
    move(dx, dy) { aim.set(clamp(aim.x + dx, -HALF - 0.6, HALF + 0.6), clamp(aim.y + dy, 0.25, BAR + 0.5)); },
    shoot() {
      if (state !== 'ready') return false;
      state = 'kick'; clock = 0;
      lean = brain.lean();
      // A little natural spray, so corners are a gamble
      hit.set(aim.x + (Math.random() - 0.5) * 0.7, Math.max(0.22, aim.y + (Math.random() - 0.5) * 0.55));
      bend = (hit.x >= 0 ? 1 : -1) * 1.1;
      return true;
    },
    reset() { state = 'ready'; streak = 0; clock = 0; },
    update(dt) {
      t += dt; clock += dt;
      cheer = Math.max(0, cheer - dt);
      end.material.map.offset.y = cheer > 0 ? Math.floor(Math.abs(Math.sin(t * 14)) * 2) / 32 : 0;

      // The keeper shuffles, and gets quicker with every goal
      const sway = Math.sin(t * (1.3 + Math.min(1.6, streak * 0.14))) * Math.min(2.3, 1 + streak * 0.13);
      const speed = 1.35 + Math.min(1.2, streak * 0.08);

      if (state === 'kick' && clock >= 0.3) { state = 'fly'; clock = 0; from = keeper.group.position.x; to = clamp(hit.x, from - speed * (FLIGHT - 0.16), from + speed * (FLIGHT - 0.16)); }
      if (state === 'ready' || state === 'kick') {
        keeper.stand(t);
        keeper.arms[0].rotation.z = -0.7; keeper.arms[1].rotation.z = 0.7;
        // Cheats toward his guess as you run up
        const guess = (lean - 1) * 1.75, x = keeper.group.position.x;
        keeper.group.position.set(state === 'kick' ? x + (guess - x) * (1 - Math.exp(-dt * 9)) : sway * 0.45, 0, -FAR + 0.5);
        keeper.group.rotation.set(0, Math.PI, 0);
        ball.position.set(0, 0.24, 0);
      }
      const u = clamp(clock / FLIGHT, 0, 1);
      if (state === 'fly') {
        ball.position.set(hit.x * u - bend * Math.sin(u * Math.PI) * 0.9, 0.24 + (hit.y - 0.24) * u + Math.sin(u * Math.PI) * 0.9, -FAR * u);
        ball.rotation.x -= dt * 16;
        const dive = clamp((clock - 0.16) / (FLIGHT - 0.16), 0, 1), side = Math.sign(to - from) || 1, far = clamp(Math.abs(to - from) / 2, 0, 1);
        keeper.group.position.x = from + (to - from) * dive;
        keeper.group.position.y = Math.sin(dive * Math.PI * 0.7) * hit.y * 0.35;
        keeper.group.rotation.z = side * far * dive * 1.15;
        keeper.arms[0].rotation.z = -0.7 - dive * 2.1; keeper.arms[1].rotation.z = 0.7 + dive * 2.1;
        if (u >= 1) {
          const reach = hit.y > 2.1 ? 0.6 : 0.82;
          const wide = Math.abs(hit.x) > HALF - 0.12 || hit.y > BAR - 0.14;
          result = wide ? 'miss' : Math.abs(hit.x - to) < reach ? 'save' : 'goal';
          state = 'after'; clock = 0;
          brain.learn(hit.x, hit.y);
          if (result === 'goal') { streak++; cheer = 1.4; }
          events.shot(result, streak);
          if (result !== 'goal') streak = 0;
        }
      }
      if (state === 'after') {
        const s = Math.min(1, clock * 2.5);
        if (result === 'goal') ball.position.set(hit.x, Math.max(0.24, hit.y - clock * clock * 7), -FAR - 1.3 * s);
        else if (result === 'save') ball.position.set(hit.x + Math.sign(hit.x || 1) * clock * 4, Math.max(0.24, hit.y + clock * 2 - clock * clock * 8), -FAR + clock * 5);
        else ball.position.set(hit.x * (1 + clock * 0.3), Math.max(0.24, hit.y + clock * 1.5 - clock * clock * 4), -FAR - Math.min(5, clock * 14));
        if (keeper.group.position.y > 0) keeper.group.position.y = Math.max(0, keeper.group.position.y - dt * 3);
        if (clock > 1.35) { state = 'ready'; clock = 0; }
      }

      // Run-up and follow-through
      const k = state === 'kick' ? clamp(clock / 0.3, 0, 1) : state === 'fly' || state === 'after' ? 1 : 0;
      striker.group.position.set(-1.15 + k * 0.5, 0, 1.9 - k * 1.35);
      striker.group.rotation.y = -0.35;
      if (state === 'kick') { striker.run(clock * 2.4, 0.15); striker.legs[1].rotation.x = -1.1 + k * 0.6; }
      else {
        striker.stand(t);
        const after = state === 'fly' ? 1 - clamp(clock * 1.6, 0, 1) : 0;
        striker.legs[1].rotation.x = after * 1.35;
        if (cheer > 0) { striker.arms[0].rotation.z = -2.6; striker.arms[1].rotation.z = 2.6; striker.body.position.y = Math.abs(Math.sin(t * 9)) * 0.7; }
      }
      const odds = brain.odds();
      tiles.forEach((tile, z) => { const goal = clamp((odds[z] - 0.1) * 1.5, 0.04, 0.72); tile.material.opacity += (goal - tile.material.opacity) * (1 - Math.exp(-dt * 6)); });
      mark.visible = state === 'ready';
      mark.position.set(aim.x, aim.y, -FAR + 0.1);
      mark.scale.setScalar(1 + Math.sin(t * 5) * 0.08);
    },
  };
}
