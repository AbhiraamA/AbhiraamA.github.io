// Camera, light and time of day. main.js says where to look; this file
// gets the camera there and draws the frame.
import * as THREE from 'three';
import { glow, weather } from './kit.js';
import { createIsland, places, PLATE, FOOT } from './island.js';
import { createItems, SKY } from './items.js';
import { createPitch } from './pitch.js';
import { createFootball, FOOTBALL } from './football.js';
import { createSoccer, SOCCER } from './soccer.js';
import { createTV, LAB } from './tv.js';
import { repaintSigns } from './signs.js';
import { createScreen } from './screen.js';

const rgb = (hex) => { const c = new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace); return new THREE.Vector3(c.r, c.g, c.b); };
const skies = {
  day:   { top: rgb('#74b6e8'), low: rgb('#dff1f3'), sun: 2.7, sunColor: new THREE.Color('#fff3da'), fill: 2.0, fillColor: new THREE.Color('#dcebff'), night: 0 },
  dawn:  { top: rgb('#8fb0e6'), low: rgb('#ffd8cc'), sun: 2.4, sunColor: new THREE.Color('#ffd9c2'), fill: 2.2, fillColor: new THREE.Color('#dcd6ff'), night: 0.15 },
  dusk:  { top: rgb('#a79bd6'), low: rgb('#fbc9a6'), sun: 2.7, sunColor: new THREE.Color('#ffd2a6'), fill: 3.1, fillColor: new THREE.Color('#d8ccff'), night: 0.25 },
  night: { top: rgb('#0d1538'), low: rgb('#33478a'), sun: 0.55, sunColor: new THREE.Color('#9db4ff'), fill: 0.62, fillColor: new THREE.Color('#8fa4e8'), night: 1 },
};

// az and el are the angles around the point we look at, r is the distance.
// right: how far the subject sits right of center, as a share of the screen.
const shots = {
  hero:     { look: [0, -1.2, 0], r: 66, az: 0.55, el: 0.4, fov: 28, right: 0.215, sway: 1 },
  education: { look: [-0.6, 1.3, -1.1], r: 17, az: 0.3, el: 0.27, fov: 28, right: 0.2 },
  items:    { look: SKY.toArray(), r: 15, az: 0.3, el: 0.1, fov: 28, right: 0.2, flood: 0.75 },
  lab:      { look: [LAB.x, LAB.y - 0.15, LAB.z - 0.6], r: 15, az: 0.2, el: 0.08, fov: 28, right: 0.2, flood: 0.75 },
  football: { look: [FOOTBALL.x, 0.6, -6], r: 24, az: 0, el: 0.4, fov: 42, right: 0.19, flood: 1 },
  baseball: { look: [0, PLATE.y + 4.5 * FOOT, PLATE.z - 6 * FOOT], r: 26 * FOOT, az: 0, el: 0.05, fov: 32, right: 0.19 },
  soccer:   { look: [SOCCER.x, 1.1, -9], r: 21, az: 0, el: 0.19, fov: 34, right: 0.19, flood: 1 },
  sports:   { look: [-3.4, 0.2, 4.6], r: 36, az: -0.25, el: 0.55, fov: 28, right: 0.2 }, // the fields, before a game is open
  contact:  { look: [0, -1.2, 0], r: 68, az: -0.35, el: 0.3, fov: 28, right: 0.2, sway: 1 },
};
function placeShot(name) {
  const p = places[name];
  if (name === 'ballpark') return { look: [0, 0.3, 8.6], r: 21, az: 0.5, el: 0.5, fov: 28, right: 0.2 };
  return { look: [p.x, p.y + p.height * 0.42, p.z], r: 20, az: p.az ?? Math.atan2(p.x, p.z) * 0.55, el: 0.4, fov: 28, right: 0.2 };
}

