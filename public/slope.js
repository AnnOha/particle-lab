// Why joining small nuclei and splitting big ones both give energy: a slope of measured masses with iron at the bottom.
// The height is true (extra mass per particle). Sideways, nuclei stand by their width. All numbers come from masses.js.
import * as THREE from 'three';
import { choice, button, row } from './controls.js';
import { Kit, write, stroke } from './sims.js';
import { nucleusLayout, isProton } from './visuals.js';
import { ATOMS, SLOPE, REACTIONS, height, released, coalFor } from './masses.js';

const { min, max, cbrt, sin, abs, round, PI } = Math;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const [PROTON, NEUTRON, HIGH, LOW, LIGHT, COLD, INK, QUIET] = ['#ff7a63', '#bcc6ff', '#ffb45e', '#38d3f5', '#fff4cf', '#8fd0ff', '#eef2ff', '#a3b1dd'].map(rgb);
const css = (c, a = 1) => `rgb(${c.map((v) => round(v * 255)).join(' ')} / ${a})`;
const mix = (a, b, t) => a + (b - a) * t, blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const smooth = (t) => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };

const WIDE = 0.75, TOP = height('H1');
const acrossOf = (A) => -3.1 + (6.3 * (cbrt(A) - 1)) / (cbrt(238) - 1);
const upOf = (h) => -1.4 + h * 0.41;
const MEET = 1.1, CHANGE = 1.3, END = 3.4; // seconds: the nuclei come together, turn into the new ones, the light is gone

const TALES = {
  sun: { name: 'The Sun', go: 'Join', size: 0.13, title: 'Hydrogen in the Sun', text: 'Four hydrogen nuclei sit at the top of the slope. In the Sun they become one helium nucleus, in several steps. Press Join.',
    done: 'All the way down', after: 'Helium sits far lower. 0.7% of the mass is gone: it became light, motion and neutrinos. On the way, two protons turned into neutrons.' },
  plant: { name: 'Fusion plant', go: 'Join', size: 0.13, title: 'Fuel for fusion', text: 'Future power plants could join deuterium and tritium, two kinds of heavy hydrogen. They must be very hot, or their charges push them apart before they touch. Press Join.',
    done: 'Helium and a fast neutron', after: 'The new helium sits much lower than its parts. The neutron flies away with most of the energy. A power plant would catch it and make heat.' },
  star: { name: 'Old star', go: 'Join', size: 0.13, title: 'When the hydrogen is gone', text: 'Old stars join three helium nuclei. Helium already sits quite low, so guess: will this give much energy? Press Join.',
    done: 'A smaller step', after: 'Carbon sits only a little lower than helium. An old star gets less from this fuel, so it burns through its helium much faster.' },
  uranium: { name: 'Uranium', go: 'Split', size: 0.075, title: 'The other end', text: 'Uranium-235 sits a bit uphill too, because its 92 protons push each other apart. One slow neutron is enough to split it. Press Split.',
    done: 'Downhill the other way', after: 'Both pieces sit lower than uranium. The step is small, but 236 particles take it together. That is why one split gives so much energy.' },
  iron: { name: 'Iron', go: 'Join two', size: 0.075, title: 'The bottom', text: 'Iron-56 has less mass per particle than any other nucleus. Try to get energy out of it. Join two of them, or split one.' },
  join: { done: 'Uphill, so it costs', after: 'The new nucleus sits higher, so you have to put energy in. When the core of a heavy star has become iron, fusion cannot keep it hot. It collapses, and the star can explode.' },
  split: { done: 'Uphill again', after: 'The two pieces sit higher than iron. Splitting only gives energy for very big nuclei, and joining only for small ones. Iron is the end of both roads.' },
};

