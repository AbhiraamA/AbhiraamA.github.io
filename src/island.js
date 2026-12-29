// The island: ground, landmarks, trees and clouds, all built from code.
import * as THREE from 'three';
import { Kit, glow, land, matte, outdoors, random } from './kit.js';
import { createDog, LAPS } from './dog.js';
import { sign } from './signs.js';

// Where each landmark stands. x is right, z is toward the viewer.
export const places = {
  unc:      { x: 0,     z: -0.8, height: 2.7 },
  office:   { x: 8.5,   z: -3.0, height: 1.3 },
  pitch:    { x: -8.6,  z: 1.4,  height: 1.0 },
  library:  { x: -7.2,  z: -5.6, height: 2.2 },
  medicine: { x: 10.4,  z: -7.2, height: 2.4, az: 0.6 },
  house:    { x: 4.6,   z: -8.6, height: 2.0, az: -0.5 },
  gridiron: { x: -9.0,  z: 6.3,  height: 1.4 },
  ballpark: { x: 0,     z: 8.0,  height: 1.6 },
  market:   { x: 9.4,   z: 4.2,  height: 2.1 },
};
export const PLATE = new THREE.Vector3(0, 0.05, 11.6); // home plate
export const FOOT = 0.03;                              // one foot, in island units

const HILL = { x: -1.4, z: -10.2 };
const rim = (a) => 15.2 * (1 + 0.05 * Math.sin(3 * a + 0.6) + 0.035 * Math.sin(5 * a + 1));
const bump = (x, z, cx, cz, size) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / size);

function groundHeight(x, z) {
  return 4.6 * bump(x, z, HILL.x, HILL.z, 5.5) + 1.5 * bump(x, z, HILL.x - 3, HILL.z - 2.4, 4);
}

function grassTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d'), rnd = random(5);
  for (let i = 0; i < 1024; i++) {
    const v = 214 + Math.floor(rnd() * 42);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(i % 32, i >> 5, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function ground() {
  const rings = 22, spokes = 64, position = [], color = [], uv = [], index = [];
  const rnd = random(11), c = new THREE.Color();
  for (let r = 0; r <= rings; r++) for (let s = 0; s < spokes; s++) {
    const a = (s / spokes) * Math.PI * 2, d = (r / rings) * rim(a);
    const x = Math.sin(a) * d, z = Math.cos(a) * d, y = groundHeight(x, z);
    position.push(x, y, z);
    uv.push(x * 0.22, z * 0.22);
    if (y > 3.6) c.set('#f6f4ee');
    else if (y > 2.1) c.set('#a08f86');
    else c.set('#5fae4c').lerp(new THREE.Color('#8ccb58'), rnd() * 0.7);
    if (r === rings) c.set('#4b9444');
    color.push(c.r, c.g, c.b);
  }
  for (let r = 0; r < rings; r++) for (let s = 0; s < spokes; s++) {
    const n = (s + 1) % spokes, a = r * spokes + s, b = r * spokes + n;
    index.push(a, a + spokes, b, b, a + spokes, b + spokes);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return new THREE.Mesh(g, outdoors(new THREE.MeshLambertMaterial({ vertexColors: true, map: grassTexture() }), 0.3));
}

function cliffs() {
  const rnd = random(3), spokes = 32;
  const levels = [[0, 1], [-0.7, 1.0], [-2.4, 0.86], [-4.6, 0.6], [-7, 0.34], [-9.4, 0.12]];
  const tones = ['#4b9444', '#c08a68', '#a8736a', '#8d6277', '#7a5a80'];
  const ring = levels.map(([y, k], i) => Array.from({ length: spokes }, (_, s) => {
    const a = (s / spokes) * Math.PI * 2;
    const d = rim(a) * k * (i > 1 ? 0.86 + rnd() * 0.28 : 1);
    return [Math.sin(a) * d, y - (i > 1 ? rnd() * 1.1 : 0), Math.cos(a) * d];
  }));
  const position = [], color = [], c = new THREE.Color();
  for (let i = 0; i < levels.length - 1; i++) for (let s = 0; s < spokes; s++) {
    const n = (s + 1) % spokes, A = ring[i][s], B = ring[i][n], C = ring[i + 1][s], D = ring[i + 1][n];
    c.set(tones[i]).multiplyScalar(0.9 + rnd() * 0.2);
    for (const v of [A, C, B, B, C, D]) { position.push(...v); color.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, land);
}

const BOARD = { w: 1.76, h: 0.44, y: 0.3 };
const ROAD = { x: 0, z: -0.8, w: 5.6, d: 4.4 };
export const onRoad = (a) => [ROAD.x + Math.sin(a) * ROAD.w, ROAD.z + Math.cos(a) * ROAD.d];

function roads() {
  const k = new Kit(), sand = '#ecd9a4';
  const strip = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1), a = Math.atan2(x2 - x1, z2 - z1);
    k.add(new THREE.BoxGeometry(0.62, 0.06, len + 0.2), sand, [(x1 + x2) / 2, 0.02 + groundHeight((x1 + x2) / 2, (z1 + z2) / 2), (z1 + z2) / 2], [0, a, 0]);
  };
  for (let i = 0; i < 28; i++) strip(...onRoad((i / 28) * Math.PI * 2), ...onRoad(((i + 1) / 28) * Math.PI * 2));
  strip(5.4, -1.8, 6.3, -2.2);
  strip(5.2, 0.8, 8.2, 3.4);
  strip(-5.4, 0.2, -6.6, 0.8);
  strip(-4.4, -3.6, -6.2, -4.8);
  strip(3.2, -4.4, 4.2, -7.2);
  return k.mesh(land);
}

/* Landmarks. Each builds around its own origin: solid parts in k, lit parts in lit. */
const build = {
  // The Old Well and the bell tower, on a brick quad
  unc(k, lit) {
    const blue = '#7bafd4', stone = '#f8f6ef';
    k.cone(2.5, 2.5, 0.07, 20, '#c47c62').cone(1.75, 1.8, 0.12, 16, '#e4dccb', [0, 0.07, 0]).cone(1.5, 1.55, 0.12, 16, stone, [0, 0.19, 0]);
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) * Math.PI / 4, x = Math.sin(a) * 1.12, z = Math.cos(a) * 1.12;
      k.box(0.26, 0.08, 0.26, stone, [x, 0.31, z], [0, a, 0]).cone(0.085, 0.105, 1.1, 7, '#ffffff', [x, 0.38, z]).box(0.25, 0.09, 0.25, stone, [x, 1.46, z], [0, a, 0]);
    }
    k.cone(1.36, 1.36, 0.2, 16, '#ffffff', [0, 1.54, 0]).cone(1.44, 1.44, 0.07, 16, stone, [0, 1.74, 0]);
    k.cone(0.95, 1.3, 0.3, 14, '#b9c4cf', [0, 1.8, 0]).cone(0.5, 0.95, 0.3, 14, '#c6d0da', [0, 2.1, 0]).cone(0.1, 0.5, 0.16, 14, '#d2dbe3', [0, 2.4, 0]);
    k.cone(0.03, 0.09, 0.22, 6, '#f3cf45', [0, 2.54, 0]);
    k.cone(0.16, 0.24, 0.5, 8, stone, [0, 0.31, 0]).cone(0.3, 0.16, 0.12, 8, '#8fc9e8', [0, 0.81, 0]);
    // Bell tower
    const x = -2.7, z = -1.7;
    k.box(1.1, 0.2, 1.1, stone, [x, 0, z]).box(0.78, 2.3, 0.78, '#b5614b', [x, 0.2, z]).box(0.9, 0.1, 0.9, stone, [x, 2.5, z]);
    k.box(0.7, 0.6, 0.7, '#ffffff', [x, 2.6, z]).box(0.34, 0.42, 0.74, '#33415c', [x, 2.66, z]).box(0.74, 0.42, 0.34, '#33415c', [x, 2.66, z]);
    k.box(0.86, 0.09, 0.86, stone, [x, 3.2, z]).add(new THREE.CylinderGeometry(0, 0.5, 0.95, 4), '#6f8fa6', [x, 3.76, z], [0, Math.PI / 4, 0]);
    lit.add(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 10), '#fff6d6', [x, 2.12, z + 0.4], [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) k.box(0.05, 1.2, 0.05, '#ffffff', [s * 2.1, 0, 1.2]).box(0.42, 0.6, 0.04, blue, [s * 2.1 + 0.23, 0.56, 1.2]);
  },
  medicine(k, lit) {
    k.box(3.5, 0.08, 2.8, '#dfe3ea', [0, 0, 0.2]);
    k.box(1.6, 2.1, 1.3, '#f4f6fa', [-0.6, 0.08, -0.3]).box(1.7, 1.15, 1.5, '#e4eaf2', [0.85, 0.08, 0]).box(1.7, 0.1, 1.4, '#7bafd4', [-0.6, 2.18, -0.3]);
    for (let f = 0; f < 4; f++) for (let i = 0; i < 3; i++) lit.box(0.3, 0.24, 0.04, '#ffdf94', [-1.08 + i * 0.48, 0.3 + f * 0.46, 0.36]);
    for (let i = 0; i < 3; i++) { lit.box(0.34, 0.26, 0.04, '#ffdf94', [0.36 + i * 0.48, 0.75, 0.76]); lit.box(0.04, 0.26, 0.3, '#ffdf94', [1.71, 0.75, -0.45 + i * 0.45]); }
    lit.box(0.5, 0.42, 0.05, '#ffdf94', [0.85, 0.1, 0.76]);
    // A scanner on the lawn, for the imaging work
    k.add(new THREE.TorusGeometry(0.42, 0.17, 6, 14), '#ffffff', [-1.0, 0.66, 1.05]).box(0.9, 0.16, 0.42, '#b9c4d2', [-1.0, 0.08, 1.05]).box(0.3, 0.08, 1.0, '#7bafd4', [-1.0, 0.52, 1.2]);
  },
  gridiron(k) {
    k.box(4.8, 0.09, 2.5, '#3f8f45').box(0.5, 0.1, 2.5, '#1d3f73', [-2.15, 0, 0]).box(0.5, 0.1, 2.5, '#1d3f73', [2.15, 0, 0]);
    for (let i = 0; i < 9; i++) k.box(0.045, 0.11, 2.3, '#ffffff', [-1.88 + i * 0.47, 0, 0]);
    for (const s of [-1, 1]) {
      k.box(4.8, 0.11, 0.05, '#ffffff', [0, 0, s * 1.2]);
      k.box(0.07, 0.42, 0.07, '#f0c63c', [s * 2.45, 0, 0]).box(0.07, 0.06, 0.9, '#f0c63c', [s * 2.45, 0.42, 0]);
      for (const z of [-0.42, 0.42]) k.box(0.06, 0.8, 0.06, '#f0c63c', [s * 2.45, 0.45, z]);
      k.box(1.5, 0.16, 0.22, '#c3c9d4', [s * 1.1, 0, 1.55]);
    }
  },
  // A ring-shaped glass campus around an apple orchard
  office(k, lit) {
    const n = 32, R = 1.85, rnd = random(9);
    k.cone(2.35, 2.35, 0.05, 28, '#79b95a').cone(1.5, 1.5, 0.07, 24, '#6bb04f').cone(0.42, 0.45, 0.09, 14, '#6cc0e4', [0.25, 0, 0.3]);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = Math.sin(a) * R, z = Math.cos(a) * R, w = (Math.PI * 2 * (R + 0.3)) / n + 0.03;
      lit.box(w * 0.94, 0.62, 0.5, '#ffe7b0', [x, 0.06, z], [0, a, 0]);
      for (const y of [0.05, 0.25, 0.45, 0.66]) k.box(w, 0.05, y > 0.6 ? 0.68 : 0.62, '#fbfcfe', [x, y, z], [0, a, 0]);
      k.box(w * 0.9, 0.03, 0.34, i % 4 ? '#3b4660' : '#fbfcfe', [x, 0.71, z], [0, a, 0]);
    }
    const tree = (x, z, s) => {
      k.cone(0.03 * s, 0.05 * s, 0.24 * s, 5, '#8a5f43', [x, 0.06, z]).add(new THREE.IcosahedronGeometry(0.25 * s, 1), '#3f9a48', [x, 0.06 + 0.42 * s, z]);
      for (let j = 0; j < 7; j++) {
        const a = rnd() * 6.3, h = rnd() * 1.4 - 0.5, r = Math.sqrt(1 - Math.min(0.9, h * h)) * 0.25 * s;
        k.add(new THREE.IcosahedronGeometry(0.055 * s, 0), '#e0301e', [x + Math.sin(a) * r, 0.06 + 0.42 * s + h * 0.25 * s, z + Math.cos(a) * r]);
      }
    };
    for (const [x, z, s] of [[-0.7, 0.5, 1.5], [-0.35, -0.65, 1.7], [0.75, -0.45, 1.5], [0.95, 0.55, 1.2], [-1.05, -0.25, 1.2], [0.15, 1.0, 1.2]]) tree(x, z, s);
  },
  pitch(k, lit) {
    k.box(5, 0.1, 3.4, '#4a9a45', [0, 0, 0]);
    for (let i = 0; i < 5; i += 2) k.box(1, 0.11, 3.4, '#57ab4e', [-2 + i, 0, 0]);
    const line = (w, d, x, z) => k.box(w, 0.13, d, '#ffffff', [x, 0, z]);
    line(4.6, 0.06, 0, 1.5); line(4.6, 0.06, 0, -1.5); line(0.06, 3, -2.3, 0); line(0.06, 3, 2.3, 0); line(0.06, 3, 0, 0);
    for (const s of [-1, 1]) {
      line(0.06, 1.6, s * 1.6, 0); line(0.7, 0.06, s * 1.95, 0.8); line(0.7, 0.06, s * 1.95, -0.8);
      k.bar([s * 2.35, 0.1, 0.5], [s * 2.35, 0.6, 0.5], 0.08, '#ffffff');
      k.bar([s * 2.35, 0.1, -0.5], [s * 2.35, 0.6, -0.5], 0.08, '#ffffff');
      k.bar([s * 2.35, 0.6, -0.54], [s * 2.35, 0.6, 0.54], 0.08, '#ffffff');
      k.box(0.06, 0.44, 1, '#c9d6e4', [s * 2.6, 0.1, 0]);
    }
    for (let i = 0; i < 16; i++) line(0.12, 0.05, Math.cos(i * 0.3927) * 0.5, Math.sin(i * 0.3927) * 0.5);
    k.add(new THREE.IcosahedronGeometry(0.15, 1), '#ffffff', [0.7, 0.26, 0.4]);
    for (let i = 0; i < 3; i++) k.box(4, 0.2 + i * 0.2, 0.3, ['#d8412f', '#e8e6df', '#d8412f'][i], [0, 0, -2 - i * 0.3]);
    lit.box(0.5, 0.18, 0.08, '#fff6d6', [-2.6, 1.7, -1.9]); lit.box(0.5, 0.18, 0.08, '#fff6d6', [2.6, 1.7, -1.9]);
    k.box(0.08, 1.7, 0.08, '#8892a6', [-2.6, 0, -1.94]); k.box(0.08, 1.7, 0.08, '#8892a6', [2.6, 0, -1.94]);
  },
  library(k, lit) {
    k.box(3.4, 0.14, 2.6, '#d9cfc0', [0, 0, 0.1]).box(3.1, 0.14, 2.3, '#e6dccd', [0, 0.14, 0]);
    k.box(2.5, 1.1, 1.5, '#cf8d6a', [0, 0.28, -0.2]);
    for (let i = 0; i < 5; i++) k.cone(0.09, 0.11, 1.1, 6, '#fbf5ea', [-1.12 + i * 0.56, 0.28, 0.85]);
    k.box(2.9, 0.14, 2.3, '#fbf5ea', [0, 1.38, 0]);
    lit.box(0.4, 0.7, 0.06, '#ffdf94', [0, 0.3, 0.56]); lit.box(0.28, 0.4, 0.06, '#ffdf94', [-0.7, 0.5, 0.56]); lit.box(0.28, 0.4, 0.06, '#ffdf94', [0.7, 0.5, 0.56]);
    // The roof is an open book
    for (const s of [-1, 1]) {
      k.add(new THREE.BoxGeometry(1.62, 0.08, 2.5), '#3c6db4', [s * 0.76, 1.78, 0], [0, 0, s * 0.3]);
      k.add(new THREE.BoxGeometry(1.5, 0.12, 2.3), '#ffffff', [s * 0.74, 1.87, 0], [0, 0, s * 0.3]);
      for (let i = 0; i < 4; i++) k.add(new THREE.BoxGeometry(1.1, 0.03, 0.08), '#9aa7bd', [s * 0.72, 1.945, -0.75 + i * 0.5], [0, 0, s * 0.3]);
    }
  },
  market(k, lit) {
    k.box(3, 0.08, 2.8, '#d5cdbd', [0, 0, 0.3]);
    k.box(2.5, 1.35, 1.6, '#f3e6c8', [0, 0.08, -0.2]);
    k.box(2.64, 0.14, 1.74, '#b5563f', [0, 1.43, -0.2]);
    k.box(2.36, 0.62, 0.1, '#f8f6ef', [0, 1.54, 0.7]);
    lit.box(0.95, 0.62, 0.06, '#ffdf94', [-0.6, 0.3, 0.6]); lit.box(0.44, 0.8, 0.06, '#ffdf94', [0.75, 0.1, 0.6]);
    for (let i = 0; i < 8; i++) k.add(new THREE.BoxGeometry(0.325, 0.05, 0.7), i % 2 ? '#ffffff' : '#d8412f', [-1.14 + i * 0.325, 1.12, 0.92], [0.42, 0, 0]);
    const fruit = ['#e98b2a', '#d8412f', '#7fb83c'];
    for (let i = 0; i < 3; i++) {
      k.box(0.4, 0.26, 0.4, '#a8764a', [-1.0 + i * 0.46, 0.08, 1.15]);
      for (let j = 0; j < 4; j++) k.add(new THREE.IcosahedronGeometry(0.1, 0), fruit[i], [-1.1 + i * 0.46 + (j % 2) * 0.2, 0.37, 1.06 + (j >> 1) * 0.2]);
    }
  },
  house(k, lit) {
    k.box(1.7, 1, 1.4, '#f1efe8');
    k.add(new THREE.CylinderGeometry(0.02, 1.32, 0.95, 4, 1), '#3f5f9c', [0, 1.46, 0], [0, Math.PI / 4, 0], [1.06, 1, 0.92]);
    k.box(0.24, 0.7, 0.24, '#b5563f', [0.5, 1.2, -0.2]);
    lit.box(0.34, 0.34, 0.05, '#ffdf94', [-0.45, 0.42, 0.7]); lit.box(0.34, 0.34, 0.05, '#ffdf94', [0.45, 0.42, 0.7]);
    lit.box(0.05, 0.34, 0.34, '#ffdf94', [0.85, 0.42, 0]);
    k.box(0.3, 0.62, 0.06, '#d8412f', [0, 0, 0.7]);
  },
  ballpark(k, lit) {
    // Built in feet around home plate, which sits at the origin
    const f = FOOT, oz = PLATE.z - places.ballpark.z;
    const fan = (r, y, color, from = -Math.PI / 4, sweep = Math.PI / 2, cz = 0) =>
      k.add(new THREE.CircleGeometry(r * f, 24, from + Math.PI / 2, sweep), color, [0, y, oz - cz * f], [-Math.PI / 2, 0, 0]);
    k.add(new THREE.CircleGeometry(30 * f, 20), '#c98a5a', [0, 0.044, oz], [-Math.PI / 2, 0, 0]);
    for (let i = 5; i > 0; i--) fan(150 + i * 12, 0.022 + (5 - i) * 0.003, i % 2 ? '#4d9c46' : '#5cae50');
    fan(128, 0.042, '#c98a5a');
    k.add(new THREE.PlaneGeometry(76 * f, 76 * f), '#5cae50', [0, 0.05, oz - 63.6 * f], [-Math.PI / 2, 0, Math.PI / 4]);
    k.cone(5 * f, 9 * f, 0.03, 12, '#c98a5a', [0, 0.05, oz - 60.5 * f]);
    k.box(2 * f, 0.02, 0.5 * f, '#ffffff', [0, 0.078, oz - 60.5 * f]);
    for (const [bx, bz] of [[63.6, 63.6], [0, 127.3], [-63.6, 63.6]]) k.box(2.6 * f, 0.05, 2.6 * f, '#ffffff', [bx * f, 0.045, oz - bz * f], [0, Math.PI / 4, 0]);
    k.add(new THREE.PlaneGeometry(1.42 * f, 0.8 * f), '#ffffff', [0, 0.048, oz - 0.4 * f], [-Math.PI / 2, 0, 0]);
    k.add(new THREE.CircleGeometry(0.71 * f, 2, Math.PI, Math.PI), '#ffffff', [0, 0.048, oz], [-Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) {
      k.add(new THREE.PlaneGeometry(0.35 * f, 202 * f), '#ffffff', [s * 75 * f, 0.049, oz - 75 * f], [-Math.PI / 2, 0, -s * Math.PI / 4]);
      for (const w of [2.2, 6.2]) k.add(new THREE.PlaneGeometry(0.3 * f, 6 * f), '#ffffff', [s * w * f, 0.047, oz], [-Math.PI / 2, 0, 0]);
      for (const d of [-3, 3]) k.add(new THREE.PlaneGeometry(4.3 * f, 0.3 * f), '#ffffff', [s * 4.2 * f, 0.047, oz + d * f], [-Math.PI / 2, 0, 0]);
    }
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI / 4 + ((i + 0.5) / 14) * (Math.PI / 2), r = 212 * f;
      k.box(24.5 * f, 0.3, 0.06, i % 4 === 1 ? '#7bafd4' : '#1f5a45', [Math.sin(a) * r, 0, oz - Math.cos(a) * r], [0, -a, 0]);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const a = s * Math.PI / 4;
      k.box(0.24, 0.16 + i * 0.16, 2.3, i % 2 ? '#7bafd4' : '#dfe6ef', [s * (1.75 + i * 0.18), 0, oz - 0.95 + i * 0.18], [0, -a, 0]);
    }
    // Scoreboard and light towers
    k.box(BOARD.w + 0.12, BOARD.h + 0.12, 0.1, '#22405f', [0, BOARD.y, oz - 232 * f]);
    k.box(2.56, 0.36, 0.1, '#ffffff', [0, BOARD.y + BOARD.h + 0.14, oz - 232 * f]);
    k.box(0.1, 0.42, 0.1, '#54627c', [-0.6, 0, oz - 232 * f]).box(0.1, 0.42, 0.1, '#54627c', [0.6, 0, oz - 232 * f]);
    for (const [x, z] of [[-2.2, -5.4], [2.2, -5.4], [-4.3, -2.0], [4.3, -2.0]]) {
      k.box(0.09, 2.1, 0.09, '#8892a6', [x, 0, oz + z]);
      k.box(0.8, 0.42, 0.08, '#6b7690', [x, 2.05, oz + z]);
      for (let i = 0; i < 8; i++) lit.box(0.14, 0.14, 0.05, '#fffbe6', [x - 0.29 + (i % 4) * 0.193, 2.1 + (i >> 2) * 0.19, oz + z + 0.05]);
    }
  },
};

