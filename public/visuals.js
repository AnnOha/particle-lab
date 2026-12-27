// Two layers make up every particle. Points show where something is likely to be: electron clouds, glow, energy.
// Lit spheres stand for quarks, protons and neutrons. When particles change, the points travel from the
// old shapes into the new one, and the spheres form where they arrive.
import * as THREE from 'three';
import { info, QUARKS_IN, MOLECULES, KINDS } from './physics.js';
import { configuration, cloudCharge, occupied, radiusAt, sample, subshellName } from './orbitals.js';
import { element } from './elements.js';
import { spheres, hadron } from './field.js';

// Colour means charge: warm is positive, cool is negative, pale is neutral.
const POSITIVE = '#ff7a63', NEGATIVE = '#38d3f5', NEUTRAL = '#bcc6ff';
export const COLOR = {
  up: '#ffb45e', antidown: '#ffcf8f', down: '#5fb4ff', antiup: '#38d3f5', strange: '#8ff0b5', antistrange: '#d6f58a', charm: '#ff9bd2', anticharm: '#c9a6ff',
  positron: '#ff6f91', electron: NEGATIVE, photon: '#fff4cf',
};
export const colorOf = (item) => {
  if (item.element) return NEUTRAL;
  const c = info(item).charge;
  return COLOR[item.kind] ?? (c > 0 ? POSITIVE : c < 0 ? NEGATIVE : NEUTRAL);
};
// Electron clouds are coloured by their shape: s round, p two lobes, d four lobes, f eight.
export const CLOUD = ['#62c8ff', '#a48bff', '#ffb45e', '#ff8fb3'];
export const OTHER_HALF = [null, '#4fe0d0', '#ff6f91', '#8fd0ff']; // the second half of the electron wave
const partsOf = (item) => (item.element ? { Z: item.element, N: element(item.element).N, e: item.element } : KINDS[item.kind]?.parts);

// Pack protons and neutrons into a ball: pull all to the middle, push overlapping ones apart.
const layouts = new Map();
export function nucleusLayout(count) {
  if (!layouts.has(count)) {
    const at = Array.from({ length: count }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / count, q = Math.sqrt(1 - y * y), a = i * GOLDEN;
      return V(Math.cos(a) * q, y, Math.sin(a) * q).multiplyScalar(Math.cbrt(count) * (0.35 + 0.65 * ((i * 0.618) % 1)));
    });
    const gap = V();
    for (let step = 0; step < 220; step++) {
      for (const p of at) p.multiplyScalar(0.985);
      for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) {
        gap.subVectors(at[i], at[j]);
        const d = gap.length() || 1e-3;
        if (d < 1.9) { gap.multiplyScalar((1.9 - d) / d / 2); at[i].add(gap); at[j].sub(gap); }
      }
    }
    const middle = at.reduce((m, p) => m.add(p), V()).divideScalar(count);
    at.forEach((p) => p.sub(middle));
    layouts.set(count, { at, reach: Math.max(...at.map((p) => p.length())) + 1 });
  }
  return layouts.get(count);
}
// Even mix of protons and neutrons, spread through the whole ball.
export const isProton = (i, Z, A) => Math.floor(((i + 1) * Z) / A) > Math.floor((i * Z) / A);
const nucleonSize = (A) => (A <= 4 ? 0.46 : 0.4);

