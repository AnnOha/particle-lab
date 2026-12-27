import * as THREE from 'three';
import { KINDS, DECAYS, EVENTS, FLIES_AWAY, QUARKS, make, info, chargeText, combine, breakApart, decay, parseCommand } from './physics.js';
import { buildVisual, animateVisual, snapshot, colorOf, radiusOf, glow, dust, dispose } from './visuals.js';
import { createExhibits, mark } from './exhibits.js';
import { createTour } from './tour.js';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const overlay = $('overlay');
const pen = overlay.getContext('2d');
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => calmQuery.matches;
const MAX_ITEMS = 40;
const SPLIT_PULL = 240; // pixels two hands must move apart to split something
const HOME_Z = 11.5;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp, smoothstep } = THREE.MathUtils;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt); // same feel at any frame rate

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance', canvas, alpha: true });
} catch (e) {
  window.showProblem('Restart your browser to turn 3D back on', 'Browsers switch 3D off after a graphics crash, and it stays off until they restart. In Chrome, type chrome://restart in the address bar and press Enter. In Edge, type edge://restart. Your tabs come back, but save anything you are typing first. If this message returns, turn on graphics acceleration in the browser settings under System.', false);
  throw e;
}
// If graphics stop while the lab is open, say so instead of freezing.
canvas.addEventListener('webglcontextlost', () => {
  const timer = setTimeout(() => window.showProblem('3D graphics stopped', 'Reload the page to start again. If that does not help, restart your browser.', false), 3000);
  canvas.addEventListener('webglcontextrestored', () => clearTimeout(timer), { once: true });
});
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
camera.position.z = HOME_Z;
const world = new THREE.Group();
const sky = dust(420);
const stand = new THREE.Group(); // holds whatever the other sections put on show
scene.add(world, sky, stand);
let mode = 'build';

let W = 1, H = 1, pointScale = 1000;
function resize() {
  W = Math.max(1, innerWidth); H = Math.max(1, innerHeight);
  const ratio = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(ratio);
  renderer.setSize(W, H, false);
  overlay.width = W * ratio; overlay.height = H * ratio;
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  pointScale = (H * ratio) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
}
addEventListener('resize', () => { resize(); if (bodies.length && mode === 'build') fitView([]); });
resize();

const isHologram = () => document.documentElement.classList.contains('hologram');
// The part of the window that text and controls leave free.
function freeArea() {
  if (isHologram()) return { l: 80, r: W - 80, t: 80, b: H - 80 };
  const panel = mode === 'build' ? 0 : $('panel').offsetHeight;
  if (W <= 860) return { l: 14, r: W - 14, t: mode === 'build' ? 120 : 190, b: H - (panel ? panel + 24 : 270) };
  if (mode === 'guide' || mode === 'reactions') return { l: 262, r: $('right').getBoundingClientRect().left - 24, t: 90, b: H - 40 };
  if (mode === 'atoms') return { l: 262, r: W - 34, t: 70, b: Math.max(240, H - 170) }; // clouds may glow behind the panel
  const above = { l: 262, r: W - 34, t: 84, b: Math.max(240, H - Math.max(190, panel + 48)) };
  if (mode !== 'sims' && mode !== 'quantum') return above;
  // Beside the control panel or above it, whichever leaves the larger picture.
  const beside = { l: 262, r: $('right').getBoundingClientRect().left - 20, t: 80, b: H - 175 };
  const room = (x) => Math.min(x.r - x.l, x.b - x.t);
  return room(beside) > room(above) ? beside : above;
}

