// Goalie. Slide across the crease, stop everything, three goals and you're done.
// One unit is about a yard. The goal line is z = 0 and shots come from -z.
import * as THREE from 'three';
import { Kit, glow } from './kit.js';
import { createFigure } from './figure.js';
import { crowd, sign } from './signs.js';

export const HOCKEY = new THREE.Vector3(170, 0, 400);
const RED = '#ce1126', BLACK = '#17181d', ICE = '#e9f3f8';
const HALF = 1.9, BAR = 1.75, REACH = 0.74, LIVES = 3;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// How hard it is after n saves. Safe to tune.
export function heat(n) {
  return {
    flight: Math.max(0.36, 0.92 - n * 0.018),          // seconds from stick to net
    passes: n < 4 ? 0 : Math.min(3, Math.floor(Math.random() * (1 + n / 7))), // passes before the shot
    pass: Math.max(0.24, 0.46 - n * 0.008),
    wait: Math.max(0.28, 0.75 - n * 0.018),             // time to get set
    pick: Math.min(0.94, 0.4 + n * 0.03),            // how often they shoot at the open side
  };
}

function rink() {
  const group = new THREE.Group(), k = new Kit(), lit = new Kit();
  const flat = (w, d, color, x, y, z) => k.add(new THREE.PlaneGeometry(w, d), color, [x, y, z], [-Math.PI / 2, 0, 0]);
  const ring = (r, wide, color, x, z, y = 0.012) => k.add(new THREE.RingGeometry(r - wide, r, 28), color, [x, y, z], [-Math.PI / 2, 0, 0]);
  flat(29, 66, ICE, 0, 0, -26);
  k.add(new THREE.CircleGeometry(2.7, 20, 0, Math.PI), '#8fc6e8', [0, 0.008, 0], [-Math.PI / 2, 0, 0]);
  ring(2.75, 0.08, RED, 0, 0);
  flat(29, 0.1, RED, 0, 0.014, 0);
  flat(29, 0.5, '#2f62b5', 0, 0.01, -20); flat(29, 0.5, RED, 0, 0.01, -29);
  ring(5, 0.12, '#2f62b5', 0, -29);
  for (const s of [-1, 1]) { ring(4.4, 0.12, RED, s * 7.6, -7.5); k.add(new THREE.CircleGeometry(0.35, 12), RED, [s * 7.6, 0.014, -7.5], [-Math.PI / 2, 0, 0]); }
  // Boards and glass
  for (const s of [-1, 1]) k.box(0.3, 1.2, 66, '#f8f9fb', [s * 14.6, 0, -26]).box(0.34, 0.2, 66, '#f3cf45', [s * 14.6, 0, -26]).box(0.34, 0.1, 66, RED, [s * 14.6, 1.2, -26]);
  k.box(29.5, 1.2, 0.3, '#f8f9fb', [0, 0, -59]).box(29.5, 0.2, 0.34, '#f3cf45', [0, 0, -59]).box(29.5, 0.1, 0.34, RED, [0, 1.2, -59]);
  // Net, seen from behind
  for (const s of [-1, 1]) k.box(0.1, BAR, 0.1, RED, [s * HALF, 0, 0]).bar([s * HALF, BAR, 0], [s * HALF * 0.9, BAR * 0.92, 0.55], 0.07, RED).bar([s * HALF * 0.9, BAR * 0.92, 0.55], [s * HALF * 0.9, 0, 1.15], 0.06, '#dfe6ee');
  k.box(HALF * 2 + 0.1, 0.1, 0.1, RED, [0, BAR - 0.05, 0]).box(HALF * 1.8, 0.07, 0.07, '#dfe6ee', [0, 0, 1.15]);
  for (let i = 1; i < 12; i++) { const x = -HALF * 0.9 + i * HALF * 0.15; k.bar([x, BAR * 0.92, 0.55], [x, 0, 1.15], 0.014, '#c3ced9'); }
  for (let i = 1; i < 5; i++) k.bar([-HALF * 0.9, BAR * 0.92 * (1 - i / 5), 0.55 + i * 0.12], [HALF * 0.9, BAR * 0.92 * (1 - i / 5), 0.55 + i * 0.12], 0.014, '#c3ced9');
  // Storm warning flags
  for (const s of [-1, 1]) {
    k.box(0.16, 9.5, 0.16, '#c5ccd8', [s * 8.6, 1.2, -59.4]);
    for (const y of [7.7, 5.3]) k.box(3, 2.1, 0.1, '#e01a2e', [s * 8.6 + 1.6, 1.2 + y - 1.2, -59.4]).box(1.1, 0.8, 0.14, BLACK, [s * 8.6 + 1.6, 1.85 + y - 1.2, -59.4]);
    for (let i = 0; i < 4; i++) lit.box(3, 0.35, 1, '#fffbe6', [s * 7, 15, -14 - i * 13]);
  }
  group.add(k.mesh(), lit.mesh(glow));

  const words = ['CAROLINA', 'TAKE WARNING', 'RALEIGH'];
  words.forEach((text, i) => {
    const b = sign(text, 8.6, 0.92, i % 2 ? { back: BLACK } : { back: RED });
    b.position.set((i - 1) * 9.4, 0.7, -58.8);
    group.add(b);
    for (const s of [-1, 1]) {
      const side = sign(text, 7.6, 0.92, i % 2 ? { back: BLACK } : { back: RED });
      side.rotation.y = -s * Math.PI / 2;
      side.position.set(s * 14.4, 0.7, -9 - i * 14);
      group.add(side);
    }
  });
  const center = sign('CAROLINA', 9, 2.4, { clear: true, ink: RED, lit: false });
  center.rotation.x = -Math.PI / 2; center.position.set(0, 0.02, -29);
  group.add(center);

  const stands = [];
  const fans = [RED, RED, RED, BLACK, '#ffffff', '#8a919c'];
  for (const [w, x, z, turn] of [[66, -19.6, -26, Math.PI / 2], [66, 19.6, -26, -Math.PI / 2], [40, 0, -64, 0]]) {
    const c = crowd(w, 14, fans, 6 + stands.length);
    c.rotation.order = 'YXZ';
    c.rotation.set(-0.85, turn, 0);
    c.position.set(x, 6.1, z);
    group.add(c);
    stands.push(c);
  }
  return { group, stands };
}

