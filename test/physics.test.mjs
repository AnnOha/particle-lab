import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, DECAYS, EVENTS, FLIES_AWAY, MOLECULES, QUARKS, QUARKS_IN, LITHIUM, CARBON, NITROGEN, OXYGEN, FLUORINE, SODIUM, CHLORINE, make, info, combine, breakApart, decay, parseCommand, MAX_PER_COMMAND } from '../public/physics.js';

const q = [...QUARKS];
const join = (a, b) => combine(make(a), make(b));
const pairs = q.flatMap((a) => q.map((b) => join(a, b))).filter((x) => x.ok).flatMap((x) => x.products).filter((x) => x.kind === 'quarkPair');
const everything = [...Object.keys(KINDS).map(make), ...pairs];
const total = (items, f) => items.reduce((s, x) => s + (info(x)[f] ?? 0), 0);
const NUMBERS = ['charge', 'baryon', 'lepton', 'mu'];
const value = (text) => parseFloat(text.replace(/,/g, ''));

test('every combination conserves charge, baryon, lepton and muon number, in either order', () => {
  let made = 0;
  for (const a of everything) for (const b of everything) {
    const out = combine(a, b);
    assert.ok(out.title && out.text);
    assert.equal(out.ok, combine(b, a).ok);
    if (!out.ok) continue;
    made++;
    assert.deepEqual(out.products.map((p) => p.kind), combine(b, a).products.map((p) => p.kind));
    for (const f of NUMBERS) assert.equal(total(out.products, f), total([a, b], f), `${a.kind}+${b.kind} ${f}`);
  }
  assert.ok(made > 150);
});

test('breaking apart conserves the same numbers', () => {
  for (const a of everything) {
    const out = breakApart(a);
    if (out.ok) for (const f of NUMBERS) assert.equal(total(out.products, f), info(a)[f] ?? 0, `${a.kind} ${f}`);
  }
});

test('every decay conserves the same numbers and ends in something real', () => {
  for (const kind of Object.keys(DECAYS)) {
    const out = decay(make(kind));
    for (const f of NUMBERS) assert.equal(total(out.products, f), info(make(kind))[f], `${kind} ${f}`);
    assert.ok(out.id && out.rules.length && DECAYS[kind].after > 0 && DECAYS[kind].life);
  }
});

test('charge, protons, neutrons and electrons of every nucleus and atom agree', () => {
  for (const [kind, x] of Object.entries(KINDS)) {
    const p = x.parts ?? x.antiParts;
    if (!p) continue;
    const sign = x.parts ? 1 : -1;
    assert.equal(x.charge, sign * (p.Z - p.e) * 3 + 0, kind);
    assert.equal(x.baryon, sign * (p.Z + p.N) * 3, kind);
    assert.equal(x.lepton, sign * p.e || 0, kind);
  }
});