// Which particle goes where. Each one keeps its kind and takes the nearest free place, so nothing jumps across.
function plan(id, size) {
  const { from, to } = REACTIONS[id], big = from.reduce((a, b) => (ATOMS[b][1] > ATOMS[a][1] ? b : a));
  const place = (name) => { const [, A] = ATOMS[name]; return [acrossOf(A), upOf(height(name)) + (A > 1 ? nucleusLayout(A).reach : 1) * size + 0.03, 0]; };
  const inside = (name) => { const [Z, A] = ATOMS[name]; return A === 1 ? [[0, 0, 0, Z === 1]] : nucleusLayout(A).at.map((p, i) => [p.x * size, p.y * size, p.z * size, isProton(i, Z, A)]); };
  const wide = (name) => (ATOMS[name][1] > 1 ? nucleusLayout(ATOMS[name][1]).reach : 1) * size;
  const nuclei = from.filter((n) => n !== 'n'), split = nuclei.length === 1;
  // Before: side by side across the slope. They meet halfway between their places, or stay if there is only one.
  const homes = nuclei.map((name, i) => { const p = place(name); p[2] = split ? 0 : (i - (nuclei.length - 1) / 2) * max(0.42, wide(name) * 2.5); return p; });
  const middle = [0, 1, 2].map((k) => homes.reduce((s, p) => s + p[k], 0) / homes.length);
  if (!split) middle[1] += 0.12;
  const close = nuclei.map((name, i) => { const a = (i / nuclei.length) * 2 * PI + PI / 2, d = split ? 0 : wide(name) * (nuclei.length > 2 ? 1.15 : 0.95); return [middle[0], middle[1] + (nuclei.length > 2 ? sin(a) * d : 0), middle[2] + Math.cos(a - (nuclei.length > 2 ? 0 : PI / 2)) * d]; });
  const parts = [];
  nuclei.forEach((name, i) => inside(name).forEach(([x, y, z, proton]) => parts.push({ in: [x, y, z], home: homes[i], close: close[i], proton })));
  if (from.includes('n')) { const p = place(big), r = wide(big); parts.push({ in: [0, 0, 0], home: [p[0] + 0.5, p[1] + 0.25, 2.7], close: [p[0], p[1], r * 0.9], proton: false }); }

  const twins = to.length === 2 && to[0] === to[1];
  const pools = [true, false].map((kind) => parts.filter((p) => p.proton === kind).sort((a, b) => a.close[0] + a.in[0] - b.close[0] - b.in[0]));
  let free = 0;
  to.forEach((name, i) => {
    if (name === 'n') { // flies away
      const p = pools[1].shift(), a = free++ * 2.2 + (to.length > 2 ? 0.7 : 0.35);
      p.end = [middle[0] + Math.cos(a) * 3.2, middle[1] + abs(sin(a)) * 2 + 0.5, 2.2 - free * 0.7]; p.out = [0, 0, 0]; p.flies = true;
      return;
    }
    const end = place(name);
    if (split) end[2] = (i ? -1 : 1) * wide(name) * (twins ? 1.25 : 0.95);
    for (const [x, y, z, proton] of inside(name).sort((a, b) => a[0] - b[0])) {
      const p = pools[proton ? 0 : 1].shift() ?? pools[0].shift(); // in the Sun two protons turn into neutrons
      p.out = [x, y, z]; p.end = end; p.after = proton;
    }
  });
  const ends = to.filter((x) => x !== 'n').map(place), goal = [0, 1, 2].map((k) => ends.reduce((s, p) => s + p[k], 0) / ends.length);
  return { parts, middle, goal, energy: released(REACTIONS[id]) };
}

