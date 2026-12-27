import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, PARTICLES } from '../public/guide.js';
import { KINDS, DECAYS, combine, make } from '../public/physics.js';
import { configuration, subshellName, wavelength } from '../public/orbitals.js';
import { element } from '../public/elements.js';

const SIMS = ['hydrogen-light', 'gold-foil', 'double-slit', 'half-life', 'collider', 'zoom', 'energy-slope'];
const QUANTUM = ['cat', 'photoelectric', 'tunnelling', 'stern-gerlach', 'uncertainty', 'entanglement', 'box', 'two-paths'];
const FIELDS = ['id', 'name', 'show', 'what', 'does', 'life', 'facts', 'lab', 'sim', 'quantum', 'see'];
const entries = CHAPTERS.flatMap((c) => c.entries);
const fact = (e, label) => e.facts.find(([l]) => l === label)?.[1];
const each = (check) => entries.forEach((e) => check(e, e.id));

test('ids are unique kebab-case, and every entry has only known fields', () => {
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length);
  assert.ok(CHAPTERS.every((c) => c.name && c.entries.length));
  each((e, id) => {
    assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.deepEqual(Object.keys(e).filter((k) => !FIELDS.includes(k)), [], id);
  });
});

test('every picture and lab button uses something the app has', () => {
  each(({ show, lab }, id) => {
    if ('kind' in show) {
      assert.deepEqual(Object.keys(show), ['kind'], id);
      assert.ok(Object.hasOwn(KINDS, show.kind), `${id}: ${show.kind}`);
    } else {
      assert.ok(Number.isInteger(show.element) && show.element >= 1 && show.element <= 36, id);
      if (show.shell) assert.ok(configuration(show.element).map(subshellName).includes(show.shell), `${id}: ${show.shell}`);
    }
    if (lab) {
      assert.ok(lab.length >= 1 && lab.length <= 12, id);
      lab.forEach((k) => assert.ok(Object.hasOwn(KINDS, k), `${id}: ${k}`));
    }
  });
});

test('links go to real simulations, real experiments and real entries', () => {
  const ids = new Set(entries.map((e) => e.id));
  each(({ sim, quantum, see = [] }, id) => {
    if (sim !== undefined) assert.ok(SIMS.includes(sim), `${id}: ${sim}`);
    if (quantum !== undefined) assert.ok(QUANTUM.includes(quantum), `${id}: ${quantum}`);
    assert.ok(see.length <= 3 && new Set(see).size === see.length && !see.includes(id), id);
    see.forEach((s) => assert.ok(ids.has(s), `${id} -> ${s}`));
  });
  SIMS.forEach((s) => assert.ok(entries.some((e) => e.sim === s), `${s} is explained somewhere`));
  QUANTUM.forEach((q) => assert.ok(entries.some((e) => e.quantum === q), `${q} is explained somewhere`));
});