// Measured masses in atomic mass units (whole atoms, electrons included), from NIST and AME2020.
const MASS = {
  neutron: 1.00866492, proton: 1.00782503, deuteron: 2.01410178, triton: 3.01604928, helium3: 3.01602932, helium4: 4.00260325,
  li6: 6.01512289, li7: 7.01600344, be7: 7.01692872, be8: 8.0053051, be9: 9.01218307, b10: 10.01293695, b11: 11.00930536,
  c12: 12, c13: 13.00335484, c14: 14.00324199, n13: 13.00573861, n14: 14.003074, n15: 15.0001089, o15: 15.00306562, o16: 15.99491462, o17: 16.99913176,
  f19: 18.99840316, ne20: 19.99244018, na23: 22.98976928, cl35: 34.96885268, kr92: 91.9261731, ba141: 140.9144033, pb206: 205.9744657, po210: 209.9828741, u235: 235.0439301,
};
const U = 931.494, ME = 0.511;
// Whole-atom masses already contain Z electrons. A free positron costs its own mass and one electron too many: 2 x 0.511.
// A free electron going in or coming out is already counted in the atom that gains or loses a proton.
const released = (from, to) => {
  const mass = (list) => list.reduce((s, x) => s + (MASS[x] ?? 0), 0);
  return (mass(from) - mass(to)) * U - to.filter((x) => x === 'positron').length * 2 * ME;
};
const nuclear = EVENTS.filter((x) => ['stars', 'nuclear'].includes(x.area) && x.inputs[0] !== 'tritiumAtom');
test('nuclear energies match the measured masses (E = mc2)', () => {
  for (const x of nuclear) {
    const real = released(x.inputs, x.products);
    const name = `${x.inputs} -> ${x.products}`;
    const shown = x.needs ? -value(x.needs) : value(x.energy);
    const tolerance = Math.abs(shown) < 1 ? 0.006 : Math.abs(shown) > 100 ? 0.5 : 0.06;
    assert.ok(Math.abs(real - shown) < tolerance, `${name}: ${real.toFixed(4)} vs ${shown}`);
  }
  assert.ok(nuclear.length >= 38, `${nuclear.length}`);
  const used = new Set(nuclear.flatMap((x) => [...x.inputs, ...x.products]));
  for (const [kind, { parts }] of Object.entries(KINDS)) if (parts && !parts.e) assert.ok(MASS[kind], `${kind} has a measured mass`);
  assert.ok(used.size > 25);
});

test('taking a nucleus apart always costs energy, unless it is unstable', () => {
  for (const kind of Object.keys(MASS)) {
    const out = breakApart(make(kind));
    if (!out.ok || out.id) continue;
    assert.ok(released([kind], out.products.map((p) => p.kind)) < 0, kind);
  }
});

// Particle Data Group, MeV.
const MEV = {
  proton: 938.272, neutron: 939.565, deltaPlusPlus: 1232, deltaMinus: 1232, lambda: 1115.683, sigmaPlus: 1189.37, sigmaMinus: 1197.449, xiZero: 1314.86, xiMinus: 1321.71, omegaMinus: 1672.43,
  piPlus: 139.570, piMinus: 139.570, piZero: 134.977, kaonPlus: 493.677, kaonMinus: 493.677, kaonZero: 497.611, antikaonZero: 497.611, phi: 1019.46,
  electron: 0.511, positron: 0.511, muon: 105.658, antimuon: 105.658, hydrogen: 938.783, antihydrogen: 938.783,
  photon: 0, neutrino: 0, antineutrino: 0, muonNeutrino: 0, muonAntineutrino: 0,
};
const mev = (kind) => MEV[kind] ?? MEV[kind.slice(4, 5).toLowerCase() + kind.slice(5)] ?? assert.fail(`no mass for ${kind}`);
test('particle energies match the measured masses, and every decay gives energy', () => {
  const list = EVENTS.filter((x) => x.area === 'decays' || (['quarks', 'antimatter'].includes(x.area) && x.energy.endsWith('MeV') && x.products[0] !== 'antideuteron'));
  for (const x of list) {
    const sum = (kinds) => kinds.reduce((s, k) => s + mev(k), 0);
    const real = sum(x.inputs) - sum(x.products);
    assert.ok(real > 0, `${x.inputs}`);
    assert.ok(Math.abs(real - value(x.energy)) < 0.8, `${x.inputs} -> ${x.products}: ${real.toFixed(2)} vs ${x.energy}`);
  }
  assert.ok(list.length >= 34, `${list.length}`);
});

