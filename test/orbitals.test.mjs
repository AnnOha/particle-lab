import test from 'node:test';
import assert from 'node:assert/strict';
import { configuration, slaterCharge, cloudCharge, radiusAt, sample, occupied, subshellName, wavelength, photonEnergy } from '../public/orbitals.js';
import { ELEMENTS, tablePlace } from '../public/elements.js';

const text = (Z) => configuration(Z).map((s) => subshellName(s) + s.count).join(' ');
const near = (a, b, part, what) => assert.ok(Math.abs(a - b) <= Math.abs(b) * part, `${what}: ${a} should be near ${b}`);

test('electron configurations match the textbook, including the two odd ones', () => {
  assert.equal(text(6), '1s2 2s2 2p2');
  assert.equal(text(18), '1s2 2s2 2p6 3s2 3p6');
  assert.equal(text(19), '1s2 2s2 2p6 3s2 3p6 4s1');
  assert.equal(text(24), '1s2 2s2 2p6 3s2 3p6 3d5 4s1');
  assert.equal(text(26), '1s2 2s2 2p6 3s2 3p6 3d6 4s2');
  assert.equal(text(29), '1s2 2s2 2p6 3s2 3p6 3d10 4s1');
  for (const { Z } of ELEMENTS) assert.equal(configuration(Z).reduce((s, x) => s + x.count, 0), Z);
});

test('Slater charges match the published examples', () => {
  const at = (Z, n, l) => slaterCharge(Z, configuration(Z), { n, l });
  near(at(7, 2, 1), 3.9, 0.001, 'nitrogen 2p');
  near(at(30, 4, 0), 4.35, 0.001, 'zinc 4s');
  near(at(30, 3, 2), 8.85, 0.001, 'zinc 3d');
  near(at(26, 1, 0), 25.7, 0.001, 'iron 1s');
});

// Exact results for hydrogen: average radius = (3n² − l(l+1)) / 2.
test('sampled clouds have the exact average radius', () => {
  for (const [n, l] of [[1, 0], [2, 0], [2, 1], [3, 0], [3, 1], [3, 2], [4, 3], [6, 1]]) {
    let sum = 0;
    const count = 4000;
    for (let i = 0; i < count; i++) sum += radiusAt(n, l, 1, (i + 0.5) / count);
    near(sum / count, (3 * n * n - l * (l + 1)) / 2, 0.01, `${n},${l}`);
  }
  near(radiusAt(1, 0, 1, 0.9), 2.661, 0.01, '90% of the hydrogen cloud');
});

test('p orbitals have two lobes and an empty plane between them', () => {
  const points = Array.from({ length: 4000 }, () => sample(2, 1, 0, 1));
  assert.ok(points.every((p) => Math.sign(p.y) === p.sign));
  const flat = points.filter((p) => Math.abs(p.y / p.r) < 0.1).length / points.length;
  assert.ok(flat < 0.004, `almost nothing in the plane, got ${flat}`);
});

test('Hund: electrons spread out before pairing', () => {
  assert.deepEqual(occupied({ l: 1, count: 3 }), [1, 1, 1]);
  assert.deepEqual(occupied({ l: 1, count: 4 }), [2, 1, 1]);
  assert.deepEqual(occupied({ l: 2, count: 6 }), [2, 1, 1, 1, 1]);
});

test('atoms shrink along a row and grow at the start of the next', () => {
  const size = (Z) => { const c = configuration(Z); return Math.max(...c.map((s) => radiusAt(s.n, s.l, cloudCharge(Z, c, s), 0.9))); };
  assert.ok(size(3) > size(6) && size(6) > size(10));
  assert.ok(size(11) > size(10) * 2 && size(19) > size(18) * 1.5);
});

test('hydrogen light has the measured colours', () => {
  for (const [a, b, air] of [[3, 2, 656.28], [4, 2, 486.13], [5, 2, 434.05], [6, 2, 410.17], [2, 1, 121.57]]) near(wavelength(a, b), air, 0.0006, `${a} to ${b}`);
  near(photonEnergy(wavelength(2, 1)), 10.2, 0.002, 'energy');
});

test('periodic table places', () => {
  assert.equal(new Set(ELEMENTS.map((e) => tablePlace(e.Z).join())).size, 36);
  assert.deepEqual([6, 10, 18, 26, 36].map(tablePlace), [[14, 2], [18, 2], [18, 3], [8, 4], [18, 4]]);
});
