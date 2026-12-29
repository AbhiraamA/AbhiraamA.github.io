// Page behavior: scrolling picks the section and row, the world follows.
import { lookUp, sunTimes, timeOfDay } from './sky.js';
const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const scenes = $$('.scene').map((el) => ({ el, name: el.dataset.scene, rows: $$('.list li', el), on: -1 }));
const SCROLL_PER_ROW = 0.32; // of the screen height

let world = null; // loads last, so the words never wait for it
let game = null; // nothing is open until someone picks one

/* The sky follows the visitor's clock, and quietly, their weather */
const TIMES = ['dawn', 'day', 'dusk', 'night'], KINDS = ['clear', 'rain', 'snow'];
let sun = sunTimes(), shownTime = null, kind = 'clear'; // shownTime is set only when previewing
function light() {
  const now = shownTime ? { name: shownTime, along: { dawn: 0.05, day: 0.45, dusk: 0.95, night: 0 }[shownTime] } : timeOfDay(new Date(), sun);
  root.dataset.time = now.name;
  world?.setTime(now.name, now.along);
}
function setWeather(next) { kind = next; world?.setWeather(kind); }
light();
setInterval(light, 60e3);
lookUp().then((found) => { if (found) { sun = found.sun; setWeather(found.weather); light(); } });

/* Titles: the first letter of every word is heavier */
for (const el of $$('h1, h2, .list b, .school b, .menu a, .shelf b, .back, .pitches button, .go, .links a, .home')) {
  const texts = [...el.childNodes].filter((n) => n.nodeType === 3);
  for (const text of texts) {
    const parts = text.data.split(/(\s+)/).flatMap((word) => {
      if (!word.trim()) return [word];
      const cap = document.createElement('span');
      cap.className = 'cap';
      cap.textContent = word[0];
      return [cap, word.slice(1)];
    });
    text.replaceWith(...parts);
  }
}

/* Scrolling */
let here = '';
function layout() {
  world?.resize();
  for (const s of scenes) {
    if (s.rows.length) s.el.style.height = `${innerHeight * (1 + s.rows.length * SCROLL_PER_ROW)}px`;
    // Measure the words once per layout so the scene can keep clear of them
    const panel = s.el.querySelector('.panel'), shown = [...panel.children].filter((c) => c.offsetHeight);
    const drawers = $$('.more', panel), tallest = Math.max(0, ...drawers.map((d) => d.firstElementChild.scrollHeight));
    const open = drawers.reduce((sum, d) => sum + d.offsetHeight, 0);
    const height = Math.max(...shown.map((c) => c.getBoundingClientRect().bottom)) - shown[0].getBoundingClientRect().top - open + tallest;
    s.right = panel.getBoundingClientRect().right / innerWidth;
    s.top = Math.max(0.24, (innerHeight - height - 40) / innerHeight);
  }
  here = '';
  read();
}
function openRow(s, i) {
  if (s.on === i) return;
  s.on = i;
  s.rows.forEach((row, n) => {
    row.classList.toggle('on', n === i);
    const button = row.querySelector('button');
    if (row.querySelector('.more')) button.setAttribute('aria-expanded', n === i);
    else button.setAttribute('aria-pressed', n === i);
  });
}
function read() {
  const middle = innerHeight / 2;
  let best = scenes[0], gap = Infinity;
  for (const s of scenes) {
    const r = s.el.getBoundingClientRect();
    const d = middle < r.top ? r.top - middle : middle > r.bottom ? middle - r.bottom : 0;
    if (d < gap) { gap = d; best = s; }
    if (s.rows.length) {
      const p = -r.top / (r.height - innerHeight);
      openRow(s, Math.min(s.rows.length - 1, Math.max(0, Math.floor(p * s.rows.length))));
    }
  }
  const row = best.rows[best.on];
  const detail = best.name === 'sports' ? game : row?.dataset.place ?? row?.dataset.item;
  const key = `${best.name}/${detail}`;
  if (key === here) return;
  here = key;
  world?.go(best.name, detail);
  world?.words(best.right, best.top);
  root.classList.toggle('away', best.name !== 'hero');
  for (const a of $$('header nav a')) {
    if (a.hash === `#${best.el.id}`) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
}
addEventListener('scroll', read, { passive: true });
addEventListener('resize', layout);

/* Rows: click or use the arrow keys */
for (const s of scenes) s.rows.forEach((row, i) => {
  const button = row.querySelector('button');
  button.addEventListener('click', () => {
    const top = s.el.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + (s.el.offsetHeight - innerHeight) * ((i + 0.5) / s.rows.length) });
  });
  button.addEventListener('keydown', (e) => {
    const next = s.rows[i + { ArrowDown: 1, ArrowUp: -1 }[e.key]]?.querySelector('button');
    if (!next) return;
    e.preventDefault();
    next.focus({ preventScroll: true });
    next.click();
  });
});

