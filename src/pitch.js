// Throw a pitch. All the baseball is in feet and seconds; the group is
// scaled down to fit the island. x is the catcher's right, y is up and
// z is the distance from the plate toward the mound.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { FOOT, PLATE } from './island.js';

// Typical major-league numbers for a right-handed pitcher. up is induced
// vertical break: how far spin lifts (or drags) the ball compared with gravity
// alone. across is horizontal break, seen by the catcher: minus is arm side.
// spot is where it's usually aimed, in feet from the middle of the plate.
export const PITCHES = {
  fastball:  { name: 'Four-Seam', mph: 94, rpm: 2300, up: 16,  across: -7,  spot: [0.1, 3.25], why: 'Speed plus backspin. It falls less than hitters expect, so they swing under it up in the zone.' },
  sinker:    { name: 'Sinker',    mph: 94, rpm: 2150, up: 8,   across: -15, spot: [-0.45, 2.0], why: 'Runs toward the arm side and dives under the barrel. Its value is weak ground balls more than strikeouts.' },
  cutter:    { name: 'Cutter',    mph: 89, rpm: 2400, up: 8,   across: 2,   spot: [0.55, 2.7], why: 'Looks like a fastball, then slides a few inches late. It misses the sweet spot instead of the whole bat.' },
  slider:    { name: 'Slider',    mph: 86, rpm: 2450, up: 2,   across: 5,   spot: [0.6, 1.8], why: 'A classic strikeout pitch. It starts out like a fastball, then drops off the table late.' },
  sweeper:   { name: 'Sweeper',   mph: 82, rpm: 2600, up: 1,   across: 14,  spot: [0.8, 2.2], why: 'A slider that goes sideways. Same-handed hitters chase it well off the plate.' },
  curveball: { name: 'Curveball', mph: 80, rpm: 2550, up: -10, across: 9,   spot: [0.2, 1.7], why: 'Topspin pulls it down. After high fastballs it changes the eye level and steals strikes.' },
  changeup:  { name: 'Changeup',  mph: 86, rpm: 1800, up: 6,   across: -14, spot: [-0.5, 1.75], why: 'Fastball arm speed, but about 8 mph slower. Hitters swing too early, especially opposite-handed ones.' },
  splitter:  { name: 'Splitter',  mph: 87, rpm: 1400, up: 3,   across: -11, spot: [-0.15, 1.45], why: 'Very little spin, so gravity wins. It looks like a strike, then falls out of the zone.' },
};
const ZONE = { half: 17 / 24, low: 1.55, high: 3.4 };
const RELEASE = { x: -1.9, y: 5.9, z: 54.5 };
const GRAVITY = 32.17;
const DRAG = 0.0016;    // per foot: a pitch loses about 8% of its speed on the way
const SLOW = 0.42;      // replay speed

export function fly(name, target) {
  const p = PITCHES[name], v = p.mph * 1.4667;
  const time = (Math.exp(DRAG * RELEASE.z) - 1) / (DRAG * v);
  // Steady push from spin that adds up to the listed movement
  const ax = (2 * p.across) / 12 / time ** 2, ay = (2 * p.up) / 12 / time ** 2;
  // Aim so the ball crosses the plate at the target
  const vx = (target.x - RELEASE.x) / time - (ax * time) / 2;
  const vy = (target.y - RELEASE.y) / time - ((ay - GRAVITY) * time) / 2;
  const at = (t, spin = 1) => new THREE.Vector3(
    RELEASE.x + vx * t + (spin * ax * t * t) / 2,
    RELEASE.y + vy * t + ((spin * ay - GRAVITY) * t * t) / 2,
    RELEASE.z - Math.log(1 + DRAG * v * t) / DRAG,
  );
  return { ...p, time, at };
}