// Energy of formation at 0 K in kJ/mol: Active Thermochemical Tables 1.228, NIST-JANAF for Na and NaCl, LiH from its bond energy 2.4288 eV.
const HEAT = {
  hydrogen: 216.034, [CARBON]: 711.37, [NITROGEN]: 470.655, [OXYGEN]: 246.843, [FLUORINE]: 77.284, [CHLORINE]: 119.621, [SODIUM]: 107.549, [LITHIUM]: 157.73,
  h2: 0, o2: 0, n2: 0, cl2: 0, oh: 37.285, water: -238.895, co: -113.803, co2: -393.111, ch: 592.961, ch2: 391.046, ch3: 149.892, ch4: -66.531,
  nh: 358.88, nh2: 188.987, nh3: -38.544, no: 90.687, no2: 36.926, o3: 144.409, h2o2: -129.4, hf: -272.648, hcl: -91.988, nacl: -179.997, lih: 157.73 + 216.034 - 2.4288 * 96.4853,
  proton: 1528.084, hydride: 143.264, h2Plus: 1488.364, chloride: -228.953, na23e10: 107.549 + 5.13908 * 96.4853, electron: 0, photon: 0,
};
test('chemistry energies match measured values, so every closed loop adds up to zero (Hess)', () => {
  const list = EVENTS.filter((x) => ['combine', 'pull'].includes(x.type) && [...x.inputs, ...x.products].every((k) => k in HEAT));
  for (const x of list) {
    const sum = (kinds) => kinds.reduce((s, k) => s + HEAT[k], 0);
    const real = (sum(x.inputs) - sum(x.products)) / 96.4853;
    assert.ok(Math.abs(real - (x.needs ? -value(x.needs) : value(x.energy))) <= 0.0501, `${x.inputs} -> ${x.products}: ${real.toFixed(3)} vs ${x.energy}`);
  }
  assert.ok(EVENTS.filter((x) => x.area === 'chemistry').every((x) => list.includes(x)));
  const e = (a, b) => value(join(a, b).energy);
  const loop = (one, two) => assert.ok(Math.abs(one - two) <= 0.21, `${one} vs ${two}`);
  loop(e('hydrogen', OXYGEN) + e('oh', 'hydrogen'), e('hydrogen', 'hydrogen') + e('h2', OXYGEN));
  loop(e(CARBON, OXYGEN) + e('co', OXYGEN), e(OXYGEN, OXYGEN) + e('o2', CARBON));
  loop(e('hydride', 'hydrogen') + e('hydrogen', 'electron'), e('hydrogen', 'hydrogen'));
  loop(e('co', 'oh') + e('hydrogen', OXYGEN), e('co', OXYGEN));
});

test('electron energies grow with every electron that is already gone', () => {
  for (const [kind, { parts }] of Object.entries(KINDS)) {
    if (!parts || parts.e !== parts.Z || parts.Z < 3) continue;
    const nucleus = kind.replace(/e\d+$/, '');
    let before = Infinity;
    for (let e = 0; e < parts.Z; e++) {
      const step = value(join(e ? `${nucleus}e${e}` : nucleus, 'electron').energy);
      assert.ok(step < before, `${kind} ${e}`);
      before = step;
    }
  }
});

test('molecules have the measured shape', () => {
  const at = ([, x, y, z = 0]) => [x, y, z];
  const distance = (a, b) => Math.hypot(...at(a).map((v, i) => v - at(b)[i]));
  const angle = (a, m, b) => {
    const [u, v] = [a, b].map((p) => at(p).map((c, i) => c - at(m)[i]));
    return (Math.acos(u.reduce((s, c, i) => s + c * v[i], 0) / Math.hypot(...u) / Math.hypot(...v)) * 180) / Math.PI;
  };
  const near = (a, b, d) => assert.ok(Math.abs(a - b) < d, `${a} vs ${b}`);
  const LENGTH = { h2: 0.741, h2Plus: 1.057, oh: 0.97, water: 0.958, o2: 1.208, n2: 1.098, co: 1.128, co2: 1.16, ch: 1.12, ch2: 1.078, ch3: 1.079, ch4: 1.087, nh: 1.036, nh2: 1.024, nh3: 1.012, no: 1.151, no2: 1.193, o3: 1.272, h2o2: 1.452, lih: 1.596, hf: 0.917, hcl: 1.275, cl2: 1.988, nacl: 2.361 };
  for (const [kind, atoms] of Object.entries(MOLECULES)) {
    const [a, b] = kind === 'co2' ? [atoms[1], atoms[0]] : atoms;
    near(distance(a, b), LENGTH[kind], 0.012);
    atoms.forEach(([atom]) => assert.ok(KINDS[atom].parts.e, `${kind}: ${atom}`));
  }
  const corner = (kind, i = 1, j = 2) => angle(MOLECULES[kind][i], MOLECULES[kind][0], MOLECULES[kind][j]);
  near(corner('water'), 104.5, 0.5); near(corner('o3'), 116.8, 0.5); near(corner('no2'), 134.1, 0.5); near(corner('nh2'), 103.4, 0.5); near(corner('ch2'), 133.9, 0.5);
  near(corner('ch3'), 120, 0.1);
  for (const [i, j] of [[1, 2], [1, 3], [1, 4], [2, 3], [3, 4]]) near(corner('ch4', i, j), 109.47, 0.2);
  for (const [i, j] of [[1, 2], [2, 3]]) near(corner('nh3', i, j), 106.7, 0.3);
  const [o1, o2, h1, h2] = MOLECULES.h2o2;
  near(distance(o1, h1), 0.962, 0.01); near(angle(o2, o1, h1), 100, 0.5);
  near((Math.abs(Math.atan2(h1[3], h1[2] - o1[2]) - Math.atan2(h2[3], h2[2] - o2[2])) * 180) / Math.PI, 112, 1);
});