const RADIUS = {
  up: 0.5, down: 0.5, antiup: 0.5, antidown: 0.5, electron: 0.46, positron: 0.46, photon: 0.5, muon: 0.5, antimuon: 0.5,
  neutrino: 0.3, antineutrino: 0.3, muonNeutrino: 0.3, muonAntineutrino: 0.3,
  quarkPair: 0.85, piPlus: 0.85, piMinus: 0.85, piZero: 0.85, antihydrogen: 1.5,
  h2: 1.6, oh: 1.75, water: 1.8, o2: 1.95, n2: 1.9, co: 1.95, co2: 2.6,
};
export const VIEW_RADIUS = 3; // atoms in the atom viewer
export function radiusOf(item) {
  if (item.element) return VIEW_RADIUS;
  const parts = partsOf(item);
  if (parts?.e) return 1.25 + element(parts.Z).pm / 300;
  if (parts) return nucleusLayout(parts.Z + parts.N).reach * nucleonSize(parts.Z + parts.N);
  if (!RADIUS[item.kind] && MOLECULES[item.kind]) return Math.max(...MOLECULES[item.kind].map(([, x, y, z = 0]) => Math.hypot(x, y, z))) * 1.2 + 1;
  return RADIUS[item.kind] ?? 1.1;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = Math.random;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const AXIS = V(0.28, 1, 0.18).normalize();
const CENTERS = 4; // slot 0 is the middle, the others are quarks

// ---------- shapes ----------
// A point: position inside its slot, colour, slot, spin, size, and a second slot + fraction for strands.
class Shape {
  constructor() { this.points = []; this.solids = []; this.glass = null; this.solidSpin = 0; }
  // A lit sphere, either standing still inside the particle or riding on a slot.
  solid(p, radius, color, slot = 0) { this.solids.push({ p, radius, color, slot }); }
  put(p, color, { slot = 0, spin = 0.25, size = 0.05, to = slot, along = 0 } = {}) { this.points.push({ p, color, slot, spin, size, to, along }); }
  shell(n, r, color, o) {
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n;
      const q = Math.sqrt(1 - y * y);
      this.put(V(Math.cos(i * GOLDEN) * q, y, Math.sin(i * GOLDEN) * q).multiplyScalar(r), color, o);
    }
  }
  core(n, r, color, o) { for (let i = 0; i < n; i++) this.put(V().randomDirection().multiplyScalar(r * rnd() ** 1.4), color, o); }
  // Antimatter is hollow and banded, so it differs in shape as well as colour.
  bands(n, r, color, o) {
    const rows = 5;
    for (let i = 0; i < n; i++) {
      const lat = ((i % rows) - (rows - 1) / 2) * 0.52;
      const a = rnd() * Math.PI * 2;
      this.put(V(Math.cos(a) * Math.cos(lat), Math.sin(lat), Math.sin(a) * Math.cos(lat)).multiplyScalar(r), color, o);
    }
  }
  ball(n, r, color, anti, o = {}) {
    if (anti) return this.bands(n, r, color, { spin: 0.9, ...o });
    this.shell(Math.round(n * 0.5), r, color, { spin: 0.5, ...o });
    this.core(Math.round(n * 0.5), r * 0.8, color, { spin: 1.1, ...o });
  }
  // Electrons are a cloud of likely places, not little planets.
  haze(n, r, color, o) {
    for (let i = 0; i < n; i++) {
      const d = Math.min(1.12, -Math.log(rnd() * rnd() * rnd() + 1e-6) * 0.17) * r;
      this.put(V().randomDirection().multiplyScalar(d), color, { spin: 0.12 + 0.35 * (1 - d / r), size: 0.043, ...o });
    }
  }
  strand(n, a, b, color) {
    for (let i = 0; i < n; i++) this.put(V((rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.05), color, { slot: a, to: b, along: rnd(), spin: 0, size: 0.036 });
  }
  // Quarks have no known size. The small spheres only mark where one is.
  quarks(list, r) {
    list.forEach((q, i) => {
      this.solid(V(), r, COLOR[q], i + 1);
      this.ball(170, r * 1.5, COLOR[q], q.startsWith('anti'), { slot: i + 1, size: 0.034 });
    });
    // The strong force pulls like elastic strings. Three strings meet in the middle, two quarks share one.
    if (list.length === 3) list.forEach((_, i) => this.strand(90, i + 1, 0, '#e6ebff'));
    else this.strand(150, 1, 2, '#e6ebff');
  }
  nucleus(Z, N, r, count, anti) {
    const { at } = nucleusLayout(Z + N);
    this.solidSpin = 0.35;
    at.forEach((place, i) => {
      const color = isProton(i, Z, Z + N) ? (anti ? NEGATIVE : POSITIVE) : NEUTRAL;
      const p = place.clone().multiplyScalar(r);
      this.solid(p, r, color);
      const dots = new Shape();
      dots.shell(count, r * 0.9, color, // ends up inside the sphere it turns into
        { spin: 0.35, size: r > 0.3 ? 0.034 : 0.02 });
      dots.points.forEach((o) => { o.p.add(p); this.points.push(o); });
    });
  }
  // Electron clouds, each point placed by the real probability. reach is the radius on screen that holds 90% of the outer cloud.
  electrons({ Z, e }, reach, count, { only, single, color, size = 0.04, at = V() } = {}) {
    const config = configuration(e);
    const shells = config.filter((x) => !only || subshellName(x) === only);
    const sizeOf = (x) => radiusAt(x.n, x.l, cloudCharge(Z, config, x), 0.9);
    const outer = Math.max(...shells.map(sizeOf));
    const scale = reach / outer;
    // Inner clouds are tiny, so with equal dots they would be one white blot. They get fewer; every shape stays exact.
    const share = (x) => x.count * (sizeOf(x) / outer) ** 1.25;
    const total = shells.reduce((sum, x) => sum + share(x), 0);
    const [plus, minus] = [new THREE.Color(), new THREE.Color()];
    for (const x of shells) {
      const charge = cloudCharge(Z, config, x);
      plus.set(color ?? CLOUD[x.l]);
      if (x.l) minus.set(OTHER_HALF[x.l]); else minus.copy(plus).lerp(new THREE.Color('#1c3fb8'), 0.22);
      const [a, b] = [`#${plus.getHexString()}`, `#${minus.getHexString()}`];
      const dot = size * (sizeOf(x) / outer) ** 0.3;
      const each = single ? [1] : occupied(x);
      const held = each.reduce((sum, v) => sum + v, 0);
      each.forEach((v, m) => {
        for (let i = Math.round(Math.max(count / 40, (count * share(x)) / total) * (v / held)); i > 0; i--) {
          const s = sample(x.n, x.l, m, charge);
          if (s.r * scale > reach * 1.45) continue; // a cloud never really ends, but the picture has to
          this.put(V(s.x, s.y, s.z).multiplyScalar(scale).add(at), s.sign > 0 ? a : b, { spin: at.lengthSq() ? 0 : 0.12, size: dot });
        }
      });
    }
  }
}

const orbit = (n, r, slots) => (t) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + t * 0.8;
    slots[i + 1].set(Math.cos(a) * r, Math.sin(a) * r * 0.86 + Math.sin(t * 2.1 + i * 2) * 0.04, Math.sin(a * 1.3 + i) * r * 0.55);
  }
};

