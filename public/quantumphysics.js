// The maths behind the quantum experiments. No graphics in here, so every formula can be tested on its own.
// Everything random takes a `random` function, so a test can repeat it exactly.
import { seeded, bell, lightColor, photonEnergy, Histogram } from './simphysics.js';
export { seeded, bell, lightColor, photonEnergy, Histogram };

const { PI, sin, cos, sqrt, exp, abs, min, max, floor } = Math;
const RAD = PI / 180;
// Handy units for electrons: lengths in nanometres (nm), energies in electronvolts (eV), times in femtoseconds (fs).
export const HBAR = 0.6582119569, PLANCK = 4.135667696; // eV fs
export const KIN = 0.0380998212; // hbar² / (2 x electron mass), eV nm²
export const BOX = 0.376030163; // h² / (8 x electron mass), eV nm²

// ---------- 1. Schrödinger's cat ----------
// Chance that one atom has decayed after t half-lives.
export const decayedChance = (t) => 1 - 2 ** -max(0, t);
export const openBox = (t, random) => random() < decayedChance(t);

// ---------- 2. Photoelectric effect ----------
// Work functions of clean metals in eV: Michaelson 1977; newer tables differ, for example caesium 1.95.
export const METALS = [
  { id: 'cs', name: 'Caesium', work: 2.14 },
  { id: 'na', name: 'Sodium', work: 2.75 },
  { id: 'zn', name: 'Zinc', work: 4.33 },
  { id: 'pt', name: 'Platinum', work: 5.65 },
];
export const frequency = (nm) => 299792.458 / nm; // THz
export const longestWave = (work) => photonEnergy(1) / work; // nm. Longer waves free nothing.
export const fastest = (nm, work) => max(0, photonEnergy(nm) - work); // eV, for the electrons that lose nothing on the way out
export const freed = (nm, work) => photonEnergy(nm) > work;
// Most electrons start deeper in the metal and come out slower. Simplified: every energy up to the top is equally likely.
export const electronEnergy = (nm, work, random) => fastest(nm, work) * random();
export const electronSpeed = (energy) => 593.1 * sqrt(energy); // km/s, good for slow electrons