test('texts are filled in, short, and in the house style', () => {
  each((e, id) => {
    for (const f of ['name', 'what', 'does', 'life']) assert.ok(typeof e[f] === 'string' && e[f].trim(), `${id}.${f}`);
    for (const f of ['what', 'does', 'life']) {
      assert.ok(e[f].length <= 260, `${id}.${f} has ${e[f].length} characters`);
      assert.match(e[f], /[.?]$/, `${id}.${f}`);
    }
    assert.ok(e.facts.length >= 2 && e.facts.length <= 5, id);
    e.facts.forEach((row) => assert.ok(row.length === 2 && row.every((t) => typeof t === 'string' && t.trim() && t.length <= 60), `${id}: ${row}`));
    const words = `${e.what} ${e.does} ${e.life}`.split(/\s+/).length;
    assert.ok(words <= 100, `${id} has ${words} words`);
    const all = JSON.stringify(e);
    assert.ok(!/[—!]/.test(all), `${id} has an em dash or exclamation mark`);
    assert.ok(!/(^|[\s("])-\d/.test(all), `${id} uses a hyphen as a minus sign`);
  });
});

// "+2/3 ..." -> 2, "−1" -> -3, "0" -> 0: the app counts charge in thirds.
const thirds = (text) => {
  const [, sign, n, part] = text.match(/^([+−]?)(\d+)(\/3)?/);
  return (sign === '−' ? -1 : 1) * n * (part ? 1 : 3) + 0;
};
const plain = (name) => name.toLowerCase().replace(/[+−]+$/, '').replace(/ (atom|quark)$/, '');

test('charges in the facts agree with the app', () => {
  const checked = [];
  each((e, id) => {
    const kind = KINDS[e.show.kind];
    if (!kind || plain(kind.name) !== plain(e.name)) return;
    assert.ok(fact(e, 'Charge'), `${id} should state its charge`);
    assert.equal(thirds(fact(e, 'Charge')), kind.charge, id);
    checked.push(id);
  });
  for (const id of ['up-quark', 'down-quark', 'electron', 'neutrino', 'muon', 'photon', 'proton', 'neutron', 'pion', 'delta', 'deuterium', 'helium-nucleus', 'carbon-nucleus', 'water', 'antihydrogen']) assert.ok(checked.includes(id), `${id} was not checked`);
});

test('proton counts, shells, lifetimes and colours agree with the app', () => {
  each((e, id) => {
    if (fact(e, 'Protons')) {
      assert.equal(+fact(e, 'Protons'), e.show.element, id);
      assert.equal(element(e.show.element).name, e.name);
    }
    const shells = fact(e, 'Electrons in shells');
    if (shells) {
      const sum = [];
      configuration(e.show.element).forEach((s) => { sum[s.n - 1] = (sum[s.n - 1] ?? 0) + s.count; });
      assert.equal(shells, sum.join(', '), id);
    }
  });
  const by = (id) => entries.find((e) => e.id === id);
  assert.equal(fact(by('muon'), 'Average lifetime'), DECAYS.muon.life);
  assert.equal(fact(by('pion'), 'Average lifetime'), DECAYS.piPlus.life);
  for (const n of [3, 4, 5]) assert.equal(parseInt(fact(by('light-and-colour'), `Hydrogen, step ${n} to 2`), 10), Math.round(wavelength(n, 2)));
});

// Joins any two parts that react until nothing is left to do, trying every order.
function canBuild(kinds, goal) {
  const seen = new Set();
  const step = (items) => {
    const key = items.map((x) => x.kind + (x.quarks ?? '')).sort().join();
    if (seen.has(key)) return false;
    seen.add(key);
    if (items.some((x) => x.kind === goal)) return true;
    return items.some((a, i) => items.some((b, j) => {
      if (j <= i) return false;
      const out = combine(a, b);
      return out.ok && step([...items.filter((_, n) => n !== i && n !== j), ...out.products]);
    }));
  };
  return step(kinds.map(make));
}

test('the parts behind "Try it in the lab" can really build what is shown', () => {
  const GOAL = { hydrogen: 'hydrogen', helium: 'helium', carbon: 'c12e6', oxygen: 'o16e8', annihilation: 'photon', antimatter: 'photon' };
  let built = 0;
  each((e, id) => {
    if (!e.lab || new Set(e.lab).size === 1 && e.lab[0] === e.show.kind) return;
    const goal = GOAL[id] ?? e.show.kind;
    if (!goal || ['up-quark', 'down-quark', 'electron', 'weak-force', 'energy-and-mass'].includes(id)) return; // these only start an experiment
    assert.ok(canBuild(e.lab, goal), `${id}: ${e.lab} -> ${goal}`);
    built++;
  });
  assert.ok(built >= 18, `only ${built} checked`);
});

test('the chart shows all 17 particles once, each with a page', () => {
  assert.equal(PARTICLES.length, 17);
  assert.equal(new Set(PARTICLES.map((p) => p[1])).size, 17);
  assert.equal(new Set(PARTICLES.map((p) => `${p[2]},${p[3]}`)).size, 17); // no two in the same place
  assert.deepEqual(['quark', 'lepton', 'force', 'higgs'].map((g) => PARTICLES.filter((p) => p[4] === g).length), [6, 6, 4, 1]);
  const ids = new Set(entries.map((e) => e.id));
  PARTICLES.forEach((p) => assert.ok(ids.has(p[5]), p[1]));
});
