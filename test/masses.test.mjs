import test from 'node:test';
import assert from 'node:assert/strict';
import { ATOMS, SLOPE, REACTIONS, height, released, massLost, coalFor, particles } from '../public/masses.js';
import { REACTIONS as LAB } from '../public/rules.js';

const near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('nothing gets lost: the same number of particles on both sides, and charge where no proton changes', () => {
  for (const [id, { from, to }] of Object.entries(REACTIONS)) {
    assert.equal(particles(from), particles(to), id);
    const charge = (names) => names.reduce((s, n) => s + ATOMS[n][0], 0);
    assert.equal(charge(from) - charge(to), id === 'sun' ? 2 : 0, id); // the Sun makes two positrons
  }
});

test('energies agree with the known values', () => {
  near(released(REACTIONS.sun), 26.73, 0.01);
  near(released(REACTIONS.plant), 17.59, 0.01);
  near(released(REACTIONS.star), 7.275, 0.005);
  near(released(REACTIONS.uranium), 173.3, 0.1);
  near(massLost(REACTIONS.sun), 0.0071, 0.0001);
});

test('the lab and the slope name the same energy', () => {
  const of = (inputs) => parseFloat(LAB.find((r) => [...r.inputs].sort().join() === [...inputs].sort().join()).energy);
  near(released(REACTIONS.plant), of(['deuteron', 'triton']), 0.1);
  near(released(REACTIONS.uranium), of(['u235', 'neutron']), 0.5);
});

test('iron-56 is the lowest, and from iron every way costs energy', () => {
  for (const name of Object.keys(ATOMS)) if (name !== 'Fe56') assert.ok(height(name) > 0, name);
  near(released(REACTIONS.join), -43.6, 0.1);
  near(released(REACTIONS.split), -26.9, 0.1);
});

test('both ends lie higher than the middle', () => {
  const order = ['H1', 'H2', 'H3', 'He4', 'C12', 'O16', 'Ca40', 'Fe56'].map(height), back = ['Fe56', 'Kr92', 'Ba141', 'U235', 'U238'].map(height);
  order.forEach((h, i) => i && assert.ok(h < order[i - 1]));
  back.forEach((h, i) => i && assert.ok(h > back[i - 1]));
  SLOPE.forEach((name, i) => i && assert.ok(ATOMS[name][1] > ATOMS[SLOPE[i - 1]][1], name));
});

test('fuel per kilogram: fusion beats fission, and both beat coal thousands of times', () => {
  const { sun, plant, uranium, star } = Object.fromEntries(Object.entries(REACTIONS).map(([k, r]) => [k, coalFor(r)]));
  assert.ok(sun > plant && plant > uranium && uranium > star && star > 1e6);
  near(plant / 1e6, 11.5, 0.2); // 3.4e14 joules per kg
  near(uranium / 1e6, 2.4, 0.1);
});