export function createHockey(events) {
  const group = new THREE.Group();
  group.position.copy(HOCKEY);
  const { group: land, stands } = rink();
  group.add(land);

  // You: big pads, glove, blocker and a paddle
  const goalie = createFigure({ shirt: RED, sleeves: RED, shorts: BLACK, socks: '#ffffff', boots: BLACK, helmet: '#ffffff', stripe: RED, pads: 0.45, gloves: BLACK });
  goalie.group.scale.setScalar(0.32);
  for (const leg of goalie.legs) leg.add(new Kit().box(0.95, 2.3, 0.5, '#ffffff', [0, -2.75, -0.42]).box(0.97, 0.3, 0.52, RED, [0, -1.5, -0.42]).box(0.97, 0.3, 0.52, BLACK, [0, -2.2, -0.42]).mesh());
  goalie.arms[0].add(new Kit().box(1.05, 1.05, 0.5, BLACK, [0, -2.5, -0.2]).box(0.7, 0.7, 0.54, '#ffffff', [0, -2.35, -0.2]).mesh());
  goalie.arms[1].add(new Kit().box(0.85, 1.25, 0.35, '#ffffff', [0, -2.5, -0.3]).bar([0, -1.4, -0.5], [-0.5, -4.1, -1.2], 0.22, '#e8c98f').box(1.5, 0.45, 0.16, '#e8c98f', [-1.0, -4.4, -1.2]).mesh());
  const back = sign('00', 1.2, 1.1, { clear: true, lit: false });
  back.position.set(0, 4.1, 0.6);
  goalie.body.add(back);
  group.add(goalie.group);

  const look = { shirt: '#f4f6fa', sleeves: '#2a4f9c', shorts: '#2a4f9c', socks: '#f4f6fa', helmet: '#2a4f9c', stripe: '#f4f6fa', pads: 0.4, gloves: '#1c2947' };
  const skaters = [[-7, -9], [-2.4, -13.5], [3, -12.5], [7.2, -8.5]].map(([x, z], i) => {
    const f = createFigure(look);
    f.group.scale.setScalar(0.36);
    f.arms[1].add(new Kit().bar([0, -1.6, -0.1], [-0.6, -4.5, -1.9], 0.13, '#23252d').box(0.9, 0.3, 0.12, '#23252d', [-1.0, -4.7, -1.95]).mesh());
    group.add(f.group);
    return { f, x, z, i, wind: 0 };
  });
  const stick = (s) => new THREE.Vector3(s.f.group.position.x + 0.15, 0.07, s.f.group.position.z + 0.95);

  const puck = new Kit().cone(0.17, 0.17, 0.1, 10, '#14151a').mesh();
  group.add(puck);
  const trail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 1), new THREE.MeshBasicMaterial({ color: '#ce1126' }));
  group.add(trail);

  let state = 'idle', phase = 'set', t = 0, clock = 0, x = 0, vx = 0, saves = 0, against = 0, cheer = 0, drop = 0;
  let who = skaters[1], next = null, left = 0, plan = heat(0), target = 0, high = 0, last = '';
  const from = new THREE.Vector3(), to = new THREE.Vector3(), kick = new THREE.Vector3();

  function set() {
    plan = heat(saves);
    left = plan.passes;
    who = skaters[Math.floor(Math.random() * skaters.length)];
    phase = 'set'; clock = 0; drop = 0;
  }

  return {
    group,
    get state() { return state; },
    get score() { return saves; },
    get status() { return { text: `Goals against: ${against} of ${LIVES}`, bar: null }; },
    start() { state = 'play'; saves = against = 0; x = vx = 0; cheer = 0; set(); },
    stop() { state = 'idle'; x = vx = 0; against = 0; set(); },
    update(dt, input) {
      t += dt; clock += dt;
      cheer = Math.max(0, cheer - dt);
      const hop = cheer > 0 ? Math.floor(Math.abs(Math.sin(t * 14)) * 2) / 32 : 0;
      for (const s of stands) s.material.map.offset.y = hop;

      // Slide: keys push, a pointer sets the spot
      if (state === 'play') {
        const want = input.x != null ? clamp((input.x - x) * 14, -7.5, 7.5) : input.dir * 6.6;
        vx += (want - vx) * (1 - Math.exp(-dt * 13));
      } else if (state === 'idle') vx = Math.cos(t * 1.1) * 1.1;
      else vx *= 0.9;
      x = clamp(x + vx * dt, -HALF + 0.25, HALF - 0.25);

      for (const s of skaters) {
        const g = s.f.group;
        g.position.set(s.x + Math.sin(t * 0.8 + s.i * 2) * 1.1, 0, s.z + Math.cos(t * 0.6 + s.i) * 0.8);
        g.rotation.y = Math.PI + Math.atan2(g.position.x, -g.position.z) * -1 + Math.sin(t * 1.4 + s.i) * 0.12;
        s.f.run(t * 0.45 + s.i * 0.3, 0.35);
        for (const leg of s.f.legs) leg.rotation.x *= 0.45;
        const goal = s === who && phase === 'wind' ? 1 : 0;
        s.wind += (goal - s.wind) * (1 - Math.exp(-dt * 12));
        s.f.arms[1].rotation.set(0.5 - s.wind * 1.6, 0, -0.25);
        s.f.arms[0].rotation.set(0.6 - s.wind * 1.2, 0, 0.5);
      }

      if (phase === 'set' || phase === 'wind') puck.position.copy(stick(who));
      if (phase === 'set' && clock > plan.wait) {
        clock = 0;
        if (left > 0) {
          left--;
          next = skaters.filter((s) => s !== who)[Math.floor(Math.random() * 3)];
          from.copy(puck.position); phase = 'pass';
        } else phase = 'wind';
      } else if (phase === 'pass') {
        const u = clamp(clock / plan.pass, 0, 1);
        puck.position.lerpVectors(from, stick(next), u);
        if (u >= 1) { who = next; phase = left ? 'set' : 'wind'; clock = left ? plan.wait * 0.55 : 0; }
      } else if (phase === 'wind' && clock > 0.34) {
        const open = x > 0 ? -1 : 1;
        target = Math.random() < plan.pick ? open * (0.55 + Math.random() * 1.1) : (Math.random() * 2 - 1) * 1.6;
        high = Math.random() < 0.5 ? 0.12 : 0.5 + Math.random() * 0.9;
        from.copy(puck.position); to.set(target, high, 0);
        phase = 'shot'; clock = 0;
      } else if (phase === 'shot') {
        const u = clamp(clock / plan.flight, 0, 1);
        puck.position.lerpVectors(from, to, u);
        if (state === 'idle') x += (target - x) * (1 - Math.exp(-dt * 7)); // the demo goalie is very good
        if (u >= 1) {
          const saved = Math.abs(x - target) < REACH || state === 'idle';
          last = saved ? 'save' : 'goal';
          kick.set(saved ? Math.sign(target - x || 1) * (3 + Math.random() * 3) : 0, saved ? 2 : 0, saved ? -6 : 2.4);
          phase = 'after'; clock = 0;
          if (state === 'play') {
            if (saved) { saves++; cheer = 0.7; events.note('hockey', 'Save'); }
            else {
              against++; events.note('hockey', 'Goal against');
              if (against >= LIVES) { state = 'over'; setTimeout(() => state === 'over' && events.over('hockey', saves), 900); }
            }
          }
        }
      } else if (phase === 'after') {
        const s = Math.min(clock, 0.6);
        puck.position.set(to.x + kick.x * s, Math.max(0.07, to.y + kick.y * s - 9 * s * s), last === 'goal' ? Math.min(0.75, kick.z * s) : kick.z * s);
        if (clock > 0.75 && state !== 'over') set();
      }

      trail.visible = phase === 'shot' || phase === 'pass';
      if (trail.visible) {
        const a = phase === 'shot' ? to : stick(next), dir = a.clone().sub(from).normalize();
        trail.position.copy(puck.position).addScaledVector(dir, -0.7);
        trail.lookAt(trail.getWorldPosition(new THREE.Vector3()).add(dir));
      }

      // Drop into the butterfly for a shot
      const low = (phase === 'shot' && clock > plan.flight * 0.45) || (phase === 'after' && clock < 0.4);
      drop += ((low ? 1 : 0) - drop) * (1 - Math.exp(-dt * 16));
      drop = clamp(drop, 0, 1);
      goalie.stand(t);
      goalie.group.position.set(x, -drop * 0.2, -0.75);
      goalie.group.rotation.z = -vx * 0.03;
      goalie.body.rotation.x = -0.22;
      goalie.legs[0].rotation.z = -0.18 - drop * 0.62; goalie.legs[1].rotation.z = 0.18 + drop * 0.62;
      const lift = phase === 'shot' || phase === 'after' ? clamp(high, 0, 1.4) * drop : 0;
      goalie.arms[0].rotation.set(0.5 + lift * 0.9, 0, -0.55 - lift * 0.3);
      goalie.arms[1].rotation.set(0.35, 0, 0.5 + lift * 0.2);
    },
  };
}