// ---------- messages and goals ----------
// Lets the tour know what the person just did.
const tell = (type, more) => document.dispatchEvent(new CustomEvent('lab', { detail: { type, ...more } }));
let note = null;
function say(title, text = '') {
  $('announce').textContent = `${title}. ${text}`;
  const old = note;
  note = document.createElement('div');
  note.className = 'note';
  note.append(Object.assign(document.createElement('h2'), { textContent: title }), Object.assign(document.createElement('p'), { textContent: text }));
  $('message').append(note);
  // Old and new cross over in the same place, starting from however visible the old one is now.
  note.animate(calm() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.85,.25,1)' });
  if (old) old.animate([{ opacity: getComputedStyle(old).opacity }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' });
  // A plain timer, so an old message can never be left behind.
  if (old) setTimeout(() => old.remove(), 160);
}

const GOALS = [
  ['proton', 'Proton', ['up', 'up', 'down'], '2 up quarks and 1 down quark'],
  ['neutron', 'Neutron', ['up', 'down', 'down'], '1 up quark and 2 down quarks'],
  ['deuteron', 'Deuterium nucleus', ['proton', 'neutron'], 'Proton and neutron'],
  ['hydrogen', 'Hydrogen atom', ['proton', 'electron'], 'Proton and electron'],
  ['helium4', 'Helium nucleus', ['deuteron', 'proton', 'neutron'], 'Deuterium, proton and neutron'],
  ['c12', 'Carbon nucleus', ['helium4', 'helium4', 'helium4'], 'Three helium nuclei, quickly'],
  ['water', 'Water molecule', ['hydrogen', 'hydrogen', 'o16e8'], 'Two hydrogens and one oxygen'],
  ['light', 'Pure light', ['electron', 'positron'], 'Electron and positron'],
  ['antihydrogen', 'Antimatter atom', ['antiproton', 'positron'], 'Antiproton and positron'],
];
const STORE = 'particle-lab-goals';
let done = new Set();
try { done = new Set(JSON.parse(localStorage.getItem(STORE)) ?? []); } catch { /* start fresh */ }
const goalRows = new Map(GOALS.map(([id, name, kinds, parts]) => {
  const li = document.createElement('li');
  const button = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
  button.append(Object.assign(document.createElement('small'), { textContent: parts }));
  button.addEventListener('click', () => {
    const box = button.getBoundingClientRect();
    if (spawn(kinds, { x: box.left + 5, y: box.top + 17 })) say(name, 'Here are the parts. Bring them together.');
    else say('The lab is full', 'Clear it or combine some particles first.');
  });
  li.append(button);
  $('goal-list').append(li);
  return [id, li];
}));
const markGoal = (id) => { const li = goalRows.get(id); li.classList.add('done'); li.firstChild.setAttribute('aria-label', `${li.firstChild.firstChild.textContent}, built`); };
done.forEach((id) => goalRows.has(id) && markGoal(id));
function achieve(id) {
  tell('made', { kind: id });
  if (!goalRows.has(id) || done.has(id)) return;
  done.add(id);
  try { localStorage.setItem(STORE, JSON.stringify([...done])); } catch { /* private window */ }
  markGoal(id);
}

// ---------- particles in the scene ----------
let bodies = [];
const ghosts = [];   // cleared particles, scattering away
const flashes = [];
const refusedPairs = new Set(); // pairs that must separate before trying again
let nextId = 1;
const pairKey = (a, b) => (a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`);

function makeLabel(item) {
  if (item.kind === 'photon') return null;
  const state = (DECAYS[item.kind] ? 'unstable, ' : '') + chargeText(item);
  const el = document.createElement('div');
  el.className = 'label';
  el.textContent = info(item).name;
  if (item.kind === 'quarkPair') el.classList.add('needs');
  el.append(Object.assign(document.createElement('span'), { textContent: item.kind === 'quarkPair' ? 'Needs one more quark' : state }));
  $('labels').append(el);
  return el;
}
// points: where this particle's points come from, in the same space as `position`.
function add(item, position, points, { velocity = V(), morph = 1.1, wave = 0 } = {}) {
  const view = buildVisual(item, points.map(({ p, c }) => ({ p: p.clone().sub(position), c })), calm());
  view.position.copy(position);
  view.userData.u.uWave.value.y = wave;
  world.add(view);
  const body = { id: nextId++, item, view, vel: velocity, track: V(), prev: position.clone(), age: 0, morph, dies: FLIES_AWAY.has(item.kind) ? 1.7 : Infinity, label: makeLabel(item), pull: V(), both: false };
  bodies.push(body);
  return body;
}
function remove(body, scatter = false) {
  bodies = bodies.filter((b) => b !== body);
  body.label?.remove();
  if (scatter) ghosts.push({ view: body.view, age: 0 });
  else { world.remove(body.view); dispose(body.view); }
  for (const p of pointers.values()) if (p.held === body) p.held = null;
  for (const key of refusedPairs) if (key.split('-').includes(String(body.id))) refusedPairs.delete(key);
}
function flash(position, color, size) {
  const g = glow(color, 1, 0);
  g.position.copy(position);
  world.add(g);
  flashes.push({ g, age: 0, size });
}

const worldPos = (body) => body.view.getWorldPosition(V());
function toScreen(body) {
  const at = worldPos(body);
  camera.updateMatrixWorld();
  const depth = camera.position.z - at.z;
  const perPixel = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * depth) / H;
  const p = at.project(camera);
  return { x: (p.x + 1) * W / 2, y: (1 - p.y) * H / 2, r: radiusOf(body.item) / perPixel, depth };
}
const ray = new THREE.Raycaster();
function fromScreen(x, y, z) {
  camera.updateMatrixWorld();
  ray.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), camera);
  const { origin, direction } = ray.ray;
  return world.worldToLocal(origin.clone().addScaledVector(direction, (z - origin.z) / direction.z));
}

function burst(products, at, points, inherit = V()) {
  // One product stays put. Several fly apart, light fastest.
  const heavy = products.filter((p) => !FLIES_AWAY.has(p.kind)).length;
  const turnBy = Math.random() * Math.PI * 2;
  points.sort(() => Math.random() - 0.5);
  return products.map((p, i) => {
    const a = turnBy + (i / products.length) * Math.PI * 2;
    // Fly apart in the plane of the screen, however the view is turned.
    const out = V(Math.cos(a), Math.sin(a), 0).applyQuaternion(world.quaternion.clone().invert());
    const light = FLIES_AWAY.has(p.kind);
    const still = !light && heavy === 1;
    // Every product is built from the points of what came before.
    const share = still || products.length === 1 ? points : points.filter((_, n) => n % products.length === i);
    const from = still ? at.clone() : at.clone().addScaledVector(out, light ? 0.3 : radiusOf(p) * 0.8);
    return add(p, from, share, { velocity: still ? inherit.clone() : out.multiplyScalar(light ? 7.5 : 3.3), morph: light ? 0.55 : still ? 1.15 : 0.8, wave: a });
  });
}

function tryCombine(a, b) {
  const out = combine(a.item, b.item);
  if (!out.ok) {
    refusedPairs.add(pairKey(a, b));
    say(out.title, out.text);
    const away = b.view.position.clone().sub(a.view.position);
    if (away.lengthSq() < 1e-4) away.set(1, 0, 0);
    away.normalize().multiplyScalar(8);
    if (!isHeld(b)) b.vel.add(away);
    if (!isHeld(a)) a.vel.sub(away);
    return;
  }
  const at = a.view.position.clone().add(b.view.position).multiplyScalar(0.5);
  const points = [...snapshot(a.view), ...snapshot(b.view)];
  const inherit = a.track.clone().add(b.track).multiplyScalar(0.12).clampLength(0, 2);
  remove(a);
  remove(b);
  burst(out.products, at, points, inherit);
  flash(at, out.energy ? '#ffdca6' : colorOf(out.products[0]), out.energy ? 11 : 8);
  exhibits.did(out.id);
  say(out.title, out.text + (out.energy ? ` Energy released: ${out.energy}.` : out.needs ? ` Energy needed: ${out.needs}.` : ''));
  out.products.forEach((p) => achieve(p.kind));
  if (out.products.every((p) => p.kind === 'photon')) achieve('light');
}

function split(body, out = breakApart(body.item), quiet = false) {
  if (!quiet) say(out.title, out.text);
  if (!out.ok) return;
  exhibits.did(out.id);
  const at = body.view.position.clone();
  const points = snapshot(body.view);
  remove(body);
  flash(at, '#c9d6ff', 9);
  const fresh = burst(out.products, at, points, body.vel);
  out.products.forEach((p) => achieve(p.kind));
  // Fresh pieces must drift apart before they can join again.
  fresh.forEach((x, i) => fresh.slice(i + 1).forEach((y) => refusedPairs.add(pairKey(x, y))));
}

// origin: the place on screen the points stream out of.
// Step back far enough that everything has room, but never closer than the current view.
function fitView(extra) {
  const items = [...bodies.filter((b) => b.dies === Infinity).map((b) => b.item), ...extra.map(make)];
  if (!items.length) return;
  const need = items.reduce((sum, item) => sum + (radiusOf(item) * 2 + 1.1) ** 2, 0) * 1.5;
  const widest = Math.max(...items.map(radiusOf)) * 2 + 1;
  const area = freeArea();
  const [w, h] = [area.r - area.l, area.b - area.t];
  const perDepth = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / H; // world size of a pixel, per unit of distance
  const z = Math.max(HOME_Z, Math.sqrt(need / (w * h)) / perDepth, widest / Math.min(w, h) / perDepth);
  zoomTo = Math.min(26, Math.max(zoomTo, z));
}
function spawn(kinds, origin) {
  const list = kinds.slice(0, Math.max(0, MAX_ITEMS - bodies.length));
  if (!list.length) return 0;
  fitView(list);
  const area = freeArea();
  const gap = Math.min(210, (area.r - area.l) / list.length);
  list.forEach((kind, i) => {
    const x = (area.l + area.r) / 2 + (i - (list.length - 1) / 2) * gap;
    const y = area.t + (area.b - area.t) * (0.5 + (Math.random() - 0.5) * 0.24);
    const start = origin && fromScreen(origin.x, origin.y, 0);
    const points = Array.from({ length: 400 }, () => ({
      p: start ? start.clone().add(V().randomDirection().multiplyScalar(Math.random() * 0.5)) : V().randomDirection().multiplyScalar(4 + Math.random() * 7),
    }));
    add(make(kind), fromScreen(x, y, 0), points, { morph: origin ? 1.1 : 1.9 });
  });
  return list.length;
}

// ---------- pointers: the mouse and each hand work the same way ----------
const pointers = new Map(); // id -> { x, y, px, py, pinch, held, over, grab }
const isHeld = (body) => [...pointers.values()].some((p) => p.held === body);
const slack = (id) => (id === 'mouse' ? 12 : 55);
const spin = { x: 0, y: 0 }; // the view keeps turning a little after you let go
let zoomTo = HOME_Z;

// Hands can also press buttons and move sliders: pinch on them.
const pressable = (x, y) => { const e = document.elementFromPoint(x, y)?.closest('button, a, input[type=range]'); return e === $('camera-button') || isHologram() ? null : e; };
function useControl(p, x, y, pinch) {
  const under = pinch ? p.control : pressable(x, y);
  if (under !== p.lit) { p.lit?.classList.remove('hand-over'); under?.classList.add('hand-over'); p.lit = under; }
  if (pinch && !p.pinch) { p.control = p.lit = pressable(x, y); if (p.control && p.control.type !== 'range') p.control.click(); }
  if (!pinch) p.control = null;
  if (p.control?.type === 'range') {
    const box = p.control.getBoundingClientRect();
    p.control.value = +p.control.min + clamp((x - box.left) / box.width, 0, 1) * (p.control.max - p.control.min);
    p.control.dispatchEvent(new Event('input'));
  }
  return !!p.control;
}
function movePointer(id, x, y, pinch) {
  let p = pointers.get(id);
  if (!p) {
    // A hand that is already closed when it appears must open first, or it would press whatever is under it.
    const closed = id !== 'mouse' && pinch;
    pointers.set(id, p = { id, x, y, px: x, py: y, pinch: closed, spent: closed, signed: id !== 'mouse', held: null, over: null, mark: null });
  }
  p.x = x; p.y = y;
  if (id !== 'mouse' && useControl(p, x, y, pinch)) { p.pinch = p.spent = true; return; }
  if (pinch && !p.pinch) {
    levelOut = null;
    p.px = x; p.py = y;
    p.held = nearest(x, y, slack(id));
    // Fingers shift a little as they close, so what was marked a moment ago still counts.
    if (!p.held && p.aim && clock - p.aim.at < 0.3 && bodies.includes(p.aim.body)) p.held = p.aim.body;
    // Keep hold of the exact spot that was grabbed.
    if (p.held) { const s = toScreen(p.held); p.grab = { x: s.x - x, y: s.y - y }; p.held.vel.set(0, 0, 0); }
    spin.x = spin.y = 0;
    stretch = null;
  }
  if (!pinch) letGo(p);
  p.pinch = pinch;
}
// Put the particle exactly where it was released, then let it carry on at the speed of the throw.
function letGo(p) {
  const body = p.held;
  p.held = null;
  if (!body || isHeld(body)) return;
  if (!p.shared) body.view.position.copy(fromScreen(p.x + p.grab.x, p.y + p.grab.y, worldPos(body).z));
  body.vel.copy(body.track).clampLength(0, 16);
  body.dropped = true;
}
function dropPointer(id) {
  const p = pointers.get(id);
  if (p) letGo(p);
  p?.lit?.classList.remove('hand-over');
  pointers.delete(id);
}
function nearest(x, y, reach) {
  let best = null;
  let bestGap = reach;
  if (mode !== 'build') return best;
  for (const b of bodies) {
    if (b.dies < Infinity) continue;
    const s = toScreen(b);
    const gap = Math.hypot(s.x - x, s.y - y) - s.r;
    if (gap < bestGap) { bestGap = gap; best = b; }
  }
  return best;
}

let stretch = null; // starting distance of two hands on one particle
let tension = 0;    // 0..1, how close that particle is to splitting
function applyPointers(dt) {
  const active = [...pointers.values()].filter((p) => p.pinch);
  const [a, b] = active;
  tension = 0;
  if (active.length === 2 && a.held && a.held === b.held) {
    const body = a.held;
    a.shared = b.shared = true;
    const gap = Math.hypot(a.x - b.x, a.y - b.y);
    stretch ??= gap;
    body.view.position.lerp(fromScreen((a.x + b.x) / 2, (a.y + b.y) / 2, worldPos(body).z), ease(22, dt));
    tension = clamp((gap - stretch) / SPLIT_PULL, 0, 1);
    const z = worldPos(body).z;
    body.pull.copy(fromScreen(b.x, b.y, z).sub(fromScreen(a.x, a.y, z)).normalize().multiplyScalar(tension * 1.7));
    body.both = true;
    if (tension >= 1) { stretch = null; a.held = b.held = null; a.spent = b.spent = true; split(body); }
  } else {
    stretch = null;
    for (const p of active) {
      if (!p.held) continue;
      // After a two-handed hold, the remaining hand picks up from where the particle is.
      if (p.shared) { const s = toScreen(p.held); p.grab = { x: s.x - p.x, y: s.y - p.y }; p.shared = false; }
      p.held.view.position.lerp(fromScreen(p.x + p.grab.x, p.y + p.grab.y, worldPos(p.held).z), p.id === 'mouse' ? 1 : ease(34, dt));
    }
    // After joining or splitting, a hand must open before it can turn the view.
    const free = active.filter((p) => !p.held && !p.spent);
    if (free.length === 2) {
      const now = Math.hypot(free[0].x - free[1].x, free[0].y - free[1].y);
      const before = Math.hypot(free[0].px - free[1].px, free[0].py - free[1].py);
      if (now > 20 && before > 20) zoom(before / now);
    } else if (free.length === 1 && active.length === 1) {
      const [dx, dy] = [(free[0].x - free[0].px) * 0.006, (free[0].y - free[0].py) * 0.006];
      turn(dx, dy);
      spin.x += (dx / dt - spin.x) * ease(14, dt);
      spin.y += (dy / dt - spin.y) * ease(14, dt);
    }
  }
  if (!active.length) {
    const slow = Math.exp(-3.2 * dt);
    if (!calm()) turn(spin.x * dt, spin.y * dt);
    spin.x *= slow; spin.y *= slow;
  }
  camera.position.z += (zoomTo - camera.position.z) * ease(14, dt);
  for (const p of pointers.values()) {
    p.over = p.pinch ? null : nearest(p.x, p.y, slack(p.id));
    if (p.over) p.aim = { body: p.over, at: clock };
    if (p.held) p.spent = true;
    if (!p.pinch) p.spent = p.shared = false;
    p.px = p.x; p.py = p.y;
  }
  canvas.classList.toggle('over', !!pointers.get('mouse')?.over);
}
let push = 0; // how far someone kept zooming after the camera could go no closer
function zoom(f) {
  if (mode === 'build') { zoomTo = clamp(zoomTo * f, 6, 26); return; }
  if (exhibits.zoom(f)) return;
  const least = home * 0.4;
  push = zoomTo <= least * 1.001 && f < 1 && exhibits.inside ? push - Math.log(f) : 0;
  zoomTo = clamp(zoomTo * f, least, home * 1.8);
  if (push > 0.3) { push = 0; location.hash = `#sims/zoom/${exhibits.inside}`; } // keep zooming and you go inside
}
const [UP, SIDE] = [V(0, 1, 0), V(1, 0, 0)];
function turn(dx, dy) {
  for (const group of [mode === 'build' ? world : stand, sky]) { group.rotateOnWorldAxis(UP, dx); group.rotateOnWorldAxis(SIDE, dy); }
}

const mouseAt = (e) => [e.clientX, isHologram() ? H - e.clientY : e.clientY];
canvas.addEventListener('pointerdown', (e) => { if (e.button) return; canvas.setPointerCapture(e.pointerId); $('command-input').blur(); movePointer('mouse', ...mouseAt(e), true); canvas.classList.add('holding'); });
canvas.addEventListener('pointermove', (e) => movePointer('mouse', ...mouseAt(e), pointers.get('mouse')?.pinch ?? false));
canvas.addEventListener('pointerup', (e) => { movePointer('mouse', ...mouseAt(e), false); canvas.classList.remove('holding'); if (e.pointerType === 'touch') dropPointer('mouse'); });
canvas.addEventListener('pointercancel', () => { dropPointer('mouse'); canvas.classList.remove('holding'); });
canvas.addEventListener('pointerleave', () => { if (!pointers.get('mouse')?.pinch) dropPointer('mouse'); });
canvas.addEventListener('dblclick', (e) => { const b = nearest(...mouseAt(e), 12); if (b) split(b); else if (isHologram()) setHologram(false); else if (mode !== 'build') zoomTo = home; });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });

// ---------- hands ----------
let hands = null;
const PRIVATE = 'Video stays on this computer.';
let advice = { text: '', since: 0 };

// ---------- hand signs ----------
const HOLD = 0.7; // seconds a sign must be held before it does something
const swipes = new Map(); // hand -> time of the last swipe that was used
function mainButton() {
  if (mode === 'build') return $('forces-button');
  const find = (s) => $('panel').querySelector(`${s}:not([hidden])`);
  return find('button.primary') ?? find('button.soft');
}
function turnPage(dir) {
  // Next or previous thing in the list on the left; in the lab, next or previous section.
  const links = [...(mode === 'build' ? $('tabs') : $('side-list')).querySelectorAll('a')];
  const now = links.findIndex((a) => a.hasAttribute('aria-current'));
  links[(now + dir + links.length) % links.length]?.click();
}
function useSigns(p, dt) {
  const h = p.hand;
  p.act = null;
  if (h.swipe && h.swipe.time !== swipes.get(h.id)) {
    swipes.set(h.id, h.swipe.time);
    turnPage(-h.swipe.dir); // like turning a page
    return;
  }
  if (h.sign === 'two') {
    p.signed = false;
    if (p.zoomFrom !== undefined) zoom(Math.exp((h.height - p.zoomFrom) * 3.2)); // hand up: closer
    p.zoomFrom = h.height;
    p.act = { text: 'Zoom: move up or down', part: 1 };
    return;
  }
  p.zoomFrom = undefined;
  if (h.sign === 'fist' || h.sign === 'thumb') {
    const part = Math.min(1, h.signFor / HOLD);
    const button = h.sign === 'thumb' ? mainButton() : null;
    p.act = { text: h.sign === 'fist' ? 'Reset view' : button?.textContent ?? '', part };
    if (part === 1 && !p.signed) { p.signed = true; if (h.sign === 'fist') resetView(); else button?.click(); }
  } else p.signed = false;
}
function resetView() {
  spin.x = spin.y = 0;
  if (mode === 'build') { zoomTo = HOME_Z; fitView([]); levelOut = world; } else { zoomTo = home; levelOut = stand; exhibits.reset(); }
}
let levelOut = null; // group that is turning back to its starting angle
const LEVEL = new THREE.Quaternion();
function levelView(dt) {
  if (!levelOut) return;
  if (levelOut === stand) LEVEL.setFromEuler(new THREE.Euler(...(exhibits.tilt ?? [0.25, -0.35]), 0)); else LEVEL.identity();
  levelOut.quaternion.slerp(LEVEL, calm() ? 1 : ease(8, dt));
  if (levelOut.quaternion.angleTo(LEVEL) < 0.004) levelOut = null;
}

