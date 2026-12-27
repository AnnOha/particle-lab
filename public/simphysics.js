// The maths behind the simulations. No graphics in here, so every formula can be tested on its own.
// Everything random takes a `random` function, so a test can repeat it exactly.
import { radial, wavelength, photonEnergy } from './orbitals.js';

export const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const bell = (random) => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// ---------- 1. Hydrogen light ----------
export const TOP_LEVEL = 6, TOP_L = 3; // shapes above f are not drawn, so they are left out of the choices

// Overlap of two waves with the distance r in between, in Bohr radii. It decides how likely a jump is.
function overlap(n, l, n2, l2) {
  const max = 2.6 * n * n + 16 * n, steps = 4000, h = max / steps;
  let a = 0, b = 0, both = 0;
  for (let i = 1; i <= steps; i++) {
    const r = (i - 0.5) * h, u = radial(n, l, 1, r) * r, v = radial(n2, l2, 1, r) * r;
    a += u * u; b += v * v; both += u * v * r;
  }
  return both / Math.sqrt(a * b);
}
// Einstein's jump rate: how many times per second an electron in (n, l) would fall to (n2, l2).
export function jumpRate(n, l, n2, l2) {
  if (Math.abs(l - l2) !== 1 || n2 >= n || l2 >= n2) return 0;
  const w = (1 / n2 ** 2 - 1 / n ** 2) / 2, fine = 1 / 137.036;
  return (4 / 3) * (w * fine) ** 3 * (Math.max(l, l2) / (2 * l + 1)) * overlap(n, l, n2, l2) ** 2 * 4.13414e16;
}
const jumps = new Map();
export function jumpChances(n, l) {
  const key = n * 10 + l;
  if (!jumps.has(key)) {
    const list = [];
    for (let n2 = 1; n2 < n; n2++) for (const l2 of [l - 1, l + 1]) if (l2 >= 0 && l2 < n2) list.push({ n: n2, l: l2, rate: jumpRate(n, l, n2, l2) });
    const total = list.reduce((s, x) => s + x.rate, 0);
    jumps.set(key, list.map((x) => ({ n: x.n, l: x.l, chance: x.rate / total })));
  }
  return jumps.get(key);
}
// Where the electron falls next, with the real odds. null in 1s and 2s: from there no single photon can leave.
export function fall(n, l, random) {
  const list = jumpChances(n, l);
  let u = random();
  for (const x of list) if ((u -= x.chance) < 0) return x;
  return list.at(-1) ?? null;
}
// Bumps between atoms in the gas change the shape inside a level. All shapes are equally likely, and shape l exists 2l + 1 times.
export function bump(n, random) {
  const top = Math.min(n - 1, TOP_L);
  let u = random() * (top + 1) ** 2, l = 0;
  while ((u -= 2 * l + 1) >= 0) l++;
  return Math.min(l, top);
}
// All photons given off on the way down from (n, l) to 1s: [{ from, to, nm }].
export function cascade(n, l, random) {
  const out = [];
  while (n > 1) {
    if (n === 2 && l === 0) l = 1; // a bump frees it from 2s
    const next = fall(n, l, random);
    out.push({ from: n, to: next.n, nm: wavelength(n, next.n) });
    ({ n, l } = next);
  }
  return out;
}

