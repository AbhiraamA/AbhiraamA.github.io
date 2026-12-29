// An old television, floating in the Lab, showing the AI playing House Call.
// It runs the real game: same rules, same graphics, with a trained network at the controls.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { EVERY_FRAMES, think } from './policy.js';

export const LAB = new THREE.Vector3(0, 48, 0);
const W = 288, H = 216;

export function createTV() {
  const group = new THREE.Group();
  group.position.copy(LAB);
  const k = new Kit(), wood = '#8a5a3c', dark = '#2b2d42', cream = '#e9e2d0';
  k.box(4.5, 3.35, 2.1, '#4a4e6b', [0, -1.35, -1.1]).box(4.62, 3.47, 0.35, dark, [0, -1.41, -0.1]).box(4.3, 2.75, 0.1, '#14161f', [0, -0.86, 0.06]);
  k.box(3.3, 2.5, 1.3, '#3d4160', [0, -0.95, -2.5]);
  k.box(4.3, 0.42, 0.12, '#3a3d57', [0, -1.36, 0.06]);
  for (let i = 0; i < 9; i++) k.box(0.07, 0.24, 0.05, '#1c1e2b', [-1.9 + i * 0.13, -1.27, 0.13]);
  for (const x of [1.45, 1.85]) k.add(new THREE.CylinderGeometry(0.13, 0.15, 0.14, 10), cream, [x, -1.15, 0.16], [Math.PI / 2, 0, 0]);
  k.box(0.1, 0.1, 0.05, '#e8392b', [1.1, -1.2, 0.13]);
  for (const s of [-1, 1]) k.bar([0, 1.95, -1], [s * 1.35, 3.35, -1.1], 0.06, '#c9cedb');
  k.box(0.5, 0.16, 0.5, dark, [0, 1.98, -1]);
  // Cabinet, console and pad
  k.box(5.6, 0.2, 2.9, wood, [0, -1.62, -0.7]).box(5.4, 0.85, 2.6, '#74492f', [0, -2.47, -0.75]);
  for (const x of [-1.8, 0, 1.8]) k.box(1.6, 0.62, 0.08, wood, [x, -2.36, 0.57]).box(0.3, 0.07, 0.07, '#e0b45a', [x, -2.08, 0.64]);
  for (const x of [-2.4, 2.4]) for (const z of [-1.8, 0.3]) k.box(0.2, 0.5, 0.2, '#5a3824', [x, -2.95, z]);
  group.add(k.mesh());
  const pad = new Kit().box(0.95, 0.12, 0.45, '#c9cedb').box(0.24, 0.05, 0.08, dark, [-0.28, 0.12, 0]).box(0.08, 0.05, 0.24, dark, [-0.28, 0.12, 0]).box(0.1, 0.05, 0.1, '#e8392b', [0.2, 0.12, 0.05]).box(0.1, 0.05, 0.1, '#3f77c4', [0.36, 0.12, -0.05]).mesh();
  pad.position.set(2.15, -1.42, 0.3); pad.rotation.y = -0.4;
  group.add(pad);

  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const face = document.createElement('canvas'), g = face.getContext('2d'), map = new THREE.CanvasTexture(face);
  face.width = W; face.height = H;
  map.colorSpace = THREE.SRGBColorSpace; map.minFilter = THREE.LinearFilter; map.magFilter = THREE.NearestFilter; map.generateMipmaps = false;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.95, 2.6), new THREE.MeshBasicMaterial({ map }));
  screen.position.set(0, 0.52, 0.12);
  group.add(screen);

  let parts = null, loading = false, brain = null, game = null, view = null, input = { x: 0, y: 1 }, frames = 0, bank = 0, over = 0, seed = 11, scores = [], bounce = 0;
  const text = (words, x, y, size, color, align = 'left') => {
    g.font = `${size}px 'Jersey 25', monospace`; g.textAlign = align; g.textBaseline = 'middle';
    g.fillStyle = '#0d0f18'; g.fillText(words, x + 2, y + 2); g.fillStyle = color; g.fillText(words, x, y);
  };
  async function load() {
    loading = true;
    const [rules, draw, teams] = await Promise.all([import('../tv-game/src/game.js'), import('../tv-game/src/draw.js'), import('../tv-game/src/teams.js'), document.fonts.load("20px 'Jersey 25'")]);
    parts = { ...rules, ...teams };
    view = draw.createView(canvas, "'Jersey 25', monospace");
    view.resize(W, H, 1);
    view.setTeam(teams.TEAMS[4]);
    deal();
  }
  function deal() {
    if (!parts) return;
    game = parts.createGame((seed = (seed * 48271) % 2147483647));
    game.skip(); view.reset();
    input = { x: 0, y: 1 }; frames = over = bank = 0;
  }
  return {
    group,
    get scores() { return scores; },
    // Put a different brain at the controls
    use(weights) { brain = weights; scores = []; deal(); },
    update(dt) {
      bounce += dt;
      pad.position.y = -1.42 + Math.abs(Math.sin(bounce * 7)) * (over ? 0 : 0.03);
      if (!parts) { if (!loading) load().catch(() => { loading = true; }); return; }
      if (!brain) return;
      bank = Math.min(0.15, bank + dt * parts.PACE);
      while (bank >= 1 / 60) {
        bank -= 1 / 60;
        if (over) { over += 1 / 60; continue; }
        if (game.phase === 'run') input = frames++ % EVERY_FRAMES === 0 ? think(brain, game) : { x: input.x, y: input.y };
        for (const e of game.step(1 / 60, input)) view.event(e, game, true);
        if (game.over) { over = 0.01; scores = [...scores, game.yards].slice(-5); }
      }
      if (over > 1.3) deal();
      view.draw(game, dt, true);
      g.drawImage(canvas, 0, 0);
      text(String(game.yards), W / 2, 22, 38, '#ffffff', 'center');
      text('AI', 12, 18, 22, '#ffe27a');
      g.fillStyle = 'rgb(6 8 16 / .14)';
      for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
      map.needsUpdate = true;
    },
  };
}
