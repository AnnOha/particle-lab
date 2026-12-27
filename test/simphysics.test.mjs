import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../public/simphysics.js';

const near = (a, b, part, what) => assert.ok(Math.abs(a - b) <= Math.abs(b) * part, `${what}: ${a} should be near ${b}`);
const deg = 180 / Math.PI;

// ---------- hydrogen ----------
test('jump rates match the published values for hydrogen (NIST, per second)', () => {
  near(P.jumpRate(2, 1, 1, 0), 6.265e8, 0.005, '2p to 1s');
  near(P.jumpRate(3, 1, 1, 0), 1.6725e8, 0.005, '3p to 1s');
  near(P.jumpRate(3, 1, 2, 0), 2.2448e7, 0.005, '3p to 2s');
  near(P.jumpRate(3, 0, 2, 1), 6.313e6, 0.005, '3s to 2p');
  near(P.jumpRate(3, 2, 2, 1), 6.465e7, 0.005, '3d to 2p');
  near(P.jumpRate(4, 3, 3, 2), 1.3788e7, 0.005, '4f to 3d');
  // Closed formula for all np to 1s jumps (oscillator strength f, Bethe and Salpeter).
  for (let n = 2; n <= 6; n++) {
    const f = (2 ** 8 * n ** 5 * (n - 1) ** (2 * n - 4)) / (3 * (n + 1) ** (2 * n + 4));
    near(P.jumpRate(n, 1, 1, 0), (6.6703e13 * f) / 3 / P.wavelength(n, 1) ** 2, 0.002, `${n}p to 1s`);
  }
  assert.equal(P.jumpRate(2, 0, 1, 0), 0, '2s cannot send one photon');
});

test('every fall ends in 1s, follows the rules and gives back exactly the energy taken in', () => {
  const random = P.seeded(1);
  for (let i = 0; i < 3000; i++) {
    const n = 2 + (i % 5), l = P.bump(n, random);
    assert.ok(l <= Math.min(n - 1, 3));
    const steps = P.cascade(n, l, random);
    assert.equal(steps.at(-1).to, 1);
    near(steps.reduce((s, x) => s + P.photonEnergy(x.nm), 0), P.photonEnergy(P.wavelength(n, 1)), 1e-9, 'energy');
  }
  for (let n = 2; n <= 6; n++) for (let l = 0; l < Math.min(n, 4); l++) for (const x of P.jumpChances(n, l)) assert.ok(Math.abs(x.l - l) === 1 && x.n < n);
  assert.equal(P.fall(2, 0, random), null);
  let straight = 0;
  for (let i = 0; i < 20000; i++) if (P.fall(3, 1, random).n === 1) straight++;
  near(straight / 20000, 0.8816, 0.01, 'share of 3p that falls straight home');
});

test('hydrogen lines get the right colours', () => {
  for (const [a, b, name] of [[3, 2, 'Red'], [4, 2, 'Blue-green'], [5, 2, 'Violet'], [6, 2, 'Violet'], [2, 1, 'Ultraviolet'], [4, 3, 'Infrared']]) assert.equal(P.lightColor(P.wavelength(a, b)).name, name);
  const [r, g, b] = P.lightColor(656.5).rgb;
  assert.ok(r > 0.9 && g < 0.1 && b < 0.1);
  for (let nm = 380; nm <= 750; nm++) assert.ok(P.lightColor(nm).rgb.every((c) => c >= 0 && c <= 1), `${nm}`);
});

// ---------- gold foil ----------
test('alpha particles turn by the angle Rutherford calculated', () => {
  for (const energy of [3, 5.5, 10]) for (const b of [2, 10, 25, 50, 100]) {
    const run = P.alphaPath({ energy, b });
    near(run.angle, 2 * Math.atan((2 * 79 * 1.43996) / (2 * energy * b)), 0.002, `${energy} MeV, ${b} fm`);
    assert.ok(run.error < 1e-4, `energy drift ${run.error}`);
    // Exact closest approach of a hyperbola.
    const half = P.closestApproach(energy) / 2;
    near(run.closest, half + Math.hypot(half, b), 0.002, 'closest approach');
  }
});

test('a head-on alpha stops where all its energy is used up, then comes straight back', () => {
  const run = P.alphaPath({ energy: 5, b: 0 });
  near(run.closest, 45.5, 0.002, 'closest approach');
  near(run.angle, Math.PI, 1e-6, 'angle');
});