/* Title menu cursor */
const menu = $$('.menu a');
const point = (i) => menu.forEach((a, n) => a.classList.toggle('on', n === i));
menu.forEach((a, i) => {
  a.addEventListener('pointerenter', () => point(i));
  a.addEventListener('focus', () => point(i));
  a.addEventListener('keydown', (e) => {
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    menu[(i + move + menu.length) % menu.length].focus();
  });
});
point(0);

/* Best scores stay in this browser only */
const slot = (k) => (k === 'football' ? 'drive' : k); // the kick return kept its scores under "football"
const best = {
  get(k) { try { return Number(localStorage.getItem(`best-${slot(k)}`)) || 0; } catch { return 0; } },
  set(k, v) { try { localStorage.setItem(`best-${slot(k)}`, v); } catch { /* private window */ } },
};

/* Games start as a quiet list. Opening one swaps the list for it. */
const shelf = document.querySelector('.shelf'), back = $('shelf-back');
function openGame(name) {
  const was = game;
  game = name;
  shelf.hidden = !!name; back.hidden = !name;
  $$('.game').forEach((p) => { p.hidden = p.dataset.panel !== name; });
  layout();
  (name ? back : shelf.querySelector(`[data-game=${was}]`)).focus({ preventScroll: true });
  if (name === 'baseball') setTimeout(() => here === 'sports/baseball' && pitch(chosen), still ? 0 : 1500);
}
for (const b of $$('button', shelf)) b.addEventListener('click', () => openGame(b.dataset.game));
back.addEventListener('click', () => openGame(null));