test('stars: three heliums make carbon, then oxygen, and electrons make it neutral', () => {
  const be = join('helium4', 'helium4').products[0];
  const c = combine(be, make('helium4')).products[0];
  assert.equal(c.kind, 'c12');
  let atom = combine(c, make('helium4')).products[0];
  for (let i = 0; i < 8; i++) atom = combine(atom, make('electron')).products[0];
  assert.equal(info(atom).name, 'Oxygen atom');
  assert.equal(info(atom).charge, 0);
  assert.equal(combine(atom, make('electron')).ok, false);
  const oh = combine(atom, make('hydrogen')).products[0];
  assert.equal(combine(oh, make('hydrogen')).products[0].kind, 'water');
});

test('any three quarks or antiquarks make one real particle, whichever order they arrive in', () => {
  const sets = [q.filter((x) => !x.startsWith('anti')), q.filter((x) => x.startsWith('anti'))];
  const found = new Set();
  for (const set of sets) for (const a of set) for (const b of set) for (const c of set) {
    const kinds = [[a, b, c], [a, c, b], [b, c, a]].map(([x, y, z]) => combine(join(x, y).products[0], make(z)).products[0].kind);
    assert.equal(new Set(kinds).size, 1);
    assert.deepEqual([...QUARKS_IN[kinds[0]]].sort(), [a, b, c].sort());
    found.add(kinds[0]);
  }
  assert.equal(found.size, 20);
  for (const a of sets[0]) for (const b of sets[1]) assert.ok(QUARKS_IN[join(a, b).products[0].kind], `${a} ${b}`);
  for (const [kind, quarks] of Object.entries(QUARKS_IN)) for (const f of ['charge', 'baryon']) assert.equal(total(quarks.map(make), f), KINDS[kind][f], kind);
});

test('energy is given off or taken in, never both', () => {
  for (const [a, b] of [['helium4', 'helium4'], ['n14', 'helium4']]) {
    const out = join(a, b);
    assert.ok(out.ok && out.needs && !out.energy && /energy/.test(out.text));
  }
  for (const x of EVENTS) assert.ok(!(x.needs && x.energy), x.id);
});

test('known refusals', () => {
  for (const [a, b] of [['neutron', 'neutron'], ['electron', 'electron'], ['up', 'electron'], ['strange', 'muon'], ['helium4', 'proton'], ['proton', 'up'], ['helium', 'hydrogen'], ['water', 'ch4'], ['c13', 'electron'], ['positron', OXYGEN], ['antiproton', 'helium4']]) {
    assert.equal(join(a, b).ok, false, `${a}+${b}`);
  }
  assert.equal(join('positron', OXYGEN).title, 'Matter and antimatter');
  assert.equal(join('c13', 'electron').title, 'It stays a bare nucleus');
  assert.equal(join('water', 'ch4').title, 'They leave each other alone');
  assert.equal(join(OXYGEN, 'electron').title, 'Already neutral');
  assert.equal(join('helium', 'electron').title, 'No room left');
  assert.equal(join('c12', 'hydrogen').title, 'Electrons first');
});

