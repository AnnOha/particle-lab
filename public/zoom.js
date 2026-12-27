// One long zoom, from a drop of water down to the size that a quark must be smaller than. Everything down to
// the proton is at its true scale: each layer knows how many metres its own unit is, and the zoom only changes how wide the picture is.
import * as THREE from 'three';
import { Kit, write, stroke } from './sims.js';
import { slider, button, choice, row, el } from './controls.js';
import { MOLECULES, KINDS } from './physics.js';
import { ELEMENTS, element } from './elements.js';
import { configuration, cloudCharge, occupied, radiusAt, sample } from './orbitals.js';
import { CLOUD, OTHER_HALF, COLOR, nucleusLayout, isProton } from './visuals.js';
import { fog, hadron, spheres } from './field.js';
import { BOHR, PROTON, QUARK_LIMIT, widthText, metresText, timesText, niceLength } from './scale.js';

const { clamp, smoothstep, lerp } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const raw = (style) => new THREE.Color().setStyle(style, THREE.LinearSRGBColorSpace);
const rgb = (style) => raw(style).toArray();
const { log10, exp, sin, cos, PI, random: rnd } = Math;
const R = 3; // the picture is 2R units wide
const [WARM, PALE, INK, GOLD] = ['#ff7a63', '#bcc6ff', '#eef2ff', '#ffe2a0'];
// 0 to 1 while the width of the picture goes from a to b (in metres), smooth on a zoom scale.
const between = (width, a, b) => smoothstep((log10(width) - log10(a)) / (log10(b) - log10(a)), 0, 1);
const windowed = (width, a, b, c, d) => between(width, a, b) * (1 - between(width, c, d)); // in at a..b, out at c..d

// Dots of light that keep their size on screen, however close you get.
const dotVertex = `
attribute vec3 aTint; uniform float uPx, uSize; varying vec3 vTint; varying float vNear;
void main(){ vec4 mv = modelViewMatrix*vec4(position, 1.); float mid = -(viewMatrix*vec4(0., 0., 0., 1.)).z, back = clamp(.5 + (mv.z + mid)/${(2 * R).toFixed(1)}, 0., 1.);
  vTint = aTint*(.4 + .8*back); vNear = smoothstep(mid*.12, mid*.4, -mv.z);
  gl_PointSize = clamp(uSize*uPx/-mv.z, 1.6, 40.); gl_Position = projectionMatrix*mv; }`;
const dotFragment = `
uniform float uFade; varying vec3 vTint; varying float vNear;
void main(){ float d = length(gl_PointCoord - .5)*2., a = pow(max(0., 1. - d), 1.3); gl_FragColor = vec4(vTint + a*a*.35, a*uFade*vNear); }`;

function dots(list, size = 0.05) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((d) => [d.x, d.y, d.z]), 3));
  g.setAttribute('aTint', new THREE.Float32BufferAttribute(list.flatMap((d) => d.c), 3));
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1000 }, uSize: { value: size }, uFade: { value: 1 } }, vertexShader: dotVertex, fragmentShader: dotFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}
// Electron cloud of one subshell, in Bohr radii.
function cloudDots(Z, config, shell, count, at = V(), turn = null) {
  const out = [], charge = cloudCharge(Z, config, shell), each = occupied(shell), held = each.reduce((a, b) => a + b, 0), p = V();
  const [a, b] = [rgb(CLOUD[shell.l]), shell.l ? rgb(OTHER_HALF[shell.l]) : raw(CLOUD[0]).lerp(raw('#1c3fb8'), 0.22).toArray()];
  each.forEach((v, m) => {
    for (let i = Math.round((count * v) / held); i > 0; i--) {
      const s = sample(shell.n, shell.l, m, charge);
      p.set(s.x, s.y, s.z);
      if (turn) p.applyQuaternion(turn);
      out.push({ x: p.x + at.x, y: p.y + at.y, z: p.z + at.z, c: s.sign > 0 ? a : b });
    }
  });
  return out;
}