// ---------- 3. Tunnelling ----------
// Chance that an electron with one exact energy passes a square wall.
export function passChance(energy, wall, thick) {
  if (energy <= 0) return 0;
  const gap = wall - energy, k = sqrt(abs(gap) / KIN) * thick;
  if (k < 1e-5) return 1 / (1 + (wall * thick * thick) / (4 * KIN));
  const s = gap > 0 ? Math.sinh(k) : sin(k);
  return 1 / (1 + (wall * wall * s * s) / (4 * energy * abs(gap)));
}
// A wave packet is a mix of energies. This is the exact chance for the whole mix.
export function packetChance(energy, width, wall, thick, steps = 400) {
  const k0 = sqrt(energy / KIN), spread = 1 / (2 * width);
  let sum = 0, all = 0;
  for (let i = 0; i <= steps; i++) {
    const z = -5 + (10 * i) / steps, k = k0 + z * spread, weight = exp((-z * z) / 2);
    all += weight;
    if (k > 0) sum += weight * passChance(KIN * k * k, wall, thick);
  }
  return sum / all;
}
// The time-dependent Schrödinger equation in one dimension, solved with the Crank-Nicolson method.
// It is stable for any step and keeps the total probability at 1.
export class Packet {
  constructor({ half = 22, dx = 0.04, dt = 0.02 } = {}) {
    this.n = 2 * Math.round(half / dx) + 1; this.dx = dx; this.dt = dt; this.half = half;
    for (const name of ['re', 'im', 'pr', 'pi', 'dr', 'di', 'cr', 'ci', 'wall', 'chance']) this[name] = new Float64Array(this.n);
    this.time = 0;
  }
  x(i) { return -this.half + i * this.dx; }
  setWall(height, thick) {
    const { n, dx } = this, a = this.dt / (2 * HBAR), r = (a * KIN) / (dx * dx);
    this.r = r;
    for (let j = 0, cr = 0, ci = 0; j < n; j++) {
      const x = this.x(j), cover = max(0, min(x + dx / 2, thick / 2) - max(x - dx / 2, -thick / 2)) / dx;
      this.wall[j] = height * cover;
      // One forward sweep of the tridiagonal system, worked out once per wall.
      const br = 1 - r * ci, bi = 2 * r + a * this.wall[j] + r * cr, d = br * br + bi * bi; // b - (-ir) * c'
      this.pr[j] = br / d; this.pi[j] = -bi / d;
      cr = this.cr[j] = r * this.pi[j]; ci = this.ci[j] = -r * this.pr[j];
    }
  }
  launch(energy, width, start) {
    const k = sqrt(energy / KIN);
    let sum = 0;
    for (let i = 0; i < this.n; i++) {
      const x = this.x(i) - start, a = exp(-((x / (2 * width)) ** 2));
      this.re[i] = a * cos(k * x); this.im[i] = a * sin(k * x);
      sum += a * a;
    }
    const f = 1 / sqrt(sum * this.dx);
    for (let i = 0; i < this.n; i++) { this.re[i] *= f; this.im[i] *= f; }
    this.time = 0;
    this.measure();
  }
  step(count = 1) {
    const { n, r, re, im, pr, pi, dr, di, cr, ci } = this;
    for (let t = 0; t < count; t++) {
      let ar = 0, ai = 0;
      for (let j = 0; j < n; j++) { // (psi + i r previous) x 1/b
        const xr = re[j] - r * ai, xi = im[j] + r * ar;
        ar = dr[j] = xr * pr[j] - xi * pi[j];
        ai = di[j] = xr * pi[j] + xi * pr[j];
      }
      let br = 0, bi = 0;
      for (let j = n - 1; j >= 0; j--) {
        const xr = dr[j] - (cr[j] * br - ci[j] * bi), xi = di[j] - (cr[j] * bi + ci[j] * br);
        br = xr; bi = xi;
        re[j] = 2 * xr - re[j]; im[j] = 2 * xi - im[j];
      }
    }
    this.time += count * this.dt;
    this.measure();
  }
  measure() { for (let i = 0; i < this.n; i++) this.chance[i] = this.re[i] ** 2 + this.im[i] ** 2; }
  norm() { let s = 0; for (let i = 0; i < this.n; i++) s += this.chance[i]; return s * this.dx; }
  // Chance to find the electron to the right of x.
  beyond(x) { let s = 0; for (let i = this.n - 1; i >= 0 && this.x(i) > x; i--) s += this.chance[i]; return s * this.dx; }
}
// Places that split a chance curve into given parts: sorted parts q (0 to 1) become positions in out. The curve may have any total.
export function spread(chance, x0, dx, q, out) {
  let total = 0;
  for (let i = 0; i < chance.length; i++) total += chance[i];
  for (let i = 0, sum = 0, k = 0; k < q.length; k++) {
    const want = q[k] * total;
    while (i < chance.length - 1 && sum + chance[i] < want) sum += chance[i++];
    out[k] = x0 + dx * (i - 0.5 + (chance[i] ? min(1, (want - sum) / chance[i]) : 0.5));
  }
  return out;
}

// ---------- 4. Stern and Gerlach ----------
// Chance that an atom sorted "up" by the first magnet goes "up" again in a magnet turned by `angle` degrees.
export const upAgain = (angle) => cos((angle * RAD) / 2) ** 2;
export const upAgainClassical = (angle) => 1 - abs(angle) / 180; // if atoms were ordinary little magnets
// One atom. first and second are the sideways pushes, -1 to 1. Atoms pushed down by the first magnet are stopped before the second.
export function sternAtom({ classical, second, angle }, random) {
  if (!classical) {
    const first = random() < 0.5 ? 1 : -1;
    return { first, second: !second || first < 0 ? null : random() < upAgain(angle) ? 1 : -1 };
  }
  const first = 2 * random() - 1; // a needle that points anywhere: every height is equally likely
  if (!second || first < 0) return { first, second: null };
  const around = 2 * PI * random(); // it spins around the field, so its sideways direction is lost
  return { first, second: first * cos(angle * RAD) + sqrt(1 - first * first) * cos(around) * sin(angle * RAD) };
}

