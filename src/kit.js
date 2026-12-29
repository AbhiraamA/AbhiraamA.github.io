// A tiny modelling kit. Shapes are added with a color and a position, then
// baked into one mesh, so a whole building costs a single draw call.
import * as THREE from 'three';

const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
const c = new THREE.Color();

export class Kit {
  constructor() { this.position = []; this.normal = []; this.color = []; }

  add(geometry, color, at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1]) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    m.compose(new THREE.Vector3(...at), q.setFromEuler(e.set(...turn)), new THREE.Vector3(...scale));
    g.applyMatrix4(m);
    g.computeVertexNormals();
    c.set(color);
    for (const v of g.attributes.position.array) this.position.push(v);
    for (const v of g.attributes.normal.array) this.normal.push(v);
    for (let i = 0; i < g.attributes.position.count; i++) this.color.push(c.r, c.g, c.b);
    return this;
  }
  // at is the middle of the box's base
  box(w, h, d, color, [x, y, z] = [0, 0, 0], turn) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, [x, y + h / 2, z], turn);
  }
  cone(top, bottom, h, sides, color, [x, y, z] = [0, 0, 0], turn) {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, sides), color, [x, y + h / 2, z], turn);
  }
  // A thin bar between two points
  bar(a, b, thick, color) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const len = from.distanceTo(to);
    const spin = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    const r = new THREE.Euler().setFromQuaternion(spin);
    const mid = from.add(to).multiplyScalar(0.5);
    return this.add(new THREE.BoxGeometry(thick, len, thick), color, mid.toArray(), [r.x, r.y, r.z]);
  }
  mesh(material = matte) {
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) {
      g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], 3));
    }
    return new THREE.Mesh(g, material);
  }
}

export const matte = new THREE.MeshLambertMaterial({ vertexColors: true });

// Outdoor surfaces react to the weather: snow settles on whatever faces up,
// and rain darkens everything a touch. Both run from 0 to 1.
export const weather = { snow: { value: 0 }, wet: { value: 0 } };
export function outdoors(material, cover = 1) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { snow: weather.snow, wet: weather.wet });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp; varying vec3 vSpot;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = normal.y; vSpot = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp; varying vec3 vSpot; uniform float snow, wet;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 patchAt = vSpot.xz * 1.3;
        float drift = 0.5 + 0.25 * sin(patchAt.x * 1.7 + sin(patchAt.y * 1.1) * 2.0) + 0.25 * sin(patchAt.y * 2.1 + patchAt.x);
        float settled = smoothstep(0.3, 0.75, vUp) * smoothstep(0.75 - ${cover.toFixed(2)}, 1.05 - ${cover.toFixed(2)} * 0.5, drift + 0.25) * snow;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 1.0), settled * mix(0.78, 0.3, step(vSpot.y, 0.14))) * (1.0 - wet * 0.13); // a dusting on the ground, more on roofs and trees`);
  };
  return material;
}
export const land = outdoors(new THREE.MeshLambertMaterial({ vertexColors: true }), 1);
// Windows and floodlights: world.js turns this up at night
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true });

export { random } from './random.js';