// Wavelength in nanometres to a screen colour, 0 to 1 (Bruton's approximation). Invisible light gets a pale stand-in colour.
export function lightColor(nm) {
  if (nm < 380) return { rgb: [0.8, 0.74, 1], visible: false, name: 'Ultraviolet' };
  if (nm > 750) return { rgb: [1, 0.8, 0.76], visible: false, name: 'Infrared' };
  const up = (a, b) => (nm - a) / (b - a);
  const base = nm < 440 ? [1 - up(380, 440), 0, 1] : nm < 490 ? [0, up(440, 490), 1] : nm < 510 ? [0, 1, 1 - up(490, 510)]
    : nm < 580 ? [up(510, 580), 1, 0] : nm < 645 ? [1, 1 - up(580, 645), 0] : [1, 0, 0];
  const edge = nm < 420 ? 0.3 + 0.7 * up(380, 420) : nm > 700 ? 0.3 + 0.7 * (1 - up(700, 750)) : 1;
  const name = nm < 450 ? 'Violet' : nm < 480 ? 'Blue' : nm < 500 ? 'Blue-green' : nm < 570 ? 'Green' : nm < 590 ? 'Yellow' : nm < 625 ? 'Orange' : 'Red';
  return { rgb: base.map((c) => (c * edge) ** 0.8), visible: true, name };
}
export { wavelength, photonEnergy };

// ---------- 2. Gold foil ----------
// Lengths in femtometres, energies in MeV, speeds as a part of the speed of light.
export const COULOMB = 1.43996, ALPHA_MASS = 3727.379, GOLD_Z = 79, GOLD_ATOM = 144000, GOLD_NUCLEUS = 1.2 * 197 ** (1 / 3);
const PUSH = 2 * GOLD_Z * COULOMB;

export const closestApproach = (energy) => PUSH / energy; // head-on
export const deflection = (energy, b) => 2 * Math.atan2(PUSH, 2 * energy * b); // radians
export const aimFor = (energy, angle) => PUSH / (2 * energy * Math.tan(angle / 2)); // the other way round
// Part of a round beam of radius beam that turns by more than angle.
export const partBeyond = (energy, angle, beam) => (angle <= 0 ? 1 : Math.min(1, (aimFor(energy, angle) / beam) ** 2));

// Flies one alpha particle past the nucleus, step by step (velocity Verlet). The nucleus stays put.
// spread: radius of the ball the positive charge fills. 0 means a tiny nucleus.
// Returns the track inside `view` as [x, y, time, ...], with points at least `gap` apart.
export function alphaPath({ energy, b, spread = 0, step = 0.01, view = 155, gap = 5 }) {
  const m = ALPHA_MASS, start = spread ? 3 * spread : 20000;
  const potential = (r) => (r < spread ? (PUSH * (3 * spread ** 2 - r * r)) / (2 * spread ** 3) : PUSH / r);
  const pull = (r) => PUSH / (m * Math.max(r, spread) ** 3); // acceleration divided by r
  const v0 = Math.sqrt((2 * energy) / m);
  let x = -Math.sqrt(start ** 2 - b * b), y = b, r = start, vx = Math.sqrt((2 * (energy - potential(r))) / m), vy = 0;
  let k = pull(r), t = 0, closest = r, error = 0, enter = 0;
  const points = [];
  while (x * vx + y * vy < 0 || r < start) {
    const dt = (step * Math.max(r, 5)) / v0;
    vx += (k * x * dt) / 2; vy += (k * y * dt) / 2;
    x += vx * dt; y += vy * dt; t += dt;
    r = Math.hypot(x, y); k = pull(r);
    vx += (k * x * dt) / 2; vy += (k * y * dt) / 2;
    closest = Math.min(closest, r);
    error = Math.max(error, Math.abs((m * (vx * vx + vy * vy)) / 2 + potential(r) - energy) / energy);
    if (r > view) continue;
    if (!points.length) enter = t;
    if (!points.length || Math.hypot(x - points.at(-3), y - points.at(-2)) >= gap) points.push(x, y, t - enter);
  }
  return { points, angle: Math.abs(Math.atan2(vy, vx)), closest, error };
}

