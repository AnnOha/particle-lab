import test from 'node:test';
import assert from 'node:assert/strict';
import * as Q from '../public/quantumphysics.js';

const near = (a, b, part, what) => assert.ok(Math.abs(a - b) <= Math.abs(b) * part, `${what}: ${a} should be near ${b}`);
const within = (a, b, gap, what) => assert.ok(Math.abs(a - b) <= gap, `${what}: ${a} should be within ${gap} of ${b}`);

// ---------- cat ----------
test('the cat: the chance follows the half-life, and many boxes agree with it', () => {
  assert.equal(Q.decayedChance(0), 0);
  near(Q.decayedChance(1), 0.5, 1e-12, 'one half-life');
  near(Q.decayedChance(3), 0.875, 1e-12, 'three half-lives');
  const random = Q.seeded(1);
  for (const t of [0.3, 1, 2.5]) {
    let n = 0;
    for (let i = 0; i < 40000; i++) n += Q.openBox(t, random);
    within(n / 40000, Q.decayedChance(t), 0.01, `share after ${t}`);
  }
});

// ---------- photoelectric ----------
test('light frees electrons only above the threshold, and the slope is Planck’s constant', () => {
  const [cs, na, zn] = Q.METALS;
  near(Q.longestWave(cs.work), 579.4, 0.001, 'longest wave for caesium');
  assert.ok(Q.freed(570, cs.work) && !Q.freed(590, cs.work) && !Q.freed(300, zn.work) && Q.freed(280, zn.work));
  assert.equal(Q.fastest(700, na.work), 0);
  near(Q.fastest(400, na.work), 3.0996 - 2.75, 0.001, 'sodium in violet light');
  const slope = (Q.fastest(250, na.work) - Q.fastest(300, na.work)) / (Q.frequency(250) - Q.frequency(300)); // eV per THz
  near(slope * 1e3, Q.PLANCK, 1e-4, 'slope');
  const random = Q.seeded(2), top = Q.fastest(300, na.work);
  for (let i = 0; i < 2000; i++) { const e = Q.electronEnergy(300, na.work, random); assert.ok(e >= 0 && e <= top); }
  near(Q.electronSpeed(1), 593, 0.001, 'an electron with 1 eV, km/s');
});

// ---------- tunnelling ----------
test('the exact wall formula has the right limits', () => {
  near(Q.passChance(1, 2, 1e-9), 1, 1e-9, 'no wall');
  near(Q.passChance(1, 2, 0.5), 1 / (1 + Math.sinh(0.5 * Math.sqrt(1 / Q.KIN)) ** 2), 1e-9, 'half the height');
  near(Q.passChance(1.0000001, 1, 0.3), Q.passChance(0.9999999, 1, 0.3), 1e-5, 'smooth where energy and wall are equal');
  const k = Math.sqrt(1 / Q.KIN);
  near(Q.passChance(2, 1, Math.PI / k), 1, 1e-9, 'a wall of half a wave lets everything through');
  for (let L = 0.1; L < 1; L += 0.1) assert.ok(Q.passChance(1, 2, L + 0.1) < Q.passChance(1, 2, L));
});

test('the Schrödinger solver keeps the total chance at 1', () => {
  const p = new Q.Packet();
  p.setWall(2, 0.4); p.launch(1, 1.25, -6.5);
  near(p.norm(), 1, 1e-9, 'start');
  p.step(3000);
  near(p.norm(), 1, 1e-9, 'after 3,000 steps');
});

test('a free packet moves and spreads as it should', () => {
  const p = new Q.Packet(), v = 2 * Q.KIN * Math.sqrt(1 / Q.KIN) / Q.HBAR;
  p.setWall(0, 0); p.launch(1, 1.25, -6.5); p.step(1000);
  let mean = 0, square = 0;
  for (let i = 0; i < p.n; i++) { const w = p.chance[i] * p.dx; mean += w * p.x(i); square += w * p.x(i) ** 2; }
  within(mean, -6.5 + v * 20, 0.12, 'middle, nm');
  near(Math.sqrt(square - mean * mean), Math.hypot(1.25, (Q.KIN / Q.HBAR) * 20 / 1.25), 0.01, 'width, nm');
});

test('tunnelling in the solver matches the exact formula', () => {
  for (const [wall, thick] of [[1.2, 0.2], [2, 0.1], [2, 0.3], [2, 0.5], [3, 0.4], [1.5, 0.9], [3, 0.7]]) {
    const p = new Q.Packet();
    p.setWall(wall, thick); p.launch(1, 1.25, -6.5); p.step(1100);
    near(p.beyond(thick / 2), Q.packetChance(1, 1.25, wall, thick), 0.03, `${wall} eV, ${thick} nm`);
    near(p.norm(), 1, 1e-9, 'norm');
  }
  near(Q.packetChance(1, 400, 2, 0.4), Q.passChance(1, 2, 0.4), 1e-3, 'a very long packet has one energy');
});

