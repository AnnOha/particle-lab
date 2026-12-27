// The list of physics rules, the parts of physics, and every reaction the lab can do.
// The reactions come straight from EVENTS in physics.js, so this list can never disagree with the lab.
import { KINDS, EVENTS, info, make } from './physics.js';

const rule = (id, name, short, text) => ({ id, name, short, text });
export const RULES = [
  rule('charge', 'Charge stays the same', 'Add up plus and minus before and after. The total never changes.', 'You cannot make or destroy electric charge. When a new negative particle appears, a positive one appears with it.'),
  rule('quarks', 'The quark count stays the same', 'Quarks minus antiquarks never changes.', 'A quark counts +1 and an antiquark counts −1. A proton counts 3, a pion counts 0. This is why a proton cannot simply disappear. Physicists divide by three and call it the baryon number.'),
  rule('lepton', 'The lepton count stays the same', 'Electrons, muons and neutrinos are counted too.', 'Leptons are the particles that do not feel the strong force: electrons, muons, taus and neutrinos. Each counts +1, and its antimatter twin counts −1. When a new electron appears, an antineutrino or a positron comes with it.'),
  rule('muon', 'The muon family is counted', 'Muons and muon neutrinos have their own count.', 'A muon can only disappear if a muon neutrino takes its place. Only flying neutrinos are known to break this rule: on a long way, one type can turn into another.'),
  rule('energy', 'Mass turns into energy', 'E = mc². If the products are lighter, energy is set free.', 'If the products weigh less than the start, the missing mass leaves as motion and light. If they weigh more, somebody has to bring energy in.'),
  rule('lighter', 'Decay goes to lighter things', 'A particle can only decay into things that weigh less in total.', 'A heavy particle falls apart if lighter ones can balance every count. The mass left over becomes motion. The lightest have nowhere to go: nobody has ever seen an electron or a proton decay.'),
  rule('momentum', 'Spare energy needs a way out', 'When two things become one, something must carry energy away.', 'Two things that join would fly apart again if they kept their energy. Often a photon takes it away. In chemistry, a molecule nearby usually takes it.'),
  rule('confinement', 'Quarks are never alone', 'Quarks always stay in groups.', 'Nearly always, quarks come in threes, or as a quark with an antiquark. CERN has also found rare groups of four and five. Their force does not get weaker with distance. Pull hard, and the energy makes new quarks. This is called confinement.'),
  rule('strong', 'The strong force', 'Holds quarks together, and protons and neutrons in a nucleus.', 'Between quarks it does not fade with distance, so quarks never get out. Outside a proton only a leftover part is felt. It holds nuclei together, but only when protons and neutrons almost touch.'),
  rule('electric', 'The electric force', 'Opposite charges attract. Equal charges push each other away.', 'It pulls electrons to nuclei and holds atoms and molecules together. It also pushes nuclei apart, and this makes fusion difficult.'),
  rule('weak', 'The weak force', 'The only force that changes one type of quark into another.', 'It can turn a down quark into an up quark, so a neutron becomes a proton. It is slow. Many particles live long enough to be seen only because they must wait for it.'),
  rule('levels', 'Fixed energy levels', 'Electrons in an atom can only have certain energies.', 'When an electron settles into an atom, it gives off light with an exact energy. Every kind of atom has its own set of energies, like a fingerprint.'),
  rule('shells', 'Full shells do not bond', 'Atoms share or swap electrons until their outer shell is full.', 'Hydrogen is full with 2 electrons, carbon, nitrogen and oxygen with 8. Then no more bonds form. Helium and neon are full from the start.'),
  rule('antimatter', 'Matter meets antimatter', 'A particle and its antiparticle destroy each other.', 'All of their mass turns into energy. It leaves as light, or as new particles in pairs of matter and antimatter.'),
  rule('tunnel', 'Tunnelling', 'Tiny particles can get through a barrier they cannot climb.', 'Protons in the Sun are too slow to beat their electric push. Quantum physics gives them a small chance to get through anyway. Without it, the Sun would not shine.'),
];

// The guide entry that explains each rule.
export const READ = { charge: 'conservation-laws', quarks: 'quarks-leptons-hadrons', lepton: 'quarks-leptons-hadrons', muon: 'muon', energy: 'energy-and-mass', momentum: 'conservation-laws', confinement: 'gluon', strong: 'strong-force', electric: 'electromagnetic-force', weak: 'weak-force', levels: 'light-and-colour', shells: 'electron-shells', antimatter: 'annihilation', tunnel: 'how-stars-build-elements', lighter: 'half-life' };