// ---------- 3. Double slit ----------
// setup: { d: distance between the slits, a: width of one slit, wave: wavelength, L: distance to the screen, watched }. All in metres.
export const stripeDistance = ({ wave, L, d }) => (wave * L) / d;
export function slitChance(x, { d, a, wave, L, watched }) {
  const s = (Math.PI * x) / (wave * L), one = s ? Math.sin(a * s) / (a * s) : 1;
  return one * one * (watched ? 0.5 : Math.cos(d * s) ** 2); // watched: two single slits simply add up, the cos² part is gone
}
// One random landing place between -half and half.
export function landing(setup, half, random) {
  for (;;) {
    const x = (random() * 2 - 1) * half;
    if (random() < slitChance(x, setup)) return x;
  }
}
// Expected part of all landings in each of `bins` equal strips of the screen.
export function slitCurve(setup, half, bins, fine = 12) {
  const out = Array.from({ length: bins }, (_, i) => {
    let sum = 0;
    for (let k = 0; k < fine; k++) sum += slitChance((((i + (k + 0.5) / fine) / bins) * 2 - 1) * half, setup);
    return sum;
  });
  const total = out.reduce((s, x) => s + x, 0);
  return out.map((x) => x / total);
}

// ---------- 4. Half-life ----------
export const YEAR = 31557600; // seconds
export const ISOTOPES = [
  { id: 'carbon', name: 'Carbon-14', after: 'nitrogen-14', life: 5700 * YEAR, ray: 'beta', use: 'It tells us the age of old bones and wood.' },
  { id: 'iodine', name: 'Iodine-131', after: 'xenon-131', life: 8.02 * 86400, ray: 'beta', use: 'Doctors use it to treat the thyroid.' },
  { id: 'tritium', name: 'Tritium', after: 'helium-3', life: 12.32 * YEAR, ray: 'beta', use: 'This heavy hydrogen makes some watch hands glow.' },
  { id: 'neutron', name: 'Neutron', after: 'a proton', life: 10.2 * 60, ray: 'beta', use: 'Inside most nuclei a neutron is safe. Alone, it does not last.' },
  { id: 'uranium', name: 'Uranium-238', after: 'thorium-234', life: 4.468e9 * YEAR, ray: 'alpha', use: 'It helps to keep the inside of the Earth hot.' },
];
export const decayChance = (dt, life) => -Math.expm1((-Math.LN2 * dt) / life); // exact for any step size
export const partLeft = (t, life) => 2 ** (-t / life);

export function niceTime(seconds) {
  const say = (v, unit) => {
    const text = v >= 1000 ? (+v.toPrecision(3)).toLocaleString('en-US') : v >= 100 ? v.toFixed(0) : v.toFixed(v >= 10 ? 1 : 2).replace(/\.?0+$/, '');
    return `${text} ${unit}${text === '1' ? '' : 's'}`;
  };
  if (!seconds) return '0';
  if (seconds < 90) return say(seconds, 'second');
  if (seconds < 5400) return say(seconds / 60, 'minute');
  if (seconds < 172800) return say(seconds / 3600, 'hour');
  if (seconds < YEAR) return say(seconds / 86400, 'day');
  const years = seconds / YEAR;
  return years >= 1e9 ? say(years / 1e9, 'billion year') : years >= 1e6 ? say(years / 1e6, 'million year') : say(years, 'year');
}

// ---------- 5. Particle collider ----------
// Energies, momenta and masses in GeV, lengths in metres, magnetic field in tesla along z (the beam).
export const Z_MASS = 91.19, Z_WIDTH = 2.5, HIGGS_MASS = 125.2, SMEAR = 0.015;
export const MASS = { muon: 0.10566, electron: 0.000511, photon: 0, pion: 0.13957 };
// The simplified detector: radius and half length of the outside of each layer.
export const LAYERS = { tracker: [2, 3.6], ecal: [2.7, 4.3], hcal: [4.2, 5.8], muon: [6, 7.2] };
export const STOPS = { electron: [2.35, 3.95], photon: [2.35, 3.95], pion: [3.4, 5], muon: [6.4, 7.6] }; // how far each kind gets

