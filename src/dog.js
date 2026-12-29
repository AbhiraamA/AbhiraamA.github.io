// A German shepherd who runs laps around the quad and stops for a sit now and then.
import * as THREE from 'three';
import { Kit } from './kit.js';

const TAN = '#c08a4c', DARK = '#2d2723', RED = '#b8703a';
export const LAPS = new THREE.CatmullRomCurve3([[3.3, 0.6], [5.0, 1.0], [6.9, 1.7], [6.9, 3.1], [3.6, 4.25], [-1.6, 4.45], [-5.0, 3.6], [-4.4, 1.4], [-3.3, 0.9], [-1.7, 2.2], [1.6, 2.4]]
  .map(([x, z]) => new THREE.Vector3(x, 0, z)), true);

export function createDog() {
  const group = new THREE.Group(), body = new THREE.Group();
  group.add(body);
  // Built facing +z, about four feet long in kit units, then scaled to the island
  body.add(new Kit()
    .box(0.62, 0.62, 1.7, TAN, [0, 1.0, 0]).box(0.66, 0.34, 1.25, DARK, [0, 1.34, -0.12]) // black saddle
    .box(0.56, 0.7, 0.55, RED, [0, 1.05, 0.7]).add(new THREE.BoxGeometry(0.44, 0.44, 0.75), DARK, [0, 1.72, 0.92], [-0.75, 0, 0]).mesh());
  const head = new THREE.Group();
  head.position.set(0, 2.0, 1.2);
  head.add(new Kit().box(0.52, 0.5, 0.52, RED, [0, -0.2, 0]).box(0.54, 0.16, 0.4, DARK, [0, 0.18, -0.06])
    .box(0.28, 0.26, 0.5, DARK, [0, -0.18, 0.44]).box(0.13, 0.1, 0.08, '#111111', [0, 0.02, 0.7])
    .add(new THREE.ConeGeometry(0.14, 0.46, 4), DARK, [-0.17, 0.5, -0.08], [0, 0.78, 0.1]).add(new THREE.ConeGeometry(0.14, 0.46, 4), DARK, [0.17, 0.5, -0.08], [0, 0.78, -0.1])
    .box(0.12, 0.05, 0.22, '#e0788a', [0, -0.24, 0.56]).mesh());
  body.add(head);
  const legs = [[-0.2, 0.66], [0.2, 0.66], [-0.2, -0.66], [0.2, -0.66]].map(([x, z]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.12, z);
    pivot.add(new Kit().box(0.22, 0.62, 0.3, z < 0 ? RED : TAN, [0, -0.62, 0]).box(0.17, 0.52, 0.18, TAN, [0, -1.1, z < 0 ? -0.05 : 0]).mesh());
    body.add(pivot);
    return pivot;
  });
  const tail = new THREE.Group();
  tail.position.set(0, 1.42, -0.85);
  tail.add(new Kit().add(new THREE.BoxGeometry(0.2, 0.2, 0.95), DARK, [0, -0.18, -0.42], [-0.45, 0, 0]).mesh());
  body.add(tail);
  group.scale.setScalar(0.4);

  let along = 0, step = 0, speed = 0, jump = 9;
  const length = LAPS.getLength(), at = new THREE.Vector3(), way = new THREE.Vector3();
  return {
    group,
    hop() { jump = 0; },
    update(t, dt) {
      const rest = t % 24 > 19.5; // a sit every so often
      speed += ((rest ? 0 : 2.5) - speed) * (1 - Math.exp(-dt * 4));
      along = (along + (speed * dt) / length) % 1;
      step += dt * speed * 1.25;
      jump += dt;
      LAPS.getPointAt(along, at); LAPS.getTangentAt(along, way);
      const sit = Math.max(0, 1 - speed / 0.6), gait = Math.min(1, speed / 1.5), s = step * Math.PI * 2;
      group.position.set(at.x, 0.06 + (jump < 0.6 ? Math.sin((jump / 0.6) * Math.PI) * 0.7 : 0), at.z);
      group.rotation.y = Math.atan2(way.x, way.z);
      // Gallop: front pair, then back pair
      legs[0].rotation.x = Math.sin(s) * 0.95 * gait; legs[1].rotation.x = Math.sin(s - 0.5) * 0.95 * gait;
      legs[2].rotation.x = Math.sin(s + 2.6) * 0.95 * gait - sit * 1.25; legs[3].rotation.x = Math.sin(s + 2.1) * 0.95 * gait - sit * 1.25;
      body.rotation.x = Math.sin(s + 1) * 0.09 * gait - sit * 0.5;
      body.position.y = Math.abs(Math.sin(s)) * 0.22 * gait - sit * 0.12; body.position.z = -sit * 0.2;
      head.rotation.x = -Math.sin(s + 1) * 0.1 * gait + sit * 0.42; head.rotation.y = sit * Math.sin(t * 1.1) * 0.5;
      tail.rotation.y = Math.sin(t * (sit > 0.5 ? 13 : 7)) * (0.25 + sit * 0.5); tail.rotation.x = 0.35 * gait;
    },
  };
}