function shapeFor(item, slots, detail) {
  const s = new Shape();
  const { kind } = item;
  const r = radiusOf(item);
  const color = colorOf(item);
  const parts = partsOf(item);
  let move = null;
  if (item.element) {
    s.nucleus(parts.Z, parts.N, 0.17 / nucleusLayout(parts.Z + parts.N).reach, 6);
    s.electrons(parts, r * 0.84, detail, { only: item.shell, single: item.single, size: 0.046 });
  } else if (kind === 'photon') {
    // Light is an electric wave and a magnetic wave at right angles to each other.
    for (let i = 0; i < 420; i++) s.put(V((rnd() + rnd() + rnd() - 1.5) * 1.3, (rnd() - 0.5) * 0.04, (rnd() - 0.5) * 0.04), i % 2 ? color : '#8fb6ff', { slot: i % 2, spin: 0, size: 0.045 });
  } else if (kind === 'quarkPair') { s.quarks(item.quarks, 0.2); move = orbit(2, 0.5, slots); }
  else if (QUARKS_IN[kind]) {
    const list = QUARKS_IN[kind];
    s.quarks(list, 0.17);
    s.glass = { radius: r, color };
    s.shell(list.length === 3 ? 520 : 380, r, color, { spin: 0.14, size: 0.03 });
    s.core(420, r * 0.85, color, { spin: 1.4, size: 0.028 }); // pairs that keep appearing and vanishing
    move = orbit(list.length, r * 0.5, slots);
  } else if (MOLECULES[kind]) {
    const scale = 1.2;
    for (const [atom, x, y, z = 0] of MOLECULES[kind]) {
      const { Z, N, e } = KINDS[atom].parts;
      const at = V(x, y, z).multiplyScalar(scale);
      const dots = new Shape();
      dots.nucleus(Z, N, 0.17 / nucleusLayout(Z + N).reach * (Z === 1 ? 0.75 : 1), 24);
      dots.points.forEach((o) => { o.p.add(at); o.spin = 0; s.points.push(o); });
      dots.solids.forEach((o) => { o.p.add(at); s.solids.push(o); });
      s.electrons({ Z, e }, Z === 1 ? 0.9 : 1.15, Z === 1 ? 1500 : 3600, { at, size: 0.046 });
      // Shared electrons gather between the atoms. That is the bond.
      for (const [other, ox, oy, oz = 0] of MOLECULES[kind]) {
        const b = V(ox, oy, oz).multiplyScalar(scale);
        const far = b.distanceTo(at);
        // Two hydrogens on the same atom are close but not bonded to each other.
        if (far < 0.01 || far > 1.9 || (atom === 'hydrogen' && other === 'hydrogen' && MOLECULES[kind].length > 2)) continue;
        const middle = at.clone().add(b).multiplyScalar(0.5);
        for (let i = 0; i < 170; i++) s.put(V().randomDirection().multiplyScalar(0.34 * rnd() ** 0.6).add(middle), '#dfe6ff', { spin: 0, size: 0.034 });
      }
    }
  } else if (kind === 'antideuteron') s.nucleus(1, 1, nucleonSize(2), 600, true);
  else if (kind === 'antihydrogen') { s.nucleus(1, 0, 0.17, 90, true); s.electrons({ Z: 1, e: 1 }, r * 0.85, 4200, { color: COLOR.positron, size: 0.05 }); }
  else if (parts) {
    const A = parts.Z + parts.N;
    const size = parts.e ? (A === 1 ? 0.15 : 0.25 / nucleusLayout(A).reach) : nucleonSize(A);
    s.nucleus(parts.Z, parts.N, size, parts.e ? 30 : Math.round(900 / Math.sqrt(A)));
    if (parts.e) s.electrons(parts, r * 0.85, 4200 + 320 * parts.e, { size: 0.05 });
  } else if (kind.toLowerCase().includes('neutrino')) s.haze(150, r * 1.3, color, { spin: 0.6, size: 0.03 });
  else if (kind === 'electron' || kind === 'positron' || kind.includes('muon')) {
    // No known size: a bright point, and around it the electric field, stronger near the middle.
    const anti = info(item).charge > 0;
    s.core(kind.includes('muon') ? 420 : 240, r * (kind.includes('muon') ? 0.5 : 0.34), color, { spin: 1 });
    if (anti) s.bands(420, r * 0.95, color, { spin: 0.9 });
    for (let ray = 0; ray < 26; ray++) {
      const y = 1 - (2 * (ray + 0.5)) / 26, q = Math.sqrt(1 - y * y);
      const out = V(Math.cos(ray * GOLDEN) * q, y, Math.sin(ray * GOLDEN) * q);
      for (let i = 0; i < 16; i++) s.put(out.clone().multiplyScalar(r * (0.3 + 1.05 * (i / 16) ** 1.3)), color, { spin: 0.25, size: 0.04 * (1 - (i / 16) * 0.6) });
    }
  } else { // a single quark
    s.solid(V(), r * 0.5, color);
    s.ball(620, r, color, kind.startsWith('anti'));
  }
  return { shape: s, move };
}