export const vector = (x, y, z, m) => ({ E: Math.sqrt(x * x + y * y + z * z + m * m), x, y, z });
export const add = (list) => list.reduce((s, p) => ({ E: s.E + p.E, x: s.x + p.x, y: s.y + p.y, z: s.z + p.z }), { E: 0, x: 0, y: 0, z: 0 });
export const invariantMass = (list) => { const s = add(list); return Math.sqrt(Math.max(0, s.E ** 2 - s.x ** 2 - s.y ** 2 - s.z ** 2)); };
export const sideways = (p) => Math.hypot(p.x, p.y); // pT, the momentum across the beam

// See p from a frame in which its old rest frame moves like `mover`.
export function boost(p, mover) {
  const m = invariantMass([mover]), dot = p.x * mover.x + p.y * mover.y + p.z * mover.z;
  const f = (dot / (mover.E + m) + p.E) / m;
  return { E: (p.E * mover.E + dot) / m, x: p.x + mover.x * f, y: p.y + mover.y * f, z: p.z + mover.z * f };
}
// A heavy particle flies off with some momentum, then splits into two equal ones: any direction is equally likely where it sits still.
export function twoBody(mass, m, random) {
  const pt = -6 * Math.log((1 - random()) * (1 - random())), way = 2 * Math.PI * random(), rapidity = bell(random);
  const mt = Math.hypot(mass, pt);
  const parent = { E: mt * Math.cosh(rapidity), x: pt * Math.cos(way), y: pt * Math.sin(way), z: mt * Math.sinh(rapidity) };
  const p = Math.sqrt(mass * mass / 4 - m * m), c = 2 * random() - 1, s = Math.sqrt(1 - c * c), a = 2 * Math.PI * random();
  const [x, y, z] = [p * s * Math.cos(a), p * s * Math.sin(a), p * c];
  return { parent, pair: [boost(vector(x, y, z, m), parent), boost(vector(-x, -y, -z, m), parent)] };
}
// The mass of a short-lived particle is not sharp: it follows this bell-like curve (Breit-Wigner), here between lo and hi.
export function breitWigner(mass, width, lo, hi, random) {
  const [a, b] = [lo, hi].map((m) => Math.atan((2 * (m - mass)) / width));
  return mass + (width / 2) * Math.tan(a + (b - a) * random());
}
export const MASS_RANGE = [60, 120], Z_PART = 0.6; // 6 of 10 muon pairs come from a Z, the others from a smooth background
export function muonPairMass(random) {
  const [lo, hi] = MASS_RANGE;
  if (random() < Z_PART) return breitWigner(Z_MASS, Z_WIDTH, lo - 10, hi + 10, random);
  const fade = 30; // the background drops to 1/e every 30 GeV
  return lo - 10 - fade * Math.log(1 - random() * (1 - Math.exp(-(hi - lo + 20) / fade)));
}
// What the detector reads instead of the true momentum.
export const measured = (p, random) => { const f = Math.max(0.5, 1 + SMEAR * bell(random)); return { E: p.E * f, x: p.x * f, y: p.y * f, z: p.z * f }; };