function readHands(now, dt) {
  const list = hands ? hands.read(now) : [];
  const ids = new Set(list.map((h) => h.id));
  for (const id of swipes.keys()) if (!ids.has(id)) swipes.delete(id);
  for (const id of pointers.keys()) if (id !== 'mouse' && !ids.has(id)) dropPointer(id);
  for (const h of list) {
    // Tracking already smooths and predicts. This only hides the steps between camera pictures.
    const old = pointers.get(h.id);
    const k = old ? ease(60, dt) : 1;
    movePointer(h.id, old ? old.x + (h.x * W - old.x) * k : h.x * W, old ? old.y + (h.y * H - old.y) * k : h.y * H, h.pinch);
    const p = pointers.get(h.id);
    if (!p) continue; // pressing a button can change the section, which lets go of all hands
    p.hand = h;
    useSigns(p, dt);
  }
  if (hands?.advice && now - (advice.checked ?? 0) > 200) {
    // Advice must hold for a moment before it is shown, so the text never flickers.
    const text = hands.advice(now);
    if (text !== advice.text) advice = { text, since: now };
    advice.checked = now;
    const show = text || PRIVATE;
    if (now - advice.since > 700 && $('camera-status').textContent !== show) $('camera-status').textContent = show;
  }
  drawTrace(list);
}