// ---------- drawing ----------
const vertexShader = `
attribute vec3 aFrom, aColA, aColB; attribute vec4 aData; attribute vec2 aLink;
uniform vec3 uCenters[${CENTERS}]; uniform vec3 uLag, uPull; uniform vec2 uWave;
uniform float uTime, uMix, uPx, uBoth, uScatter, uRad, uCut;
varying vec3 vColor; varying float vHeat;
vec3 spin(vec3 v, float a){ vec3 k = vec3(${AXIS.x.toFixed(5)}, ${AXIS.y.toFixed(5)}, ${AXIS.z.toFixed(5)}); return v*cos(a) + cross(k,v)*sin(a) + k*dot(k,v)*(1.-cos(a)); }
void main(){
  float seed = aData.x;
  vec3 p = spin(position, uTime*aData.z) * (1. + .035*sin(uTime*1.6 + seed*40.));
  if (uWave.x > 0.) { float w = sin(p.x*8. - uTime*16.)*.3*exp(-p.x*p.x*1.6); if (aData.y > .5) p.z += w; else p.y += w; p.yz = mat2(.87, .5, -.5, .87)*p.yz; p.xy = mat2(cos(uWave.y), sin(uWave.y), -sin(uWave.y), cos(uWave.y))*p.xy; }
  float along = aLink.y > 0. ? fract(aLink.y + uTime*.25) : 0.;
  vec3 goal = mix(uCenters[int(aData.y)], uCenters[int(aLink.x)], along) + p;
  float m = clamp(uMix*1.55 - seed*.55, 0., 1.); m = 1. - pow(1.-m, 3.);
  vec3 q = mix(aFrom, goal, m);
  float a = sin(m*3.14159)*(.35 + seed*.9); q.xy = mat2(cos(a), sin(a), -sin(a), cos(a))*q.xy;
  q -= uLag*seed*seed;
  float reach = length(uPull);
  if (reach > .001) { float f = dot(normalize(q + 1e-4), uPull/reach); f = uBoth > 0. ? f : max(f, 0.); q += uPull*sign(f)*f*f*(.35 + .65*seed); }
  q += normalize(q + 1e-4)*uScatter*(.25 + seed);
  vHeat = sin(m*3.14159);
  vColor = mix(aColA, aColB, m) + vHeat*.18;
  vec4 mv = modelViewMatrix*vec4(q, 1.);
  // Points at the back are dimmer, so a cloud reads as a round thing instead of a flat one.
  vec3 rel = mv.xyz - (modelViewMatrix*vec4(0., 0., 0., 1.)).xyz;
  vColor *= .42 + .78*clamp(.5 + rel.z/(2.*uRad), 0., 1.);
  gl_PointSize = max(1.6, aData.w*uPx/-mv.z*(1. + vHeat*.35));
  gl_Position = projectionMatrix*mv;
  if (uCut > .01 && rel.x > 0. && rel.z > uRad*1.5*(1. - uCut)) gl_Position = vec4(2., 2., 2., 1.); // cut open
}`;
const fragmentShader = `
uniform float uFade, uGain; varying vec3 vColor; varying float vHeat;
void main(){ float d = length(gl_PointCoord - .5)*2.; float a = pow(max(0., 1.-d), 1.3); gl_FragColor = vec4(vColor + a*a*.35, a*.85*uFade*uGain); }`;