// ---------- 5. Uncertainty ----------
// Widths here mean: the range around the middle that holds 80% of the particles. The usual standard deviation does not work
// for a slit with sharp edges, because the momentum pattern falls so slowly that its standard deviation is infinite.
// (90% would be a poor choice: the central stripe holds 90.3%, so the measured edge would jump in and out of the dark gap.)
// u is the sideways momentum times the slit width, in units of Planck's constant h.
export const HOLD = 0.8, BELL_HOLD = 1.281551566; // 80% of a bell curve lies within 1.282 standard deviations
const sinc2 = (t) => (abs(t) < 1e-6 ? 1 : (sin(t) / t) ** 2);
// Soft slit: a bell-shaped opening whose 80% width is the same as that of a sharp slit.
const SOFT_X = HOLD / (2 * BELL_HOLD);
export const SOFT_U = 1 / (4 * PI * SOFT_X); // standard deviations; their product is h / 4 pi = hbar / 2
export const slitPattern = (u, soft) => (soft ? exp(-((u / SOFT_U) ** 2) / 2) : sinc2(PI * u)); // brightness, 1 in the middle
export const slitDensity = (u, soft) => (soft ? slitPattern(u, true) / (SOFT_U * sqrt(2 * PI)) : sinc2(PI * u)); // area 1
export function slitKick(soft, random) { // sideways momentum of one particle, in h / slit width
  if (soft) return SOFT_U * bell(random);
  for (;;) { // exact also far out in the tails
    const inside = random() < 0.5, t = inside ? random() : 1 / max(1e-12, random());
    if (random() < (inside ? sinc2(t) : sin(t) ** 2)) return ((random() < 0.5 ? -1 : 1) * t) / PI;
  }
}
// Range -u to u that holds `part` of the pattern. Returns the full width 2u.
export function kickWidth(soft, part = HOLD) {
  if (soft) return 2 * BELL_HOLD * SOFT_U;
  const h = 1e-4;
  for (let u = 0, sum = 0; ; u += h) { sum += 2 * h * sinc2(PI * (u + h / 2)); if (sum >= part) return 2 * (u + h); }
}
// Position width times momentum width, in units of h.
export const slitProduct = (soft) => HOLD * kickWidth(soft);
// Best possible concentration: the largest part of a wave that a position range and a momentum range can hold together,
// for ranges whose product is `area` (in h). This is the top eigenvalue in the work of Slepian, Landau and Pollak.
export function bestHold(area, n = 48) {
  const at = Array.from({ length: n }, (_, i) => (i + 0.5) / n - 0.5);
  const K = at.map((x) => at.map((y) => (x === y ? area : sin(PI * area * (x - y)) / (PI * (x - y))) / n));
  let v = at.map(() => 1), top = 0;
  for (let k = 0; k < 40; k++) {
    const w = K.map((line) => line.reduce((s, a, j) => s + a * v[j], 0));
    top = sqrt(w.reduce((s, a) => s + a * a, 0) / v.reduce((s, a) => s + a * a, 0));
    v = w.map((a) => a / top);
  }
  return top;
}
// No wave can have 80% widths with a smaller product than this (Landau and Pollak 1961, Uffink 1990).
export function lowestProduct(part = HOLD) {
  const need = (2 * part - 1) ** 2;
  let lo = 0.01, hi = 4;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (bestHold(mid) < need) lo = mid; else hi = mid; }
  return hi;
}