test('smaller steps give a smaller error', () => {
  const error = (step) => P.alphaPath({ energy: 5, b: 20, step }).error;
  assert.ok(error(0.04) > 3 * error(0.02) && error(0.02) > 3 * error(0.01));
});

test('the plum pudding atom hardly turns anything', () => {
  let most = 0;
  for (const part of [0, 0.0005, 0.3, 0.6, 0.8, 0.95]) most = Math.max(most, P.alphaPath({ energy: 5, b: part * P.GOLD_ATOM, spread: P.GOLD_ATOM, step: 0.02 }).angle * deg);
  assert.ok(most > 0.005 && most < 0.03, `${most} degrees`);
  assert.ok(P.alphaPath({ energy: 5, b: 30, spread: P.GOLD_ATOM, step: 0.02 }).points.length > 100);
});

test('the share of a beam that bounces back follows from the aim', () => {
  const random = P.seeded(2), beam = 100;
  let back = 0;
  for (let i = 0; i < 4000; i++) if (P.alphaPath({ energy: 4, b: beam * Math.sqrt(random()), step: 0.03 }).angle > Math.PI / 2) back++;
  near(back / 4000, P.partBeyond(4, Math.PI / 2, beam), 0.15, 'share over 90 degrees');
  near(P.partBeyond(4, Math.PI / 2, beam), 0.0809, 0.01, 'share from the formula');
});

// ---------- double slit ----------
const light = { d: 2e-4, a: 5e-5, wave: 5e-7, L: 1 };
test('bright stripes lie lambda L / d apart, with dark lines halfway', () => {
  const gap = 2.5e-3;
  near(P.stripeDistance(light), gap, 1e-12, 'stripe distance');
  const tops = [];
  for (let x = -6e-3; x < 6e-3; x += 1e-6) if (P.slitChance(x, light) > P.slitChance(x - 1e-6, light) && P.slitChance(x, light) > P.slitChance(x + 1e-6, light)) tops.push(x);
  assert.equal(tops.length, 5);
  assert.ok(Math.abs(tops[2]) < 2e-6);
  near(tops[3], gap, 0.05, 'first side stripe'); // the envelope pulls it in by a few percent
  for (const k of [0.5, 1.5, 2.5]) assert.ok(P.slitChance(k * gap, light) < 1e-12);
  assert.ok(P.slitChance((light.wave * light.L) / light.a, light) < 1e-12, 'single slit minimum');
  // Without the envelope (very narrow slits) the spacing is exact.
  const thin = { ...light, a: 1e-9 };
  near(P.slitChance(gap, thin), 1, 1e-6, 'thin slits');
});

test('watching removes the stripes but not the light', () => {
  const watched = { ...light, watched: true };
  near(P.slitChance(1.25e-3, watched), 0.5 * (Math.sin(Math.PI / 8) / (Math.PI / 8)) ** 2, 1e-9, 'one slit pattern');
  const sum = (s) => { let t = 0; for (let x = -0.05; x < 0.05; x += 1e-5) t += P.slitChance(x, s); return t; };
  near(sum(watched), sum(light), 0.01, 'same number of particles');
});

test('random landings follow the predicted curve', () => {
  const random = P.seeded(3), bins = 40, half = 8e-3, count = 40000;
  for (const setup of [light, { ...light, watched: true }]) {
    const h = new P.Histogram(-half, half, bins), curve = P.slitCurve(setup, half, bins);
    for (let i = 0; i < count; i++) h.add(P.landing(setup, half, random));
    let chi = 0;
    curve.forEach((c, i) => { chi += (h.bins[i] - c * count) ** 2 / (c * count); });
    assert.ok(chi < 75, `chi square ${chi} for ${bins} bins`);
  }
});

// ---------- half-life ----------
test('half is left after one half-life, whatever the step size', () => {
  const random = P.seeded(4), count = 40000;
  for (const steps of [1, 7, 60]) {
    let left = count;
    for (let s = 0; s < steps; s++) { const chance = P.decayChance(1 / steps, 1); for (let i = left; i > 0; i--) if (random() < chance) left--; }
    near(left / count, 0.5, 0.015, `${steps} steps`);
    near((1 - P.decayChance(1 / steps, 1)) ** steps, 0.5, 1e-12, 'exact');
  }
  near(P.partLeft(3, 1), 0.125, 1e-12, 'three half-lives');
  near(P.decayChance(1, P.ISOTOPES[4].life), 4.916e-18, 0.001, 'uranium in one second');
});

