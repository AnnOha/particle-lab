// Where electrons are, from quantum mechanics. No graphics in here, so it can be tested on its own.
// Lengths are in Bohr radii (1 = 52.9 picometres).
//
// Shapes are the exact hydrogen solutions of the Schrödinger equation. For atoms with several electrons
// nobody can solve it exactly, so the size of each cloud comes from Slater's rules, a standard estimate.

const ORDER = [[1, 0], [2, 0], [2, 1], [3, 0], [3, 1], [4, 0], [3, 2], [4, 1]]; // filling order up to krypton
export const LETTER = 'spdf';
export const subshellName = ({ n, l }) => `${n}${LETTER[l]}`;

// Electron configuration: [{ n, l, count }] sorted from the inside out.
export function configuration(electrons) {
  const out = [];
  let left = electrons;
  for (const [n, l] of ORDER) {
    if (left <= 0) break;
    const count = Math.min(left, 2 * (2 * l + 1));
    out.push({ n, l, count });
    left -= count;
  }
  // Chromium and copper borrow one electron from 4s to half-fill or fill 3d.
  if (electrons === 24 || electrons === 29) { out.find((s) => s.n === 4).count--; out.find((s) => s.l === 2).count++; }
  return out.sort((a, b) => a.n - b.n || a.l - b.l);
}

const N_STAR = [0, 1, 2, 3, 3.7];
// Slater's rules: how much of the nucleus an electron still feels behind the others.
export function slaterCharge(Z, config, { n, l }) {
  let shield = 0;
  for (const s of config) {
    const same = s.n === n && (l === 2) === (s.l === 2);
    const count = s.count - (s.n === n && s.l === l ? 1 : 0);
    if (same) shield += count * (n === 1 ? 0.3 : 0.35);
    else if (l === 2) shield += s.n < n || (s.n === n && s.l < 2) ? count : 0;
    else if (s.n === n - 1) shield += count * 0.85;
    else if (s.n < n - 1) shield += count;
  }
  return Z - shield;
}
// The charge to put into the hydrogen formula so the cloud gets the average radius Slater predicts.
export function cloudCharge(Z, config, shell) {
  const { n, l } = shell;
  const electrons = config.reduce((s, x) => s + x.count, 0);
  if (electrons === 1) return Z; // one electron: exact
  const star = N_STAR[n];
  const mean = ((2 * star + 1) * star) / (2 * slaterCharge(Z, config, shell));
  return (3 * n * n - l * (l + 1)) / (2 * mean);
}

function laguerre(k, a, x) {
  let [p, q] = [1, 1 + a - x];
  if (k === 0) return p;
  for (let i = 1; i < k; i++) [p, q] = [q, ((2 * i + 1 + a - x) * q - (i + a) * p) / (i + 1)];
  return q;
}
// Radial part of the wave, not normalised.
export function radial(n, l, Z, r) {
  const rho = (2 * Z * r) / n;
  return rho ** l * Math.exp(-rho / 2) * laguerre(n - l - 1, 2 * l + 1, rho);
}

const tables = new Map();
// Chance of finding the electron closer than r, tabulated once per orbital for charge 1 (others just scale).
function table(n, l) {
  const key = n * 10 + l;
  if (!tables.has(key)) {
    const steps = 3000, max = 2.6 * n * n + 16 * n;
    const cdf = new Float64Array(steps + 1);
    for (let i = 1; i <= steps; i++) { const r = ((i - 0.5) / steps) * max; cdf[i] = cdf[i - 1] + (radial(n, l, 1, r) * r) ** 2; }
    for (let i = 1; i <= steps; i++) cdf[i] /= cdf[steps];
    tables.set(key, { cdf, max, steps });
  }
  return tables.get(key);
}
// Radius that holds the fraction u of the cloud. Feeding it random u gives correctly distributed radii.
export function radiusAt(n, l, Z, u) {
  const { cdf, max, steps } = table(n, l);
  let [lo, hi] = [0, steps];
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cdf[mid] < u) lo = mid; else hi = mid; }
  return ((lo + (u - cdf[lo]) / (cdf[hi] - cdf[lo] || 1)) / steps) * max / Z;
}

// Angular parts for directions on a unit sphere, with the largest value each can reach.
export const ANGLES = [
  [[() => 1, 1]],
  [[(x, y, z) => z, 1], [(x) => x, 1], [(x, y) => y, 1]],
  [[(x, y, z) => (3 * z * z - 1) / 2, 1], [(x, y) => x * x - y * y, 1], [(x, y) => 2 * x * y, 1], [(x, y, z) => 2 * x * z, 1], [(x, y, z) => 2 * y * z, 1]],
  [[(x, y, z) => (z * (5 * z * z - 3)) / 2, 1], [(x, y, z) => 5.196 * x * y * z, 1], [(x, y, z) => 2.598 * z * (x * x - y * y), 1], [(x, y) => x * (x * x - 3 * y * y), 1], [(x, y) => y * (3 * x * x - y * y), 1]],
];

// One random place for an electron in orbital (n, l, m). sign tells which half of the wave it is in.
export function sample(n, l, m, Z, random = Math.random) {
  const [f, top] = ANGLES[l][m];
  let x, y, z, a;
  do {
    z = random() * 2 - 1;
    const phi = random() * Math.PI * 2, q = Math.sqrt(1 - z * z);
    x = Math.cos(phi) * q; y = Math.sin(phi) * q;
    a = f(x, y, z);
  } while ((a / top) ** 2 < random());
  const r = radiusAt(n, l, Z, random());
  return { x: x * r, y: z * r, z: y * r, r, sign: Math.sign(a * radial(n, l, Z, r)) || 1 }; // z is drawn upwards
}

// Hund's rule: electrons spread over the orbitals of a subshell before they pair up.
export const occupied = ({ l, count }) => ANGLES[l].slice(0, 2 * l + 1).map((_, m) => Math.floor(count / (2 * l + 1)) + (m < count % (2 * l + 1) ? 1 : 0));

// Hydrogen: photon given off when the electron falls from level a to level b. Nanometres and electronvolts.
const RYDBERG = 1.0967758e7; // per metre, for hydrogen
export const wavelength = (a, b) => 1e9 / (RYDBERG * (1 / b ** 2 - 1 / a ** 2));
export const photonEnergy = (nm) => 1239.84198 / nm;