/* Full-screen game: football takes over the page */
const units = { football: ['yard', 'yards'] };
const count = (kind, n) => `${n} ${units[kind][n === 1 ? 0 : 1]}`;
let playing = null, flash = 0;
function start(kind) {
  if (!world) return;
  $('games').scrollIntoView({ behavior: 'instant' });
  document.activeElement?.blur();
  playing = kind;
  world.play(true);
  world.arcade[kind].start();
  root.classList.add('playing');
  $('hud').dataset.kind = kind;
  $('hud').hidden = false; $('over').hidden = true;
  say(kind === 'football' ? 'Read the field' : 'Go');
}
function quit() {
  const kind = playing;
  playing = null;
  world.play(false);
  world.arcade[kind].stop();
  root.classList.remove('playing');
  $('hud').hidden = true;
  document.querySelector(`[data-start=${kind}]`).focus({ preventScroll: true });
}
function say(text) {
  $('h-flash').textContent = text;
  $('h-flash').classList.remove('show');
  void $('h-flash').offsetWidth; // restart the animation
  $('h-flash').classList.add('show');
  clearTimeout(flash);
  flash = setTimeout(() => { $('h-flash').textContent = ''; }, playing === 'football' ? 1500 : 800);
}
function showBest() {
  for (const kind in units) if (best.get(kind)) document.querySelector(`[data-best=${kind}]`).textContent = count(kind, best.get(kind));
  $('s-best').textContent = best.get('goals');
}
showBest();
const events = {
  note: (kind, text) => { if (playing === kind) say(text); },
  over(kind, n, stats) {
    if (playing !== kind) return;
    const record = n > best.get(kind);
    if (record) best.set(kind, n);
    document.querySelector(`[data-last=${kind}]`).textContent = count(kind, n);
    showBest();
    $('o-title').textContent = count(kind, n);
    $('o-text').textContent = record ? 'New best' : `Best: ${count(kind, best.get(kind))}`;
    $('o-note').hidden = !stats?.throws;
    if (stats?.throws) {
      $('o-note').textContent = `You completed ${stats.caught} of ${stats.throws}. The model expected ${stats.expected.toFixed(1)}. You found the most open man ${stats.bestPick} times.`;
      $('q-caught').textContent = `${stats.caught}, expected ${stats.expected.toFixed(1)}`;
      $('q-open').textContent = `${stats.bestPick} of ${stats.throws} throws`;
    }
    $('over').hidden = false;
    // A beat before Space can restart, in case it was being mashed
    setTimeout(() => $('over').hidden || $('again').focus({ preventScroll: true }), 450);
  },
  shot(result, streak) {
    $('s-now').textContent = result === 'goal' ? streak : 0;
    if (streak > best.get('goals')) { best.set('goals', streak); showBest(); }
    const mind = world.soccer.mind;
    $('s-guess').textContent = `${mind.zone}, ${Math.round(mind.chance * 100)}%`;
    $('s-read').textContent = `${mind.right} of ${mind.shots}`;
    $('s-say').textContent = { goal: 'Goal!', save: 'Saved.', miss: 'Off target.' }[result];
  },
};
for (const b of $$('[data-start]')) b.addEventListener('click', () => start(b.dataset.start));
$('again').addEventListener('click', () => start(playing));
$('done').addEventListener('click', quit);
$('quit').addEventListener('click', quit);

addEventListener('keydown', (e) => {
  if (!playing) { // T previews the time of day, W the weather
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 't') { shownTime = TIMES[(TIMES.indexOf(root.dataset.time) + 1) % 4]; light(); }
    if (e.key === 'w') setWeather(KINDS[(KINDS.indexOf(kind) + 1) % 3]);
    return;
  }
  if (e.key === 'Escape') return quit();
  if (!$('over').hidden) return;
  if (playing === 'football' && '1234'.includes(e.key)) return world.arcade.football.throwTo(Number(e.key) - 1);
  if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault(); // don't scroll the page behind the game
});
addEventListener('pointerdown', (e) => {
  if (playing === 'football' && $('over').hidden && !e.target.closest?.('button')) world.arcade.football.throwAt(world.ray(e.clientX, e.clientY));
});

let shown = '';
function hud() {
  if (!playing) return;
  const { score, status } = world.arcade[playing], key = `${playing}${score}${status.text}`;
  if (status.bar != null) $('h-charge').style.transform = `scaleX(${status.bar.toFixed(2)})`;
  if (key === shown) return;
  shown = key;
  $('h-score').textContent = score;
  $('h-unit').textContent = units[playing][score === 1 ? 0 : 1];
  $('h-text').textContent = status.text;
}

