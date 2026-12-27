// Everything besides the building lab: the atom viewer, the reactions, the simulations and the guide book.
// One thing is on show at a time, in the free space of the window, and the address remembers which.
import * as THREE from 'three';
import { KINDS, FLIES_AWAY, make } from './physics.js';
import { ELEMENTS, element, tablePlace } from './elements.js';
import { configuration, subshellName, cloudCharge, radiusAt, LETTER } from './orbitals.js';
import { buildVisual, animateVisual, snapshot, radiusOf, dispose, CLOUD } from './visuals.js';
import { el, button, row } from './controls.js';
import { SIMS as OTHER_SIMS } from './sims.js';
import { ZOOM } from './zoom.js';
import { SLOPE_SIM } from './slope.js';
import { QUANTUM } from './quantum.js';
import { CHAPTERS, PARTICLES } from './guide.js';
import { RULES, AREAS, REACTIONS, REFUSALS, READ, check } from './rules.js';

const { smoothstep } = THREE.MathUtils;
const SIMS = [ZOOM, ...OTHER_SIMS, SLOPE_SIM];
const ENTRIES = new Map(CHAPTERS.flatMap((c) => c.entries).map((e) => [e.id, e]));
// Reactions that the simulation of fusion and fission explains.
const ON_SLOPE = { 'deuteron+triton': 'plant', 'be8+helium4': 'star', 'u235+neutron': 'uranium', 'helium3+helium3': 'sun' };
// Atoms that can also be built in the lab.
const LAB_ATOM = new Map(Object.entries(KINDS).filter(([, k]) => k.parts?.e && k.parts.e === k.parts.Z && element(k.parts.Z).N === k.parts.N).map(([kind, k]) => [k.parts.Z, kind]));
const CLOUD_TEXT = [
  'A round cloud. The electron can be in any direction from the nucleus.',
  'Two lobes with an empty gap between them. The two colours are the two halves of the electron wave.',
  'Most of these have four lobes, like a clover. They fill up in metals such as iron and copper.',
];

export const mark = (link, on, word = 'true') => { if (on) link.setAttribute('aria-current', word); else link.removeAttribute('aria-current'); };

// Where the long zoom goes on when you zoom into this thing: a stop on the way, or the symbol of an atom.
function insideOf(item) {
  if (item.element) return element(item.element).symbol;
  const { kind } = item, parts = KINDS[kind]?.parts;
  if (parts?.e && parts.e === parts.Z && element(parts.Z).N === parts.N) return element(parts.Z).symbol;
  return { proton: 'proton', up: 'quark', water: 'water' }[kind] ?? null;
}