test('times are written in sensible units', () => {
  const read = P.ISOTOPES.map((i) => P.niceTime(i.life));
  assert.deepEqual(read, ['5,700 years', '8.02 days', '12.3 years', '10.2 minutes', '4.47 billion years']);
  assert.equal(P.niceTime(1), '1 second');
  assert.equal(P.niceTime(100 * P.YEAR), '100 years');
});

// ---------- collider ----------
test('tracks are circles with radius p / 0.3 B, seen along the beam', () => {
  near(P.helixRadius(45, 4), 37.5, 1e-12, 'radius');
  const p = P.vector(0.6, 0.8, 0.5, P.MASS.pion), B = 2, R = 1 / 0.6, o = {};
  // The centre sits at a right angle to the start direction, on the right for a positive particle.
  const [cx, cy] = [0.8 * R, -0.6 * R];
  for (let s = 0; s < 12; s += 0.37) {
    P.helixPoint(p, 1, B, s, o);
    near(Math.hypot(o.x - cx, o.y - cy), R, 1e-9, 'distance to the centre');
    near(o.z, s * 0.5, 1e-9, 'steady along the beam');
  }
  P.helixPoint(p, 1, 0, 2, o);
  near(o.x, 1.2, 1e-9, 'straight without a field');
  P.helixPoint(p, 1, B, 1, o); const right = o.x * 0.8 - o.y * 0.6;
  P.helixPoint(p, -1, B, 1, o);
  near(o.x * 0.8 - o.y * 0.6, -right, 1e-9, 'opposite charges bend opposite ways');
  for (const field of [0, 1, 4]) { const far = P.vector(10, 0, 1, 0); P.helixPoint(far, 1, field, P.trackLength(far, 1, field, [2, 9]), o); near(Math.hypot(o.x, o.y), 2, 1e-9, 'leaves at the edge'); }
});

test('decays conserve energy and momentum and keep the mass', () => {
  const random = P.seeded(5);
  let forward = 0;
  for (let i = 0; i < 4000; i++) {
    const mass = 20 + 100 * random(), { parent, pair } = P.twoBody(mass, P.MASS.muon, random), sum = P.add(pair);
    for (const k of ['E', 'x', 'y', 'z']) assert.ok(Math.abs(sum[k] - parent[k]) < 1e-9 * parent.E, k);
    near(P.invariantMass(pair), mass, 1e-9, 'mass');
    for (const p of pair) assert.ok(Math.abs(p.E ** 2 - p.x ** 2 - p.y ** 2 - p.z ** 2 - P.MASS.muon ** 2) < 1e-6 * p.E ** 2);
    // Back in the rest frame the direction must be random.
    const back = P.boost(pair[0], { E: parent.E, x: -parent.x, y: -parent.y, z: -parent.z });
    near(back.E, mass / 2, 1e-6, 'half the mass each');
    if (Math.abs(back.z) < 0.5 * Math.hypot(back.x, back.y, back.z)) forward++;
  }
  near(forward / 4000, 0.5, 0.05, 'same in all directions');
});

test('pion sprays carry no net momentum or charge', () => {
  const random = P.seeded(6);
  for (let i = 0; i < 200; i++) {
    const { particles } = P.collide(random, 'pion'), sum = P.add(particles.map((x) => x.p));
    assert.ok(Math.hypot(sum.x, sum.y, sum.z) < 1e-9);
    assert.equal(particles.reduce((s, x) => s + x.q, 0), 0);
  }
});

test('the muon pairs pile up at the mass of the Z', () => {
  const random = P.seeded(7), h = new P.Histogram(...P.MASS_RANGE, 60);
  for (let i = 0; i < 20000; i++) h.add(P.collide(random, 'muon').mass);
  near(h.peak(90), P.Z_MASS, 0.003, 'peak');
  const top = h.bins.indexOf(Math.max(...h.bins));
  assert.ok(Math.abs(h.middle(top) - P.Z_MASS) < 1.1);
  assert.ok(h.bins[2] > h.bins[50], 'background falls');
  assert.ok(h.bins[top] > 5 * h.bins[20]);
});

test('Higgs photons add up to 125 GeV within the detector error', () => {
  const random = P.seeded(8);
  let sum = 0, square = 0;
  for (let i = 0; i < 4000; i++) { const m = P.collide(random, 'photon').mass; sum += m; square += m * m; }
  near(sum / 4000, P.HIGGS_MASS, 0.001, 'mean');
  near(Math.sqrt(square / 4000 - (sum / 4000) ** 2) / P.HIGGS_MASS, P.SMEAR / Math.SQRT2, 0.06, 'spread');
});