// ---------- drawing hands ----------
const FINGERS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const PALM = [0, 1, 5, 9, 13, 17];
const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 13, 17, 0], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const glove = document.createElement('canvas');
const ink = glove.getContext('2d');
const GLOVE = 400;

// Solid hand shape: a rounded palm and five tapered fingers. grow makes it that many pixels fatter all round.
function handShape(at, size, grow) {
  ink.lineCap = ink.lineJoin = 'round';
  ink.beginPath();
  PALM.forEach((n, i) => ink[i ? 'lineTo' : 'moveTo'](...at(n)));
  ink.closePath();
  ink.lineWidth = Math.max(1, size * 0.3 + grow * 2);
  ink.stroke(); ink.fill();
  FINGERS.forEach((finger, f) => {
    const base = f === 0 ? 0.31 : f === 4 ? 0.24 : 0.28;
    for (let i = 0; i < 3; i++) {
      ink.lineWidth = Math.max(1, size * (base - i * 0.025) + grow * 2);
      ink.beginPath(); ink.moveTo(...at(finger[i])); ink.lineTo(...at(finger[i + 1])); ink.stroke();
    }
  });
}

// Layers from the outside in: soft glow, bright outline, faint inside. Blur filters would look
// similar but halve the frame rate, so the glow is two wider, darker copies in solid colour.
const LAYERS = [[6, '#0f2468'], [3, '#1d3a94'], [0, '#e2eaff'], [-1.6, null]];

function drawHand(p, dt) {
  const { shape, close, visible, palm } = p.hand;
  const ratio = overlay.width / W;
  const size = clamp(palm * H, 62, 112);
  if (glove.width !== Math.round(GLOVE * ratio)) glove.width = glove.height = Math.round(GLOVE * ratio);
  ink.setTransform(ratio, 0, 0, ratio, 0, 0);
  ink.globalCompositeOperation = 'source-over';
  ink.clearRect(0, 0, GLOVE, GLOVE);
  // Centre the hand itself in the small canvas, not the cursor, so long fingers are never cut off.
  const xs = shape.map((q) => q.x), ys = shape.map((q) => q.y);
  const mx = ((Math.min(...xs) + Math.max(...xs)) / 2) * size, my = ((Math.min(...ys) + Math.max(...ys)) / 2) * size;
  const at = (n) => [GLOVE / 2 + shape[n].x * size - mx, GLOVE / 2 + shape[n].y * size - my];
  for (const [grow, colour] of LAYERS) {
    // Clear the shape, then fill it as one flat piece: painting it see-through would show every joint overlap.
    ink.globalCompositeOperation = 'destination-out';
    ink.strokeStyle = ink.fillStyle = '#000';
    handShape(at, size, grow);
    if (!colour) break;
    ink.globalCompositeOperation = 'source-over';
    ink.strokeStyle = ink.fillStyle = colour;
    handShape(at, size, grow);
  }
  pen.globalAlpha = visible;
  pen.drawImage(glove, p.x - GLOVE / 2 + mx, p.y - GLOVE / 2 + my, GLOVE, GLOVE);

  const on = (n) => [p.x + shape[n].x * size, p.y + shape[n].y * size];
  pen.fillStyle = '#c4d3ff';
  pen.globalAlpha = visible * 0.6;
  pen.beginPath();
  for (let n = 0; n < 21; n++) { const [x, y] = on(n), r = n % 4 === 0 && n ? 3 : 2; pen.moveTo(x + r, y); pen.arc(x, y, r, 0, 7); }
  pen.fill();

  // The ring between thumb and finger closes with the pinch, so you can see how close you are to grabbing.
  if (!p.act) {
  p.ring = (p.ring ?? 26) + ((p.pinch ? 10 : 28 - close * 12) - (p.ring ?? 26)) * ease(26, dt);
  pen.globalAlpha = visible;
  const arc = (width, colour, part) => { pen.lineWidth = width; pen.strokeStyle = colour; pen.beginPath(); pen.arc(p.x, p.y, p.ring, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part); pen.stroke(); };
  arc(2, 'rgba(238,242,255,.3)', 1);
  arc(10, 'rgba(143,176,255,.22)', p.pinch ? 1 : close);
  arc(3, '#ffffff', p.pinch ? 1 : close);
  }
  if (p.pinch) { pen.fillStyle = '#ffffff'; pen.beginPath(); pen.arc(p.x, p.y, 5, 0, 7); pen.fill(); }
  // What the current hand sign is about to do, with a bar that fills while you hold it.
  if (p.act?.text) {
    const [x, y] = on(0);
    pen.font = '500 15px Geologica, sans-serif'; pen.textAlign = 'center';
    const w = pen.measureText(p.act.text).width + 28;
    pen.fillStyle = 'rgba(5,14,52,.86)'; pen.beginPath(); pen.roundRect(x - w / 2, y + 16, w, 34, 12); pen.fill();
    pen.fillStyle = 'rgba(163,177,221,.35)'; pen.beginPath(); pen.roundRect(x - w / 2, y + 16, w * p.act.part, 34, 12); pen.fill();
    pen.fillStyle = '#eef2ff'; pen.fillText(p.act.text, x, y + 38);
  }
  pen.globalAlpha = 1;
}

// The same joints on top of the camera picture, so you can check what the lab sees.
const trace = $('trace');
const tracePen = trace.getContext('2d');
function drawTrace(list) {
  // Only when there is a new camera picture. It is painted here because a live video with effects is slow to show.
  if (!hands?.picture || hands.picture() === trace.shown) return;
  trace.shown = hands.picture();
  const { width: w, height: h } = trace;
  tracePen.save(); tracePen.scale(-1, 1); tracePen.drawImage($('video'), -w, 0, w, h); tracePen.restore();
  tracePen.fillStyle = 'rgba(6,16,60,.35)'; tracePen.fillRect(0, 0, w, h);
  tracePen.lineJoin = tracePen.lineCap = 'round';
  for (const hand of list) {
    if (!hand.marks) continue;
    tracePen.globalAlpha = hand.visible;
    tracePen.strokeStyle = '#ffffff'; tracePen.lineWidth = 3;
    for (const bone of BONES) { tracePen.beginPath(); bone.forEach((n, i) => tracePen[i ? 'lineTo' : 'moveTo'](hand.marks[n].x * w, hand.marks[n].y * h)); tracePen.stroke(); }
    tracePen.fillStyle = hand.pinch ? '#ffb45e' : '#5fb4ff';
    for (const n of [4, 8, 12, 16, 20]) { tracePen.beginPath(); tracePen.arc(hand.marks[n].x * w, hand.marks[n].y * h, 5, 0, 7); tracePen.fill(); }
  }
  tracePen.globalAlpha = 1;
}

