import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, DECAYS, EVENTS, MAX_PER_COMMAND, make, info, combine, breakApart, decay } from '../public/physics.js';
import { RULES, AREAS, REACTIONS, REFUSALS, reaction, check, equation } from '../public/rules.js';

const kindsOf = (out) => out.products.map((p) => p.kind);
const same = (a, b) => assert.deepEqual([...a].sort(), [...b].sort());
const ruleIds = new Set(RULES.map((x) => x.id));

test('ids are unique, and every rule and area is used and exists', () => {
  for (const list of [RULES, AREAS, REACTIONS]) assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  const areas = new Set(AREAS.map((x) => x.id));
  for (const x of REACTIONS) {
    assert.ok(areas.has(x.area), x.id);
    assert.ok(x.rules.length >= 1 && x.rules.length <= 4 && x.rules.every((r) => ruleIds.has(r)), `${x.id}: ${x.rules}`);
  }
  for (const x of [...EVENTS, ...REFUSALS.map((r) => ({ ...r, rules: [r.rule] }))]) assert.ok(x.rules.every((r) => ruleIds.has(r)), x.id ?? x.name);
  for (const r of RULES) assert.ok(EVENTS.some((x) => x.rules.includes(r.id)), `${r.id} explains something`);
  for (const a of AREAS) assert.ok(REACTIONS.some((x) => x.area === a.id), a.id);
});

test('every single step in the list really happens in the lab', () => {
  for (const x of REACTIONS) for (const { inputs, products } of x.steps) {
    let out;
    if (x.type === 'pull') out = breakApart(make(inputs[0]));
    else if (inputs.length === 1) out = decay(make(inputs[0]));
    else out = inputs.slice(1).reduce((r, kind) => combine(r.products[0], make(kind)), { products: [make(inputs[0])] });
    assert.ok(out.ok, `${x.id}: ${inputs}`);
    same(kindsOf(out), products);
    assert.equal(out.id, x.id);
  }
});

test('everything the lab can do is in the list', () => {
  const kinds = Object.keys(KINDS);
  const has = (id, inputs) => reaction(id)?.steps.some((s) => [...s.inputs].sort().join() === [...inputs].sort().join());
  let count = 0;
  for (const a of kinds) for (const b of kinds) {
    const out = combine(make(a), make(b));
    if (!out.ok || out.products[0].kind === 'quarkPair') continue;
    assert.ok(has(out.id, [a, b]), `${a}+${b}`);
    count++;
  }
  assert.ok(count > 150);
  for (const kind of Object.keys(DECAYS)) assert.ok(has(decay(make(kind)).id, [kind]), kind);
  for (const kind of kinds) { const out = breakApart(make(kind)); if (out.id) assert.ok(has(out.id, [kind]), kind); }
});

// Tries every order of joining and decaying until all the wanted products lie in the lab.
function reaches(lab, goal) {
  const seen = new Set();
  const step = (items) => {
    const names = items.map((x) => x.kind + (x.quarks ?? '')).sort();
    const key = names.join();
    const left = [...names];
    if (seen.size && goal.every((g) => { const i = left.indexOf(g); if (i >= 0) left.splice(i, 1); return i >= 0; })) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return items.some((a, i) => {
      const rest = items.filter((_, n) => n !== i);
      const alone = decay(a);
      if (alone && step([...rest, ...alone.products])) return true;
      return items.some((b, j) => {
        if (j <= i) return false;
        const out = combine(a, b);
        return out.ok && step([...items.filter((_, n) => n !== i && n !== j), ...out.products]);
      });
    });
  };
  return step(lab.map(make));
}

test('every lab list can really be turned into the products', () => {
  for (const x of REACTIONS) {
    assert.ok(x.lab.length >= 1 && x.lab.length <= MAX_PER_COMMAND && x.lab.every((k) => KINDS[k]), x.id);
    if (x.type === 'pull') continue; // here the person has to pull, and nothing has to join
    const wanted = x.id.startsWith('electrons-') ? x.products.filter((p) => p !== 'photon') : x.products;
    assert.ok(reaches(x.lab, wanted), `${x.id}: ${x.lab} -> ${wanted}`);
  }
});