// ---------- 6. Entanglement ----------
// Two photons with matching polarisation meet two filters, turned by a and b degrees. Answers are 1 (through) or -1.
export const matchQuantum = (a, b) => cos((a - b) * RAD) ** 2;
export function matchAgreed(a, b) { const d = abs((((a - b) % 180) + 180) % 180); return 1 - min(d, 180 - d) / 90; }
export function quantumPair(a, b, random) {
  const left = random() < 0.5 ? 1 : -1;
  return [left, random() < matchQuantum(a, b) ? left : -left];
}
// Both photons carry the same secret angle from the source. Each answer depends only on the secret and its own filter.
export const agreedAnswer = (filter, secret) => (cos(2 * (secret - filter) * RAD) >= 0 ? 1 : -1);
export function agreedPair(a, b, random) { const secret = 180 * random(); return [agreedAnswer(a, secret), agreedAnswer(b, secret)]; }
// The Bell test of Clauser, Horne, Shimony and Holt (CHSH). Settings chosen at random for every pair.
export const TEST_LEFT = [0, 45], TEST_RIGHT = [22.5, 67.5], AGREED_LIMIT = 2, QUANTUM_LIMIT = 2 * Math.SQRT2;
const SIGN = [1, -1, 1, 1];
export class BellTest {
  constructor() { this.clear(); }
  clear() { this.sum = [0, 0, 0, 0]; this.count = [0, 0, 0, 0]; this.pairs = 0; }
  run(pairs, agreed, random) {
    const pick = agreed ? agreedPair : quantumPair;
    for (let i = 0; i < pairs; i++) {
      const l = floor(2 * random()), r = floor(2 * random()), [a, b] = pick(TEST_LEFT[l], TEST_RIGHT[r], random);
      this.sum[l * 2 + r] += a * b; this.count[l * 2 + r]++; this.pairs++;
    }
    return this;
  }
  get score() { return SIGN.reduce((s, sign, i) => s + (sign * this.sum[i]) / max(1, this.count[i]), 0); }
  get error() { return sqrt(SIGN.reduce((s, _, i) => s + (1 - (this.sum[i] / max(1, this.count[i])) ** 2) / max(1, this.count[i]), 0)); } // one standard deviation
}

// ---------- 7. Particle in a box ----------
export const boxEnergy = (n, width) => (BOX * n * n) / (width * width); // eV, width in nm
export const boxWave = (n, x) => (x <= 0 || x >= 1 ? 0 : Math.SQRT2 * sin(n * PI * x)); // x from 0 to 1
// Chance curve of an equal mix of two levels. turn is how far one wave has run ahead of the other, in radians.
export const mixChance = (n, m, x, turn) => { const a = boxWave(n, x), b = boxWave(m, x); return (a * a + b * b) / 2 + a * b * cos(turn); };
export const swingTime = (n, m, width) => PLANCK / abs(boxEnergy(n, width) - boxEnergy(m, width)); // fs
export const boxLight = (n, m, width) => photonEnergy(1) / abs(boxEnergy(n, width) - boxEnergy(m, width)); // nm, colour of the jump
// Cadmium selenide dots: measured size in nm for the longest wavelength they absorb (Yu, Qu, Guo and Peng 2003). They glow very close to it.
const dotSize = (w) => 1.6122e-9 * w ** 4 - 2.6575e-6 * w ** 3 + 1.6242e-3 * w ** 2 - 0.4277 * w + 41.57;
export function dotLight(size) {
  let lo = 440, hi = 660;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (dotSize(mid) < size) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

// ---------- 8. Two paths ----------
// mode: 'open', 'marked' or 'erased'. longer: how much longer one path is, in wavelengths.
export const firstChance = (longer) => cos(PI * longer) ** 2; // detector 1, nothing marked
// One photon: which detector (1 or 2), and for an erased mark what the eraser showed (1 or -1).
export function twoPaths(mode, longer, random) {
  if (mode === 'marked') return { detector: random() < 0.5 ? 1 : 2, mark: 0, path: random() < 0.5 ? 1 : 2 };
  const mark = mode === 'erased' ? (random() < 0.5 ? 1 : -1) : 1;
  const p = firstChance(longer), one = mark > 0 ? p : 1 - p;
  return { detector: random() < one ? 1 : 2, mark: mode === 'erased' ? mark : 0, path: 0 };
}