function drawOverlay(dt) {
  pen.clearRect(0, 0, W, H);
  pen.lineCap = 'round';
  for (const p of pointers.values()) {
    // Corner marks glide onto whatever would be grabbed.
    if (p.over) {
      const s = toScreen(p.over);
      const size = s.r + 14;
      p.mark ??= { x: s.x, y: s.y, r: size * 1.5, a: 0 };
      const k = calm() ? 1 : ease(20, dt);
      p.mark.x += (s.x - p.mark.x) * k; p.mark.y += (s.y - p.mark.y) * k; p.mark.r += (size - p.mark.r) * k;
    }
    if (p.mark) {
      p.mark.a += ((p.over ? 1 : 0) - p.mark.a) * ease(18, dt);
      if (p.held) p.mark.r *= Math.exp(-3 * dt);
      const { x, y, r, a } = p.mark;
      if (a < 0.02 && !p.over) p.mark = null;
      else {
        const arm = Math.min(16, r * 0.3);
        pen.strokeStyle = `rgba(238,242,255,${a * 0.9})`;
        pen.lineWidth = 1.75;
        pen.beginPath();
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          pen.moveTo(x + sx * r, y + sy * (r - arm)); pen.lineTo(x + sx * r, y + sy * r); pen.lineTo(x + sx * (r - arm), y + sy * r);
        }
        pen.stroke();
      }
    }
    if (p.id === 'mouse') continue;
    drawHand(p, dt);
  }
  // Two hands working together are joined by a beam, which thins as it is stretched.
  const [a, b] = [...pointers.values()].filter((p) => p.id !== 'mouse' && p.pinch);
  if (a && b && ((!a.held && !b.held && !a.spent && !b.spent) || (a.held && a.held === b.held))) {
    pen.shadowColor = '#8fb0ff'; pen.shadowBlur = 18;
    pen.strokeStyle = `rgba(238,242,255,${0.55 + tension * 0.45})`;
    pen.lineWidth = 5 - tension * 3.8;
    pen.beginPath(); pen.moveTo(a.x, a.y); pen.lineTo(b.x, b.y); pen.stroke();
    pen.shadowBlur = 0;
  }
}

const cameraButton = $('camera-button');
const MOUSE_HELP = 'Double-click a particle to split it.';
const HAND_HELP = 'Pull with both hands to split.';
$('help').textContent = MOUSE_HELP;
function stopHands(status = '') {
  hands?.stop();
  hands = null;
  $('preview').classList.remove('open');
  $('camera-status').textContent = status;
  $('help').textContent = MOUSE_HELP;
  $('signs').hidden = true;
  cameraButton.textContent = 'Use my hands';
}
cameraButton.addEventListener('click', async () => {
  if (hands) return stopHands();
  cameraButton.disabled = true;
  $('camera-status').textContent = 'Starting camera. The first time can take a moment.';
  try {
    if (!navigator.mediaDevices) throw new DOMException('', 'NotSupportedError');
    const { startHands } = await import('./hands.js');
    hands = await startHands($('video'));
    hands.onEnded(() => stopHands('The camera was disconnected.'));
    $('preview').style.setProperty('--aspect', hands.aspect);
    trace.width = 432; trace.height = Math.round(432 / hands.aspect);
    $('preview').classList.add('open');
    $('camera-status').textContent = PRIVATE;
    $('help').textContent = HAND_HELP;
    $('signs').hidden = false;
    $('signs').open = mode === 'build' && H > 640;
    tell('camera', { on: true });
    cameraButton.textContent = 'Stop camera';
  } catch (e) {
    console.error(e);
    stopHands({
      NotAllowedError: 'Camera access was blocked. Allow it in the address bar, then try again.',
      NotFoundError: 'No camera found. You can still use the mouse.',
      NotReadableError: 'Another app is using the camera. Close it, then try again.',
      NotSupportedError: 'This browser cannot open the camera. Use Chrome or Edge.',
    }[e.name] ?? 'Hand tracking could not load. Check your internet connection, then try again.');
  }
  cameraButton.disabled = false;
});

// ---------- typing and buttons ----------
function clearAll() { [...bodies].forEach((b) => remove(b, true)); zoomTo = HOME_Z; }
function clearLab() { clearAll(); say('Empty lab', 'Type a particle, or pick something to build.'); }
$('command').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $('command-input');
  const text = input.value.trim();
  if (!text) return;
  if (/^(clear|reset)$/i.test(text)) { input.value = ''; return clearLab(); }
  const { kinds, unknown } = parseCommand(text);
  if (!kinds.length) return say(`No particle called "${(unknown.join(' ') || text).slice(0, 24)}"`, 'Try up, down, electron, positron, proton, neutron or hydrogen.');
  const box = input.getBoundingClientRect();
  const added = spawn(kinds, { x: box.left + 60, y: box.top + 22 });
  if (!added) return say('The lab is full', 'Clear it or combine some particles first.');
  tell('added');
  input.value = '';
  if (unknown.length) say(`Skipped "${unknown.join(' ').slice(0, 24)}"`, 'The other particles were added.');
  else say(added === 1 ? KINDS[kinds[0]].name : `${added} particles added`, added === 1 ? KINDS[kinds[0]].about : 'Bring them together to combine them.');
});
$('clear-button').addEventListener('click', clearLab);
let forces = false;
$('forces-button').addEventListener('click', () => {
  forces = !forces;
  $('forces-button').setAttribute('aria-pressed', forces);
  tell('forces', { on: forces });
  if (forces) say('Forces are on', 'Opposite charges now pull together, equal charges push apart, and particles can join without your help.');
  else say('Forces are off', 'Particles wait for you to bring them together.');
});