// Gluons that leave a quark and split into a new quark pair: coils with two little balls at the end.
function branches() {
  const group = new THREE.Group(), ends = [], coils = [];
  for (let i = 0; i < 6; i++) {
    const y = 1 - (2 * (i + 0.5)) / 6, q = Math.sqrt(1 - y * y), a = i * 2.4 + 0.4;
    const out = V(cos(a) * q, y, sin(a) * q), side = V(0.3, 1, 0.2).cross(out).normalize(), up = out.clone().cross(side);
    const [from, to] = [0.42, 0.72 + 0.2 * ((i * 0.618) % 1)], turns = 6 + (i % 3);
    const curve = new THREE.Curve();
    curve.getPoint = (t, target = V()) => { const w = 0.036 * Math.min(1, t * 6, (1 - t) * 6), k = t * turns * 2 * PI; return target.copy(out).multiplyScalar(lerp(from, to, t)).addScaledVector(side, w * cos(k) + 0.05 * sin(t * 3)).addScaledVector(up, w * sin(k)); };
    coils.push(new THREE.TubeGeometry(curve, 150, 0.0075, 6));
    const tip = curve.getPoint(1), colors = [['up', 'antiup'], ['down', 'antidown'], ['strange', 'antistrange']][i % 3];
    colors.forEach((c, k) => ends.push({ p: tip.clone().addScaledVector(side, k ? -0.05 : 0.05).addScaledVector(out, 0.05), radius: 0.026, color: COLOR[c] }));
  }
  return { group, ends, coils };
}
const coilVertex = 'varying vec3 vN, vView, vAt; void main(){ vAt = position; vec4 mv = modelViewMatrix*vec4(position, 1.); vN = normalize(mat3(modelViewMatrix)*normal); vView = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }';
const coilFragment = `
uniform float uFade, uTime; uniform vec3 uTint; varying vec3 vN, vView, vAt;
void main(){ float lit = .5 + .6*max(0., dot(normalize(vN), normalize(vec3(-.5, .75, .6)))), run = .8 + .6*pow(.5 + .5*sin(length(vAt)*34. - uTime*5.), 6.);
  gl_FragColor = vec4(uTint*lit*run + pow(max(0., dot(normalize(vN), vView)), 14.)*.3, uFade); }`;

export const ZOOM = {
  id: 'zoom', name: 'Zoom to a quark', title: 'All the way in', text: 'Zoom with the wheel, two fingers or the slider. Sizes are true down to the proton. Quarks and gluons are symbols, because nobody knows a size for them.', create: journey,
};