test('dots are spread the way the chance is', () => {
  const chance = Float64Array.from({ length: 101 }, (_, i) => Math.sin((Math.PI * i) / 100) ** 2);
  const q = Float64Array.from({ length: 1000 }, (_, i) => (i + 0.5) / 1000), out = Q.spread(chance, 0, 0.01, q, new Float64Array(1000));
  within(out[500], 0.5, 0.01, 'middle');
  within(out.filter((x) => x < 0.25).length / 1000, 0.25 - 1 / (2 * Math.PI), 0.01, 'first quarter');
  for (let i = 1; i < 1000; i++) assert.ok(out[i] >= out[i - 1]);
});

// ---------- Stern and Gerlach ----------
test('spin gives two spots and cos² of half the angle, a classical needle gives a smear and a straight line', () => {
  const random = Q.seeded(3), N = 60000;
  for (const angle of [0, 45, 90, 120, 180]) for (const classical of [false, true]) {
    let up = 0, through = 0, middle = 0;
    for (let i = 0; i < N; i++) {
      const a = Q.sternAtom({ classical, second: true, angle }, random);
      if (Math.abs(a.first) < 0.5) middle++;
      if (a.second !== null) { through++; if (a.second > 0) up++; }
    }
    within(through / N, 0.5, 0.01, 'half passes the first magnet');
    within(up / through, (classical ? Q.upAgainClassical : Q.upAgain)(angle), 0.012, `${classical ? 'classical' : 'quantum'} at ${angle}`);
    within(middle / N, classical ? 0.5 : 0, 0.01, 'atoms in the middle');
  }
  near(Q.upAgain(90), 0.5, 1e-12, 'right angle');
});

// ---------- uncertainty ----------
test('single slit: 80% widths, their product and the lowest value allowed', () => {
  // Share of the sharp pattern between the first dark lines is 90.28%.
  let sum = 0; const h = 1e-3;
  for (let u = -1 + h / 2; u < 1; u += h) sum += Q.slitDensity(u, false) * h;
  near(sum, 0.9028, 0.0005, 'central stripe');
  const low = Q.lowestProduct();
  within(Q.bestHold(1), 0.7836, 0.002, 'best share for one Planck cell'); // Slepian and Pollak: c = pi / 2
  within(Q.bestHold(low), (2 * Q.HOLD - 1) ** 2, 1e-3, 'eigenvalue at the limit');
  assert.ok(low < Q.slitProduct(true) && Q.slitProduct(true) < Q.slitProduct(false), `${low} < ${Q.slitProduct(true)} < ${Q.slitProduct(false)}`);
  near(Q.slitProduct(true), (4 * Q.BELL_HOLD ** 2) / (4 * Math.PI), 1e-9, 'bell shape: standard deviations multiply to hbar / 2');
});

test('kicks from the slit follow the pattern, also in the tails', () => {
  const random = Q.seeded(4), N = 200000;
  for (const soft of [false, true]) {
    const half = Q.kickWidth(soft) / 2;
    let inside = 0, near1 = 0, far = 0;
    for (let i = 0; i < N; i++) { const u = Math.abs(Q.slitKick(soft, random)); inside += u < half; near1 += u < 0.25; far += u > 5; }
    within(inside / N, Q.HOLD, 0.004, `inside the 80% width, soft ${soft}`);
    let want = 0; for (let u = 5e-4; u < 0.25; u += 1e-3) want += 2e-3 * Q.slitDensity(u, soft);
    within(near1 / N, want, 0.005, 'middle');
    if (!soft) within(far / N, 1 / (Math.PI ** 2 * 5), 0.002, 'tail'); // the average of sin² is one half, on both sides
  }
});

// ---------- entanglement ----------
test('no set of answers agreed in advance beats 2', () => {
  let best = 0;
  for (let k = 0; k < 16; k++) {
    const [a, a2, b, b2] = [0, 1, 2, 3].map((i) => ((k >> i) & 1 ? 1 : -1));
    best = Math.max(best, Math.abs(a * b - a * b2 + a2 * b + a2 * b2));
  }
  assert.equal(best, 2);
  // The secret angle plan reaches the limit: its exact average, for every secret angle, is never above 2.
  for (let s = 0; s < 180; s += 0.25) {
    const [a, a2] = Q.TEST_LEFT.map((f) => Q.agreedAnswer(f, s)), [b, b2] = Q.TEST_RIGHT.map((f) => Q.agreedAnswer(f, s));
    assert.ok(Math.abs(a * b - a * b2 + a2 * b + a2 * b2) <= 2);
  }
});