function pitcher() {
  const group = new THREE.Group();
  const white = '#f4f6fb', blue = '#7bafd4', skin = '#b98260', dark = '#22325a';
  const body = new Kit().box(1.5, 2, 0.9, white, [0, 2.9, 0]).box(1.5, 0.2, 0.95, dark, [0, 2.8, 0])
    .box(0.8, 0.85, 0.8, skin, [0, 5, 0]).box(0.9, 0.35, 0.9, blue, [0, 5.75, 0]).box(0.8, 0.1, 0.5, blue, [0, 5.72, 0.6]).mesh();
  const limb = (w, h, color, end) => {
    const pivot = new THREE.Group();
    pivot.add(new Kit().box(w, h, w, color, [0, -h, 0]).box(w * 1.15, 0.35, w * 1.15, end, [0, -h - 0.3, 0]).mesh());
    return pivot;
  };
  const legs = [limb(0.6, 2.6, white, dark), limb(0.6, 2.6, white, dark)];
  legs[0].position.set(-0.42, 2.95, 0); legs[1].position.set(0.42, 2.95, 0);
  const arms = [limb(0.42, 2, blue, skin), limb(0.42, 2, blue, '#8a5a3a')];
  arms[0].position.set(-0.95, 4.75, 0); arms[1].position.set(0.95, 4.75, 0);
  group.add(body, ...legs, ...arms);
  // w: 0 standing, 0.5 leg up, 1 release, 2 finished
  group.userData.pose = (w) => {
    const lift = w < 0.5 ? w * 2 : Math.max(0, 1 - (w - 0.5) * 3);
    const drive = Math.min(1, Math.max(0, (w - 0.5) * 2)), after = Math.min(1, Math.max(0, w - 1));
    legs[1].rotation.x = -1.5 * lift - 0.45 * drive * (1 - after);
    legs[0].rotation.x = 0.6 * drive * (1 - after);
    arms[0].rotation.x = w < 0.5 ? -0.5 * lift : 1.2 + drive * 2.1 - after * 3.3 + (drive < 0.01 ? -1.7 : 0);
    arms[1].rotation.x = -0.9 * lift - 0.8 * drive * (1 - after);
    group.position.z = 58 - 1.8 * drive;
    group.rotation.x = 0.28 * drive * (1 - after * 0.7);
  };
  group.position.set(0, 0.9, 58);
  group.userData.pose(0);
  return group;
}

export function createPitch() {
  const group = new THREE.Group();
  group.position.copy(PLATE);
  group.scale.set(FOOT, FOOT, -FOOT);

  const thrower = pitcher();
  // Mirrored with the group, so flip it back
  group.add(thrower);

  const plain = (color, opts) => new THREE.MeshBasicMaterial({ color, ...opts });
  const zone = new THREE.Group();
  const w = ZONE.half * 2, h = ZONE.high - ZONE.low, line = 0.05;
  const edge = (x, y, lw, lh) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(lw, lh, line), plain('#ffffff'));
    mesh.position.set(x, y, 0);
    zone.add(mesh);
  };
  edge(0, ZONE.low, w, line); edge(0, ZONE.high, w, line);
  edge(-w / 2, ZONE.low + h / 2, line, h); edge(w / 2, ZONE.low + h / 2, line, h);
  group.add(zone);

  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), plain('#ffffff'));
  const DOTS = 26;
  const dots = (size, material) => {
    const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(size, 0), material, DOTS);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const trail = dots(0.085, plain('#ff7a63')), ghost = dots(0.06, plain('#aab4d6'));
  group.add(ball);

  let flight = fly('fastball', { x: 0.1, y: 3.1 }), clock = 99;
  const m = new THREE.Matrix4(), hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const WINDUP = 0.85;

  return {
    group,
    zone: ZONE,
    list: PITCHES,
    throw(name, target, still) {
      flight = fly(name, target);
      clock = still ? 99 : 0;
      return flight;
    },
    // Where a ray from the camera crosses the front of the plate, in feet
    aim(ray) {
      const hit = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -PLATE.z), new THREE.Vector3());
      return hit && { x: (hit.x - PLATE.x) / FOOT, y: (hit.y - PLATE.y) / FOOT };
    },
    update(dt) {
      clock += dt;
      const t = Math.min(flight.time, Math.max(0, (clock - WINDUP) * SLOW));
      thrower.userData.pose(clock > 60 ? 0 : clock < WINDUP ? clock / WINDUP : clock < 4.5 ? Math.min(2, 1 + (clock - WINDUP) * 1.6) : 0);
      ball.visible = clock >= WINDUP;
      ball.position.copy(flight.at(t));
      for (let i = 0; i < DOTS; i++) {
        const at = ((i + 0.5) / DOTS) * flight.time, show = clock >= WINDUP && at < t;
        trail.setMatrixAt(i, show ? m.makeTranslation(flight.at(at)) : hidden);
        ghost.setMatrixAt(i, show ? m.makeTranslation(flight.at(at, 0)) : hidden);
      }
      trail.instanceMatrix.needsUpdate = ghost.instanceMatrix.needsUpdate = true;
    },
  };
}