// ---------- sections: build, atoms, simulations, guide ----------
const exhibits = createExhibits({
  root: stand, panel: $('panel'), list: $('side-list'), say, calm, pointScale: () => pointScale,
  // Whatever is in the lab flows into the first thing on show.
  takePoints: () => bodies.slice(0, 8).flatMap((b) => snapshot(b.view, 4)),
  toLab(kinds) {
    location.hash = '#build';
    go();
    const added = spawn(kinds);
    // Someone who came to see a decay should not have to wait minutes for it.
    if (kinds.length === 1) for (const b of bodies.slice(-added)) if (added && DECAYS[b.item.kind]) b.after = Math.min(6, DECAYS[b.item.kind].after);
    if (added) say(kinds.length > 1 ? 'Here are the parts' : KINDS[kinds[0]].name, kinds.length > 1 ? 'Bring them together.' : DECAYS[kinds[0]] ? 'Watch it for a few seconds. It will fall apart by itself.' : KINDS[kinds[0]].about);
    else say('The lab is full', 'Clear it or combine some particles first.');
  },
});
let home = HOME_Z; // camera distance at which the thing on show fits
let shownHash = null;
let labZoom = HOME_Z;
const shift = { x: 0, y: 0 };
function go() {
  const hash = location.hash || '#build';
  if (hash === shownHash) return;
  const [next, a, b] = hash.slice(1).split('/').map((s) => { try { return decodeURIComponent(s); } catch { return ''; } });
  const to = ['atoms', 'reactions', 'sims', 'quantum', 'guide'].includes(next) ? next : 'build';
  const changed = to !== mode || shownHash === null;
  if (mode === 'build' && to !== 'build') labZoom = zoomTo;
  shownHash = hash;
  mode = to;
  document.documentElement.dataset.mode = to;
  [...pointers.keys()].forEach(dropPointer);
  spin.x = spin.y = 0;
  world.visible = to === 'build';
  if (to === 'build') {
    exhibits.close();
    zoomTo = labZoom;
    if (started && changed) say('Your lab', 'Drag particles together, or type what you need.');
  } else exhibits.open(to, a, b);
  if (to !== 'build') {
    const tilt = exhibits.tilt ?? [0.25, -0.35];
    if (changed || exhibits.tilt) stand.rotation.set(...tilt, 0);
    home = fitExhibit();
    zoomTo = home;
    if (changed) camera.position.z = calm() ? home : home * 1.25;
  }
  if (changed) {
    for (const tab of $('tabs').children) mark(tab, tab.hash === `#${to}`, 'page');
    placeTab();
    if (to !== 'build') $('signs').open = false;
    tell('mode', { mode: to });
    if (!calm() && started) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
  }
}
function placeTab() {
  const tab = $('tabs').querySelector('[aria-current]');
  if (!tab) return;
  tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $('tabs').style.setProperty('--x', `${tab.offsetLeft}px`);
  $('tabs').style.setProperty('--w', `${tab.offsetWidth}px`);
}
const TAN = Math.tan(THREE.MathUtils.degToRad(21));
function fitExhibit() {
  const area = freeArea();
  return (exhibits.radius * H) / (TAN * Math.max(120, Math.min(area.r - area.l, area.b - area.t))) + exhibits.radius * 0.25;
}
// Keep the thing on show in the middle of the free space, also when the panel or the window changes size.
function aim(dt) {
  if (mode === 'build') { if (camera.view) { camera.clearViewOffset(); shift.x = shift.y = 0; } return; }
  const area = freeArea();
  const k = shift.x || shift.y ? ease(9, dt) : 1;
  shift.x += (W / 2 - (area.l + area.r) / 2 - shift.x) * k;
  shift.y += (H / 2 - (area.t + area.b) / 2 - shift.y) * k;
  camera.setViewOffset(W, H, shift.x, shift.y, W, H);
  const fit = fitExhibit();
  if (Math.abs(fit - home) > home * 0.01) { zoomTo *= fit / home; home = fit; }
}
addEventListener('hashchange', go);
const tour = createTour({
  go(hash) { location.hash = hash; go(); }, calm,
  startCamera() { if (!hands) cameraButton.click(); },
});
$('tour-button').addEventListener('click', () => {
  // The first step needs three quarks, and they may be used up by now.
  if (bodies.filter((b) => ['up', 'down'].includes(b.item.kind)).length < 3) spawn(['up', 'up', 'down']);
  tour.start();
});
addEventListener('resize', placeTab);
document.fonts?.ready.then(placeTab);
function setHologram(on) {
  document.documentElement.classList.toggle('hologram', on);
  dropPointer('mouse');
  if (on) $('leave').animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], 4500);
}
$('hologram-button').addEventListener('click', () => { setHologram(true); document.activeElement.blur(); });
// Zoom and turn without gestures, for the keyboard and for anyone who prefers buttons.
$('zoom-in').addEventListener('click', () => zoom(0.8));
$('zoom-out').addEventListener('click', () => zoom(1.25));
$('zoom-reset').addEventListener('click', resetView);
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, dialog')) return;
  const act = { '+': () => zoom(0.8), '=': () => zoom(0.8), '-': () => zoom(1.25), 0: resetView, ArrowLeft: () => turn(-0.12, 0), ArrowRight: () => turn(0.12, 0), ArrowUp: () => turn(0, -0.12), ArrowDown: () => turn(0, 0.12) }[e.key];
  if (!act || (e.key.startsWith('Arrow') && e.target !== document.body)) return;
  e.preventDefault();
  act();
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && isHologram()) { setHologram(false); $('hologram-button').focus(); } });

// ---------- every frame ----------
let last = performance.now();
let clock = 0;
let started = false;
let skipped = false;

function meet(dt) {
  const solid = bodies.filter((b) => b.dies === Infinity);
  const spots = new Map(solid.map((b) => [b, toScreen(b)]));
  for (let i = 0; i < solid.length; i++) {
    for (let j = i + 1; j < solid.length; j++) {
      const [a, b] = [solid[i], solid[j]];
      const [sa, sb] = [spots.get(a), spots.get(b)];
      const gap = Math.hypot(sa.x - sb.x, sa.y - sb.y);
      const touch = (sa.r + sb.r) * 0.8;
      const key = pairKey(a, b);
      if (gap > touch * 1.35) refusedPairs.delete(key);
      const held = isHeld(a) || isHeld(b) || a.dropped || b.dropped;
      if (held && gap < touch && !refusedPairs.has(key)) { tryCombine(a, b); return; }
      if (held && !refusedPairs.has(key) && gap < touch * 2.6) {
        // Matching particles reach for each other before they meet. Others lean away.
        const strength = (1 - smoothstep(gap, touch, touch * 2.6)) * (combine(a.item, b.item).ok ? 1.5 : -0.5);
        const toB = b.view.position.clone().sub(a.view.position).normalize().multiplyScalar(strength);
        a.pull.add(toB);
        b.pull.sub(toB);
      }
      if (forces && !held && attract(a, b, gap, touch, dt) && gap < touch && !refusedPairs.has(key)) { tryCombine(a, b); return; }
      if (!held && gap < touch * 1.5 && !(forces && joins(a, b) && !refusedPairs.has(key))) {
        // Loose particles make room for each other.
        const push = a.view.position.clone().sub(b.view.position);
        if (push.lengthSq() < 1e-4) push.randomDirection();
        push.normalize().multiplyScalar(5 * dt);
        a.vel.add(push);
        b.vel.sub(push);
      }
    }
  }
  bodies.forEach((b) => { b.dropped = false; });
}