/* Football: how good the catch model is, on throws it never saw */
import('./passing-model.js').then(({ REPORT }) => {
  const X = (p) => 40 + p * 250, Y = (p) => 140 - p * 130, near = REPORT.calibration.reduce((a, b) => (Math.abs(b.said - 0.75) < Math.abs(a.said - 0.75) ? b : a));
  $('q-how').textContent = `It’s a logistic regression trained on ${REPORT.trained.toLocaleString()} simulated throws. It looks at the space a receiver will have, the throwing lane, the distance and the pressure. On ${REPORT.tested.toLocaleString()} new throws, when it said about ${Math.round(near.said * 100)}%, receivers caught ${Math.round(near.caught * 100)}%. Dots on the line are perfect.`;
  $('q-chart').innerHTML = `
    ${[0, 0.5, 1].map((p) => `<path class="grid" d="M40 ${Y(p)}H290"/><text x="34" y="${Y(p) + 5}" text-anchor="end">${p * 100}%</text>`).join('')}
    <path class="base" d="M${X(0)} ${Y(0)}L${X(1)} ${Y(1)}"/>
    ${REPORT.calibration.map((b) => `<circle cx="${X(b.said)}" cy="${Y(b.caught)}" r="5"/>`).join('')}
    <text x="40" y="162">Model said 0%</text><text x="290" y="162" text-anchor="end">100%</text>`;
});

/* Baseball */
let chosen = 'fastball';
const throwers = $$('[data-pitch]');
const inches = (n, plus, minus) => `${Math.abs(n)} in ${n > 0 ? plus : minus}`;
// Movement chart: every pitch as a dot, 20 inches each way
function chart(list) {
  const at = (n) => 90 + n * 3.9;
  $('moves').innerHTML = `
    <path d="M12 90H168M90 12V168" />
    <text x="90" y="9" text-anchor="middle">Rise</text><text x="90" y="179" text-anchor="middle">Drop</text>
    <text x="2" y="107">Arm</text><text x="178" y="107" text-anchor="end">Glove</text>
    ${Object.entries(list).map(([id, p]) => `<circle data-dot="${id}" cx="${at(p.across)}" cy="${at(-p.up)}" r="6" />`).join('')}`;
}
function pitch(name, target) {
  if (!world) return;
  chosen = name;
  const jitter = (n) => (Math.random() - 0.5) * n, [sx, sy] = world.pitch.list[name].spot;
  const f = world.pitch.throw(name, target ?? { x: sx + jitter(0.3), y: sy + jitter(0.3) }, still);
  world.board.write(f.name.toUpperCase(), `${f.mph} MPH`);
  throwers.forEach((b) => b.setAttribute('aria-pressed', b.dataset.pitch === name));
  $$('[data-dot]').forEach((d) => d.classList.toggle('on', d.dataset.dot === name));
  $('r-why').textContent = f.why;
  $('r-speed').textContent = `${f.mph} mph`;
  $('r-spin').textContent = `${f.rpm} rpm`;
  $('r-up').textContent = inches(f.up, 'up', 'down');
  $('r-across').textContent = inches(f.across, 'glove', 'arm');
  $('r-time').textContent = `${f.time.toFixed(2)} s`;
}
throwers.forEach((b) => b.addEventListener('click', () => pitch(b.dataset.pitch)));
for (const d of $$('details')) d.addEventListener('toggle', layout);

/* Soccer */
$('shoot').addEventListener('click', () => world?.soccer.shoot());
$('shoot').addEventListener('keydown', (e) => {
  const move = { ArrowLeft: [-0.35, 0], ArrowRight: [0.35, 0], ArrowUp: [0, 0.25], ArrowDown: [0, -0.25] }[e.key];
  if (!move) return;
  e.preventDefault();
  world?.soccer.move(...move);
});

/* Pointer: aim, or drag to turn the island */
let last = null;
const onPage = (e) => !e.target.closest?.('a, button, summary');
addEventListener('pointerdown', (e) => {
  if (!world || playing || !onPage(e)) return;
  if (here === 'sports/baseball') {
    const spot = world.pitch.aim(world.ray(e.clientX, e.clientY)), z = world.pitch.zone;
    if (spot && Math.abs(spot.x) < z.half + 0.8 && spot.y > z.low - 0.8 && spot.y < z.high + 0.8) pitch(chosen, spot);
  } else if (here === 'sports/soccer') {
    if (world.soccer.aimAt(world.ray(e.clientX, e.clientY))) world.soccer.shoot();
  } else if (world.poke(e.clientX, e.clientY) === 'cloud') setWeather(KINDS[(KINDS.indexOf(kind) + 1) % 3]); // tap a cloud to change the weather
  else if (e.pointerType === 'mouse' && !getSelection().toString()) last = { x: e.clientX, t: e.timeStamp };
});
addEventListener('pointermove', (e) => {
  if (!world || playing || e.pointerType !== 'mouse') return;
  world.lean((e.clientX / innerWidth) * 2 - 1);
  if (here === 'sports/soccer' && onPage(e)) world.soccer.aimAt(world.ray(e.clientX, e.clientY));
  if (!last) return;
  world.spin((-(e.clientX - last.x) / Math.max(8, e.timeStamp - last.t)) * 6);
  last = { x: e.clientX, t: e.timeStamp };
});
for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, () => { last = null; });