test('taking things apart: quarks stay inside, slow decays wait, uranium holds', () => {
  assert.deepEqual(breakApart(make('neutron')).products.map((p) => p.kind), ['neutron', 'piZero']);
  assert.deepEqual(breakApart(make('triton')).products.map((p) => p.kind), ['deuteron', 'neutron']);
  assert.ok(DECAYS.neutron.slow && breakApart(make('lambda')).id === 'decay-lambda');
  assert.equal(breakApart(make('u235')).ok, false);
  assert.equal(breakApart(make('electron')).title, 'Nothing inside to split');
});

test('texts are short, simple in form, and without em dashes', () => {
  const check = (text, max, what) => {
    assert.ok(text.length <= max, `${what}: ${text.length} characters`);
    assert.ok(!/—|undefined|NaN/.test(text), what);
    assert.match(text, /[.!?)]$/, what);
  };
  for (const [kind, x] of Object.entries(KINDS)) check(x.about, 150, kind);
  for (const x of EVENTS) { check(x.text, 230, x.id); if (x.where) check(x.where, 150, x.id); }
  for (const a of everything) for (const b of everything) { const out = combine(a, b); if (!out.ok) check(out.text, 160, `${a.kind}+${b.kind}`); }
});

test('typed commands', () => {
  assert.deepEqual(parseCommand('proton').kinds, ['proton']);
  assert.deepEqual(parseCommand('2 up and 1 down').kinds, ['up', 'up', 'down']);
  assert.deepEqual(parseCommand('two up quarks, a down quark').kinds, ['up', 'up', 'down']);
  assert.deepEqual(parseCommand('anti-up + Anti down').kinds, ['antiup', 'antidown']);
  assert.deepEqual(parseCommand('helium nucleus').kinds, ['helium4']);
  assert.deepEqual(parseCommand('helium-3 and helium-4').kinds, ['helium3', 'helium4']);
  assert.deepEqual(parseCommand('e- e+').kinds, ['electron', 'positron']);
  assert.deepEqual(parseCommand('2 hydrogen and oxygen').kinds, ['hydrogen', 'hydrogen', 'o16e8']);
  assert.deepEqual(parseCommand('carbon nucleus, n').kinds, ['c12', 'neutron']);
  assert.deepEqual(parseCommand('water').kinds, ['water']);
  assert.deepEqual(parseCommand('2 strange quarks, up').kinds, ['strange', 'strange', 'up']);
  assert.deepEqual(parseCommand('sigma− anti-lambda K+ omega').kinds, ['sigmaMinus', 'antiLambda', 'kaonPlus', 'omegaMinus']);
  assert.deepEqual(parseCommand('uranium-235 and neutron').kinds, ['u235', 'neutron']);
  assert.deepEqual(parseCommand('2 carbon-14, boron 10, polonium').kinds, ['c14', 'c14', 'b10', 'po210']);
  assert.deepEqual(parseCommand('table salt, methane, sodium, cl').kinds, ['nacl', 'ch4', SODIUM, CHLORINE]);
  assert.deepEqual(parseCommand('banana'), { kinds: [], unknown: ['banana'] });
  assert.equal(parseCommand('9999 protons').kinds.length, MAX_PER_COMMAND);
});

test('everything that stays in the lab, except half-finished ions, has a typed name', () => {
  for (const [kind, x] of Object.entries(KINDS)) {
    if (FLIES_AWAY.has(kind) || /ion$/.test(x.name)) continue;
    const name = x.name.toLowerCase().replace(/−/g, '-');
    const { kinds } = parseCommand(name.replace(/ (molecule)$/, ' molecule'));
    assert.ok(kinds.includes(kind), `${kind}: "${name}" gives ${kinds}`);
  }
});