function energySlope({ root, panel, say, calm, at }) {
  const stage = new THREE.Group(), kit = new Kit(stage), LINES = 7, SPARKS = 46;
  const road = SLOPE.map((name) => [acrossOf(ATOMS[name][1]), upOf(height(name)), blend(LOW, HIGH, min(1, height(name) / TOP) ** 0.45), name]);

  root.add(stage);
  stage.position.x = innerWidth > 900 ? 0.3 : 0; // beside the list there is more room on the right

  // The slope: a faint sheet, lines along it, and a glowing dot for every measured nucleus.
  const sheet = kit.own(new THREE.BufferGeometry());
  sheet.setAttribute('position', new THREE.Float32BufferAttribute(road.flatMap(([x, y]) => [x, y, -WIDE, x, y, WIDE]), 3));
  sheet.setAttribute('color', new THREE.Float32BufferAttribute(road.flatMap(([, , c]) => [...c, ...c]), 3));
  sheet.setIndex(road.slice(1).flatMap((_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]));
  kit.add(new THREE.Mesh(sheet, kit.own(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }))), 0);
  const lines = kit.ribbons(LINES * (road.length - 1) + road.length + 2, 1);
  let n = 0;
  for (let k = 0; k < LINES; k++) for (let i = 1; i < road.length; i++) {
    const z = mix(-WIDE, WIDE, k / (LINES - 1)), [a, b] = [road[i - 1], road[i]], edge = k === 0 || k === LINES - 1;
    lines.put(n++, a[0], a[1], z, b[0], b[1], z, edge ? 0.026 : 0.014, b[2], edge ? 0.85 : 0.3);
  }
  for (const [x, y, c] of road) lines.put(n++, x, y, -WIDE, x, y, WIDE, 0.012, c, 0.28);
  const spots = kit.balls(road.length, true, 1);
  road.forEach(([x, y, c], i) => spots.put(i, x, y, WIDE, 0.085, c, 0.9));
  // The upright scale at the left.
  const left = acrossOf(1) - 0.45;
  lines.put(n++, left, upOf(0), 0, left, upOf(TOP), 0, 0.014, QUIET, 0.7);
  lines.put(n++, left, upOf(TOP), 0, left, upOf(TOP) + 0.12, 0, 0.03, QUIET, 0.7, 0);
  kit.label('Height: mass per particle', left, upOf(0) - 0.62, 0, { color: QUIET, px: 13, center: [0.4, 0.5] });
  for (const [name, text, dy] of [['He4', 'Helium', -0.24], ['Fe56', 'Iron', -0.26], ['U238', 'Uranium', -0.26]]) {
    const [x, y] = road[SLOPE.indexOf(name)];
    kit.label(text, x, y + dy, WIDE + 0.05, { center: [0.5, 0.5] });
  }
  kit.label('Hydrogen', road[0][0] + 0.3, road[0][1], -WIDE, { center: [0, 0.5] });

  const balls = kit.balls(236 * 2, false, 2, true), glows = kit.balls(SPARKS + 1, true, 4), rays = kit.ribbons(SPARKS, 3);
  const ways = Array.from({ length: SPARKS }, () => new THREE.Vector3().randomDirection());
  const plans = new Map(), numbers = new Map();
  let id = 'sun', kind = 'sun', move = null, time = 0, going = false, told = true, drawn = false;

  function draw() {
    const { size } = TALES[kind], t = time, together = smooth(t / MEET), change = smooth((t - MEET) / CHANGE), fly = max(0, t - MEET - 0.25);
    const shake = move.energy > 100 && t > MEET * 0.7 && t < MEET + 0.5 ? sin(t * 26) * 0.05 : 0; // uranium stretches like a drop before it breaks
    move.parts.forEach((p, i) => {
      const at = [0, 1, 2].map((k) => {
        const start = mix(p.home[k], p.close[k], together) + p.in[k] * (k === 0 ? 1 + shake * 3 : 1 - shake);
        return p.flies ? mix(start, p.end[k], smooth(fly / 1.6)) : mix(start, p.end[k] + p.out[k], change);
      });
      if (!split && !p.flies) at[1] += sin(change * PI) * 0.12;
      const gone = p.flies ? smooth((fly - 0.8) / 0.8) : 0, from = p.proton ? PROTON : NEUTRON, to = p.flies ? NEUTRON : p.after ? PROTON : NEUTRON;
      balls.put(i, ...at, size * (1 - gone), change > 0 ? blend(from, to, change) : from);
    });
    // A pale copy stays where they came from, so the height can be compared.
    const count = move.parts.length, stays = smooth(together) * 0.2;
    move.parts.forEach((p, i) => { if (p.home[2] > 2) balls.hide(count + i, count + i + 1); else balls.put(count + i, p.home[0] + p.in[0], p.home[1] + p.in[1], p.home[2] + p.in[2], size, p.proton ? PROTON : NEUTRON, stays); });
    balls.hide(count * 2);
    // Light flies out when energy is free. It comes in when the change costs energy.
    const pays = move.energy < 0, u = (t - (pays ? MEET * 0.3 : MEET + 0.1)) / 1.5, on = u > 0 && u < 1, [x, y, z] = move.middle;
    const many = round(SPARKS * min(1, 0.35 + abs(move.energy) / 60));
    if (on) ways.forEach((w, i) => {
      if (i >= many) { rays.hide(i, i + 1); glows.hide(i, i + 1); return; }
      const far = 0.15 + (pays ? 1 - u : u) * (1.5 + (i % 5) * 0.28), back = max(0.1, far - 0.4), a = sin(u * PI), c = pays ? COLD : LIGHT;
      rays.put(i, x + w.x * back, y + w.y * back, z + w.z * back, x + w.x * far, y + w.y * far, z + w.z * far, 0.03, c, pays ? a : 0, pays ? 0 : a);
      glows.put(i, x + w.x * far, y + w.y * far, z + w.z * far, 0.07, c, a);
    }); else { rays.hide(); glows.hide(0, SPARKS); }
    const flash = on ? sin(min(1, u * 1.6) * PI) : 0;
    glows.put(SPARKS, x, y, z, 1.1, pays ? COLD : LIGHT, flash * (pays ? 0.3 : 0.65));
    const label = numbers.get(id);
    if (label) { label.visible = t > MEET + 0.5; label.material.opacity = smooth((t - MEET - 0.5) / 0.4); }
  }
  let split = false;
  function load(next) { // put the nuclei of this reaction at their places
    numbers.get(id) && (numbers.get(id).visible = false);
    id = next; time = 0; going = false; told = true; drawn = false;
    split = REACTIONS[id].from.filter((x) => x !== 'n').length === 1;
    if (!plans.has(id)) {
      const p = plan(id, TALES[kind].size);
      plans.set(id, p);
      numbers.set(id, kit.label(`${p.energy > 0 ? 'Gives' : 'Costs'} ${abs(p.energy).toFixed(1)} MeV`, p.goal[0], p.goal[1] + (p.parts.length > 200 ? 0.95 : p.parts.length > 20 ? 0.7 : 0.6), 0, { px: 18, color: p.energy > 0 ? LIGHT : COLD, center: [p.parts.length < 20 ? 0 : 0.5, 0.5] }));
      numbers.get(id).visible = false;
    }
    move = plans.get(id);
  }
  function go(next) { load(next); going = true; told = false; if (calm()) time = END; }
  function choose(next) {
    kind = next;
    load(kind === 'iron' ? 'join' : kind);
    const tale = TALES[kind];
    first.textContent = tale.go; second.hidden = kind !== 'iron';
    say(tale.title, tale.text);
    fuel.dirty = true;
  }

  const fuel = kit.chart(116, (pen, w) => {
    const list = ['sun', 'plant', 'uranium', 'star'], most = coalFor(REACTIONS.sun) / 1000, x0 = 92, x1 = w - 62;
    write(pen, kind === 'iron' ? 'Iron is no fuel. It only costs energy.' : 'Coal you need to match 1 kg of this fuel', 0, 13, { color: css(INK), weight: 500, size: 14 });
    list.forEach((k, i) => {
      const y = 34 + i * 23, tonnes = coalFor(REACTIONS[k]) / 1000, here = k === kind;
      write(pen, TALES[k].name, 0, y + 5, { color: css(here ? INK : QUIET), weight: here ? 500 : 380 });
      stroke(pen, css(here ? HIGH : QUIET, here ? 1 : 0.55), 10, () => { pen.moveTo(x0, y); pen.lineTo(x0 + (tonnes / most) * (x1 - x0), y); });
      write(pen, `${(round(tonnes / 100) * 100).toLocaleString('en-US')} t`, x0 + (tonnes / most) * (x1 - x0) + 8, y + 5, { color: css(here ? INK : QUIET) });
    });
  }, `Coal with the same energy as 1 kilogram of fuel: ${['sun', 'plant', 'uranium', 'star'].map((k) => `${TALES[k].name} ${round(coalFor(REACTIONS[k]) / 1e5) * 100} tonnes`).join(', ')}`);

  const first = button('Join', () => go(kind === 'iron' ? 'join' : kind), { primary: true });
  const second = button('Split one', () => go('split'), { primary: true });
  const why = button('Why this shape?', () => say('Neighbours against charge', 'Each particle pulls on its neighbours. In a small nucleus most have few neighbours. In a very big one, all the protons push each other apart. Iron has the best balance.'));
  const menu = choice({ label: 'Reaction', options: ['sun', 'plant', 'star', 'iron', 'uranium'].map((k) => [k, TALES[k].name]), value: kind, onChange: choose });
  panel.append(menu.row, row(first, second, why), fuel.canvas);
  const wanted = ['plant', 'star', 'iron', 'uranium'].includes(at) ? at : null;
  if (wanted) { menu.set(wanted); choose(wanted); } else { load('sun'); second.hidden = true; }

  return {
    radius: 3.35, tilt: [0.32, -0.42],
    frame(dt) {
      if (going) {
        time = min(END, time + dt);
        if (!told && time > MEET + 0.9) {
          told = true;
          const tale = TALES[id];
          say(tale.done, tale.after);
        }
        if (time >= END) going = false;
        drawn = false;
      }
      if (!drawn) { draw(); drawn = true; }
      kit.flush(dt);
    },
    dispose() { kit.dispose(); root.remove(stage); },
  };
}

export const SLOPE_SIM = { id: 'energy-slope', name: 'Fusion and fission', title: 'Downhill gives energy', text: 'The lower a nucleus sits, the less mass each of its particles has. The rest is set free as energy. From both ends, the way down leads to iron. Press Join.', create: energySlope };
