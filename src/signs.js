// Text and crowds in the 3D world, painted on small canvases.
import * as THREE from 'three';
import { random } from './kit.js';

const painters = [];
export const repaintSigns = () => painters.forEach((paint) => paint());

// A flat sign. w and h are its size in the world. Returns a mesh with write(lines).
export function sign(text, w, h, { back = '#0b1a30', ink = '#ffffff', size = 16, clear = false, lit = true } = {}) {
  const c = document.createElement('canvas');
  c.height = size * (Array.isArray(text) ? text.length : 1) + 8;
  c.width = Math.round((c.height * w) / h);
  const g = c.getContext('2d'), map = new THREE.CanvasTexture(c);
  map.magFilter = THREE.NearestFilter;
  map.colorSpace = THREE.SRGBColorSpace;
  const Material = lit ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new Material({ map, transparent: clear }));
  let lines = [].concat(text);
  const inks = [].concat(ink);
  const paint = () => {
    g.clearRect(0, 0, c.width, c.height);
    if (!clear) { g.fillStyle = back; g.fillRect(0, 0, c.width, c.height); }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${size}px 'DotGothic16', monospace`;
    lines.forEach((line, i) => {
      g.fillStyle = inks[i % inks.length];
      // Drawn twice, one pixel apart, for a bolder pixel letter
      const y = 4 + size * (i + 0.5) + 1;
      g.fillText(line, c.width / 2, y, c.width - 6);
      g.fillText(line, c.width / 2 + 1, y, c.width - 6);
    });
    map.needsUpdate = true;
  };
  paint();
  painters.push(paint);
  mesh.write = (...next) => { lines = next; paint(); };
  return mesh;
}

// A sloped bank of fans in the team's colors
export function crowd(w, h, colors, seed = 1) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 32;
  const g = c.getContext('2d'), rnd = random(seed);
  g.fillStyle = '#1a2136';
  g.fillRect(0, 0, 128, 32);
  for (let y = 0; y < 32; y += 4) for (let x = (y / 4) % 2; x < 128; x += 3) {
    if (rnd() < 0.1) continue;
    g.fillStyle = colors[Math.floor(rnd() * colors.length)];
    g.fillRect(x, y + 1, 2, 3);
    g.fillStyle = ['#c99a76', '#8a5a3a', '#e3bd99', '#5e3d2a'][Math.floor(rnd() * 4)];
    g.fillRect(x, y, 2, 1);
  }
  const map = new THREE.CanvasTexture(c);
  map.magFilter = THREE.NearestFilter;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(w / 26, h / 7);
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
}