// Real directions, toy strengths: equal charges repel, opposite ones attract (weaker with distance squared), quarks
// are pulled by a string whose force does not fade, and nuclei only feel the strong force when they nearly touch.
// Some reactions are so rare that they never happen by themselves in here. You can still push the two together.
const RARE = new Set(EVENTS.filter((e) => e.rare).map((e) => e.id));
const joins = (a, b) => { const out = combine(a.item, b.item); return out.ok && !RARE.has(out.id); };
const massOf = (item) => { const { baryon, lepton } = info(item); return baryon ? 1 + Math.abs(baryon) / 8 : lepton ? 0.45 : 0.8; };
const loose = (item) => item.kind === 'quarkPair' || QUARKS.has(item.kind);
function attract(a, b, gap, touch, dt) {
  const fits = joins(a, b);
  const between = b.view.position.clone().sub(a.view.position);
  const d2 = between.lengthSq() + 0.5;
  let pull = (-4.5 * info(a.item).charge * info(b.item).charge) / 9 / d2 * 4;
  if (fits && loose(a.item) && loose(b.item)) pull += 7;
  else if (fits && gap < touch * 1.7) pull += 12;
  between.normalize().multiplyScalar(clamp(pull, -14, 14) * dt);
  a.vel.addScaledVector(between, 1 / massOf(a.item));
  b.vel.addScaledVector(between, -1 / massOf(b.item));
  return fits;
}

let decayNote = -9;
function step(dt) {
  clock += dt;
  for (const b of bodies) { b.pull.set(0, 0, 0); b.both = false; }
  applyPointers(dt);
  meet(dt);

  const area = freeArea();
  for (const b of [...bodies]) {
    b.age += dt;
    if (b.age > b.dies) { remove(b); continue; }
    const { u, halo } = b.view.userData;
    const held = isHeld(b);
    const unstable = DECAYS[b.item.kind];
    if (unstable && !held && b.age > (b.after ?? unstable.after)) {
      // A chain of decays would flood the messages, so only explain one every few seconds.
      const quiet = clock - decayNote < 3.5;
      if (!quiet) decayNote = clock;
      split(b, decay(b.item), quiet);
      continue;
    }
    if (!held) b.view.position.addScaledVector(b.vel, dt);
    let s = null;
    if (b.dies === Infinity) {
      b.vel.multiplyScalar(Math.exp(-2.4 * dt));
      s = toScreen(b);
      if (!held) {
        // The edge is soft: things drift past it a little and are eased back.
        const [padX, padY] = [Math.min(s.r, (area.r - area.l) / 2), Math.min(s.r, (area.b - area.t) / 2)];
        const x = clamp(s.x, area.l + padX, area.r - padX);
        const y = clamp(s.y, area.t + padY, area.b - padY);
        if (x !== s.x || y !== s.y) { b.view.position.lerp(fromScreen(x, y, worldPos(b).z), ease(5, dt)); b.vel.multiplyScalar(Math.exp(-6 * dt)); }
      }
    }
    // Real speed on screen, used for the trail and for throwing.
    const speed = b.view.position.clone().sub(b.prev).divideScalar(dt);
    b.track.lerp(speed, ease(16, dt));
    b.prev.copy(b.view.position);

    const still = calm();
    u.uMix.value = still ? 1 : Math.min(1, b.age / b.morph);
    animateVisual(b.view, still ? b.id : clock + b.id * 7, !still);
    u.uPx.value = pointScale;
    u.uLag.value.copy(b.track).multiplyScalar(still || b.dies < Infinity ? 0 : 0.13).clampLength(0, 2.2);
    u.uPull.value.lerp(still ? V() : b.pull, ease(14, dt));
    u.uBoth.value = b.both ? 1 : 0;
    const fade = b.dies < Infinity ? 1 - smoothstep(b.age / b.dies, 0.35, 1) : still ? Math.min(1, b.age / 0.2) : 1;
    u.uFade.value = fade;
    halo.material.opacity = 0.34 * fade * smoothstep(b.age / b.morph, 0.2, 1);

    if (b.label) {
      s = toScreen(b);
      b.label.style.transform = `translate(${s.x.toFixed(1)}px, ${(s.y + s.r + 12).toFixed(1)}px) translateX(-50%)`;
      b.label.classList.toggle('shown', b.age > b.morph * 0.5);
      b.label.classList.toggle('active', held || [...pointers.values()].some((p) => p.over === b));
    }
  }
  for (let i = ghosts.length - 1; i >= 0; i--) {
    const g = ghosts[i];
    g.age += dt;
    const { u, halo } = g.view.userData;
    const t = Math.min(1, g.age / 0.45);
    animateVisual(g.view, u.uTime.value + dt);
    u.uScatter.value = calm() ? 0 : t * (2 - t) * 2.4;
    u.uFade.value = 1 - t;
    halo.material.opacity = 0.34 * (1 - t);
    if (t >= 1) { world.remove(g.view); dispose(g.view); ghosts.splice(i, 1); }
  }
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i];
    f.age += dt;
    const t = Math.min(1, f.age / 0.9);
    f.g.scale.setScalar(f.size * (0.35 + 0.65 * (1 - (1 - t) ** 3)));
    f.g.material.opacity = 0.75 * smoothstep(t, 0, 0.12) * (1 - t) ** 2; // eases in, so it never strobes
    if (t >= 1) { world.remove(f.g); f.g.material.dispose(); flashes.splice(i, 1); }
  }
}
renderer.setAnimationLoop((now) => {
  // Behind the blurred welcome screen half the frames are enough, which keeps slow laptops smooth.
  if (document.documentElement.dataset.welcome !== undefined && (skipped = !skipped)) return;
  const dt = clamp((now - last) / 1000, 0.001, 0.1);
  last = now;
  if (W < 50) return; // the window has no size yet
  if (!started) {
    go();
    started = true;
    if (mode !== 'build') camera.position.z = zoomTo;
    else { fitView(['up', 'up', 'down']); camera.position.z = zoomTo; spawn(['up', 'up', 'down']); say('Build a proton', 'Drag the three quarks together.'); }
    tour.welcome();
  }
  readHands(now, dt);
  aim(dt);
  levelView(dt);
  if (mode === 'build') step(dt);
  else { clock += dt; applyPointers(dt); exhibits.frame(dt); }
  drawOverlay(dt);
  renderer.render(scene, camera);
});

// Used by the automated checks.
window.lab = { get mode() { return mode; }, get zoom() { return +zoomTo.toFixed(2); }, get stand() { return stand; }, get bodies() { return bodies.map((b) => ({ kind: b.item.kind, ...toScreen(b) })); }, get hands() { return hands?.read(performance.now()) ?? []; }, setHands(h) { hands = h; }, spawn, clearAll };