// Two sprays of pions back to back, and a few slow ones all around. Total momentum and total charge are zero.
function sprays(random) {
  const n = 14, way = 2 * Math.PI * random(), eta = 0.7 * bell(random), power = 14 + 16 * random();
  const axis = [Math.cos(way) / Math.cosh(eta), Math.sin(way) / Math.cosh(eta), Math.tanh(eta)];
  const list = Array.from({ length: n }, (_, i) => {
    const along = i < 10 ? (i < 5 ? 1 : -1) * power * (0.04 + random() ** 2.2) : 0;
    return axis.map((a) => a * along + 0.45 * bell(random));
  });
  const mean = [0, 1, 2].map((k) => list.reduce((s, p) => s + p[k], 0) / n);
  return list.map((p, i) => ({ type: 'pion', q: i % 2 ? 1 : -1, p: vector(p[0] - mean[0], p[1] - mean[1], p[2] - mean[2], MASS.pion) }));
}
// One event: { kind, particles: [{ type, q, p }], mass }. mass is what the detector would work out from the pair.
export function collide(random, kind) {
  const u = random();
  kind ??= u < 0.4 ? 'muon' : u < 0.62 ? 'electron' : u < 0.93 ? 'pion' : 'photon';
  if (kind === 'pion') return { kind, particles: sprays(random) };
  const mass = kind === 'muon' ? muonPairMass(random) : kind === 'electron' ? breitWigner(Z_MASS, Z_WIDTH, 60, 120, random) : HIGGS_MASS;
  const { parent, pair } = twoBody(mass, MASS[kind], random);
  const q = kind === 'photon' ? 0 : 1;
  return { kind, parent, particles: pair.map((p, i) => ({ type: kind, q: i ? q : -q || 0, p })), mass: invariantMass(pair.map((p) => measured(p, random))) };
}

export const helixRadius = (pt, B) => pt / (0.3 * B); // metres
// Place after travelling s metres across the beam. B points along +z, so positive particles turn clockwise.
export function helixPoint(p, q, B, s, out) {
  const pt = sideways(p), a = Math.atan2(p.y, p.x), bend = (-0.3 * q * B) / pt, turn = bend * s;
  const reach = Math.abs(turn) < 1e-6 ? s : (2 * Math.sin(turn / 2)) / bend;
  out.x = reach * Math.cos(a + turn / 2); out.y = reach * Math.sin(a + turn / 2); out.z = (s * p.z) / pt;
  return out;
}
// How far (s) a track runs before it leaves a can with this radius and half length. Slow particles curl: at most two turns are drawn.
export function trackLength(p, q, B, [radius, half]) {
  const pt = sideways(p), end = (half * pt) / Math.max(1e-9, Math.abs(p.z));
  if (!q || !B) return Math.min(radius, end);
  const R = helixRadius(pt, B);
  return Math.min(end, radius < 2 * R ? 2 * R * Math.asin(radius / (2 * R)) : 4 * Math.PI * R);
}
// False for particles that curl up before they reach the wall of the can.
export const crosses = ({ q, p }, B, can, s) => s < 4 * Math.PI * (q && B ? helixRadius(sideways(p), B) : Infinity) * 0.999 && s > 0;
export const stopLength = ({ type, q, p }, B) => trackLength(p, q, B, STOPS[type]);

export class Histogram {
  constructor(lo, hi, bins) { Object.assign(this, { lo, hi, bins: new Float64Array(bins), total: 0 }); }
  add(x) {
    this.total++;
    if (x >= this.lo && x < this.hi) this.bins[Math.floor(((x - this.lo) / (this.hi - this.lo)) * this.bins.length)]++;
  }
  clear() { this.bins.fill(0); this.total = 0; }
  middle(i) { return this.lo + ((i + 0.5) * (this.hi - this.lo)) / this.bins.length; }
  // Middle of the bump near `guess`: the smooth background on both sides is measured and taken away first.
  peak(guess, reach = 5) {
    const at = [], side = [];
    this.bins.forEach((n, i) => { const x = this.middle(i), far = Math.abs(x - guess); if (far < reach) at.push([x, n]); else if (far < reach * 3) side.push([x, n]); });
    const mean = (l, f) => l.reduce((s, v) => s + f(v), 0) / l.length;
    const mx = mean(side, (v) => v[0]), my = mean(side, (v) => v[1]);
    const slope = mean(side, (v) => (v[0] - mx) * (v[1] - my)) / mean(side, (v) => (v[0] - mx) ** 2);
    let sum = 0, weighted = 0;
    for (const [x, n] of at) { const extra = n - my - slope * (x - mx); sum += extra; weighted += extra * x; }
    return sum > 0 ? clamp(weighted / sum, guess - reach, guess + reach) : null;
  }
}