const glowTexture = (() => {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const g = c.getContext('2d');
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [[0, 0.6], [0.25, 0.26], [0.55, 0.07], [1, 0]]) fade.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
export function glow(color, size, opacity) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
}

// source: array of { p, c } in the space around this particle's centre. The points start there.
// detail: how many points the electron clouds get in the atom viewer.
export function buildVisual(item, source, instant = false, detail = 24000) {
  const slots = Array.from({ length: CENTERS }, () => V());
  const { shape, move } = shapeFor(item, slots, detail);
  const { points } = shape;
  const n = points.length;
  const make = (size) => new Float32Array(n * size);
  const [to, from, colA, colB, data, link] = [make(3), make(3), make(3), make(3), make(4), make(2)];
  const c = new THREE.Color();
  points.forEach((pt, i) => {
    pt.p.toArray(to, i * 3);
    c.setStyle(pt.color, THREE.LinearSRGBColorSpace).toArray(colB, i * 3);
    const src = source[Math.floor(rnd() * source.length)];
    src.p.toArray(from, i * 3);
    (src.c ?? c).toArray(colA, i * 3);
    data.set([rnd(), pt.slot, pt.spin, pt.size], i * 4);
    link.set([pt.to, pt.to === pt.slot ? 0 : 0.001 + pt.along * 0.998], i * 2);
  });
  const geometry = new THREE.BufferGeometry();
  for (const [name, array, size] of [['position', to, 3], ['aFrom', from, 3], ['aColA', colA, 3], ['aColB', colB, 3], ['aData', data, 4], ['aLink', link, 2]]) geometry.setAttribute(name, new THREE.BufferAttribute(array, size));
  const uniforms = {
    uCenters: { value: slots }, uLag: { value: V() }, uPull: { value: V() }, uWave: { value: new THREE.Vector2(item.kind === 'photon' ? 1 : 0, 0) },
    uTime: { value: 0 }, uMix: { value: instant ? 1 : 0 }, uPx: { value: 1000 }, uBoth: { value: 0 }, uScatter: { value: 0 }, uFade: { value: 1 },
    uRad: { value: radiusOf(item) }, uCut: { value: 0 }, uGain: { value: item.element ? 0.55 : partsOf(item)?.e || MOLECULES[item.kind] ? 0.8 : 1 },
  };
  const cloud = new THREE.Points(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  cloud.frustumCulled = false;
  cloud.renderOrder = 1;
  const halo = glow(colorOf(item), radiusOf(item) * 4, 0);
  const root = new THREE.Group();
  root.add(halo, cloud);
  const solids = shape.solids.length ? spheres(shape.solids, uniforms) : null;
  const glass = shape.glass ? spheres([shape.glass], uniforms, true) : null;
  if (solids) root.add(solids);
  if (glass) root.add(glass);
  // Particles made of quarks show what goes on inside.
  const inside = move ? hadron({ slots, count: shape.solids.length, radius: shape.glass?.radius ?? 0.8, color: colorOf(item) }) : null;
  if (inside) root.add(inside.group);
  root.userData = { u: uniforms, halo, move, arrays: { to, from, colA, colB, data, link }, slots, solids, glass, shape, inside, nucleus: 1 };
  return root;
}

const [spot, turned, grown, place] = [V(), new THREE.Quaternion(), V(), new THREE.Matrix4()];
const NO_TURN = new THREE.Quaternion();
// Call every frame: moves the quarks and grows the spheres once the points have arrived.
export function animateVisual(view, time, moving = true) {
  const { u, move, slots, solids, glass, shape, inside, nucleus } = view.userData;
  u.uTime.value = time;
  if (moving || !view.userData.placed) move?.(time);
  view.userData.placed = true;
  const t = THREE.MathUtils.smoothstep(u.uMix.value, 0.45, 0.9);
  const grow = Math.max(1e-4, t * (1 + u.uScatter.value * -0.4));
  if (solids) {
    turned.setFromAxisAngle(AXIS, time * shape.solidSpin);
    shape.solids.forEach((s, i) => {
      spot.copy(s.p).multiplyScalar(nucleus).applyQuaternion(turned).add(slots[s.slot]);
      solids.setMatrixAt(i, place.compose(spot, turned, grown.setScalar(Math.max(1e-4, s.radius * grow * nucleus))));
    });
    solids.instanceMatrix.needsUpdate = true;
  }
  if (glass) { glass.setMatrixAt(0, place.compose(spot.set(0, 0, 0), NO_TURN, grown.setScalar(shape.glass.radius * grow))); glass.instanceMatrix.needsUpdate = true; }
  if (inside) {
    inside.frame(time, t * u.uFade.value * Math.max(0, 1 - u.uScatter.value), shape.solids[0].radius * grow);
    u.uGain.value = 1 - 0.75 * t; // the travelling points step back once the inside is there
  }
}

// Where the points are right now, so the next shape can start exactly there.
export function snapshot(view, every = 1) {
  const { arrays: k, slots, u } = view.userData;
  const out = [];
  const [p, f, goal] = [V(), V(), V()];
  for (let i = 0; i < k.data.length / 4; i += every) {
    const [seed, slot, spin] = [k.data[i * 4], k.data[i * 4 + 1], k.data[i * 4 + 2]];
    p.fromArray(k.to, i * 3).applyAxisAngle(AXIS, u.uTime.value * spin);
    const along = k.link[i * 2 + 1] > 0 ? (k.link[i * 2 + 1] + u.uTime.value * 0.25) % 1 : 0;
    goal.copy(slots[slot]).lerp(slots[k.link[i * 2]], along).add(p);
    let m = Math.min(1, Math.max(0, u.uMix.value * 1.55 - seed * 0.55));
    m = 1 - (1 - m) ** 3;
    f.fromArray(k.from, i * 3).lerp(goal, m).applyAxisAngle(V(0, 0, 1), Math.sin(m * Math.PI) * (0.35 + seed * 0.9));
    f.addScaledVector(u.uLag.value, -seed * seed).add(view.position);
    out.push({ p: f.clone(), c: new THREE.Color().fromArray(k.colA, i * 3).lerp(new THREE.Color().fromArray(k.colB, i * 3), m) });
  }
  return out;
}

export function dust(count) {
  const at = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) V().randomDirection().multiplyScalar(9 + rnd() * 16).toArray(at, i * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: '#8fa6ff', size: 0.07, map: glowTexture, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
}

export function dispose(object) {
  object.userData.inside?.dispose();
  object.userData.inside?.group.removeFromParent();
  object.traverse((o) => { if (o.isPoints || o.isInstancedMesh) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); o.material?.dispose(); });
}