const area = (id, name, text) => ({ id, name, text });
export const AREAS = [
  area('quarks', 'Quarks and hadrons', 'Quarks join and make hadrons, which are particles made of quarks. Protons and neutrons are hadrons.'),
  area('decays', 'Particle decays', 'Most particles do not last. They turn into lighter ones, often through the weak force.'),
  area('antimatter', 'Antimatter', 'Every particle of matter has an antimatter twin. If one has a charge, the other has the opposite charge. When they meet, they destroy each other.'),
  area('stars', 'Fusion in stars', 'Stars press small nuclei together until they join. This makes starlight and most of the elements.'),
  area('nuclear', 'Nuclear reactions', 'Nuclei catch, swap or lose protons and neutrons. People use this for power, medicine and finding the age of things.'),
  area('atoms', 'Atoms and ions', 'Electrons settle around nuclei. An ion is an atom with too many or too few electrons.'),
  area('chemistry', 'Chemistry', 'Atoms share or swap their outer electrons and become molecules.'),
];

const count = (kinds) => [...new Set(kinds)].map((kind) => {
  const n = kinds.filter((x) => x === kind).length;
  return `${n > 1 ? `${n} ` : ''}${KINDS[kind].symbol}`;
}).join(' + ');
export const equation = (inputs, products) => `${count(inputs)} → ${count(products)}`;

const repeat = (kind, n) => Array(n).fill(kind);
const FROM_NUCLEUS = { li7: 'Phone and car batteries work with lithium.', be9: 'Beam pipes at CERN are made of beryllium.', b11: 'Boron makes oven glass strong.', c12: 'All living things are built on carbon.', n14: 'Most of the air is nitrogen.', o16: 'You breathe oxygen.', f19: 'Toothpaste contains a little fluorine, bound to other atoms.', ne20: 'Neon glows red-orange in shop signs.', na23: 'Street lamps with sodium shine yellow.', cl35: 'Chlorine is half of table salt.' };

// Entries whose events belong together. inputs and products are the sum of all steps.
const TOGETHER = {
  methane: { name: 'Methane, step by step', inputs: ['c12e6', ...repeat('hydrogen', 4)], products: ['ch4'], energy: '17.0 eV', text: 'Carbon takes one hydrogen after another: CH, CH₂, CH₃ and then CH₄. With four shared pairs its outer shell is full.', where: 'Methane is the main part of natural gas. Titan, a moon of Saturn, has lakes of it.' },
  ammonia: { name: 'Ammonia, step by step', inputs: ['n14e7', ...repeat('hydrogen', 3)], products: ['nh3'], energy: '12.0 eV', text: 'Nitrogen takes one hydrogen after another: NH, NH₂ and then NH₃. With three shared pairs its outer shell is full.', where: 'On the metal surface inside a fertiliser factory. Fritz Haber found out how.' },
  water: { name: 'Water, step by step', inputs: ['hydrogen', 'hydrogen', 'o16e8'], products: ['water'], energy: '9.5 eV', text: 'Oxygen shares one pair of electrons with each hydrogen. First you get OH, then water.', where: 'In flames, and on icy dust in space.' },
  'carbon-cycle': { name: 'The carbon cycle in stars', inputs: ['c12', ...repeat('proton', 4)], products: ['c12', 'helium4', 'positron', 'positron', 'neutrino', 'neutrino', ...repeat('photon', 3)], energy: '24.7 MeV', text: 'Carbon takes in four protons, one after another, and gives back one helium nucleus. At the end you have your carbon again. On the way, two nuclei decay by themselves, so wait for them.', where: 'The main energy source of stars heavier than the Sun. Found by Hans Bethe and Carl von Weizsäcker in the late 1930s.', rules: ['strong', 'weak', 'energy', 'tunnel'] },
  'build-nucleon': { name: 'Three quarks make a proton or a neutron', text: 'Two up and one down make a proton: 2/3 + 2/3 − 1/3 = 1. One up and two down make a neutron: 2/3 − 1/3 − 1/3 = 0.' },
  'decay-sigma': { name: 'Sigma decays', text: 'The strange quark becomes an up or a down quark. A proton or a neutron and a pion are left.' },
  'decay-xi': { name: 'Xi decays', where: 'Seen at accelerators. Physicists call the Xi the cascade particle, because it decays step by step.' },
};