/* Lab: the trained AI, its learning curve and the game itself */
async function lab() {
  const data = await (await fetch('ai.json')).json(), { log, stages, straight } = data;
  const last = log.at(-1), most = Math.max(...log.map((p) => p.mean)) * 1.12;
  const X = (n) => 40 + (n / last.games) * 408, Y = (v) => 158 - (v / most) * 142;
  $('curve').innerHTML = `
    ${[0, 100, 200, 300].filter((v) => v < most).map((v) => `<path class="grid" d="M40 ${Y(v)}H448"/><text x="32" y="${Y(v) + 5}" text-anchor="end">${v}</text>`).join('')}
    <path class="base" d="M40 ${Y(straight)}H448"/><text x="446" y="${Y(straight) - 7}" text-anchor="end">Just running straight</text>
    <path class="line" d="M${log.map((p) => `${X(p.games).toFixed(1)} ${Y(p.mean).toFixed(1)}`).join('L')}"/>
    <circle id="now" r="7"/>
    <text x="40" y="182">Practice games</text><text x="448" y="182" text-anchor="end">${last.games.toLocaleString()}</text>`;
  const row = document.querySelector('.stages');
  stages.forEach((stage, i) => {
    const b = document.createElement('button');
    b.textContent = stage.name;
    b.addEventListener('click', () => pick(i));
    row.append(b);
  });
  function pick(i) {
    const s = stages[i];
    [...row.children].forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    $('now').setAttribute('cx', X(s.games)); $('now').setAttribute('cy', Y(s.mean));
    $('curve-note').textContent = `${s.games ? `After ${s.games.toLocaleString()} practice games` : 'Before any practice'}, it averages ${Math.round(s.mean)} yards on ${data.tests} kickoffs it never trained on.`;
    world?.tv.use(s.weights);
  }
  $('ai-how').textContent = `It never sees the picture, only where the six tacklers who could reach it soonest are and how they’re moving. It learns by trial and error: 80 slightly different copies each play six kickoffs, then the network shifts toward whatever gained more yards. I ran that ${last.round} times, about ${Math.round(data.minutes)} minutes on two CPU cores. The averages come from ${data.tests} kickoffs used for nothing else.`;
  pick(stages.length - 1);
  layout();
}
/* Go */
layout();
document.fonts?.ready.then(layout);
try {
  const { createWorld } = await import('./world.js');
  world = createWorld($('world'), { still, events, time: root.dataset.time });
  light(); setWeather(kind);
  chart(world.pitch.list);
  $('r-why').textContent = world.pitch.list.fastball.why;
  layout();
  document.fonts?.load('16px DotGothic16').then(world.repaintSigns);

  let before = performance.now();
  const frame = (now) => {
    world.step(Math.min(0.05, (now - before) / 1000));
    hud();
    before = now;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
} catch (error) {
  root.classList.add('flat'); // no WebGL or no CDN: plain text on a sky
  $('ai-say').textContent = 'I trained a neural network to play House Call, a football game I built.';
  console.warn('3D view is off:', error.message);
}
lab().catch((error) => { $('ai-say').textContent = 'The AI couldn’t load just now.'; console.warn(error.message); });