test('the Bell score is 2.83 for entangled pairs and 2 for agreed ones', () => {
  const random = Q.seeded(5);
  const quantum = new Q.BellTest().run(400000, false, random), agreed = new Q.BellTest().run(400000, true, random);
  within(quantum.score, 2.8284, 4 * quantum.error, 'quantum'); within(agreed.score, 2, 4 * agreed.error, 'agreed');
  assert.ok(quantum.error < 0.006);
  const e = (f, a, b) => 2 * f(a, b) - 1, S = (f) => e(f, 0, 22.5) - e(f, 0, 67.5) + e(f, 45, 22.5) + e(f, 45, 67.5);
  near(S(Q.matchQuantum), Q.QUANTUM_LIMIT, 1e-12, 'formula, quantum'); near(S(Q.matchAgreed), 2, 1e-12, 'formula, agreed');
});

test('one side alone sees pure chance, whatever the other side does, so no signal travels', () => {
  const random = Q.seeded(6), N = 60000;
  for (const pick of [Q.quantumPair, Q.agreedPair]) for (const b of [0, 30, 90]) {
    let left = 0, right = 0, same = 0;
    for (let i = 0; i < N; i++) { const [l, r] = pick(0, b, random); left += l > 0; right += r > 0; same += l === r; }
    within(left / N, 0.5, 0.01, 'left'); within(right / N, 0.5, 0.01, 'right');
    within(same / N, (pick === Q.quantumPair ? Q.matchQuantum : Q.matchAgreed)(0, b), 0.01, `matches at ${b}`);
  }
});

// ---------- box ----------
test('box levels go with n², their waves are complete and separate, and a mix swings', () => {
  near(Q.boxEnergy(1, 1), 0.376, 0.001, 'lowest level in 1 nm');
  near(Q.boxEnergy(3, 0.7) / Q.boxEnergy(1, 0.7), 9, 1e-12, 'level 3');
  near(Q.boxEnergy(1, 0.5) / Q.boxEnergy(1, 1), 4, 1e-12, 'half the width');
  const sum = (f) => { let s = 0; for (let i = 0; i < 2000; i++) s += f((i + 0.5) / 2000) / 2000; return s; };
  for (let n = 1; n < 5; n++) for (let m = 1; m < 5; m++) within(sum((x) => Q.boxWave(n, x) * Q.boxWave(m, x)), n === m ? 1 : 0, 1e-6, `${n} and ${m}`);
  for (const turn of [0, 1, 2.5]) {
    near(sum((x) => Q.mixChance(1, 2, x, turn)), 1, 1e-6, 'total chance of the mix');
    within(sum((x) => x * Q.mixChance(1, 2, x, turn)), 0.5 - (16 / (9 * Math.PI ** 2)) * Math.cos(turn), 1e-5, 'middle of the mix');
  }
  near(Q.boxLight(2, 1, 0.7), 538.6, 0.002, 'light from 2 to 1 in 0.7 nm');
  near(Q.swingTime(1, 2, 0.7), 1.797, 0.002, 'swing time, fs');
});

test('small quantum dots glow blue, large ones red', () => {
  let last = 0;
  for (let d = 2; d <= 6.5; d += 0.5) { const nm = Q.dotLight(d); assert.ok(nm > last); last = nm; }
  assert.equal(Q.lightColor(Q.dotLight(2)).name, 'Blue');
  assert.equal(Q.lightColor(Q.dotLight(6.5)).name, 'Red');
});

// ---------- two paths ----------
test('two paths: all in one detector, then half and half, and the pattern returns only in the sorted counts', () => {
  const random = Q.seeded(7), N = 40000;
  const count = (mode, longer) => {
    const c = { all: 0, plus: 0, plusOne: 0, minus: 0, minusOne: 0 };
    for (let i = 0; i < N; i++) {
      const { detector, mark } = Q.twoPaths(mode, longer, random), one = +(detector === 1);
      c.all += one; if (mark > 0) { c.plus++; c.plusOne += one; } if (mark < 0) { c.minus++; c.minusOne += one; }
    }
    return c;
  };
  assert.equal(count('open', 0).all, N);
  assert.equal(count('open', 0.5).all, 0);
  within(count('open', 0.25).all / N, 0.5, 0.012, 'quarter wave');
  for (const longer of [0, 0.2, 0.5]) {
    within(count('marked', longer).all / N, 0.5, 0.012, 'marked');
    const e = count('erased', longer);
    within(e.all / N, 0.5, 0.012, 'erased, all together');
    within(e.plusOne / e.plus, Q.firstChance(longer), 0.015, 'mark plus');
    within(e.minusOne / e.minus, 1 - Q.firstChance(longer), 0.015, 'mark minus');
  }
});