// All events with the same id become one entry. `steps` holds each single reaction behind it.
const groups = new Map();
for (const x of EVENTS) groups.set(x.id, [...(groups.get(x.id) ?? []), x]);
export const REACTIONS = [...groups].map(([id, events]) => {
  const first = events[0];
  const entry = {
    id, area: first.area, name: first.name, inputs: first.inputs, products: first.products,
    equation: equation(first.inputs, first.products), energy: first.needs ?? first.energy, needsEnergy: Boolean(first.needs),
    text: first.text, rules: first.rules, where: first.where, lab: first.lab ?? first.inputs, type: first.type, rare: Boolean(first.rare), life: first.life,
    steps: events.map((x) => ({ inputs: x.inputs, products: x.products, equation: equation(x.inputs, x.products), energy: x.needs ?? x.energy, needsEnergy: Boolean(x.needs) })),
  };
  const nucleus = id.match(/^electrons-([a-z]+\d+)$/)?.[1];
  if (id in TOGETHER) {
    const whole = { ...entry, ...TOGETHER[id] };
    return { ...whole, equation: equation(whole.inputs, whole.products), lab: TOGETHER[id].inputs ?? entry.lab };
  }
  if (!nucleus) return entry;
  // A heavier element catches its electrons one by one. Shown as one line, from the bare nucleus to the neutral atom.
  const all = events.length;
  const atom = `${nucleus}e${all}`;
  const inputs = [nucleus, ...repeat('electron', all)];
  const products = [atom, ...repeat('photon', all)];
  const start = Math.max(0, all - 8); // chlorine starts with a few electrons already in place
  const least = events.at(-1).energy.replace(' eV', '');
  return {
    ...entry, inputs, products, equation: equation(inputs, products), energy: `${least} to ${events[0].energy}`,
    text: `The nucleus catches ${all} electrons, one after another. The first one is held most tightly, and the last one most weakly.`,
    rules: ['electric', 'levels', 'shells'], where: FROM_NUCLEUS[nucleus],
    lab: [start ? `${nucleus}e${start}` : nucleus, ...repeat('electron', all - start)],
  };
}).sort((a, b) => AREAS.findIndex((x) => x.id === a.area) - AREAS.findIndex((x) => x.id === b.area));
export const reaction = (id) => REACTIONS.find((x) => x.id === id);

// Things people try that do not work, and the rule that forbids them.
const refuse = (name, inputs, ruleId, text) => ({ name, inputs, rule: ruleId, text });
export const REFUSALS = [
  refuse('Two electrons', ['electron', 'electron'], 'electric', 'Both are negative, so they push each other away.'),
  refuse('A quark and an electron', ['up', 'electron'], 'strong', 'Electrons do not feel the strong force, so a quark cannot hold them.'),
  refuse('A fourth quark', ['proton', 'up'], 'confinement', 'Three quarks are a complete set. An extra one finds no place.'),
  refuse('Two quarks and one antiquark', ['up', 'up', 'antidown'], 'confinement', 'This group cannot stay together. It needs one more antiquark, or a different mix: three quarks, or one quark with one antiquark.'),
  refuse('Two neutrons', ['neutron', 'neutron'], 'strong', 'The strong force pulls, but not quite enough to hold two neutrons together.'),
  refuse('Helium and one more proton', ['helium4', 'proton'], 'strong', 'No nucleus with five protons and neutrons holds together. This is one reason why stars need three heliums to go on.'),
  refuse('Helium and one more neutron', ['helium4', 'neutron'], 'strong', 'No nucleus with five protons and neutrons holds together.'),
  refuse('Helium and hydrogen atoms', ['helium', 'hydrogen'], 'shells', 'Helium already has a full shell. It does not want to share.'),
  refuse('Neon and oxygen atoms', ['ne20e10', 'o16e8'], 'shells', 'Neon has a full outer shell, so it makes no bond with oxygen.'),
  refuse('Water and methane', ['water', 'ch4'], 'shells', 'Every atom in both molecules already has a full outer shell.'),
  refuse('A third electron for helium', ['helium', 'electron'], 'levels', 'The only low energy level of helium is full with two electrons.'),
  refuse('Two uranium nuclei', ['u235', 'u235'], 'electric', 'Each one has 92 positive charges, so they push each other away with great force.'),
];

const QUANTITIES = [['charge', 'Charge', 'charge'], ['quarks', 'Quark count', 'baryon'], ['lepton', 'Lepton count', 'lepton'], ['muon', 'Muon family', 'mu']];
const number = (n, thirds, sign) => {
  const size = Math.abs(n);
  const text = thirds && size % 3 ? `${size}/3` : `${thirds ? size / 3 : size}`;
  return n < 0 ? `−${text}` : n > 0 && sign ? `+${text}` : text;
};
const sum = (values, thirds) => {
  const total = values.reduce((s, x) => s + x, 0);
  const show = (n) => number(n, thirds, thirds);
  if (values.length < 2) return show(total);
  return `${values.map((n, i) => (i && (n < 0 || (thirds && n)) ? `(${show(n)})` : show(n))).join(' + ')} = ${show(total)}`;
};
// The bookkeeping of one reaction. Takes kinds ('proton') or items ({ kind }).
// before and after are ready to show, for example "+1 + (−1) = 0". ok is true when both totals are equal.
export function check(inputs, products) {
  const values = (list, field) => list.map((x) => info(typeof x === 'string' ? make(x) : x)[field] ?? 0);
  return QUANTITIES.map(([id, name, field]) => {
    const [a, b] = [values(inputs, field), values(products, field)];
    const thirds = field === 'charge';
    const total = (list) => list.reduce((s, x) => s + x, 0);
    return { rule: id, name, before: sum(a, thirds), after: sum(b, thirds), ok: total(a) === total(b) };
  });
}