function journey({ root, panel, say, calm, pointScale = () => 1000, at = '' }) {
  const start = ELEMENTS.find((e) => e.symbol === at);
  const { Z, N, symbol, name } = start ?? element(8);
  const A = Z + N, water = !start;
  const kit = new Kit(root);
  const layers = [];
  // unit: how many metres one unit of this layer is. show(width): how visible it is. The layer hides itself at 0.
  const layer = (unit, show) => { const group = new THREE.Group(); root.add(group); const l = { unit, show, group, at: V() }; layers.push(l); return l; };
  const free = [];
  const keep = (mesh) => { free.push(mesh); return mesh; };

  // ---------- water and the electron clouds ----------
  const config = configuration(Z);
  const reach = (s) => radiusAt(s.n, s.l, cloudCharge(Z, config, s), 0.9);
  const outer = Math.max(...config.map(reach)), inner = reach(config[0]);
  const atomWidth = outer * 2 * BOHR;
  const bohr = layer(BOHR, () => 1);
  const clouds = config.map((s) => {
    const size = reach(s) * 2 * BOHR, mesh = keep(dots(cloudDots(Z, config, s, 2600 + 700 * s.count * (s.l ? 1 : 0.6)), 0.05));
    bohr.group.add(mesh);
    // A small cloud in a wide picture would be one white blot, so it appears when you come close enough.
    return { mesh, fade: (w) => 0.62 * (1 - 0.88 * between(w, atomWidth * 1.6, atomWidth * 4)) * (size > atomWidth * 0.7 ? 1 : 0.03 + 0.97 * (1 - between(w, size * 1.8, size * 7))) };
  });
  const oxygens = [];
  if (water) {
    // Neighbours in liquid water, about 0.28 nanometres apart, each turned at random.
    const list = [], [O, H1, H2] = MOLECULES.water, o = KINDS[O[0]].parts, oc = configuration(o.Z), hc = configuration(1);
    const toBohr = 1e-10 / BOHR, first = [V(H1[1] - O[1], H1[2] - O[2], 0), V(H2[1] - O[1], H2[2] - O[2], 0)].map((p) => p.multiplyScalar(toBohr));
    const own = first.flatMap((p) => cloudDots(1, hc, hc[0], 1500, p));
    bohr.group.add(keep(dots(own, 0.05)));
    clouds.push({ mesh: bohr.group.children.at(-1), fade: (w) => 0.6 - 0.48 * between(w, 5e-10, 1.3e-9) });
    const places = [V()];
    for (let tries = 0; places.length < 64 && tries < 9000; tries++) {
      const p = V().randomDirection().multiplyScalar(12.5 * Math.cbrt(rnd()) + 2);
      if (places.every((q) => q.distanceTo(p) > 5.1)) places.push(p);
    }
    for (const p of places.slice(1)) {
      const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3));
      for (const s of oc) list.push(...cloudDots(o.Z, oc, s, s.n === 1 ? 14 : 130, p, turn));
      for (const h of first) list.push(...cloudDots(1, hc, hc[0], 60, h.clone().applyQuaternion(turn).add(p)));
      oxygens.push(p);
    }
    const crowd = keep(dots(list, 0.055));
    bohr.group.add(crowd);
    clouds.push({ mesh: crowd, fade: (w) => 0.55 * between(w, 3.6e-10, 9e-10) });
  }

  // ---------- the empty part ----------
  // Close to the nucleus the innermost cloud is even everywhere, so we may keep adding dots as the picture gets smaller.
  const DUST = 5, STEP = 2.6;
  const dust = Array.from({ length: DUST }, (_, i) => {
    const list = Array.from({ length: 420 }, () => { const p = V().randomDirection().multiplyScalar(6 * Math.cbrt(rnd()) + 0.02); return { x: p.x, y: p.y, z: p.z, c: rgb(CLOUD[0]) }; });
    const mesh = keep(dots(list, 0.045));
    mesh.rotation.set(i, i * 2, 0);
    root.add(mesh);
    return mesh;
  });

  // ---------- the nucleus ----------
  const pack = nucleusLayout(A);
  const protons = pack.at.map((p, i) => ({ p, i })).filter(({ i }) => isProton(i, Z, A));
  const target = protons.reduce((best, x) => (x.p.z > best.p.z ? x : best)); // the proton nearest to the viewer
  const nucleus = layer(PROTON, (w) => 1 - between(w, 2.2e-12, 6e-12));
  const nucleusWidth = 2 * pack.reach * PROTON;
  const others = keep(spheres(pack.at.map((p, i) => ({ color: isProton(i, Z, A) ? WARM : PALE })), { uFade: { value: 1 }, uTime: { value: 0 } }));
  nucleus.group.add(others);
  const neutron = pack.at.map((p, i) => ({ p, i })).filter(({ i }) => !isProton(i, Z, A)).reduce((best, x) => (!best || x.p.z > best.p.z ? x : best), null);

  // ---------- inside the proton ----------
  const SIZE = 1.1, slots = [V(), V(), V(), V()];
  const proton = layer(PROTON / SIZE, (w) => windowed(w, 2.6e-16, 7e-16, 3.4e-15, 6.5e-15));
  const inside = hadron({ slots, count: 3, radius: SIZE, color: WARM, rings: true, pairs: 10 });
  const quarks = keep(spheres(['up', 'up', 'down'].map((k) => ({ color: COLOR[k] })), { uFade: { value: 1 }, uTime: { value: 0 } }));
  const skin = keep(spheres([{ color: WARM }], { uFade: { value: 1 }, uTime: { value: 0 } }, true));
  proton.group.add(inside.group, quarks, skin);

  // ---------- next to a quark ----------
  const haze = fog({ color: '#8f7bff', hot: '#fff0d8', steps: 30 });
  haze.scale.setScalar(R * 1.5);
  root.add(haze);
  const LEVELS = 4, GROW = 2.9;
  const tree = branches();
  const levels = Array.from({ length: LEVELS }, (_, i) => {
    const group = new THREE.Group();
    const material = new THREE.ShaderMaterial({ uniforms: { uFade: { value: 0 }, uTime: { value: 0 }, uTint: { value: raw(GOLD) } }, vertexShader: coilVertex, fragmentShader: coilFragment, transparent: true });
    tree.coils.forEach((g) => group.add(new THREE.Mesh(g, material)));
    const balls = keep(spheres(tree.ends, { uFade: { value: 0 }, uTime: { value: 0 } }, false, true));
    group.add(balls);
    root.add(group);
    return { group, material, balls };
  });
  const star = kit.balls(1, false, 2), shine = kit.balls(2, true, 2);
  const [UP, NUCLEUS] = [COLOR.up, WARM].map(rgb);

  // ---------- the limit ----------
  const limit = kit.ribbons(96, 3);

  // ---------- words in the scene ----------
  const words = [];
  const word = (text, color, where, when) => words.push({ sprite: kit.label(text, 0, 0, 0, { color: rgb(color), px: 15, center: [0.5, -0.4] }), where, when });
  const spot = V();
  const inLayer = (l, p, lift = 0) => () => { spot.copy(p).multiplyScalar(l.scale).add(l.group.position); spot.y += lift * l.scale; return spot; };
  if (water) {
    const [O, H1] = MOLECULES.water, k = 1e-10 / BOHR;
    word('Oxygen', INK, inLayer(bohr, V(0, outer * 0.75, 0)), (w) => windowed(w, 3.4e-10, 4.2e-10, 8e-10, 1.1e-9));
    word('Hydrogen', INK, inLayer(bohr, V((H1[1] - O[1]) * k - 0.4, (H1[2] - O[2]) * k - 2.3, 0)), (w) => windowed(w, 3.4e-10, 4.2e-10, 8e-10, 1.1e-9));
  }
  word('The nucleus is in here', INK, () => spot.set(0, 0.12, 0), (w) => windowed(w, 3.5e-13, 1e-12, atomWidth * 1.3, atomWidth * 1.7));
  if (A > 1) {
    word('Proton', INK, inLayer(nucleus, target.p, -0.2), (w) => windowed(w, nucleusWidth * 0.55, nucleusWidth * 0.8, nucleusWidth * 2.2, nucleusWidth * 4));
    if (neutron) word('Neutron', INK, inLayer(nucleus, neutron.p, -0.2), (w) => windowed(w, nucleusWidth * 0.55, nucleusWidth * 0.8, nucleusWidth * 2.2, nucleusWidth * 4));
  }
  const near = (w) => windowed(w, 5e-16, 9e-16, 2.6e-15, 4e-15);
  ['Up quark', 'Up quark', 'Down quark'].forEach((t, i) => word(t, INK, () => { spot.copy(slots[i + 1]).multiplyScalar(proton.scale).add(proton.group.position); spot.y += i || view > 3e-16 ? ballSize * proton.scale * 1.9 : -0.75; return spot; }, i ? near : (w) => windowed(w, 5e-17, 9e-17, 2.6e-15, 4e-15)));
  // Two words for the branches: one on the far left, one on the far right, so they never cover each other.
  let main = 0, turnNow = null;
  const tips = [V(), V()];
  const pickTips = (l) => {
    const seen = tree.ends.filter((_, i) => i % 2 === 0).map((e) => e.p.clone().applyEuler(l.group.rotation)).sort((a, b) => a.x - b.x);
    tips[0].copy(seen[0]); tips[1].copy(seen.at(-1));
  };
  word('Gluon', GOLD, () => { const l = levels[main]; return spot.copy(tips[0]).multiplyScalar(0.74 * l.group.scale.x); }, (w) => windowed(w, 4e-18, 1e-17, 1.2e-16, 2.4e-16));
  word('New quark pair', INK, () => { const l = levels[main]; return spot.copy(tips[1]).multiplyScalar(1.02 * l.group.scale.x); }, (w) => windowed(w, 4e-18, 1e-17, 1.2e-16, 2.4e-16));
  word('A quark: still only a point', INK, () => spot.set(0, 0.16, 0), (w) => 1 - between(w, 2.6e-18, 5e-18));
  word('A quark is smaller than this', GOLD, () => spot.set(0, (QUARK_LIMIT / view) * 2 * R * 0.5, 0), (w) => 1 - between(w, 2e-18, 3.4e-18));

  // ---------- the stops on the way ----------
  const list = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
  const stops = [
    ...(water ? [{ id: 'water', name: 'Water', width: 1.5e-9, title: 'Inside a drop of water', text: 'Each group of three clouds is one water molecule. One drop holds more than a thousand billion billion of them.' }] : []),
    { id: 'atom', name: 'Atom', width: atomWidth * 1.12, title: water ? 'One oxygen atom' : `${name}, at its true size`, text: 'Each dot is a place an electron could be. The nucleus is in the middle, but at its true size nobody could see it from here.' },
    { id: 'empty', name: 'Empty space', width: 1.2e-12, title: 'Almost nothing', text: 'You are deep inside the atom and there is still only a thin electron cloud. Keep going. The nucleus is tiny, but it holds over 99.9% of the mass.' },
    ...(A > 1 ? [{ id: 'nucleus', name: 'Nucleus', width: nucleusWidth * 1.25, title: 'There it is', text: `${list(Z, 'proton')} and ${list(N, 'neutron')}, packed together. The strong force holds them, although the protons push each other away.` }] : []),
    { id: 'proton', name: 'Proton', width: PROTON * 2.3, title: 'A storm in a proton', text: 'Three quarks race through a field of gluons, and quark pairs appear and vanish. The rings show colour charge, and a gluon can change it. All these shapes are only symbols.' },
    { id: 'quark', name: 'Quark', width: 9e-17, title: 'Closer and closer', text: 'Gluons split into quark pairs, and those send out new gluons. The closer you look, the more you find. But the quark in the middle stays a point.' },
    { id: 'limit', name: 'The limit', width: QUARK_LIMIT * 2.6, title: 'The end of the map', text: 'If a quark has a size, it is smaller than this circle, about 2,000 times smaller than a proton. Nobody has found anything inside it. Maybe you will.' },
  ];
  const [WIDE, DEEP] = [log10(stops[0].width * 1.05), log10(stops.at(-1).width)];

  // ---------- controls ----------
  const first = stops.find((s) => s.id === at) ?? stops[0];
  let aim = log10(first.width), now = calm() || first !== stops[0] ? aim : aim + 0.25, view = 10 ** now, stop = null, flying = 0, ballSize = 0.15, pace = 0, clock = 0, orbit = rnd() * 6, camera = 8;
  const bar = kit.chart(46, (pen, w) => {
    // Like the scale on a map: this line really is that long in the picture above.
    const unit = (pointScale() / Math.min(devicePixelRatio, 2) / camera) * ((2 * R) / view); // screen pixels per metre
    const length = niceLength(Math.min(w * 0.5, 190) / unit), px = length * unit;
    stroke(pen, '#eef2ff', 2, () => { pen.moveTo(1, 8); pen.lineTo(1, 18); pen.moveTo(1, 13); pen.lineTo(px, 13); pen.moveTo(px, 8); pen.lineTo(px, 18); });
    write(pen, widthText(length), px + 10, 18, { color: '#eef2ff', size: 15, weight: 450 });
    write(pen, metresText(length), 0, 42, { size: w < 400 ? 11.5 : 13 });
  }, 'Scale of the picture');
  const zoomer = slider({ label: 'Zoom', min: 0, max: 1000, value: 0, format: () => timesText(10 ** (WIDE - now)), onInput: (v) => { fly(0); aim = lerp(WIDE, DEEP, v / 1000); } });
  const flyButton = button('Fly in', () => { if (flying) return fly(0); fly(aim < DEEP + 0.05 ? -1 : 1); }, { primary: true });
  const picker = choice({ label: 'Stops on the way', options: stops.map((s) => [s.id, s.name]), value: first.id, onChange: (id) => { fly(0); aim = log10(stops.find((s) => s.id === id).width); } });
  function fly(way) { flying = way; flyButton.textContent = way ? 'Stop' : aim < DEEP + 0.05 ? 'Fly back out' : 'Fly in'; }
  panel.append(bar.canvas, zoomer.row, picker.row, row(flyButton));
  shine.mesh.onBeforeRender = ((old) => (renderer, scene, cam) => { old(renderer, scene, cam); camera = cam.position.z; })(shine.mesh.onBeforeRender);

  const [m, still, big, q, off] = [new THREE.Matrix4(), new THREE.Quaternion(), V(), V(), V()];
  function frame(dt) {
    const quiet = calm();
    clock += dt;
    // Slow down near a stop so there is time to look, and hurry through the empty part.
    if (flying) {
      const gap = Math.min(...stops.map((s) => Math.abs(log10(s.width) - aim)));
      aim = clamp(aim - flying * dt * (0.1 + 0.55 * smoothstep(gap, 0.02, 0.6)), DEEP, WIDE);
      if (aim === DEEP || aim === WIDE) fly(0);
    }
    else if (stop) { const text = aim < DEEP + 0.05 ? 'Fly back out' : 'Fly in'; if (flyButton.textContent !== text) flyButton.textContent = text; }
    const before = now;
    now = quiet ? aim : now + clamp((aim - now) * (1 - exp(-6 * dt)), -2.6 * dt, 2.6 * dt);
    view = 10 ** now;
    const unit = (2 * R) / view; // picture units per metre
    if (Math.abs(before - now) > 1e-5 || !stop) {
      const value = Math.round(((now - WIDE) / (DEEP - WIDE)) * 1000);
      if (document.activeElement !== zoomer.row.querySelector('input') || flying) zoomer.value = value; else zoomer.row.querySelector('output').textContent = timesText(10 ** (WIDE - now));
      bar.dirty = true;
      const open = view > 4.5e-18 ? stops.slice(0, -1) : stops; // the last text waits until the circle can be seen
      const here = open.reduce((best, s) => (Math.abs(log10(s.width) - now) < Math.abs(log10(best.width) - now) ? s : best));
      if (here !== stop) { stop = here; picker.set(stop.id); say(stop.title, stop.text); }
    }

    // Quarks race around. The closer we look, the slower we play it, or they would fly out of the picture.
    pace = Math.min(1, (view / 1.6e-15) ** 0.9);
    orbit += dt * (quiet ? 0 : pace);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 2 * PI + orbit * 0.8;
      slots[i + 1].set(cos(a) * 0.55, sin(a) * 0.47 + sin(orbit * 2.1 + i * 2) * 0.05, sin(a * 1.3 + i) * 0.3);
    }

    // What sits in the middle: first the nucleus, then one of its protons, then one of its quarks.
    const toProton = 1 - between(view, 3.2e-15, nucleusWidth * 1.1 + 2e-15), toQuark = 1 - between(view, 2.4e-16, 1.5e-15);
    for (const l of layers) { l.scale = l.unit * unit; l.group.scale.setScalar(l.scale); }
    nucleus.group.position.copy(target.p).multiplyScalar(-toProton * nucleus.scale);
    proton.group.position.copy(target.p).multiplyScalar((1 - toProton) * nucleus.scale).addScaledVector(q.copy(slots[1]), -toQuark * proton.scale);

    const px = pointScale();
    for (const c of clouds) { const u = c.mesh.material.uniforms; u.uFade.value = c.fade(view) * between(view, 1.5e-12, 1.2e-11); u.uPx.value = px; c.mesh.visible = u.uFade.value > 0.004; }
    // Endless dust: copies at growing sizes, faded in while small and out while large.
    const deep = -(now * Math.LN10) / Math.log(STEP), part = deep - Math.floor(deep), empty = windowed(view, 2.2e-14, 1.6e-13, inner * BOHR * 0.6, inner * BOHR * 2.4);
    dust.forEach((mesh, i) => {
      const k = i + part, turn = Math.floor(deep) - i;
      const u = mesh.material.uniforms;
      mesh.visible = empty > 0.004;
      mesh.scale.setScalar(0.35 * STEP ** (k - 1));
      mesh.rotation.set(turn * 1.3, turn * 2.1, 0);
      u.uFade.value = 0.6 * empty * sin((PI * k) / DUST); u.uPx.value = px;
    });

    // The nucleus: every proton and neutron trembles a little.
    const close = 1 - between(view, 2.8e-15, nucleusWidth * 0.62 + 1.2e-15);
    nucleus.group.visible = close < 0.99 && nucleus.show(view) > 0.004; // a ball that is nearly gone would still hide what is behind it
    if (nucleus.group.visible) {
      others.material.uniforms.uTime.value = quiet ? 0 : clock;
      others.material.uniforms.uFade.value = nucleus.show(view) * (1 - close);
      pack.at.forEach((p, i) => {
        const shake = quiet || i === target.i ? 0 : 0.05;
        off.set(sin(clock * 3.1 + i * 1.7), sin(clock * 2.7 + i * 2.9), sin(clock * 3.7 + i * 0.7)).multiplyScalar(shake).add(p);
        others.setMatrixAt(i, m.compose(off, still, big.setScalar(i === target.i && proton.show(view) > 0.6 ? 1e-4 : 1)));
      });
      others.instanceMatrix.needsUpdate = true;
    }

    // Inside the proton. Quarks have no known size, so their marks stop growing on screen.
    const amount = proton.show(view);
    ballSize = Math.min(0.15, (0.2 / proton.scale));
    inside.frame(quiet ? 2 : clock, amount, ballSize);
    proton.group.visible = amount > 0.004;
    quarks.material.uniforms.uFade.value = amount; quarks.material.uniforms.uTime.value = quiet ? 0 : clock;
    skin.material.uniforms.uFade.value = amount;
    skin.setMatrixAt(0, m.compose(off.set(0, 0, 0), still, big.setScalar(SIZE))); skin.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 3; i++) quarks.setMatrixAt(i, m.compose(slots[i + 1], still, big.setScalar(ballSize)));
    quarks.instanceMatrix.needsUpdate = true;

    // Next to the quark: the same picture again and again at smaller sizes, calmer towards the end.
    const field = 1 - between(view, 2.2e-16, 7e-16), end = 1 - between(view, QUARK_LIMIT * 3.4, 2.4e-17), g = haze.userData.u;
    haze.visible = field > 0.004;
    g.uFade.value = field * (1 - 0.88 * end); g.uTime.value = quiet ? 0 : clock; g.uDepth.value = -(now * Math.LN10) / (1.3 * Math.LN2);
    const step = -(now * Math.LN10) / Math.log(GROW), f = step - Math.floor(step);
    levels.forEach((l, i) => {
      const k = i + f, turn = Math.floor(step) - i, show = field * (1 - end) * smoothstep(k, 0.1, 1.1) * (1 - smoothstep(k, 1.9, 2.7)) ** 2;
      l.group.visible = show > 0.004;
      l.group.scale.setScalar(2.9 * GROW ** (k - 1.9));
      l.group.rotation.set(turn * 1.9, turn * 2.3 + (quiet ? 0 : sin(clock * 0.3) * 0.12), turn * 0.8);
      if (k >= 1.1 && k < 2.1) { main = i; if (turnNow !== turn) { turnNow = turn; pickTips(l); } }
      l.material.uniforms.uFade.value = l.balls.material.uniforms.uFade.value = show;
      l.material.uniforms.uTime.value = l.balls.material.uniforms.uTime.value = quiet ? 0 : clock;
      if (l.group.visible) { tree.ends.forEach((e, n) => l.balls.setMatrixAt(n, m.compose(e.p, still, big.setScalar(e.radius)))); l.balls.instanceMatrix.needsUpdate = true; }
    });
    const beat = 1 + (quiet ? 0 : 0.12 * sin(clock * 2.4)), lone = 1 - between(view, 3e-16, 7e-16);
    if (lone > 0.004) star.put(0, 0, 0, 0, lerp(0.2, 0.06, 1 - between(view, 1.2e-18, 2e-16)), UP, lone); else star.hide();
    shine.put(0, 0, 0, 0, 0.55 * beat, UP, 0.75 * (1 - between(view, 3e-16, 9e-16)));
    shine.put(1, 0, 0, 0, 0.16 * beat, NUCLEUS, 0.95 * windowed(view, 1.4e-13, 6e-13, atomWidth * 1.6, atomWidth * 3));

    // The circle that no measurement has looked inside.
    const ring = 1 - between(view, 2.4e-18, 6e-18), radius = QUARK_LIMIT * unit;
    limit.mesh.visible = ring > 0.004;
    if (limit.mesh.visible) for (let i = 0; i < 96; i++) {
      const [a, b] = [(i / 96) * 2 * PI, ((i + 0.55) / 96) * 2 * PI];
      limit.put(i, cos(a) * radius, sin(a) * radius, 0, cos(b) * radius, sin(b) * radius, 0, 0.035, rgb(GOLD), ring * 0.9);
    }
    limit.mesh.quaternion.copy(root.quaternion).invert(); // always faces the viewer

    for (const x of words) {
      const show = x.when(view);
      x.sprite.visible = show > 0.02;
      if (!x.sprite.visible) continue;
      x.sprite.material.opacity = show;
      x.sprite.position.copy(x.where());
    }
    kit.flush(dt);
  }

  return {
    radius: R, tilt: [0, 0], frame,
    // Wheel, buttons, two fingers and both hands all end up here. f below 1 means closer.
    zoom(f) { if (f < 1 && clock < 0.7) return; fly(0); // the same turn of the wheel that opened this must not race through it
      aim = clamp(aim + Math.log(f) * 1.5, DEEP, WIDE); },
    reset() { fly(0); aim = log10(stops[0].width); },
    get width() { return view; },
    dispose() {
      inside.dispose(); haze.material.dispose();
      tree.coils.forEach((x) => x.dispose()); levels.forEach((l) => l.material.dispose());
      free.forEach((x) => { x.geometry.dispose(); x.material.dispose(); x.dispose?.(); });
      kit.dispose();
    },
  };
}