export function createExhibits({ root, panel, list, say, calm, takePoints, toLab, pointScale }) {
  let show = null; // { radius, frame, dispose, view }
  let time = 0;
  const atom = { Z: 6, shell: null, cut: false, real: false, all: false };

  const leave = () => { const points = show?.view ? snapshot(show.view, 3) : null; show?.dispose(); show = null; root.clear(); return points; };
  const scatter = () => Array.from({ length: 900 }, () => ({ p: new THREE.Vector3().randomDirection().multiplyScalar(5 + Math.random() * 6) }));

  // Points from whatever was on show stream into the new shape.
  function present(item, detail) {
    const points = leave() ?? takePoints();
    const view = buildVisual(item, points?.length ? points : scatter(), calm(), detail);
    let age = 0;
    root.add(view);
    show = {
      view, inside: insideOf(item), radius: radiusOf(item) * (item.element ? (item.single ? 1.08 : 0.86) : 1.05), tilt: null,
      frame(dt) {
        age += dt;
        const { u, halo } = view.userData;
        const still = calm();
        u.uMix.value = still ? 1 : Math.min(1, age / 1.3);
        u.uPx.value = pointScale();
        const glide = 1 - Math.exp(-(still ? 1e3 : 7) * dt);
        u.uCut.value += ((item.element && atom.cut ? 1 : 0) - u.uCut.value) * glide;
        view.userData.nucleus += ((item.element && atom.real ? 1e-4 : 1) - view.userData.nucleus) * glide;
        halo.material.opacity = 0.2 * smoothstep(age, 0.2, 1);
        animateVisual(view, still ? 3 : time, !still);
      },
      dispose() { root.remove(view); dispose(view); },
    };
  }

  const link = (text, href, current, extra) => { const a = el('a', { href, textContent: text }); if (current) a.setAttribute('aria-current', 'true'); if (extra) a.append(extra); return el('li', {}, a); };

  // ---------- atoms ----------
  function atomList() {
    const { symbol, Z } = element(atom.Z);
    const shells = configuration(Z);
    list.replaceChildren(link('Whole atom', `#atoms/${symbol}`, !atom.shell), ...shells.map((s) => {
      const name = subshellName(s);
      const item = link(`${name} cloud`, `#atoms/${symbol}/${name}`, atom.shell === name, el('small', { textContent: `${s.count} electron${s.count > 1 ? 's' : ''}` }));
      item.style.setProperty('--dot', CLOUD[s.l]);
      return item;
    }));
  }
  const table = el('div', { className: 'table' });
  for (const e of ELEMENTS) {
    const cell = el('a', { href: `#atoms/${e.symbol}`, textContent: e.symbol, title: e.name });
    cell.setAttribute('aria-label', e.name);
    [cell.style.gridColumn, cell.style.gridRow] = tablePlace(e.Z);
    table.append(cell);
  }
  const dots = el('p', { className: 'dots', textContent: 'Each dot is a place an electron could be, not a separate particle.' });
  const facts = el('p', { className: 'facts' });
  const cutButton = button('Cut open', (on) => { atom.cut = on; }, { pressed: false });
  const realButton = button('Real nucleus size', (on) => {
    atom.real = on;
    if (on) say('Where did it go?', 'A nucleus is tens of thousands of times smaller than its atom. If the atom were a football stadium, the nucleus would be a pea in the middle.');
    else describeAtom();
  }, { pressed: false });
  const allButton = button('All directions', (on) => { atom.all = on; describeAtom(); presentAtom(); }, { pressed: false });
  const presentAtom = () => present({ element: atom.Z, shell: atom.shell, single: !!atom.shell && !atom.all });
  const insideButton = button('Zoom inside', () => { location.hash = `#sims/zoom/${element(atom.Z).symbol}`; });
  const addButton = button('Add to lab', () => toLab([LAB_ATOM.get(atom.Z)]), { primary: true });

  function describeAtom() {
    const e = element(atom.Z);
    if (!atom.shell) return say(e.name, e.use);
    const config = configuration(e.Z);
    const shell = config.find((s) => subshellName(s) === atom.shell);
    const reach = (s) => radiusAt(s.n, s.l, cloudCharge(e.Z, config, s), 0.9);
    const zoom = Math.max(...config.map(reach)) / reach(shell);
    say(`${atom.shell} cloud of ${e.name.toLowerCase()}`, CLOUD_TEXT[LETTER.indexOf(atom.shell[1])] + (zoom > 1.3 ? ` Shown ${zoom < 10 ? zoom.toFixed(1) : Math.round(zoom)} times closer than the whole atom.` : ''));
  }
  function openAtom(symbol, shell) {
    const e = ELEMENTS.find((x) => x.symbol === symbol) ?? element(atom.Z);
    atom.Z = e.Z;
    atom.shell = configuration(e.Z).some((s) => subshellName(s) === shell) ? shell : null;
    atomList();
    for (const [i, cell] of [...table.children].entries()) mark(cell, i === e.Z - 1);
    facts.textContent = `${e.Z} proton${e.Z > 1 ? 's' : ''}, ${e.N} neutron${e.N === 1 ? '' : 's'}, ${e.Z} electron${e.Z > 1 ? 's' : ''}. Radius in a bond: about ${e.pm} picometres.`;
    addButton.hidden = !LAB_ATOM.has(e.Z);
    if (!table.isConnected) panel.replaceChildren(dots, table, facts, row(insideButton, cutButton, allButton, realButton, addButton));
    describeAtom();
    allButton.hidden = !atom.shell || atom.shell.endsWith('s');
    presentAtom();
  }

  // ---------- reactions and rules ----------
  const RULE = new Map(RULES.map((x) => [x.id, x]));
  const STORE = 'particle-lab-reactions';
  let done = new Set();
  try { done = new Set(JSON.parse(localStorage.getItem(STORE)) ?? []); } catch { /* start fresh */ }
  const part = (title, ...children) => [el('h3', { textContent: title }), ...children];
  const count = (list) => `${list.filter((x) => done.has(x.id)).length}/${list.length}`;
  function reactionList(current) {
    list.replaceChildren(
      link('All reactions', '#reactions', current === 'all', el('small', { textContent: count(REACTIONS) })),
      ...AREAS.map((a) => link(a.name, `#reactions/${a.id}`, current === a.id, el('small', { textContent: count(REACTIONS.filter((x) => x.area === a.id)) }))),
      link('The rules', '#reactions/rules', current === 'rules'));
  }
  // The name of a rule leads to the page of the guide that explains it.
  const ruleRow = (rule, extra) => el('li', {}, el('strong', {}, ENTRIES.has(READ[rule.id]) ? el('a', { href: `#guide/${READ[rule.id]}`, textContent: rule.name }) : rule.name), el('p', { textContent: extra ?? rule.short }));
  const rowOf = (x) => {
    const a = el('a', { href: `#reactions/${x.area}/${x.id}` }, el('strong', { textContent: x.name }), el('span', { className: 'equation', textContent: x.equation }));
    const item = el('li', { className: done.has(x.id) ? 'done' : '' }, a);
    if (done.has(x.id)) a.append(el('span', { className: 'hidden-text', textContent: ', done in your lab' }));
    return item;
  };
  function openReactions(areaId, id) {
    const x = REACTIONS.find((q) => q.id === id);
    const area = AREAS.find((q) => q.id === (x?.area ?? areaId));
    const article = el('article', {});
    if (areaId === 'rules') {
      article.append(el('h2', { textContent: 'The rules', tabIndex: -1 }), el('p', { className: 'lead', textContent: 'Every reaction in the lab obeys these rules. They come from measuring real particles.' }),
        el('ul', { className: 'rules' }, ...RULES.map((q) => ruleRow(q, q.text))),
        ...part('What does not work, and why', el('ul', { className: 'rules' }, ...REFUSALS.map((q) => ruleRow({ name: q.name }, `${q.text} Rule: ${RULE.get(q.rule)?.name.toLowerCase()}.`)))));
      present(make('proton'));
    } else if (x) {
      const books = check(x.inputs, x.products);
      const energy = x.energy ? [el('dt', { textContent: x.needsEnergy ? 'Energy needed' : 'Energy released' }), el('dd', { textContent: `${x.energy}. ${x.energy.endsWith('MeV') ? 'One MeV is a million eV. A burning carbon atom gives only about 4 eV.' : 'One eV is tiny. A photon of visible light carries about 1.6 to 3.3 eV.'}` })] : [];
      const often = x.rare ? [el('dt', { textContent: 'How often' }), el('dd', { textContent: 'Extremely rare in nature' })] : [];
      const table = el('table', {}, el('thead', {}, el('tr', {}, ...['Counted', 'Before', 'After'].map((t) => el('th', { textContent: t, scope: 'col' })))),
        el('tbody', {}, ...books.map((b) => el('tr', {}, el('th', { textContent: b.name, scope: 'row' }), el('td', { textContent: b.before }), el('td', { textContent: b.after })))));
      article.append(el('a', { className: 'back', href: `#reactions/${x.area}`, textContent: area.name }), el('h2', { textContent: x.name, tabIndex: -1 }), el('p', { className: 'equation big', textContent: x.equation }), el('p', { className: 'lead', textContent: x.text }),
        ...(x.lab?.length ? [row(button(done.has(x.id) ? 'Do it again' : 'Try it in the lab', () => toLab(x.lab), { primary: true }), ...(ON_SLOPE[x.id] ? [button('See why it gives energy', () => { location.hash = `#sims/energy-slope/${ON_SLOPE[x.id]}`; })] : []))] : []),
        ...part('What the symbols mean', el('dl', {}, ...[...new Set([...x.inputs, ...x.products])].flatMap((k) => [el('dt', { textContent: KINDS[k].symbol }), el('dd', { textContent: `${KINDS[k].name}. ${KINDS[k].about}` })]))),
        ...part('Rules at work', el('ul', { className: 'rules' }, ...x.rules.map((q) => ruleRow(RULE.get(q))))),
        ...part('Nothing gets lost', table), ...(x.steps?.length > 1 ? part('All steps in this group', el('ul', { className: 'steps' }, ...x.steps.map((q) => el('li', { textContent: q.equation }, ...(q.energy ? [el('span', { textContent: q.energy })] : []))))) : []),
        el('dl', {}, ...energy, ...(x.life ? [el('dt', { textContent: 'Average lifetime' }), el('dd', { textContent: x.life })] : []), ...often, el('dt', { textContent: 'Where' }), el('dd', { textContent: x.where })));
      present(make(x.type === 'pull' ? x.inputs[0] : x.products.find((k) => !FLIES_AWAY.has(k)) ?? x.products[0]));
    } else {
      const groups = area ? [area] : AREAS;
      article.append(el('h2', { textContent: area?.name ?? 'Reactions', tabIndex: -1 }), el('p', { className: 'lead', textContent: area?.text ?? 'Everything you can make happen in the lab. A filled dot means you have done it.' }),
        ...groups.flatMap((g) => [...(area ? [] : [el('h3', { textContent: g.name })]), el('ul', { className: 'reactions' }, ...REACTIONS.filter((q) => q.area === g.id).map(rowOf))]));
      const first = REACTIONS.find((q) => q.area === groups[0]?.id);
      present(make(first?.products.find((k) => !FLIES_AWAY.has(k)) ?? 'proton'));
    }
    reactionList(areaId === 'rules' ? 'rules' : area?.id ?? 'all');
    panel.replaceChildren(article);
    panel.scrollTop = 0;
  }

  // ---------- simulations and quantum experiments ----------
  const openSim = (section, all) => (id, at) => {
    const sim = all.find((s) => s.id === id) ?? all[0];
    leave();
    list.replaceChildren(...all.map((s) => link(s.name, `#${section}/${s.id}`, s === sim)));
    const box = el('div', { className: 'controls' });
    panel.replaceChildren(box);
    say(sim.title, sim.text);
    show = sim.create({ root, panel: box, say, calm, pointScale, at });
    const more = [...ENTRIES.values()].filter((e) => (section === 'quantum' ? e.quantum : e.sim) === sim.id).slice(0, 4);
    if (more.length) panel.append(el('article', {}, el('h3', { textContent: 'In the guide:' }), el('ul', { className: 'see' }, ...more.map((e) => link(e.name, `#guide/${e.id}`)))));
  };

  // ---------- guide ----------
  const search = el('input', { type: 'search', placeholder: 'Search the guide', autocomplete: 'off' });
  search.setAttribute('aria-label', 'Search the guide');
  let entry = null;
  function guideList() {
    const words = search.value.trim().toLowerCase();
    const groups = CHAPTERS.map((c) => {
      const hits = c.entries.filter((e) => !words || `${c.name} ${e.name} ${e.what} ${e.does} ${e.life} ${e.facts.flat().join(' ')}`.toLowerCase().includes(words));
      return hits.length ? el('li', { className: 'chapter' }, el('h2', { textContent: c.name }), el('ul', {}, ...hits.map((e) => link(e.name, `#guide/${e.id}`, e === entry)))) : null;
    }).filter(Boolean);
    list.replaceChildren(el('li', { className: 'search' }, search), ...(groups.length ? groups : [el('li', { textContent: 'Nothing found. Try a shorter word.' })]));
  }
  search.addEventListener('input', () => { guideList(); search.focus(); });
  // All known kinds of particles in one chart. Every box leads to its page.
  function particleChart() {
    const chart = el('div', { className: 'particles' }, ...['Matter, in three families', 'Forces and Higgs'].map((t, i) => { const h = el('span', { textContent: t }); h.style.gridColumn = i ? '4 / 6' : '1 / 4'; h.style.gridRow = 1; return h; }));
    for (const [symbol, name, column, line, group, page] of PARTICLES) {
      const box = el('a', { href: `#guide/${page}`, className: group }, el('b', {}, symbol[0], ...(symbol[1] ? [el('sub', { textContent: symbol[1] })] : [])), el('small', { textContent: name }));
      box.style.gridColumn = column; box.style.gridRow = line + 1;
      chart.append(box);
    }
    return chart;
  }
  function openEntry(id) {
    const fresh = !entry || !list.contains(search);
    entry = ENTRIES.get(id) ?? ENTRIES.values().next().value;
    if (fresh) guideList();
    else for (const a of list.querySelectorAll('a')) mark(a, a.hash === `#guide/${entry.id}`);
    list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    const e = entry;
    const section = (title, text) => part(title, el('p', { textContent: text }));
    const actions = [];
    if (e.lab) actions.push(button('Try it in the lab', () => toLab(e.lab), { primary: true }));
    const inside = insideOf(e.show.kind ? make(e.show.kind) : e.show);
    if (inside) actions.push(button('Zoom inside', () => { location.hash = `#sims/zoom/${inside}`; }));
    if (e.sim) actions.push(button('Open the simulation', () => { location.hash = `#sims/${e.sim}`; }));
    if (e.quantum) actions.push(button('Open the experiment', () => { location.hash = `#quantum/${e.quantum}`; }));
    if (e.show.element) actions.push(button('Open in atom viewer', () => { location.hash = `#atoms/${element(e.show.element).symbol}${e.show.shell ? `/${e.show.shell}` : ''}`; }));
    const table = el('dl', {}, ...e.facts.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
    const article = el('article', {}, el('h2', { textContent: e.name, tabIndex: -1 }), el('p', { className: 'lead', textContent: e.what }), ...(e.id === 'standard-model' ? [particleChart()] : []), ...section('What it does', e.does), ...section('In real life', e.life), table, ...(actions.length ? [row(...actions)] : []));
    if (e.see?.length) article.append(el('h3', { textContent: 'Read next' }), el('ul', { className: 'see' }, ...e.see.map((x) => link(ENTRIES.get(x).name, `#guide/${x}`))));
    panel.replaceChildren(article);
    panel.scrollTop = 0;
    if (!calm()) article.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.85,.25,1)' });
    present(e.show.kind ? make(e.show.kind) : { ...e.show, single: !!e.show.shell });
  }

  return {
    open(mode, a, b) {
      // The lists are rebuilt, so put the keyboard focus back where the person was.
      const [inList, inPanel] = [list, panel].map((x) => x.contains(document.activeElement));
      ({ reactions: openReactions, atoms: openAtom, sims: openSim('sims', SIMS), quantum: openSim('quantum', QUANTUM), guide: openEntry })[mode](a, b);
      list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (document.activeElement !== document.body) return;
      if (inList) list.querySelector('[aria-current]')?.focus();
      else if (inPanel) (panel.querySelector('article h2') ?? list.querySelector('[aria-current]'))?.focus();
    },
    close() { const points = leave(); panel.replaceChildren(); return points; },
    frame(dt) { time += dt; show?.frame(dt, time); },
    // Remember what has been done in the lab.
    did(id) { if (!id || done.has(id)) return; done.add(id); try { localStorage.setItem(STORE, JSON.stringify([...done])); } catch { /* private window */ } },
    // The long zoom handles zooming itself. Everywhere else the camera moves, and this says what lies deeper.
    zoom(f) { if (!show?.zoom) return false; show.zoom(f); return true; },
    reset() { show?.reset?.(); },
    get inside() { return show?.inside ?? null; },
    get radius() { return show?.radius ?? 3; },
    get tilt() { return show?.tilt; },
  };
}