function trees() {
  const k = new Kit(), rnd = random(21), spots = Object.values(places), dogTrack = LAPS.getPoints(80);
  let made = 0;
  for (let i = 0; i < 900 && made < 74; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * (rim(a) - 0.9);
    const x = Math.sin(a) * d, z = Math.cos(a) * d, y = groundHeight(x, z);
    const road = Math.abs(Math.hypot((x - ROAD.x) / ROAD.w, (z - ROAD.z) / ROAD.d) - 1) < 0.17;
    const near = spots.some((p) => Math.hypot(p.x - x, p.z - z) < (p === places.pitch ? 3.6 : p === places.unc ? 3.6 : p === places.gridiron ? 3.1 : p === places.office ? 2.9 : 2.7));
    const field = z > 3.9 && Math.abs(x) < 6.2;
    const track = dogTrack.some((p) => Math.hypot(p.x - x, p.z - z) < 0.8);
    if (road || near || field || track || y > 1.9) continue;
    const s = 0.6 + rnd() * 0.55;
    k.cone(0.07 * s, 0.1 * s, 0.4 * s, 5, '#8a5f43', [x, y, z]);
    if (rnd() < 0.6) {
      k.cone(0, 0.5 * s, 0.75 * s, 6, '#2f8057', [x, y + 0.3 * s, z], [0, rnd() * 3, 0]);
      k.cone(0, 0.38 * s, 0.65 * s, 6, '#3c9562', [x, y + 0.72 * s, z], [0, rnd() * 3, 0]);
    } else {
      k.add(new THREE.IcosahedronGeometry(0.46 * s, 0), rnd() < 0.5 ? '#55a548' : '#6fb94e', [x, y + 0.75 * s, z], [rnd() * 3, rnd() * 3, 0]);
    }
    made++;
  }
  return k.mesh(land);
}

