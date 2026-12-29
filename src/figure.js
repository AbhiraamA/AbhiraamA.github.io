// A blocky athlete, built in feet, facing away from the viewer (toward -z).
import * as THREE from 'three';
import { Kit } from './kit.js';

export function createFigure({ shirt, sleeves = shirt, shorts, socks = shorts, skin = '#8a5a3a', boots = '#20263c', helmet, cap, hair = '#241a18', pads = 0, gloves = skin, stripe }) {
  const group = new THREE.Group(), body = new THREE.Group();
  group.add(body);
  const k = new Kit().box(1.5 + pads, 1.9, 0.85 + pads * 0.3, shirt, [0, 3, 0]).box(1.4, 0.45, 0.85, shorts, [0, 2.65, 0])
    .box(0.75, 0.8, 0.75, skin, [0, 4.98, 0]);
  if (helmet) {
    k.box(1.02, 0.95, 1.1, helmet, [0, 5.02, 0]).box(0.2, 0.98, 1.14, stripe ?? shirt, [0, 5.03, 0]);
    k.box(0.8, 0.1, 0.25, '#20263c', [0, 5.12, -0.6]);
  } else if (cap) k.box(0.85, 0.35, 0.85, cap, [0, 5.7, 0]).box(0.75, 0.1, 0.5, cap, [0, 5.68, -0.6]);
  else k.box(0.82, 0.32, 0.82, hair, [0, 5.62, 0.04]);
  body.add(k.mesh());

  const limb = (x, y, parts) => {
    const pivot = new THREE.Group(), kit = new Kit();
    let at = 0;
    for (const [w, h, color, z = 0] of parts) { at -= h; kit.box(w, h, w, color, [0, at, z]); }
    pivot.position.set(x, y, 0);
    pivot.add(kit.mesh());
    body.add(pivot);
    return pivot;
  };
  const leg = [[0.62, 1.1, shorts], [0.52, 1.35, socks], [0.6, 0.35, boots, -0.12]];
  const arm = [[0.5 + pads * 0.3, 0.9, sleeves], [0.4, 0.95, skin], [0.44, 0.3, gloves]];
  const reach = 0.95 + pads / 2;
  const legs = [limb(-0.4, 2.8, leg), limb(0.4, 2.8, leg)], arms = [limb(-reach, 4.75, arm), limb(reach, 4.75, arm)];

  return {
    group, body, legs, arms,
    // step counts strides, lean tips the body forward
    run(step, lean = 0.2, carry = false) {
      const s = Math.sin(step * Math.PI * 2);
      legs[0].rotation.x = s * 1.05; legs[1].rotation.x = -s * 1.05;
      arms[0].rotation.x = -s * 0.95; arms[1].rotation.x = carry ? 1.15 : s * 0.95;
      arms[0].rotation.z = arms[1].rotation.z = 0;
      body.position.y = Math.abs(Math.cos(step * Math.PI * 2)) * 0.22;
      body.rotation.set(-lean, 0, 0);
    },
    stand(t = 0) {
      for (const part of [...legs, ...arms]) part.rotation.set(0, 0, 0);
      arms[0].rotation.z = -0.12; arms[1].rotation.z = 0.12;
      body.position.y = Math.sin(t * 2) * 0.03;
      body.rotation.set(0, 0, 0);
    },
  };
}