export function createWorld(canvas, { still, events, time = 'day' }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // screen.js does its own conversion
  renderer.autoClear = false;
  const screen = createScreen(renderer), u = screen.uniforms;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.05, 260);
  const sun = new THREE.DirectionalLight(), fill = new THREE.HemisphereLight('#fff', '#a59aa8');
  sun.position.set(-6, 10, 7);
  const lamps = new THREE.PointLight('#fff4d8', 0, 13, 1.1);
  lamps.position.set(0, 2.8, 11.4);
  scene.add(sun, fill, lamps);

  const island = createIsland(), items = document.querySelector('[data-item]') ? createItems() : null, pitch = createPitch();
  const football = createFootball(events), soccer = createSoccer(events);
  const stages = [[football, FOOTBALL], [soccer, SOCCER]];
  football.still = still;
  const tv = createTV();
  scene.add(tv.group, island.group, ...(items ? [items.group] : []), pitch.group, ...stages.map(([s]) => s.group));

  let shot = shots.hero, place = null, item = null, game = null;
  let playing = false, near = 0; // near: 0..1, how far the game has taken over the screen
  let drag = 0, push = 0, lean = 0, clock = 0, grow = still ? 1 : 0;
  const now = { look: new THREE.Vector3(...shot.look), r: still ? shot.r : 95, az: shot.az - (still ? 0 : 0.9), el: shot.el, fov: shot.fov, right: shot.right, floor: 0.55, lift: 0, flood: 0, ...copySky(skies[time]) };
  let hour = time, along = 0.4, falling = 'clear';
  const air = { snow: 0, rain: 0 };
  function copySky(s) { return { top: s.top.clone(), low: s.low.clone(), sun: s.sun, sunColor: s.sunColor.clone(), fill: s.fill, fillColor: s.fillColor.clone(), night: s.night }; }

  let W = 1, H = 1, narrow = false;
  // Where the words are, as shares of the screen: their right edge on wide
  // screens, their top edge on phones. The scene dissolves before it gets there.
  const text = { right: 0.4, top: 0.55 };
  const glass = new THREE.Color(0.2, 0.42, 1.5), full = new THREE.Color(1, 1, 1);

  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    narrow = vw <= 820;
    const px = narrow ? 2 : vw > 1700 ? 4 : 3; // size of one drawn pixel, in CSS pixels
    W = Math.ceil(vw / px); H = Math.ceil(vh / px);
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    canvas.style.width = `${W * px}px`;
    canvas.style.height = `${H * px}px`;
    screen.resize(W, H);
    camera.aspect = W / H;
  }

  function step(dt) {
    clock += dt;
    if (grow < 1) grow = Math.min(1, grow + dt / 2.2);
    const k = still ? 1 : 1 - Math.exp(-dt * 2.8), mix = (a, b) => a + (b - a) * k;

    const goal = shot, sky = skies[hour];
    drag *= Math.exp(-dt * 2.5);
    push += drag * dt;
    if (!goal.sway) push *= Math.exp(-dt * 3);
    const idle = goal.sway && !still ? Math.sin(clock * 0.12) * 0.35 : 0;
    // Step back when there's less room for the scene; the whole island needs the most
    const wide = narrow ? (goal.sway ? 1.7 : 1.5) * Math.max(1, 0.5 / now.floor) : Math.max(1, (goal.sway ? 1.72 : 1.5) / camera.aspect);

    near += ((playing ? 1 : 0) - near) * (still ? 1 : 1 - Math.exp(-dt * 4));
    const aim = new THREE.Vector3(...goal.look);
    if (goal === shots.football) aim.x += football.camera;
    // The quarterback needs to see all four receivers, so tall screens back up and look down more
    const across = 15 / (Math.tan(THREE.MathUtils.degToRad(25)) * camera.aspect), tall = goal === shots.football && playing && across > 24;
    if (tall) aim.z -= 7;
    now.look.lerp(aim, playing ? 1 - Math.exp(-dt * 10) : k);
    now.r = Math.exp(mix(Math.log(now.r), Math.log(goal.r * (goal === shots.baseball ? (narrow ? wide * 0.98 : Math.min(wide, 1.15)) : tall ? across / goal.r : game ? 1 + (wide - 1) * (1 - near * (game === 'football' ? 1 : 0.35)) : wide))));
    now.az = mix(now.az, goal.az + idle + push + (still ? 0 : lean * 0.05));
    now.el = mix(now.el, tall ? 0.72 : goal.el);
    now.fov = mix(now.fov, goal.fov);
    now.right = mix(now.right, goal.right);
    now.floor = mix(now.floor, text.top);
    now.lift = mix(now.lift, goal === shots.baseball ? 0.03 : 0); // phones: keep the strike zone in view
    now.top.lerp(sky.top, k); now.low.lerp(sky.low, k);
    now.sunColor.lerp(sky.sunColor, k); now.fillColor.lerp(sky.fillColor, k);
    now.sun = mix(now.sun, sky.sun); now.fill = mix(now.fill, sky.fill); now.night = mix(now.night, sky.night);

    camera.fov = now.fov + near * 8;
    camera.near = THREE.MathUtils.clamp(now.r * 0.06, 0.04, 1);
    camera.position.set(
      now.look.x + Math.sin(now.az) * Math.cos(now.el) * now.r,
      now.look.y + Math.sin(now.el) * now.r,
      now.look.z + Math.cos(now.az) * Math.cos(now.el) * now.r,
    );
    camera.lookAt(now.look);
    if (narrow) camera.setViewOffset(W, H, 0, H * (0.5 - (now.floor + 0.06) / 2 + now.lift) * (1 - near), W, H);
    else camera.setViewOffset(W, H, -now.right * (1 - near) * W, 0, W, H);
    camera.updateMatrixWorld();

    // The sun crosses the sky with the visitor's day
    const arc = Math.PI * (0.12 + along * 0.76);
    if (hour === 'night') sun.position.set(-6, 10, 7); else sun.position.set(-Math.cos(arc) * 11, 3 + Math.sin(arc) * 9, 7);
    air.snow += ((falling === 'snow' ? 1 : 0) - air.snow) * (still ? 1 : 1 - Math.exp(-dt * 0.8));
    air.rain += ((falling === 'rain' ? 1 : 0) - air.rain) * (still ? 1 : 1 - Math.exp(-dt * 1.2));
    weather.snow.value = air.snow; weather.wet.value = air.rain;
    now.flood = mix(now.flood, (goal.flood ?? 0) * (0.15 + 0.85 * now.night)); // stadium lights
    sun.intensity = now.sun + now.flood * 2; sun.color.copy(now.sunColor).lerp(full, now.flood);
    fill.intensity = now.fill + now.flood * 1.5; fill.color.copy(now.fillColor).lerp(full, now.flood);
    lamps.intensity = Math.max(0, now.night - 0.3) * 26;
    glow.color.copy(glass).lerp(full, now.night);

    u.skyTop.value.copy(now.top); u.skyLow.value.copy(now.low);
    u.stars.value = Math.max(0, now.night - 0.4) / 0.6;
    u.turn.value = -now.az;
    u.time.value = still ? 3 : clock % 1000;
    u.snow.value = air.snow; u.rain.value = air.rain;
    const open = near * 1.6; // slides the dissolve off screen while playing
    if (narrow) u.fade.value.set(0, 1, 1 - now.floor - open, 1.1 - now.floor - open);
    else u.fade.value.set(1, 0, text.right + 0.012 - open, text.right + (shot.sway ? 0.05 : 0.14) - open);
    u.bar.value.set(1 - 110 / window.innerHeight + near, 1 - 58 / window.innerHeight + near);

    const t = still ? 2 : clock;
    island.update(t, still ? 0 : dt, grow, place, THREE.MathUtils.smoothstep(now.r, 34, 60));
    items?.update(t, dt, item, still);
    tv.group.visible = now.look.distanceTo(LAB) < 60;
    if (tv.group.visible) tv.update(dt);
    island.group.visible = now.look.length() < 150;
    pitch.group.visible = game === 'baseball';
    if (game === 'baseball') pitch.update(dt);
    for (const [stage, spot] of stages) {
      stage.group.visible = now.look.distanceTo(spot) < 130;
      if (stage.group.visible) stage.update(dt, camera);
    }
    screen.render(scene, camera);
  }

  return {
    resize, step, pitch, soccer, arcade: { football }, tv, board: island.board, repaintSigns,
    words(right, top) { text.right = right; text.top = top; },
    go(name, detail) {
      place = name === 'work' ? detail : name === 'education' ? 'unc' : null;
      item = name === 'interests' || name === 'projects' ? detail : null;
      game = name === 'sports' ? detail : null;
      shot = name === 'work' ? placeShot(place) : item ? shots.items : game ? shots[game] : shots[name];
    },
    play(on) { playing = on; },
    setTime(name, sunAlong) { hour = name; along = sunAlong; },
    setWeather(kind) { falling = kind; },
    // Did a click land on the dog or a cloud?
    poke(x, y) {
      const line = this.ray(x, y), hit = (o, size) => o.visible !== false && line.distanceToPoint(o.getWorldPosition(new THREE.Vector3())) < size;
      if (island.group.visible && hit(island.dog.group, 0.9)) { island.dog.hop(); return 'dog'; }
      return island.group.visible && island.clouds.some((c) => c.mesh.visible && hit(c.mesh, 3.2 * c.s)) ? 'cloud' : null;
    },
    spin(v) { drag = v; },
    lean(v) { lean = v; },
    // A line from the camera through a point on the page
    ray(x, y) {
      const p = new THREE.Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(p, camera);
      return ray.ray;
    },
  };
}