const fluff = new THREE.MeshLambertMaterial({ vertexColors: true });
function cloud(seed) {
  const k = new Kit(), rnd = random(seed);
  for (let i = 0; i < 5; i++) {
    const s = 0.9 + rnd() * 0.8 - Math.abs(i - 2) * 0.22;
    k.add(new THREE.IcosahedronGeometry(s, 1), '#ffffff', [(i - 2) * 1.05, s * 0.22, rnd() * 0.7], [0, rnd() * 3, 0], [1, 0.62, 0.9]);
  }
  return k.mesh(fluff);
}

// The North Carolina state flag
function carolinaFlag() {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 96; c.height = 62;
  const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  r(0, 0, 96, 62, '#ffffff'); r(32, 0, 64, 31, '#c8202f'); r(0, 0, 32, 62, '#0b3a82');
  g.fillStyle = '#ffffff';
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, d = i % 2 ? 3.4 : 8.6; g.lineTo(16 + Math.cos(a) * d, 31 + Math.sin(a) * d); }
  g.fill();
  g.fillStyle = '#f0c63c'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('N', 5.5, 31); g.fillText('C', 26.5, 31);
  g.strokeStyle = '#f0c63c'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(5, 16); g.quadraticCurveTo(16, 10, 27, 16); g.stroke();
  g.beginPath(); g.moveTo(5, 46); g.quadraticCurveTo(16, 52, 27, 46); g.stroke();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createIsland() {
  const group = new THREE.Group(), pop = [];
  group.add(ground(), cliffs(), roads());

  const wood = trees();
  group.add(wood);
  pop.push(wood);

  for (const [name, p] of Object.entries(places)) {
    const k = new Kit(), lit = new Kit(), place = new THREE.Group();
    build[name](k, lit);
    place.add(k.mesh(land), lit.mesh(glow));
    place.position.set(p.x, groundHeight(p.x, p.z), p.z);
    p.y = place.position.y;
    group.add(place);
    pop.push(place);
  }

  // Scoreboard text, and what every ballpark in this state should say
  const outfield = PLATE.z - 232 * FOOT + 0.06;
  const board = sign(['PLAY BALL', ''], BOARD.w, BOARD.h, { ink: ['#ffdf94', '#ff8f7d'] });
  board.position.set(0, BOARD.y + 0.06 + BOARD.h / 2, outfield);
  const raleigh = sign('BRING THE MLB TO RALEIGH', 2.48, 0.28, { back: '#c8202f' });
  raleigh.position.set(0, BOARD.y + BOARD.h + 0.32, outfield);
  group.add(board, raleigh);

  const shop = sign('APNA BAZAR', 2.24, 0.5, { back: '#1f6b4a' });
  shop.position.set(places.market.x, places.market.y + 1.85, places.market.z + 0.76);
  group.add(shop);

  // Flag on the summit
  const top = groundHeight(HILL.x, HILL.z);
  group.add(new Kit().box(0.08, 2.3, 0.08, '#f6f4ee', [HILL.x, top - 0.1, HILL.z]).cone(0.09, 0.09, 0.12, 6, '#f0c63c', [HILL.x, top + 2.2, HILL.z]).mesh());
  const FLAG = { w: 1.65, h: 1.05 };
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(FLAG.w, FLAG.h, 8, 1), new THREE.MeshLambertMaterial({ map: carolinaFlag(), side: THREE.DoubleSide }));
  flag.position.set(HILL.x + FLAG.w / 2 + 0.04, top + 1.62, HILL.z);
  group.add(flag);

  // A little sports car that laps the quad
  const paint = '#e0301e', car = new Kit();
  car.box(0.46, 0.12, 1.0, paint, [0, 0.08, 0]).box(0.44, 0.07, 0.5, paint, [0, 0.2, -0.22]);
  car.add(new THREE.BoxGeometry(0.43, 0.05, 0.5), paint, [0, 0.215, 0.24], [0.16, 0, 0]);
  car.add(new THREE.CylinderGeometry(0.17, 0.3, 0.15, 4), '#26304a', [0, 0.33, -0.08], [0, Math.PI / 4, 0], [0.98, 1, 1.35]).box(0.24, 0.02, 0.32, paint, [0, 0.4, -0.08]);
  car.box(0.5, 0.03, 0.12, '#26304a', [0, 0.36, -0.46]).box(0.03, 0.1, 0.05, '#26304a', [-0.18, 0.27, -0.46]).box(0.03, 0.1, 0.05, '#26304a', [0.18, 0.27, -0.46]);
  for (const s of [-1, 1]) {
    car.box(0.14, 0.04, 0.03, '#fff6d6', [s * 0.14, 0.13, 0.5]).box(0.14, 0.04, 0.03, '#ffb0a0', [s * 0.14, 0.15, -0.5]);
    for (const z of [-0.3, 0.32]) car.add(new THREE.CylinderGeometry(0.105, 0.105, 0.09, 10), '#20242f', [s * 0.21, 0.105, z], [0, 0, Math.PI / 2]).add(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6), '#d5dae4', [s * 0.21, 0.105, z], [0, 0, Math.PI / 2]);
  }
  const carMesh = car.mesh();
  group.add(carMesh);

  const clouds = [[15, 7.5, 3.4, 1.5], [19, 9, 2.3, 1.1], [13, -8.2, 0.9, 1.7], [20, 7, 4.5, 1.2], [15, -10, 5.7, 1.3]].map(([r, y, a, s], i) => {
    const mesh = cloud(40 + i);
    group.add(mesh);
    return { mesh, r, y, a, s };
  });

  const dog = createDog();
  group.add(dog.group);

  // Red pointer that hangs over the job you're reading
  const pointer = new Kit().cone(0.34, 0, 0.62, 4, '#e8392b').cone(0, 0.34, 0.2, 4, '#ff7a63', [0, 0.62, 0]).mesh();
  group.add(pointer);

  return {
    group, board, dog, clouds,
    // grow: 0..1, how far the opening has played. far: 0..1, clouds only show from a distance
    update(t, dt, grow, active, far) {
      dog.update(t, dt);
      pop.forEach((o, i) => {
        const k = Math.min(1, Math.max(0, grow * 2.2 - i * 0.16));
        const s = k === 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
        o.scale.y = Math.max(0.001, s);
        o.visible = k > 0;
      });
      const wave = flag.geometry.attributes.position;
      for (let i = 0; i < wave.count; i++) wave.setZ(i, Math.sin(t * 5 - wave.getX(i) * 4) * 0.08 * (wave.getX(i) + 0.82));
      wave.needsUpdate = true;
      flag.geometry.computeVertexNormals();

      const a = t * 0.34, [x, z] = onRoad(a), [x2, z2] = onRoad(a + 0.02);
      carMesh.position.set(x, groundHeight(x, z) + 0.06, z);
      carMesh.rotation.y = Math.atan2(x2 - x, z2 - z);

      for (const c of clouds) {
        const b = c.a + t * 0.012;
        c.mesh.position.set(Math.sin(b) * c.r, c.y, Math.cos(b) * c.r);
        c.mesh.rotation.y = b;
        c.mesh.visible = far > 0.01;
        c.mesh.scale.setScalar(Math.max(0.01, c.s * far));
      }
      const p = places[active];
      pointer.visible = !!p;
      if (p) {
        pointer.position.set(p.x, p.y + p.height + 0.5 + Math.abs(Math.sin(t * 3)) * 0.35, p.z);
        pointer.rotation.y = t * 2;
      }
    },
  };
}