test('the books balance in every entry', () => {
  for (const x of REACTIONS) for (const s of [x, ...x.steps]) {
    assert.ok(check(s.inputs, s.products).every((c) => c.ok), `${x.id}: ${s.equation}`);
    assert.equal(s.equation, equation(s.inputs, s.products));
    assert.ok(!/undefined/.test(s.equation), x.id);
  }
});

test('entries that add up several steps give the total energy', () => {
  for (const id of ['methane', 'ammonia', 'water', 'carbon-cycle']) {
    const x = reaction(id);
    const sum = x.steps.reduce((s, y) => s + parseFloat(y.energy), 0);
    assert.ok(Math.abs(sum - parseFloat(x.energy)) < 0.15, `${id}: ${sum}`);
  }
});

test('energy is shown for everything except loose quarks', () => {
  for (const x of REACTIONS) {
    if (x.type === 'quarks') assert.equal(x.energy, '', x.id);
    else assert.match(x.energy, /^[\d.,]+( to [\d.,]+)? (eV|MeV)$/, x.id);
  }
  assert.deepEqual(REACTIONS.filter((x) => x.needsEnergy).map((x) => x.id).sort(), ['helium4+helium4', 'n14+helium4', 'pull-quark', 'split-deuteron', 'split-hydrogen', 'split-ozone', 'split-water']);
});

test('refused pairs are refused in every order', () => {
  for (const { name, inputs } of REFUSALS) {
    const orders = inputs.length === 2 ? [inputs] : inputs.map((_, i) => [...inputs.slice(i), ...inputs.slice(0, i)]);
    for (const order of orders) {
      let held = make(order[0]);
      const last = order.slice(1).map((kind) => { const out = combine(held, make(kind)); if (out.ok) held = out.products[0]; return out; }).at(-1);
      assert.equal(last.ok, false, name);
    }
  }
});

test('check shows the sums, and notices a mistake', () => {
  const [charge, quarks, lepton, muon] = check(['proton', 'electron'], ['hydrogen', 'photon']);
  assert.deepEqual(charge, { rule: 'charge', name: 'Charge', before: '+1 + (−1) = 0', after: '0 + 0 = 0', ok: true });
  assert.equal(quarks.before, '3 + 0 = 3');
  assert.equal(lepton.after, '1 + 0 = 1');
  assert.ok(muon.ok);
  assert.equal(check(['up', 'up', 'down'], ['proton'])[0].before, '+2/3 + (+2/3) + (−1/3) = +1');
  assert.deepEqual(check(['proton'], ['positron', 'photon']).map((c) => c.ok), [true, false, false, true]);
  assert.equal(check(['muon'], ['electron', 'photon'])[3].ok, false);
  assert.ok(check([{ kind: 'quarkPair', quarks: ['up', 'down'] }, make('up')], [make('proton')]).every((c) => c.ok));
  assert.ok(check([], []).every((c) => c.ok && c.before === '0'));
  for (const c of check(['proton'], ['proton'])) assert.ok(ruleIds.has(c.rule));
});

test('texts are filled in, short, and without em dashes', () => {
  const ok = (text, max, what) => {
    assert.ok(text && text.length <= max, `${what}: ${text?.length} characters`);
    assert.ok(!/—|undefined/.test(text), what);
  };
  for (const r of RULES) { ok(r.name, 40, r.id); ok(r.short, 80, r.id); ok(r.text, 240, r.id); }
  for (const a of AREAS) { ok(a.name, 30, a.id); ok(a.text, 160, a.id); }
  for (const x of REACTIONS) { ok(x.name, 50, x.id); ok(x.text, 230, x.id); ok(x.where, 150, x.id); }
  for (const x of REFUSALS) { ok(x.name, 40, x.name); ok(x.text, 140, x.name); }
});
