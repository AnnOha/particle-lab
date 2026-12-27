// Particle rules. No graphics in here, so everything can be tested on its own.
// charge and baryon number are counted in thirds, so quarks stay whole numbers.
// Baryon number in thirds is simply the number of quarks minus the number of antiquarks.
//
// Sources: nuclear masses from NIST / AME2020, hadrons from the Particle Data Group (2026), ionisation energies
// from the NIST Atomic Spectra Database, molecules from the Active Thermochemical Tables 1.228 at 0 K
// (LiH from laser spectroscopy, NaCl from NIST-JANAF).

// mu counts particles of the muon family, which nature keeps track of separately.
const k = (name, symbol, charge, baryon, lepton, about, more) => ({ name, symbol, charge, baryon, lepton, mu: 0, about, ...more });

export const KINDS = {
  up: k('Up quark', 'u', 2, 1, 0, 'Charge +2/3. In nature it is always locked inside a bigger particle.'),
  down: k('Down quark', 'd', -1, 1, 0, 'Charge −1/3. In nature it is always locked inside a bigger particle.'),
  strange: k('Strange quark', 's', -1, 1, 0, 'Like a down quark, but about 20 times heavier. Particles that contain it do not last long.'),
  antiup: k('Anti-up quark', 'u̅', -2, -1, 0, 'The antimatter twin of the up quark.'),
  antidown: k('Anti-down quark', 'd̅', 1, -1, 0, 'The antimatter twin of the down quark.'),
  antistrange: k('Anti-strange quark', 's̅', 1, -1, 0, 'The antimatter twin of the strange quark.'),
  electron: k('Electron', 'e⁻', -3, 0, 1, 'Light, negative, and found around every atom.'),
  positron: k('Positron', 'e⁺', 3, 0, -1, 'The antimatter twin of the electron.'),
  photon: k('Photon', 'γ', 0, 0, 0, 'A particle of light.'),
  muon: k('Muon', 'μ⁻', -3, 0, 1, 'A heavy cousin of the electron. Thousands pass through you every minute.', { mu: 1 }),
  antimuon: k('Antimuon', 'μ⁺', 3, 0, -1, 'The antimatter twin of the muon.', { mu: -1 }),
  neutrino: k('Neutrino', 'ν', 0, 0, 1, 'Almost nothing stops it. It can fly through the whole Earth.'),
  antineutrino: k('Antineutrino', 'ν̅', 0, 0, -1, 'The antimatter twin of the neutrino.'),
  muonNeutrino: k('Muon neutrino', 'νμ', 0, 0, 1, 'The neutrino that belongs to the muon.', { mu: 1 }),
  muonAntineutrino: k('Muon antineutrino', 'ν̅μ', 0, 0, -1, 'The antimatter twin of the muon neutrino.', { mu: -1 }),

  proton: k('Proton', 'p', 3, 3, 0, 'Two up quarks and one down quark.'),
  neutron: k('Neutron', 'n', 0, 3, 0, 'One up quark and two down quarks. A neutron alone lasts only about 15 minutes. In this lab it waits a few minutes, so you can build with it.'),
  deltaPlusPlus: k('Delta++', 'Δ⁺⁺', 6, 3, 0, 'Three up quarks. A real particle, but it falls apart almost instantly.'),
  deltaMinus: k('Delta−', 'Δ⁻', -3, 3, 0, 'Three down quarks. A real particle, but it falls apart almost instantly.'),
  lambda: k('Lambda', 'Λ⁰', 0, 3, 0, 'Up, down and strange. Like a neutron in which one down quark became strange.'),
  sigmaPlus: k('Sigma+', 'Σ⁺', 3, 3, 0, 'Two up quarks and one strange quark.'),
  sigmaMinus: k('Sigma−', 'Σ⁻', -3, 3, 0, 'Two down quarks and one strange quark.'),
  xiZero: k('Neutral Xi', 'Ξ⁰', 0, 3, 0, 'One up quark and two strange quarks.'),
  xiMinus: k('Xi−', 'Ξ⁻', -3, 3, 0, 'One down quark and two strange quarks.'),
  omegaMinus: k('Omega−', 'Ω⁻', -3, 3, 0, 'Three strange quarks. It was predicted first and found two years later.'),
  antiproton: k('Antiproton', 'p̅', -3, -3, 0, 'The antimatter twin of the proton. CERN makes and stores these.'),
  antineutron: k('Antineutron', 'n̅', 0, -3, 0, 'The antimatter twin of the neutron. It has no charge, but its quarks are antiquarks.'),
  piPlus: k('Pion+', 'π⁺', 3, 0, 0, 'An up quark with an anti-down quark.'),
  piMinus: k('Pion−', 'π⁻', -3, 0, 0, 'A down quark with an anti-up quark.'),
  piZero: k('Neutral pion', 'π⁰', 0, 0, 0, 'A mix of two pairs: up with anti-up, and down with anti-down. It quickly turns into light.'),
  kaonPlus: k('Kaon+', 'K⁺', 3, 0, 0, 'An up quark with an anti-strange quark.'),
  kaonMinus: k('Kaon−', 'K⁻', -3, 0, 0, 'A strange quark with an anti-up quark.'),
  kaonZero: k('Neutral kaon', 'K⁰', 0, 0, 0, 'A down quark with an anti-strange quark.'),
  antikaonZero: k('Neutral antikaon', 'K̅⁰', 0, 0, 0, 'A strange quark with an anti-down quark.'),
  phi: k('Phi', 'φ', 0, 0, 0, 'A strange quark with its own antiquark.'),

  deuteron: k('Deuterium nucleus', '²H', 3, 6, 0, 'One proton and one neutron.'),
  triton: k('Tritium nucleus', '³H', 3, 9, 0, 'One proton and two neutrons. It is radioactive: after about 12.3 years, half of it is gone.'),
  helium3: k('Helium-3 nucleus', '³He', 6, 9, 0, 'Two protons and one neutron.'),
  helium4: k('Helium nucleus', '⁴He', 6, 12, 0, 'Two protons and two neutrons. Very tightly bound.'),
  antideuteron: k('Antideuteron', '²H̅', -3, -6, 0, 'One antiproton and one antineutron. The simplest nucleus made of antimatter.'),

  hydrogen: k('Hydrogen atom', 'H', 0, 3, 1, 'The simplest and most common atom in the universe.'),
  hydride: k('Negative hydrogen ion', 'H⁻', -3, 3, 2, 'One proton with two electrons. The second electron is held very weakly.'),
  deuteriumAtom: k('Deuterium atom', 'D', 0, 6, 1, 'Heavy hydrogen. It is found in ordinary seawater.'),
  tritiumAtom: k('Tritium atom', 'T', 0, 9, 1, 'The heaviest hydrogen found in nature. It is radioactive.'),
  helium3Ion: k('Helium-3 ion', '³He⁺', 3, 9, 1, 'Still missing one electron.'),
  helium3Atom: k('Helium-3 atom', '³He', 0, 9, 2, 'A rare, light kind of helium.'),
  heliumIon: k('Helium ion', 'He⁺', 3, 12, 1, 'Still missing one electron.'),
  helium: k('Helium atom', 'He', 0, 12, 2, 'The gas in party balloons.'),
  h2: k('Hydrogen molecule', 'H₂', 0, 6, 2, 'Two hydrogen atoms sharing their electrons.'),
  h2Plus: k('Hydrogen molecule ion', 'H₂⁺', 3, 6, 1, 'Two protons held together by a single electron. The simplest molecule there is.'),
  antihydrogen: k('Antihydrogen atom', 'H̅', 0, -3, -1, 'An atom made of antimatter. CERN makes these to study them.'),
};

// What is inside nuclei and atoms: protons Z, neutrons N, electrons e.
const PARTS = {
  deuteron: [1, 1, 0], triton: [1, 2, 0], helium3: [2, 1, 0], helium4: [2, 2, 0],
  hydrogen: [1, 0, 1], hydride: [1, 0, 2], deuteriumAtom: [1, 1, 1], tritiumAtom: [1, 2, 1], helium3Ion: [2, 1, 1], helium3Atom: [2, 1, 2], heliumIon: [2, 2, 1], helium: [2, 2, 2],
};
for (const [kind, [Z, N, e]] of Object.entries(PARTS)) KINDS[kind].parts = { Z, N, e };
// The same for antimatter: antiprotons Z, antineutrons N, positrons e. Kept apart, so nothing draws them as matter.
KINDS.antideuteron.antiParts = { Z: 1, N: 1, e: 0 };
KINDS.antihydrogen.antiParts = { Z: 1, N: 0, e: 1 };

// Heavier elements. The numbers are the energies (eV) of adding the last electron, the one before, and so on.
// Entries without numbers stay bare nuclei in this lab.
const HEAVIER = {
  li6: [3, 3, 'Lithium-6', 'Li', [], 'Three protons and three neutrons. The rarer kind of lithium.'],
  li7: [3, 4, 'Lithium', 'Li', [5.4, 75.6, 122.5], 'Three protons and four neutrons. A little was made in the Big Bang.'],
  be7: [4, 3, 'Beryllium-7', 'Be', [], 'Four protons and three neutrons. When it meets an electron, it can turn into lithium.'],
  be8: [4, 4, 'Beryllium-8', 'Be', [], 'Two helium nuclei that touch for a moment. Stars use it as a stepping stone to carbon.'],
  be9: [4, 5, 'Beryllium', 'Be', [9.3, 18.2, 153.9, 217.7], 'Four protons and five neutrons.'],
  b10: [5, 5, 'Boron-10', 'B', [], 'Five protons and five neutrons. It catches slow neutrons very well.'],
  b11: [5, 6, 'Boron', 'B', [8.3, 25.2, 37.9, 259.4, 340.2], 'Five protons and six neutrons. The most common kind of boron.'],
  c12: [6, 6, 'Carbon', 'C', [11.3, 24.4, 47.9, 64.5, 392.1, 490], 'Six protons and six neutrons. Made inside old stars.'],
  c13: [6, 7, 'Carbon-13', 'C', [], 'Carbon with one extra neutron. About 1 in 100 carbon atoms is like this.'],
  c14: [6, 8, 'Carbon-14', 'C', [], 'Carbon with two extra neutrons. It is radioactive, and it shows how old wood and bones are.'],
  n13: [7, 6, 'Nitrogen-13', 'N', [], 'Seven protons and six neutrons. It is radioactive and lasts only minutes.'],
  n14: [7, 7, 'Nitrogen', 'N', [14.5, 29.6, 47.4, 77.5, 97.9, 552.1, 667], 'Seven protons and seven neutrons.'],
  n15: [7, 8, 'Nitrogen-15', 'N', [], 'Nitrogen with one extra neutron. It is stable but rare.'],
  o15: [8, 7, 'Oxygen-15', 'O', [], 'Eight protons and seven neutrons. It is radioactive and lasts only minutes.'],
  o16: [8, 8, 'Oxygen', 'O', [13.6, 35.1, 54.9, 77.4, 113.9, 138.1, 739.3, 871.4], 'Eight protons and eight neutrons. Made inside old stars.'],
  o17: [8, 9, 'Oxygen-17', 'O', [], 'Oxygen with one extra neutron. It is stable but rare.'],
  f19: [9, 10, 'Fluorine', 'F', [17.4, 35, 62.7, 87.2, 114.2, 157.2, 185.2, 953.9, 1103.1], 'Nine protons and ten neutrons.'],
  ne20: [10, 10, 'Neon', 'Ne', [21.6, 41, 63.4, 97.2, 126.2, 157.9, 207.3, 239.1, 1195.8, 1362.2], 'Ten protons and ten neutrons.'],
  na23: [11, 12, 'Sodium', 'Na', [5.1, 47.3, 71.6, 98.9, 138.4, 172.2, 208.5, 264.2, 299.9, 1465.1, 1648.7], 'Eleven protons and twelve neutrons.'],
  cl35: [17, 18, 'Chlorine', 'Cl', [13, 23.8, 39.8, 53.2, 67.7, 96.9, 114.2, 348.3, 400.9, 456.7, 530, 591.6, 656.3, 750.2, 809.2, 3658.3, 3946.3], 'Seventeen protons and eighteen neutrons. The most common kind of chlorine.'],
  kr92: [36, 56, 'Krypton-92', 'Kr', [], 'One of the two big pieces when uranium splits. It has too many neutrons, so in reality it changes again within seconds.'],
  ba141: [56, 85, 'Barium-141', 'Ba', [], 'One of the two big pieces when uranium splits. It has too many neutrons, so in reality it changes again within minutes.'],
  pb206: [82, 124, 'Lead-206', 'Pb', [], '82 protons and 124 neutrons. Stable: many heavy radioactive nuclei end up as lead.'],
  po210: [84, 126, 'Polonium-210', 'Po', [], '84 protons and 126 neutrons. Strongly radioactive. Marie and Pierre Curie discovered polonium.'],
  u235: [92, 143, 'Uranium-235', 'U', [], '92 protons and 143 neutrons. One slow neutron is enough to split it.'],
};
const raise = (text) => [...String(text)].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('');
const ionId = (nucleus, e) => (e ? `${nucleus}e${e}` : nucleus);
for (const [id, [Z, N, name, symbol, steps, about]] of Object.entries(HEAVIER)) {
  for (let e = 0; e <= steps.length; e++) {
    const left = Z - e;
    const label = e === 0 ? `${name} nucleus` : left ? `${name} ion` : `${name} atom`;
    const sign = e === 0 ? raise(Z + N) + symbol : left ? `${symbol}${left > 1 ? raise(left) : ''}⁺` : symbol;
    const text = e === 0 ? about : left ? `Has ${e} of its ${Z} electrons.` : `Neutral: ${Z} electrons around ${Z} protons.`;
    KINDS[ionId(id, e)] = k(label, sign, left * 3, (Z + N) * 3, e, text, { parts: { Z, N, e } });
  }
}
export const LITHIUM = 'li7e3', CARBON = 'c12e6', NITROGEN = 'n14e7', OXYGEN = 'o16e8', FLUORINE = 'f19e9', SODIUM = 'na23e11', CHLORINE = 'cl35e17';
const SODIUM_ION = 'na23e10';
KINDS.chloride = k('Chloride ion', 'Cl⁻', -3, 105, 18, 'Chlorine with one extra electron. That fills its outer shell.', { parts: { Z: 17, N: 18, e: 18 } });

// Molecules: atoms and where they sit, in ångström (0.1 nanometres): [atom, x, y] or [atom, x, y, z].
const rad = (degrees) => (degrees * Math.PI) / 180;
const line = (a, b, length) => [[a, -length / 2, 0], [b, length / 2, 0]];
const bent = (middle, end, length, angle, y) => {
  const [dx, dy] = [length * Math.sin(rad(angle / 2)), length * Math.cos(rad(angle / 2))];
  return [[middle, 0, y], [end, -dx, y - dy], [end, dx, y - dy]];
};
// Three hydrogens around an axis that points up, each `down` below the middle atom and `out` away from the axis.
const three = (out, y) => [90, 210, 330].map((a) => ['hydrogen', out * Math.cos(rad(a)), y, out * Math.sin(rad(a))]);
export const MOLECULES = {
  h2: line('hydrogen', 'hydrogen', 0.74),
  h2Plus: line('hydrogen', 'hydrogen', 1.06), // two protons that share one electron
  oh: [[OXYGEN, -0.2, 0], ['hydrogen', 0.77, 0]],
  water: bent(OXYGEN, 'hydrogen', 0.96, 104.5, 0.25),
  o2: line(OXYGEN, OXYGEN, 1.21),
  n2: line(NITROGEN, NITROGEN, 1.1),
  co: line(CARBON, OXYGEN, 1.13),
  co2: [[OXYGEN, -1.16, 0], [CARBON, 0, 0], [OXYGEN, 1.16, 0]],
  ch: [[CARBON, -0.25, 0], ['hydrogen', 0.87, 0]],
  ch2: bent(CARBON, 'hydrogen', 1.08, 133.9, 0.15),
  ch3: [[CARBON, 0, 0], ...[90, 210, 330].map((a) => ['hydrogen', 1.08 * Math.cos(rad(a)), 1.08 * Math.sin(rad(a))])], // flat
  ch4: [[CARBON, 0, 0, 0], ['hydrogen', 0, 1.087, 0], ...three(1.0248, -0.3623)], // a tetrahedron
  nh: [[NITROGEN, -0.2, 0], ['hydrogen', 0.84, 0]],
  nh2: bent(NITROGEN, 'hydrogen', 1.02, 103.4, 0.25),
  nh3: [[NITROGEN, 0, 0.15, 0], ...three(0.9375, -0.231)], // a low pyramid
  no: line(NITROGEN, OXYGEN, 1.15),
  no2: bent(NITROGEN, OXYGEN, 1.19, 134.1, 0.3),
  o3: bent(OXYGEN, OXYGEN, 1.27, 116.8, 0.4),
  h2o2: [[OXYGEN, -0.726, -0.1, 0], [OXYGEN, 0.726, -0.1, 0], ['hydrogen', -0.893, 0.43, 0.785], ['hydrogen', 0.893, 0.43, -0.785]], // twisted
  lih: line(LITHIUM, 'hydrogen', 1.6),
  hf: [['hydrogen', -0.75, 0], [FLUORINE, 0.17, 0]],
  hcl: [['hydrogen', -1.05, 0], [CHLORINE, 0.225, 0]],
  cl2: line(CHLORINE, CHLORINE, 1.99),
  nacl: line(SODIUM, CHLORINE, 2.36),
};
const molecule = (id, name, symbol, about) => {
  const add = (f) => MOLECULES[id].reduce((s, [a]) => s + KINDS[a][f], 0);
  KINDS[id] = k(name, symbol, 0, add('baryon'), add('lepton'), about);
};
molecule('oh', 'Hydroxyl', 'OH', 'Oxygen with one hydrogen. It still has room for one more.');
molecule('water', 'Water molecule', 'H₂O', 'Two hydrogen atoms and one oxygen atom, always bent at the same angle.');
molecule('o2', 'Oxygen molecule', 'O₂', 'The part of air that keeps you alive.');
molecule('n2', 'Nitrogen molecule', 'N₂', 'Most of the air is this. Its bond is one of the strongest known.');
molecule('co', 'Carbon monoxide', 'CO', 'A poisonous gas made when things burn without enough air.');
molecule('co2', 'Carbon dioxide', 'CO₂', 'You breathe it out, and plants take it in.');
molecule('ch', 'Methylidyne', 'CH', 'Carbon with one hydrogen. It still has room for three more.');
molecule('ch2', 'Methylene', 'CH₂', 'Carbon with two hydrogens. It still has room for two more.');
molecule('ch3', 'Methyl', 'CH₃', 'Carbon with three hydrogens, all in one flat plane. It has room for one more.');
molecule('ch4', 'Methane', 'CH₄', 'The main part of natural gas. Its four hydrogens point to the corners of a pyramid.');
molecule('nh', 'Imidogen', 'NH', 'Nitrogen with one hydrogen. It still has room for two more.');
molecule('nh2', 'Amidogen', 'NH₂', 'Nitrogen with two hydrogens. It still has room for one more.');
molecule('nh3', 'Ammonia', 'NH₃', 'A gas with a very sharp smell. Most of it is used to make plant fertiliser.');
molecule('no', 'Nitric oxide', 'NO', 'Lightning makes it in the air. Your body also uses it, to open blood vessels.');
molecule('no2', 'Nitrogen dioxide', 'NO₂', 'A brown, unhealthy gas in the dirty air of cities.');
molecule('o3', 'Ozone', 'O₃', 'Three oxygen atoms. High in the air it protects you from harmful sunlight.');
molecule('h2o2', 'Hydrogen peroxide', 'H₂O₂', 'Like water with one extra oxygen. In water it is used to bleach hair and kill germs.');
molecule('lih', 'Lithium hydride', 'LiH', 'One of the lightest molecules. The hydrogen pulls the shared electrons to its side.');
molecule('hf', 'Hydrogen fluoride', 'HF', 'Very poisonous. Mixed with water, it can even eat into glass.');
molecule('hcl', 'Hydrogen chloride', 'HCl', 'Mixed with water it becomes hydrochloric acid, the acid in your stomach.');
molecule('cl2', 'Chlorine molecule', 'Cl₂', 'A green, poisonous gas. In tiny amounts, chlorine keeps swimming pools clean.');
molecule('nacl', 'Table salt molecule', 'NaCl', 'One sodium and one chlorine. In your kitchen, billions of billions of these pairs form a crystal.');

export const QUARKS = new Set(['up', 'down', 'strange', 'antiup', 'antidown', 'antistrange']);
const isAnti = (q) => q.startsWith('anti');
const antiQuark = (q) => (isAnti(q) ? q.slice(4) : `anti${q}`);
const sortKey = (list) => [...list].sort().join('+');

// Three quarks, three antiquarks, or one of each. Every mix of up, down and strange is a real particle.
export const QUARKS_IN = {
  proton: ['up', 'up', 'down'], neutron: ['up', 'down', 'down'],
  deltaPlusPlus: ['up', 'up', 'up'], deltaMinus: ['down', 'down', 'down'],
  lambda: ['up', 'down', 'strange'], sigmaPlus: ['up', 'up', 'strange'], sigmaMinus: ['down', 'down', 'strange'],
  xiZero: ['up', 'strange', 'strange'], xiMinus: ['down', 'strange', 'strange'], omegaMinus: ['strange', 'strange', 'strange'],
  antiproton: ['antiup', 'antiup', 'antidown'], antineutron: ['antiup', 'antidown', 'antidown'],
  piPlus: ['up', 'antidown'], piMinus: ['down', 'antiup'], piZero: ['up', 'antiup'],
  kaonPlus: ['up', 'antistrange'], kaonMinus: ['strange', 'antiup'], kaonZero: ['down', 'antistrange'], antikaonZero: ['strange', 'antidown'],
  phi: ['strange', 'antistrange'],
};
// Antimatter twins of the short-lived ones: every quark becomes its antiquark, every charge changes its sign.
const TWIN = { proton: 'antiproton', neutron: 'antineutron', piPlus: 'piMinus', piMinus: 'piPlus', piZero: 'piZero', kaonPlus: 'kaonMinus', kaonMinus: 'kaonPlus' };
const TWINS = ['deltaPlusPlus', 'deltaMinus', 'lambda', 'sigmaPlus', 'sigmaMinus', 'xiZero', 'xiMinus', 'omegaMinus'];
for (const id of TWINS) {
  const twin = TWIN[id] = `anti${id[0].toUpperCase()}${id.slice(1)}`;
  const x = KINDS[id];
  const symbol = `${x.symbol[0]}̅${[...x.symbol.slice(1)].map((c) => ({ '⁺': '⁻', '⁻': '⁺' })[c] ?? c).join('')}`;
  const charge = x.charge ? ` Its charge is ${x.charge > 0 ? '−' : '+'}${Math.abs(x.charge) / 3}.` : '';
  KINDS[twin] = k(`Anti-${x.name}`, symbol, 0 - x.charge, 0 - x.baryon, 0, `The antimatter twin of the ${x.name}, made of three antiquarks.${charge}`);
  QUARKS_IN[twin] = QUARKS_IN[id].map(antiQuark);
}
const HADRONS = Object.fromEntries(Object.entries(QUARKS_IN).map(([kind, quarks]) => [sortKey(quarks), kind]));
HADRONS[sortKey(['down', 'antidown'])] = 'piZero';

// ---------- everything that can happen ----------
// EVENTS holds every reaction and decay once. rules.js turns it into the list people read.
// id: events with the same id are one entry in that list. rules: ids from RULES in rules.js, the ones that explain it.
// needs: the reaction takes in this much energy instead of giving it off. lab: what to put in the lab to see it.
// Energies count only what is set free as motion and light, after the masses of all products are paid for.
export const EVENTS = [];
let context = {}; // area and rules shared by the events that follow
const r = (name, inputs, products, energy, text, where, more) => {
  const x = { id: inputs.join('+'), type: 'combine', name, inputs, products, energy, text, where, ...context, ...more };
  EVENTS.push(x);
};

context = { area: 'atoms', rules: ['electric', 'levels', 'momentum'] };
r('Hydrogen atom', ['proton', 'electron'], ['hydrogen', 'photon'], '13.6 eV', 'Opposite charges attract, and the electron settles into a cloud around the proton.', 'Happened everywhere about 380,000 years after the Big Bang. It made the universe clear.', { id: 'electrons-hydrogen' });
r('Deuterium atom', ['deuteron', 'electron'], ['deuteriumAtom', 'photon'], '13.6 eV', 'It behaves like hydrogen, but weighs about twice as much.', '', { id: 'electrons-hydrogen' });
r('Tritium atom', ['triton', 'electron'], ['tritiumAtom', 'photon'], '13.6 eV', 'It behaves like hydrogen, but weighs about three times as much.', '', { id: 'electrons-hydrogen' });
r('Helium atom', ['helium4', 'electron'], ['heliumIon', 'photon'], '54.4 eV', 'One electron is in. It has room for one more.', 'Helium was the first element to form atoms after the Big Bang.', { id: 'electrons-helium' });
r('Helium atom', ['heliumIon', 'electron'], ['helium', 'photon'], '24.6 eV', 'The atom is now neutral and complete.', '', { id: 'electrons-helium' });
r('Helium-3 atom', ['helium3', 'electron'], ['helium3Ion', 'photon'], '54.4 eV', 'One electron is in. It has room for one more.', '', { id: 'electrons-helium' });
r('Helium-3 atom', ['helium3Ion', 'electron'], ['helium3Atom', 'photon'], '24.6 eV', 'The atom is now neutral and complete.', '', { id: 'electrons-helium' });
for (const [id, [Z, , name, , steps]] of Object.entries(HEAVIER)) {
  steps.forEach((_, e) => {
    const left = Z - e - 1;
    r(`${name} atom`, [ionId(id, e), 'electron'], [ionId(id, e + 1), 'photon'], `${steps[left]} eV`, left ? `It still has room for ${left} more.` : 'The atom is now neutral and complete.', '', { id: `electrons-${id}` });
  });
}
r('Hydrogen takes a second electron', ['hydrogen', 'electron'], ['hydride', 'photon'], '0.75 eV', 'Even a neutral hydrogen atom can hold one extra electron, but only very weakly.', 'At the surface of the Sun. Most of the sunlight you see comes from this ion.');
r('Two ions become two atoms', ['hydride', 'proton'], ['hydrogen', 'hydrogen'], '12.8 eV', 'The proton pulls the extra electron over to itself. Now both are hydrogen atoms.', 'In thin, hot hydrogen gas.', { rules: ['electric', 'charge', 'levels'] });
r('One electron for two protons', ['hydrogen', 'proton'], ['h2Plus', 'photon'], '2.7 eV', 'One electron is shared by two protons. This is the simplest molecule of all.', 'J. J. Thomson saw it in glowing gas tubes, a little after 1900.');
r('The single electron finds a partner', ['h2Plus', 'electron'], ['hydrogen', 'hydrogen'], '10.9 eV', 'The new electron makes the pair fall apart into two hydrogen atoms. Most of the spare energy first excites one of them, which then gives it off as light.', 'In gas clouds between the stars.', { rules: ['electric', 'charge', 'momentum'] });
r('Chlorine takes an extra electron', [CHLORINE, 'electron'], ['chloride', 'photon'], '3.6 eV', 'Chlorine needs just one electron to fill its outer shell, so it grabs one.', 'Chlorine holds an extra electron more strongly than any other element.', { rules: ['electric', 'shells', 'momentum'] });

context = { area: 'chemistry', rules: ['electric', 'shells', 'momentum'] };
r('Hydrogen molecule', ['hydrogen', 'hydrogen'], ['h2'], '4.5 eV', 'They share their electrons. In reality something nearby has to carry the spare energy away.', 'On dust grains in cold space clouds, where new stars are born.');
r('How the first molecules formed', ['hydride', 'hydrogen'], ['h2', 'electron'], '3.7 eV', 'The extra electron flies off and carries the spare energy away.', 'In the early universe. The first stars formed in gas that was cooled by these molecules.');
r('Another way to the first molecules', ['h2Plus', 'hydrogen'], ['h2', 'proton'], '1.8 eV', 'The atom gives its electron to the pair. A free proton is left over.', 'In the early universe, before the first stars.', { rules: ['electric', 'charge', 'momentum'] });
r('Hydroxyl', ['hydrogen', OXYGEN], ['oh'], '4.4 eV', 'They share a pair of electrons. Oxygen has room for one more hydrogen.', 'In flames, in the air and in space.', { id: 'water' });
r('Water, the last step', ['oh', 'hydrogen'], ['water'], '5.1 eV', 'You made water, the molecule life depends on.', 'In flames, and on icy dust in space.', { id: 'water' });
r('Hydrogen burns', ['h2', OXYGEN], ['water'], '5.0 eV', 'This is what happens when hydrogen burns. The only smoke is water.', 'In rocket engines and fuel cells. A real flame does it in several steps.');
r('Oxygen molecule', [OXYGEN, OXYGEN], ['o2'], '5.1 eV', 'They share two pairs of electrons.', 'High in the air, where sunlight breaks oxygen molecules and they form again.');
r('Nitrogen molecule', [NITROGEN, NITROGEN], ['n2'], '9.8 eV', 'They share three pairs of electrons, a very strong bond.', 'About 78% of the air is made of this molecule.');
r('Carbon monoxide', [CARBON, OXYGEN], ['co'], '11.1 eV', 'The strongest bond known in a neutral molecule of two atoms.', 'In space clouds. After hydrogen, it is the most common molecule there.');
r('Carbon dioxide', ['co', OXYGEN], ['co2'], '5.5 eV', 'You made the gas in fizzy drinks.', 'In hot flames.');
r('Carbon burns', ['o2', CARBON], ['co2'], '11.4 eV', 'This is what happens when coal burns. In solid coal the carbon atoms must first break free, so real coal gives only about 4.1 eV per atom.', 'In every fire that burns coal or wood.');
r('Methane, step 1', [CARBON, 'hydrogen'], ['ch'], '3.5 eV', 'Carbon has room for four hydrogens. This is the first one.', 'In 1937, this was the first molecule ever found between the stars.', { id: 'methane' });
r('Methane, step 2', ['ch', 'hydrogen'], ['ch2'], '4.3 eV', 'Two hydrogens are in. There is room for two more.', 'In flames and in space clouds.', { id: 'methane' });
r('Methane, step 3', ['ch2', 'hydrogen'], ['ch3'], '4.7 eV', 'Three hydrogens are in. There is room for one more.', 'In every gas flame.', { id: 'methane' });
r('Methane, step 4', ['ch3', 'hydrogen'], ['ch4'], '4.5 eV', 'Four shared pairs, so carbon has a full outer shell. You made natural gas.', 'Methane also comes from cows and swamps. Titan, a moon of Saturn, has lakes of it.', { id: 'methane' });
r('Ammonia, step 1', [NITROGEN, 'hydrogen'], ['nh'], '3.4 eV', 'Nitrogen has room for three hydrogens. This is the first one.', 'On the metal surface inside a fertiliser factory.', { id: 'ammonia' });
r('Ammonia, step 2', ['nh', 'hydrogen'], ['nh2'], '4.0 eV', 'Two hydrogens are in. There is room for one more.', 'On the metal surface inside a fertiliser factory.', { id: 'ammonia' });
r('Ammonia, step 3', ['nh2', 'hydrogen'], ['nh3'], '4.6 eV', 'Three shared pairs, so nitrogen has a full outer shell. You made ammonia.', 'Fritz Haber found out how to make ammonia from air. It feeds billions of people.', { id: 'ammonia' });
r('Nitric oxide', [NITROGEN, OXYGEN], ['no'], '6.5 eV', 'One electron is left without a partner, so this molecule reacts easily.', 'High above Mars and Venus this reaction glows at night, in ultraviolet light.');
r('Nitrogen dioxide', ['no', OXYGEN], ['no2'], '3.1 eV', 'The gas is brown. The reaction itself gives a faint yellow-green glow.', 'In dirty city air, NO also becomes NO₂, but mostly with the help of ozone.');
r('Ozone', ['o2', OXYGEN], ['o3'], '1.1 eV', 'A weak bond. That is why sunlight can break ozone so easily, and this is how it protects you.', 'In the ozone layer, about 15 to 35 kilometres above you.');
r('Ozone disappears', ['o3', OXYGEN], ['o2', 'o2'], '4.1 eV', 'The extra atom takes one oxygen away. Two ordinary oxygen molecules are left.', 'In the ozone layer. Sydney Chapman explained this in 1930.', { title: 'Back to oxygen', rules: ['shells', 'momentum'] });
r('Hydrogen peroxide', ['oh', 'oh'], ['h2o2'], '2.1 eV', 'The two oxygens hold on to each other. This bond is weak, so the molecule breaks easily.', 'In clouds and in clean air.');
r('The air cleans itself of carbon monoxide', ['co', 'oh'], ['co2', 'hydrogen'], '1.0 eV', 'Oxygen moves over to the carbon, and one hydrogen atom is set free.', 'In the air around you. This removes most of the poisonous carbon monoxide.', { rules: ['shells', 'energy'] });
r('The air cleans itself of methane', ['ch4', 'oh'], ['ch3', 'water'], '0.6 eV', 'OH pulls one hydrogen off methane and becomes water.', 'In the air. Because of this, a methane molecule lasts only about ten years there.', { title: 'Water and methyl', rules: ['shells', 'energy'] });
r('Lithium hydride', [LITHIUM, 'hydrogen'], ['lih'], '2.4 eV', 'Lithium has one loose electron. Hydrogen pulls it over to its side.', 'As a solid it is a crystal, like salt.');
r('Hydrogen fluoride', ['hydrogen', FLUORINE], ['hf'], '5.9 eV', 'Fluorine pulls on electrons harder than any other element. This is one of the strongest single bonds.', 'Used to etch glass and computer chips.');
r('Hydrogen chloride', ['hydrogen', CHLORINE], ['hcl'], '4.4 eV', 'They share one pair of electrons, but chlorine pulls it closer to itself.', 'Volcanoes give it off. In water it is the acid in your stomach.');
r('Chlorine molecule', [CHLORINE, CHLORINE], ['cl2'], '2.5 eV', 'Each one needs one more electron, so they share a pair.', 'Used to clean drinking water.');
r('Table salt', [SODIUM, CHLORINE], ['nacl'], '4.2 eV', 'Sodium gives its loose outer electron to chlorine. Then the two opposite charges hold each other.', 'A metal that burns in water and a poisonous gas together make food.');
r('Table salt from ions', [SODIUM_ION, 'chloride'], ['nacl'], '5.7 eV', 'The electron has already moved. Now plus and minus simply pull each other together.', 'When seawater dries, its sodium and chloride ions come together as salt.', { rules: ['electric', 'charge', 'momentum'] });

context = { area: 'stars', rules: ['strong', 'energy', 'tunnel'] };
r('The Sun, step 1: two protons', ['proton', 'proton'], ['deuteron', 'positron', 'neutrino'], '0.42 MeV', 'Extremely rare! Two protons almost always just bounce apart. In the Sun, one proton waits about 9 billion years for this. While they touch, one proton must turn into a neutron.', 'In the middle of the Sun. It is so slow that the Sun can shine for billions of years.', { rare: true, rules: ['weak', 'tunnel', 'energy', 'lepton'] });
r('The Sun, step 2: helium-3', ['deuteron', 'proton'], ['helium3', 'photon'], '5.5 MeV', 'Three particles are bound more tightly than two, so mass is left over. It leaves as light. This happens inside the Sun right now.', 'In the Sun, a deuterium nucleus waits only about one second for this.');
r('The Sun, step 3: helium', ['helium3', 'helium3'], ['helium4', 'proton', 'proton'], '12.9 MeV', 'The most common last step in how the Sun makes helium. Two protons are left over.', 'In the Sun. Most of its helium is finished this way.');
r('The Sun, side road: beryllium-7', ['helium3', 'helium4'], ['be7', 'photon'], '1.6 MeV', 'Another way to go on from helium-3. Most of the lithium from the Big Bang also started like this.', 'In the Sun, and in the first minutes after the Big Bang.');
r('Beryllium-7 catches an electron', ['be7', 'electron'], ['li7', 'neutrino'], '0.86 MeV', 'The electron and one proton turn into a neutron and a neutrino. The nucleus is now lithium.', 'In the Sun. The Borexino detector in Italy caught these neutrinos.', { rules: ['weak', 'charge', 'lepton'] });
r('Lithium splits', ['li7', 'proton'], ['helium4', 'helium4'], '17.3 MeV', 'In 1932 this was the first nucleus split with a particle accelerator.', 'John Cockcroft and Ernest Walton in Cambridge. It also happens in the Sun.', { title: 'You split lithium' });
r('Two heliums touch', ['helium4', 'helium4'], ['be8'], '', 'This takes a little energy, 0.09 MeV. It holds for less than a millionth of a billionth of a second. Quick, add another helium!', 'In old stars with a core hotter than 100 million degrees.', { needs: '0.09 MeV' });
r('Stars make carbon', ['be8', 'helium4'], ['c12', 'photon'], '7.4 MeV', 'This is how stars make carbon. The carbon in your body was made this way.', 'Fred Hoyle predicted in 1953 what makes this work.', { lab: ['helium4', 'helium4', 'helium4'] });
r('Stars make oxygen', ['c12', 'helium4'], ['o16', 'photon'], '7.2 MeV', 'Old stars turn carbon into oxygen like this.', 'In old stars. The oxygen you breathe was made this way.');
r('Stars make neon', ['o16', 'helium4'], ['ne20', 'photon'], '4.7 MeV', 'Heavy stars keep adding helium to build bigger nuclei.', 'In very hot helium, deep inside heavy stars.');
r('Carbon cycle, step 1', ['c12', 'proton'], ['n13', 'photon'], '1.9 MeV', 'In heavy stars, carbon helps to turn hydrogen into helium. It takes in four protons, one after another.', 'Hans Bethe and Carl von Weizsäcker found this cycle in the late 1930s.', { id: 'carbon-cycle' });
r('Carbon cycle, step 3', ['c13', 'proton'], ['n14', 'photon'], '7.6 MeV', 'The second proton is in. (Step 2 is the decay of nitrogen-13.)', 'Most of the nitrogen in the air was made this way, inside stars.', { id: 'carbon-cycle' });
r('Carbon cycle, step 4', ['n14', 'proton'], ['o15', 'photon'], '7.3 MeV', 'The third proton is in. This is the slowest step, so it sets the speed of the whole cycle.', 'In stars heavier than the Sun, this cycle makes most of the energy.', { id: 'carbon-cycle' });
r('Carbon cycle, step 6', ['n15', 'proton'], ['c12', 'helium4'], '5.0 MeV', 'The fourth proton is in. A helium nucleus comes out, and you get your carbon back.', 'In the Sun, about 1% of the energy comes from this cycle. Borexino proved it in 2020.', { id: 'carbon-cycle', title: 'The cycle is closed' });
r('Old stars set neutrons free', ['c13', 'helium4'], ['o16', 'neutron'], '2.2 MeV', 'The free neutrons build heavier elements, step by step.', 'In old red giant stars. About half of all elements heavier than iron began like this.');

context = { area: 'nuclear', rules: ['strong', 'energy', 'quarks'] };
r('Proton catches neutron', ['proton', 'neutron'], ['deuteron', 'photon'], '2.2 MeV', 'The strong force locks them together and the spare energy leaves as light.', 'In the first minutes after the Big Bang. This started the making of nuclei.', { rules: ['strong', 'energy', 'momentum'] });
r('Tritium', ['deuteron', 'neutron'], ['triton', 'photon'], '6.3 MeV', 'The deuterium nucleus captured another neutron.', 'In nuclear reactors that are cooled with heavy water.', { rules: ['strong', 'energy', 'momentum'] });
r('Tritium catches a proton', ['triton', 'proton'], ['helium4', 'photon'], '19.8 MeV', 'Helium is bound so tightly that a lot of energy is released.', 'Studied with particle accelerators.');
r('Helium-3 swaps a proton for a neutron', ['helium3', 'neutron'], ['triton', 'proton'], '0.76 MeV', 'The neutron goes in and a proton comes out. Very rarely, helium-3 keeps the neutron and becomes ordinary helium.', 'Neutron detectors work like this: a neutron has no charge, but the proton can be seen.');
r('Fusion for power plants', ['deuteron', 'triton'], ['helium4', 'neutron'], '17.6 MeV', 'Helium is bound very tightly, so the products have less mass than the start. The missing mass becomes motion, most of it in the neutron. Fusion power plants are being designed around this.', 'In fusion machines such as JET and ITER, and in hydrogen bombs.', { rules: ['strong', 'energy', 'tunnel'] });
r('Two deuterium nuclei', ['deuteron', 'deuteron'], ['triton', 'proton'], '4.0 MeV', 'About half the time you get this. The other half gives helium-3 and a neutron.', 'Found in 1934 by Ernest Rutherford’s team in Cambridge.', { rules: ['strong', 'energy', 'tunnel'] });
r('Fusion with helium-3', ['deuteron', 'helium3'], ['helium4', 'proton'], '18.4 MeV', 'A lot of energy, and almost no neutrons come out. But helium-3 is very rare on Earth.', 'Tested in fusion machines. The soil of the Moon holds a little helium-3.', { rules: ['strong', 'energy', 'tunnel'] });
r('Fusion with boron', ['b11', 'proton'], ['helium4', 'helium4', 'helium4'], '8.7 MeV', 'One boron nucleus becomes three helium nuclei. Almost no neutrons come out, but it needs extreme heat.', 'Some companies hope to use it for clean fusion power.', { title: 'Three heliums', rules: ['strong', 'energy', 'tunnel'] });
r('Lithium-6', ['helium4', 'deuteron'], ['li6', 'photon'], '1.5 MeV', 'It happens very rarely, so lithium-6 is hard to make.', 'The Big Bang made a tiny trace of lithium-6 this way.');
r('Lithium-7', ['helium4', 'triton'], ['li7', 'photon'], '2.5 MeV', 'This made a small part of the first lithium, minutes after the Big Bang. Most of it began as beryllium-7.', 'In the first minutes after the Big Bang.');
r('Making tritium from lithium', ['li6', 'neutron'], ['helium4', 'triton'], '4.8 MeV', 'The neutron splits lithium into helium and tritium.', 'Fusion power plants will need this to make their own tritium.');
r('Boron stops neutrons', ['b10', 'neutron'], ['li7', 'helium4'], '2.8 MeV', 'Boron-10 catches slow neutrons and splits. The two pieces fly only about as far as one body cell is wide.', 'In control rods of nuclear reactors, and in a treatment for cancer.');
r('The discovery of the neutron', ['be9', 'helium4'], ['c12', 'neutron'], '5.7 MeV', 'James Chadwick discovered the neutron with this reaction in 1932.', 'Also used today in small neutron sources.');
r('Carbon catches a neutron', ['c12', 'neutron'], ['c13', 'photon'], '4.9 MeV', 'The nucleus grows by one neutron. It is still carbon, because it still has six protons.', 'In stars, and in reactors that contain graphite, the carbon from pencils.', { rules: ['strong', 'energy', 'momentum'] });
r('Carbon and deuterium', ['c12', 'deuteron'], ['n14', 'photon'], '10.3 MeV', 'The two join into nitrogen, with 7 protons and 7 neutrons. This is rare, because usually a proton or a neutron flies out instead.', 'Studied with particle accelerators.');
r('The first element made by people', ['n14', 'helium4'], ['o17', 'proton'], '', 'This one takes in energy: 1.2 MeV. The helium must arrive with at least 1.5 MeV, because part of its motion is passed on.', 'Ernest Rutherford, 1919. For the first time, people changed one element into another.', { needs: '1.19 MeV', title: 'Nitrogen became oxygen' });
r('Carbon-14 is made in the air', ['n14', 'neutron'], ['c14', 'proton'], '0.63 MeV', 'The neutron pushes a proton out. Nitrogen becomes radioactive carbon.', 'High in the air, all the time. The neutrons come from cosmic rays, fast particles from space.');
r('Uranium splits', ['u235', 'neutron'], ['ba141', 'kr92', 'neutron', 'neutron', 'neutron'], '173 MeV', 'The extra neutron makes the nucleus stretch like a drop. Then the push between its 92 protons tears it apart. Three neutrons come out and can split more uranium: a chain reaction. This is one of many ways to split.', 'In nuclear power plants. Found in 1938 by Otto Hahn and Fritz Strassmann, explained by Lise Meitner and Otto Frisch.', { title: 'Nuclear fission', rules: ['strong', 'electric', 'energy', 'quarks'] });

context = { area: 'antimatter', rules: ['antimatter', 'energy', 'charge'] };
r('Electron meets positron', ['electron', 'positron'], ['photon', 'photon'], '1.02 MeV', 'Matter met antimatter. Both are gone and only light is left. Sometimes they first circle each other for a moment, as a tiny atom called positronium.', 'Hospitals use it in PET scans to look inside the body.', { title: 'Pure light', rules: ['antimatter', 'energy', 'momentum'] });
const pay = (total) => `They destroyed each other: ${total} MeV of mass. About 414 MeV becomes the mass of three pions, and the rest becomes their motion. Other mixes can come out too.`;
r('Proton meets antiproton', ['proton', 'antiproton'], ['piPlus', 'piMinus', 'piZero'], '1,462 MeV', pay('1,877'), 'The antiproton was found in 1955 in Berkeley, by Emilio Segrè and Owen Chamberlain.', { id: 'nucleon-annihilation', title: 'Annihilation' });
r('Neutron meets antineutron', ['neutron', 'antineutron'], ['piPlus', 'piMinus', 'piZero'], '1,465 MeV', pay('1,879'), 'The antineutron was found in 1956 in Berkeley.', { id: 'nucleon-annihilation', title: 'Annihilation' });
const mixed = 'Even different partners destroy each other, because the quarks of one find their antiquarks in the other. Other mixes of pions can come out too.';
r('Antiproton meets neutron', ['antiproton', 'neutron'], ['piMinus', 'piMinus', 'piPlus'], '1,459 MeV', mixed, 'Seen when antiprotons hit deuterium.', { id: 'mixed-annihilation', title: 'Annihilation' });
r('Antineutron meets proton', ['antineutron', 'proton'], ['piPlus', 'piPlus', 'piMinus'], '1,459 MeV', mixed, 'Seen in experiments at CERN.', { id: 'mixed-annihilation', title: 'Annihilation' });
r('Antideuteron', ['antiproton', 'antineutron'], ['antideuteron', 'photon'], '2.2 MeV', 'The strong force works for antimatter in just the same way. You made a nucleus of antimatter.', 'First made in 1965, at CERN and at Brookhaven in the USA.', { rules: ['strong', 'energy', 'momentum'] });
r('Antihydrogen', ['antiproton', 'positron'], ['antihydrogen', 'photon'], '13.6 eV', 'You made an antimatter atom, like the ones studied at CERN.', 'First made at CERN in 1995.', { rules: ['electric', 'levels', 'momentum'] });
r('Atom meets anti-atom', ['hydrogen', 'antihydrogen'], ['piPlus', 'piMinus', 'piZero', 'photon', 'photon'], '1,463 MeV', 'The proton meets the antiproton, and the electron meets the positron. Nothing of the two atoms is left.', 'At CERN this shows where an antihydrogen atom has touched the wall of its trap.', { title: 'Two atoms gone' });

context = { area: 'quarks', rules: ['charge', 'quarks', 'strong'] };

// Loose quarks joining. The energy cannot be given, because nobody can ever start with a free quark.
const built = (id, name, kinds, text, where) => {
  for (const kind of kinds) EVENTS.push({ id, type: 'quarks', area: kinds[0] === 'antiproton' ? 'antimatter' : 'quarks', name, inputs: QUARKS_IN[kind], products: [kind], energy: '', text, where, rules: ['confinement', 'strong', 'charge'] });
};
built('build-nucleon', 'Three quarks make a proton', ['proton'], 'Two up quarks and one down quark. The charges add up: 2/3 + 2/3 − 1/3 = 1.', 'Happened everywhere in the first moments after the Big Bang.');
built('build-nucleon', 'Three quarks make a neutron', ['neutron'], 'One up quark and two down quarks. The charges add up to zero: 2/3 − 1/3 − 1/3.', 'Happened everywhere in the first moments after the Big Bang.');
built('build-delta', 'Three equal quarks', ['deltaPlusPlus', 'deltaMinus'], 'Three quarks of the same type make a Delta. It is heavier than a proton and lives only for a moment.', 'Enrico Fermi’s team found the Delta in Chicago in the early 1950s.');
built('build-strange', 'Particles with strange quarks', ['lambda', 'sigmaPlus', 'sigmaMinus', 'xiZero', 'xiMinus', 'omegaMinus'], 'With one, two or three strange quarks you get a Lambda, Sigma, Xi or Omega.', 'Found in cosmic rays and at accelerators. The Omega was found in 1964, after Murray Gell-Mann had predicted it.');
built('build-pion', 'Quark and antiquark make a pion', ['piPlus', 'piMinus', 'piZero'], 'One quark and one antiquark can also form a particle. The lightest ones are pions.', 'Cecil Powell’s team found the pion in 1947, in cosmic rays.');
EVENTS.push({ ...EVENTS.at(-1), inputs: ['down', 'antidown'] });
built('build-kaon', 'Kaons', ['kaonPlus', 'kaonMinus', 'kaonZero', 'antikaonZero'], 'A pair with one strange quark, or one anti-strange quark, is a kaon.', 'Found in 1947 by George Rochester and Clifford Butler in Manchester. It was the first strange particle.');
built('build-phi', 'Phi', ['phi'], 'A strange quark with an anti-strange quark.', 'Found in the early 1960s at accelerators.');
built('build-antibaryon', 'Three antiquarks', ['antiproton', 'antineutron', ...TWINS.map((x) => TWIN[x])], 'Three antiquarks make the antimatter twin of a proton, a neutron or one of their heavier relatives.', 'Made at CERN and at other big accelerators.');

// Pulling on a complete particle never sets a quark free.
for (const kind of ['proton', 'neutron', 'antiproton', 'antineutron']) EVENTS.push({
  id: 'pull-quark', type: 'pull', area: 'quarks', name: 'Trying to pull out a quark', inputs: [kind], products: [kind, 'piZero'], energy: '', needs: '135 MeV',
  text: 'The harder you pull, the more energy you add, until that energy turns into a new particle. A neutral pion is one example of what can appear.', where: 'In every hard collision at CERN.', rules: ['confinement', 'energy', 'quarks'],
});

// The harder ones come last, so the list starts with building a proton.
r('Pion swaps with a proton', ['piMinus', 'proton'], ['neutron', 'piZero'], '3.3 MeV', 'An up and an anti-up quark destroy each other, and a new pair appears. The proton has become a neutron.', 'With this reaction, physicists measured the mass of the neutral pion around 1951.');
r('The strange quark changes places', ['kaonMinus', 'proton'], ['lambda', 'piZero'], '181 MeV', 'The strange quark moves from the kaon into the new Lambda. The strong force cannot change a strange quark into another type.', 'Seen in bubble chambers, tanks of liquid hydrogen that showed the tracks of particles.');
r('Proton swallows a muon', ['muon', 'proton'], ['neutron', 'muonNeutrino'], '104.4 MeV', 'First the muon circles the proton very closely. Most muons decay there, but sometimes this happens. The muon neutrino keeps the muon family number the same.', 'Measured at the Paul Scherrer Institute in Switzerland.', { rare: true, rules: ['weak', 'muon', 'charge', 'energy'] });

// Taking things apart. It costs exactly the energy that was set free when they formed.
const split = (id, area, name, kind, products, needs, text, where, rules) => EVENTS.push({ id, type: 'pull', area, name, inputs: [kind], products, energy: '', needs, text, where, rules });
split('split-hydrogen', 'atoms', 'Taking an electron out of an atom', 'hydrogen', ['proton', 'electron'], '13.6 eV', 'You must pay back the energy that was set free when the atom formed. A photon can bring it, or a hard bump. This is called ionisation.', 'In gas clouds around hot young stars. When the electrons come back, the gas glows.', ['energy', 'electric', 'levels']);
split('split-deuteron', 'nuclear', 'Splitting deuterium again', 'deuteron', ['proton', 'neutron'], '2.2 MeV', 'The same energy that was set free when they joined must be paid back. That is over 100,000 times more than for a hydrogen atom, because the strong force holds them.', 'James Chadwick and Maurice Goldhaber did it in 1934 with gamma rays, photons of very high energy.', ['energy', 'strong']);
split('split-water', 'chemistry', 'Breaking a water molecule', 'water', ['oh', 'hydrogen'], '5.1 eV', 'Making water sets energy free, so breaking it costs the same energy. This is why water does not burn: it has already given its energy away.', 'High in the air, where strong ultraviolet light from the Sun reaches water.', ['energy', 'shells']);
split('split-ozone', 'chemistry', 'Sunlight breaks ozone', 'o3', ['o2', OXYGEN], '1.1 eV', 'Ozone is held together weakly. Ultraviolet light brings more than enough energy to break it. The light is used up on the way, so less of it reaches your skin.', 'In the ozone layer, every day.', ['energy', 'shells']);

const BREAKS = {
  deuteron: ['proton', 'neutron'], triton: ['deuteron', 'neutron'], helium3: ['deuteron', 'proton'],
  helium4: ['triton', 'proton'], antideuteron: ['antiproton', 'antineutron'],
  hydrogen: ['proton', 'electron'], hydride: ['hydrogen', 'electron'], deuteriumAtom: ['deuteron', 'electron'], tritiumAtom: ['triton', 'electron'],
  helium3Ion: ['helium3', 'electron'], helium3Atom: ['helium3Ion', 'electron'],
  heliumIon: ['helium4', 'electron'], helium: ['heliumIon', 'electron'], chloride: [CHLORINE, 'electron'],
  h2: ['hydrogen', 'hydrogen'], h2Plus: ['hydrogen', 'proton'], antihydrogen: ['antiproton', 'positron'],
  li6: ['helium4', 'deuteron'], li7: ['helium4', 'triton'], be7: ['helium4', 'helium3'], be9: ['helium4', 'helium4', 'neutron'], b10: ['li6', 'helium4'], b11: ['li7', 'helium4'],
  c12: ['helium4', 'helium4', 'helium4'], c13: ['c12', 'neutron'], c14: ['c13', 'neutron'], n13: ['c12', 'proton'],
  n14: ['c12', 'deuteron'], n15: ['c14', 'proton'], o15: ['n14', 'proton'], o16: ['c12', 'helium4'], o17: ['o16', 'neutron'], f19: ['n15', 'helium4'], ne20: ['o16', 'helium4'], na23: ['f19', 'helium4'],
  oh: [OXYGEN, 'hydrogen'], water: ['oh', 'hydrogen'], o2: [OXYGEN, OXYGEN], n2: [NITROGEN, NITROGEN], co: [CARBON, OXYGEN], co2: ['co', OXYGEN],
  ch: [CARBON, 'hydrogen'], ch2: ['ch', 'hydrogen'], ch3: ['ch2', 'hydrogen'], ch4: ['ch3', 'hydrogen'],
  nh: [NITROGEN, 'hydrogen'], nh2: ['nh', 'hydrogen'], nh3: ['nh2', 'hydrogen'], no: [NITROGEN, OXYGEN], no2: ['no', OXYGEN], o3: ['o2', OXYGEN], h2o2: ['oh', 'oh'],
  lih: [LITHIUM, 'hydrogen'], hf: ['hydrogen', FLUORINE], hcl: ['hydrogen', CHLORINE], cl2: [CHLORINE, CHLORINE], nacl: [SODIUM, CHLORINE],
};
for (const [id, [, , , , steps]] of Object.entries(HEAVIER)) steps.forEach((_, e) => { BREAKS[ionId(id, e + 1)] = [ionId(id, e), 'electron']; });

// Unstable particles. life is the real average lifetime, after is how many seconds they last in the lab.
// slow: they live long enough to be taken apart by hand, so pulling on them does that instead.
const d = (name, products, energy, life, after, text, rules, where, more) => ({ name, products, energy, life, after, text, rules, where, ...more });
const [WEAK, STRONG] = [['weak', 'lighter', 'energy', 'charge'], ['strong', 'lighter', 'energy', 'charge']];
const BETA_PLUS = ['weak', 'lighter', 'lepton', 'energy'];
export const DECAYS = {
  neutron: d('A free neutron decays', ['proton', 'electron', 'antineutrino'], '0.78 MeV', 'about 15 minutes', 240, 'A down quark became an up quark. This is beta decay. It works because a neutron has a little more mass than a proton and an electron together. In a stable nucleus it would cost energy, so there it does not happen.', BETA_PLUS, 'In every beam of free neutrons, for example at research reactors.', { id: 'decay-neutron', slow: true, lab: ['neutron'] }),
  antineutron: d('A free neutron decays', ['antiproton', 'positron', 'neutrino'], '0.78 MeV', 'about 15 minutes, as for the neutron', 240, 'It decays like its matter twin, the neutron, but every piece is swapped for its own twin.', BETA_PLUS, '', { id: 'decay-neutron', slow: true, lab: ['antineutron'] }),
  deltaPlusPlus: d('Delta decays', ['proton', 'piPlus'], '154 MeV', '0.000 000 000 000 000 000 000 006 seconds', 4, 'A down quark and its antiquark appear. One goes into the proton, the other into the pion. The strong force does this, and it is extremely fast.', STRONG, 'Often made for a moment when cosmic rays hit the air.', { id: 'decay-delta' }),
  deltaMinus: d('Delta decays', ['neutron', 'piMinus'], '153 MeV', '0.000 000 000 000 000 000 000 006 seconds', 4, 'An up quark and its antiquark appear. One goes into the neutron, the other into the pion. The strong force does this, and it is extremely fast.', STRONG, '', { id: 'decay-delta' }),
  lambda: d('Lambda decays', ['proton', 'piMinus'], '37.8 MeV', '0.26 billionths of a second', 6, 'Only the weak force can change a strange quark, so the Lambda has to wait for it. Here the strange quark became an up quark. About one in three Lambdas gives a neutron and a neutral pion instead.', WEAK, 'Found in 1950 in cosmic rays, by physicists from Melbourne. The two tracks look like the letter V.'),
  sigmaPlus: d('Sigma+ decays', ['proton', 'piZero'], '116 MeV', '0.08 billionths of a second', 6, 'The strange quark became an up or a down quark. About half give this, the others a neutron and a pion.', WEAK, 'Seen in cosmic rays and at accelerators.', { id: 'decay-sigma' }),
  sigmaMinus: d('Sigma− decays', ['neutron', 'piMinus'], '118 MeV', '0.15 billionths of a second', 6, 'The strange quark is gone. A neutron and a pion are left.', WEAK, 'Seen at accelerators.', { id: 'decay-sigma' }),
  xiZero: d('Neutral Xi decays', ['lambda', 'piZero'], '64 MeV', '0.29 billionths of a second', 6, 'One of its two strange quarks changed. The other one is still in the Lambda, which decays next.', WEAK, 'Seen at accelerators.', { id: 'decay-xi' }),
  xiMinus: d('Xi− decays', ['lambda', 'piMinus'], '66 MeV', '0.16 billionths of a second', 6, 'One of its two strange quarks changed. The other one is still in the Lambda, which decays next.', WEAK, 'Physicists call the Xi the cascade particle, because it decays step by step.', { id: 'decay-xi' }),
  omegaMinus: d('Omega− decays', ['lambda', 'kaonMinus'], '63 MeV', '0.08 billionths of a second', 6, 'One of its three strange quarks changed. The other two are now in the Lambda and in the kaon.', WEAK, 'Found in 1964 at Brookhaven in the USA.'),
  piZero: d('Neutral pion becomes light', ['photon', 'photon'], '135 MeV', '0.000 000 000 000 000 08 seconds', 5, 'Its quark and antiquark destroyed each other and left two flashes of light.', ['antimatter', 'energy', 'momentum'], 'In the air above you, when cosmic rays arrive from space.'),
  piPlus: d('Charged pion decays', ['antimuon', 'muonNeutrino'], '33.9 MeV', '26 billionths of a second', 6, 'Its up quark and anti-down quark destroy each other. They cannot leave only light, because the charge of +1 must stay. So the weak force makes an antimuon and a neutrino.', ['weak', 'lighter', 'muon', 'charge'], 'High in the air. Most muons that reach you come from pions.', { id: 'decay-pion' }),
  piMinus: d('Charged pion decays', ['muon', 'muonAntineutrino'], '33.9 MeV', '26 billionths of a second', 6, 'Its down quark and anti-up quark destroy each other. They cannot leave only light, because the charge of −1 must stay. So the weak force makes a muon and an antineutrino.', ['weak', 'lighter', 'muon', 'charge'], '', { id: 'decay-pion' }),
  kaonPlus: d('Charged kaon decays', ['antimuon', 'muonNeutrino'], '388 MeV', '12 billionths of a second', 6, 'The weak force turned it into an antimuon and a neutrino. It can also decay into two or three pions.', ['weak', 'muon', 'charge'], 'In cosmic rays and at accelerators. The NA62 experiment at CERN was built to study kaon decays.', { id: 'decay-kaon' }),
  kaonMinus: d('Charged kaon decays', ['muon', 'muonAntineutrino'], '388 MeV', '12 billionths of a second', 6, 'The weak force turned it into a muon and an antineutrino. It can also decay into two or three pions.', ['weak', 'muon', 'charge'], '', { id: 'decay-kaon' }),
  kaonZero: d('Neutral kaon decays', ['piPlus', 'piMinus'], '218 MeV', '0.09 billionths of a second for one half of them, and about 570 times longer for the other half', 6, 'It fell apart into two pions, as the short-lived half usually does. The long-lived half nearly always gives three particles.', WEAK, 'In 1964, a few long-lived kaons also gave two pions. This showed that matter and antimatter are not perfect mirror images.', { id: 'decay-neutral-kaon' }),
  antikaonZero: d('Neutral kaon decays', ['piPlus', 'piMinus'], '218 MeV', '0.09 billionths of a second for one half of them, and about 570 times longer for the other half', 6, 'It fell apart into two pions, as the short-lived half usually does. The long-lived half nearly always gives three particles.', WEAK, '', { id: 'decay-neutral-kaon' }),
  phi: d('Phi decays', ['kaonPlus', 'kaonMinus'], '32.1 MeV', '0.000 000 000 000 000 000 000 15 seconds', 4, 'A new pair of quarks appeared, and now there are two kaons. About half of all Phis do this.', ['strong', 'confinement', 'energy'], 'A machine near Rome made billions of Phis to study kaons.'),
  muon: d('Muon decays', ['electron', 'antineutrino', 'muonNeutrino'], '105.1 MeV', '2.2 millionths of a second', 8, 'The weak force turns it into the much lighter electron. The muon neutrino keeps the muon count, and the antineutrino balances the new electron.', ['weak', 'lighter', 'muon', 'lepton'], 'In the air around you. Muons are made by cosmic rays high above.', { id: 'decay-muon' }),
  antimuon: d('Muon decays', ['positron', 'neutrino', 'muonAntineutrino'], '105.1 MeV', '2.2 millionths of a second', 8, 'The weak force turns it into the much lighter positron. The muon antineutrino keeps the muon count, and the neutrino balances the new positron.', ['weak', 'lighter', 'muon', 'lepton'], '', { id: 'decay-muon' }),
  be8: d('Beryllium-8 falls apart', ['helium4', 'helium4'], '0.09 MeV', '0.000 000 000 000 000 1 seconds', 9, 'It fell back into two helium nuclei. In a star, a third one sometimes hits it just in time.', ['strong', 'energy', 'electric'], 'In old stars. This is why carbon is so hard to make.', { area: 'stars', lab: ['helium4', 'helium4'] }),
  n13: d('Carbon cycle, step 2', ['c13', 'positron', 'neutrino'], '1.2 MeV', 'about 14 minutes', 12, 'One proton turned into a neutron. The nucleus is now carbon-13.', BETA_PLUS, 'In stars. Hospitals also use nitrogen-13 to look at the heart.', { id: 'carbon-cycle', area: 'stars', slow: true, lab: ['c12', 'proton'] }),
  o15: d('Carbon cycle, step 5', ['n15', 'positron', 'neutrino'], '1.73 MeV', 'about 3 minutes', 12, 'One proton turned into a neutron. The nucleus is now nitrogen-15.', BETA_PLUS, 'In stars. Hospitals also use oxygen-15 to follow blood in the brain.', { id: 'carbon-cycle', area: 'stars', slow: true, lab: ['n14', 'proton'] }),
  triton: d('Tritium decays', ['helium3', 'electron', 'antineutrino'], '0.0186 MeV', 'about 18 years on average, and half of it is gone after 12.3 years', 60, 'One neutron turned into a proton. This is called beta decay. It can happen because helium-3 and an electron together have a tiny bit less mass than tritium.', BETA_PLUS, 'In glowing exit signs and watch hands that need no battery.', { id: 'decay-tritium', area: 'nuclear', slow: true, lab: ['deuteron', 'neutron'] }),
  tritiumAtom: d('Tritium decays', ['helium3Ion', 'electron', 'antineutrino'], '0.0186 MeV', 'about 18 years on average, and half of it is gone after 12.3 years', 60, 'One neutron in its nucleus turned into a proton. The atom is now a helium-3 ion.', BETA_PLUS, '', { id: 'decay-tritium', area: 'nuclear', slow: true, lab: ['triton', 'electron'] }),
  c14: d('Carbon-14 decays', ['n14', 'electron', 'antineutrino'], '0.156 MeV', 'about 8,200 years on average, and half of it is gone after 5,700 years', 45, 'One neutron turned into a proton. The nucleus is nitrogen again.', BETA_PLUS, 'Willard Libby used this in the 1940s to find the age of old things that once lived.', { area: 'nuclear', slow: true, lab: ['n14', 'neutron'] }),
  po210: d('Polonium gives off helium', ['pb206', 'helium4'], '5.4 MeV', 'about 200 days on average, and half of it is gone after 138 days', 12, 'Its 84 protons push each other apart, and the strong force can only just hold them. In the end a helium nucleus tunnels out, and lead is left. This is called alpha decay.', ['strong', 'electric', 'tunnel', 'lighter'], 'Marie and Pierre Curie discovered polonium in 1898. She named it after Poland, where she was born.', { area: 'nuclear' }),
};
for (const id of TWINS) {
  const x = DECAYS[id];
  const twin = TWIN[id];
  x.id ??= `decay-${id}`;
  DECAYS[twin] = { ...x, products: x.products.map((p) => TWIN[p]), text: `It decays like its matter twin, the ${KINDS[id].name}, but every piece is swapped for its own twin.`, where: '' };
}
for (const [kind, x] of Object.entries(DECAYS)) {
  x.id ??= `decay-${kind}`;
  x.area ??= 'decays';
  EVENTS.push({ ...x, type: 'decay', inputs: [kind], lab: x.lab ?? QUARKS_IN[kind] ?? [kind] });
}
export function decay(item) {
  const x = DECAYS[item.kind];
  if (!x) return null;
  return { ok: true, products: x.products.map(make), title: `${info(item).name} decayed`, text: `${x.text} Real lifetime: ${x.life}.`, energy: x.energy, id: x.id, rules: x.rules };
}
// These leave the lab at once: nothing here can hold them.
export const FLIES_AWAY = new Set(['photon', 'neutrino', 'antineutrino', 'muonNeutrino', 'muonAntineutrino']);

export const make = (kind) => ({ kind });
const quarkPair = (quarks) => ({ kind: 'quarkPair', quarks });

export function info(item) {
  if (item.kind !== 'quarkPair') return KINDS[item.kind];
  const parts = item.quarks.map((q) => KINDS[q]);
  const sum = (f) => parts.reduce((s, p) => s + p[f], 0);
  return {
    name: 'Unfinished group', symbol: parts.map((p) => p.symbol).join(' '),
    charge: sum('charge'), baryon: sum('baryon'), lepton: 0, about: 'Needs one more quark.',
  };
}

export function chargeText(item) {
  const c = info(item).charge;
  if (c === 0) return 'neutral';
  const sign = c > 0 ? '+' : '−';
  const n = Math.abs(c);
  return `charge ${sign}${n % 3 === 0 ? n / 3 : `${n}/3`}`;
}

const quarksOf = (item) => (QUARKS.has(item.kind) ? [item.kind] : item.kind === 'quarkPair' ? item.quarks : null);
const no = (title, text) => ({ ok: false, title, text });
const BY_INPUTS = new Map(EVENTS.filter((x) => x.type === 'combine' || x.type === 'quarks').map((x) => [sortKey(x.inputs), x]));

// The result has `energy` when energy is set free, or `needs` when the reaction takes energy in.
export function combine(a, b) {
  const qa = quarksOf(a);
  const qb = quarksOf(b);
  if (qa && qb) return combineQuarks([...qa, ...qb]);

  const x = BY_INPUTS.get(sortKey([a.kind, b.kind]));
  if (x) return { ok: true, products: x.products.map(make), title: x.title ?? KINDS[x.products[0]].name, text: x.text, energy: x.energy, id: x.id, rules: x.rules, ...(x.needs && { needs: x.needs }) };
  return explainWhyNot(a, b, qa || qb);
}

function combineQuarks(bag) {
  const found = HADRONS[sortKey(bag)];
  if (found) {
    const { id, rules } = BY_INPUTS.get(sortKey(bag));
    return { ok: true, products: [make(found)], title: KINDS[found].name, text: KINDS[found].about, id, rules };
  }
  const anti = bag.filter(isAnti).length;
  if (bag.length === 2) {
    return { ok: true, products: [quarkPair(bag)], title: 'Almost there', text: `Two ${anti ? 'antiquarks' : 'quarks'} can't stay like this. Add one more.` };
  }
  if (bag.length > 3) return no('Too many quarks', 'Three quarks make a complete set. Use one more, not a whole group.');
  return no('That mix does not balance', 'Use three quarks, three antiquarks, or one quark with one antiquark.');
}

const FULL_ATOMS = new Set([2, 10]); // helium and neon
const CALM = new Set(['h2', 'water', 'n2', 'co2', 'ch4', 'nh3', 'hf']); // molecules with full shells that ignore each other
const NO_EXTRA_ELECTRON = new Set(['helium', 'helium3Atom', 'be9e4', NITROGEN, 'ne20e10', 'h2', 'water', 'n2', 'co', 'co2', 'ch4', 'nh3']);

function explainWhyNot(a, b, hasLooseQuark) {
  const kinds = [a.kind, b.kind];
  const both = (x) => kinds.every((v) => v === x);
  const has = (x) => kinds.includes(x);
  const other = (x) => info(kinds[0] === x ? b : a);
  if (kinds.some((x) => x.toLowerCase().includes('neutrino'))) return no('Straight through', 'Neutrinos hardly ever touch anything.');
  if (has('photon')) return no('Light flies on', 'An atom can take in a photon, but only if the energy fits. In this lab, light is too fast to catch. The simulation Hydrogen light shows how it works.');
  if (hasLooseQuark) {
    if (kinds.some((x) => ['electron', 'positron', 'muon', 'antimuon'].includes(x))) return no('They ignore the strong force', 'Electrons, muons and their twins do not feel the force that holds quarks together.');
    return no('Already complete', 'That particle has all the quarks it needs. Build a new one from loose quarks.');
  }
  if (both('neutron')) return no('They will not stick', 'Two neutrons alone do not form a stable pair. Try a proton with a neutron.');
  if (both('electron') || both('positron')) return no('They push apart', 'Equal charges repel each other.');
  if (has('helium4') && (has('proton') || has('neutron'))) return no('Falls apart at once', 'No nucleus with exactly five protons and neutrons is stable.');
  const [ia, ib] = [info(a), info(b)];
  const [ca, cb] = [ia.charge, ib.charge];
  const electrons = (x) => (x.baryon > 0 ? x.lepton : 0);
  const positrons = (x) => (x.baryon < 0 ? -x.lepton : 0);
  if (ia.baryon * ib.baryon < 0 || (has('positron') && electrons(other('positron'))) || (has('electron') && positrons(other('electron')))) {
    return no('Matter and antimatter', 'In reality they would destroy each other, at least in part. This lab only shows the simplest cases, such as a proton with an antiproton.');
  }
  if (ca * cb > 0) return no('They push apart', 'Both have the same kind of charge, so they repel each other.');
  if (has('electron')) {
    const { parts } = other('electron');
    if (other('electron').charge === 0 && other('electron').baryon > 0 && !has('neutron')) {
      return NO_EXTRA_ELECTRON.has(kinds.find((x) => x !== 'electron')) ? no('No room left', 'This one is already neutral, and all its low places for electrons are taken.')
        : no('Already neutral', 'Some neutral atoms and molecules can hold one extra electron. This lab shows that only for hydrogen and chlorine.');
    }
    if (parts && !parts.e) return no('It stays a bare nucleus', 'A real one would catch electrons and become an atom. This lab builds atoms only from the most common nuclei.');
  }
  if (has('muon') && other('muon').charge > 0 && other('muon').baryon > 0) return no('It would circle the nucleus', 'A muon can take the place of an electron, very close to the nucleus. This lab does not show such atoms.');
  const chemical = (kind, x) => x.lepton > 0 && x.baryon > 0 && (MOLECULES[kind] || x.parts);
  if (kinds.every((kind, i) => chemical(kind, [ia, ib][i])) && ca === 0 && cb === 0) {
    if ([ia, ib].some(({ parts }) => parts && FULL_ATOMS.has(parts.Z))) return no('It wants nothing', 'Helium and neon have a full outer shell, so they do not bond with other atoms.');
    if (kinds.every((x) => CALM.has(x))) return no('They leave each other alone', 'Every atom in them already has a full outer shell, so no new bond forms.');
  }
  const bare = (x) => x.parts && x.charge > 0;
  if ((bare(ia) && chemical(b.kind, ib)) || (bare(ib) && chemical(a.kind, ia))) return no('Electrons first', 'Atoms make bonds with their electrons. Give the nucleus all its electrons, then try again.');
  return no('No recipe for this yet', 'This lab only knows a small set of real reactions, and this is not one of them.');
}

export function breakApart(item) {
  if (item.kind === 'quarkPair') {
    return { ok: true, products: item.quarks.map(make), title: 'Back to single quarks', text: 'Single quarks are only possible in this lab. In nature they are never seen alone.' };
  }
  if (DECAYS[item.kind] && !DECAYS[item.kind].slow) return decay(item);
  if (BREAKS[item.kind]) {
    const what = info(item);
    const known = EVENTS.find((x) => x.type === 'pull' && x.inputs[0] === item.kind); // the few that are also in the list of reactions
    return { ok: true, products: BREAKS[item.kind].map(make), title: `${what.name} split`, text: known?.text ?? 'It takes the same energy to pull it apart as was released when it formed.', ...(known && { id: known.id, rules: known.rules, needs: known.needs }) };
  }
  const pull = EVENTS.find((x) => x.type === 'pull' && x.inputs[0] === item.kind);
  if (pull) return { ok: true, products: pull.products.map(make), title: 'You cannot pull a quark out', text: pull.text, id: pull.id, rules: pull.rules, needs: pull.needs };
  if (item.kind === 'u235') return no('Too strong for your hand', 'The strong force holds this nucleus together. Hit it with a neutron instead.');
  if (info(item).parts) return no('Too strong for your hand', 'The strong force holds this nucleus together, and this lab has no way to split it.');
  return no('Nothing inside to split', 'As far as anyone knows, this has no smaller parts.');
}

const ALIASES = {
  up: ['up', 'u', 'up quark', 'up quarks', 'ups'], down: ['down', 'd', 'down quark', 'down quarks', 'downs'], strange: ['strange', 's', 'strange quark', 'strange quarks'],
  antiup: ['anti up', 'antiup', 'anti up quark', 'antiup quark'], antidown: ['anti down', 'antidown', 'anti down quark', 'antidown quark'], antistrange: ['anti strange', 'antistrange', 'anti strange quark', 'antistrange quark'],
  electron: ['electron', 'electrons', 'e', 'e-'], positron: ['positron', 'positrons', 'e+', 'anti electron', 'antielectron'],
  photon: ['photon', 'photons', 'light'], proton: ['proton', 'protons', 'p'], neutron: ['neutron', 'neutrons', 'n'],
  antiproton: ['antiproton', 'antiprotons', 'anti proton'], antineutron: ['antineutron', 'antineutrons', 'anti neutron'],
  deltaPlusPlus: ['delta', 'delta++'], deltaMinus: ['delta-'],
  lambda: ['lambda', 'lambdas'], sigmaPlus: ['sigma', 'sigma+'], sigmaMinus: ['sigma-'], xiZero: ['xi', 'xi0', 'neutral xi'], xiMinus: ['xi-'], omegaMinus: ['omega', 'omega-'],
  piPlus: ['pion', 'pions', 'pion+', 'pi+'], piMinus: ['pion-', 'pi-'], piZero: ['neutral pion', 'pi0'],
  kaonPlus: ['kaon', 'kaons', 'kaon+', 'k+'], kaonMinus: ['kaon-', 'k-'], kaonZero: ['neutral kaon', 'k0'], antikaonZero: ['neutral antikaon', 'antikaon', 'anti kaon'], phi: ['phi'],
  deuteron: ['deuteron', 'deuterons', 'deuterium', 'deuterium nucleus'], triton: ['triton', 'tritons', 'tritium', 'tritium nucleus'], antideuteron: ['antideuteron', 'anti deuteron', 'anti deuterium'],
  helium3: ['helium 3', 'helium3', 'he3', 'he 3'], helium4: ['helium nucleus', 'helium 4', 'helium4', 'alpha', 'alpha particle'],
  hydrogen: ['hydrogen', 'hydrogens', 'hydrogen atom', 'h'], helium: ['helium', 'helium atom', 'he'],
  hydride: ['hydride', 'h-', 'negative hydrogen'], deuteriumAtom: ['deuterium atom'], tritiumAtom: ['tritium atom'], helium3Atom: ['helium 3 atom'],
  antihydrogen: ['antihydrogen', 'anti hydrogen'],
  muon: ['muon', 'muons'], antimuon: ['antimuon', 'antimuons', 'anti muon'], neutrino: ['neutrino', 'neutrinos'], antineutrino: ['antineutrino', 'anti neutrino'],
  h2: ['h2', 'hydrogen molecule'], h2Plus: ['h2+', 'hydrogen molecule ion'], water: ['water', 'h2o', 'water molecule'], o2: ['o2', 'oxygen molecule'], n2: ['n2', 'nitrogen molecule'], co: ['co', 'carbon monoxide'], co2: ['co2', 'carbon dioxide'], oh: ['oh', 'hydroxyl'],
  ch: ['ch', 'methylidyne'], ch2: ['ch2', 'methylene'], ch3: ['ch3', 'methyl'], ch4: ['ch4', 'methane', 'natural gas'], nh: ['nh', 'imidogen'], nh2: ['nh2', 'amidogen'], nh3: ['nh3', 'ammonia'],
  no: ['no', 'nitric oxide', 'nitrogen monoxide'], no2: ['no2', 'nitrogen dioxide'], o3: ['o3', 'ozone'], h2o2: ['h2o2', 'hydrogen peroxide'],
  lih: ['lih', 'lithium hydride'], hf: ['hf', 'hydrogen fluoride'], hcl: ['hcl', 'hydrogen chloride'], cl2: ['cl2', 'chlorine molecule'], nacl: ['nacl', 'salt', 'table salt', 'sodium chloride'],
  chloride: ['chloride', 'chloride ion', 'cl-'], [SODIUM_ION]: ['sodium ion', 'na+'],
  po210: ['polonium', 'polonium nucleus'], u235: ['uranium', 'uranium nucleus'], pb206: ['lead', 'lead nucleus'],
};
for (const id of TWINS) ALIASES[TWIN[id]] = ALIASES[id].flatMap((x) => [`anti ${x}`, `anti${x}`]);
for (const [id, [Z, N, name, symbol, steps]] of Object.entries(HEAVIER)) {
  const [n, s] = [name.split('-')[0].toLowerCase(), symbol.toLowerCase()];
  (ALIASES[id] ??= []).push(`${n} ${Z + N}`, `${n} ${Z + N} nucleus`, `${s}${Z + N}`, `${s} ${Z + N}`);
  if (!steps.length) continue;
  ALIASES[id].push(`${n} nucleus`, `${n} nuclei`);
  ALIASES[ionId(id, Z)] = [n, `${n}s`, `${n} atom`, `${n} atoms`, s].filter((x) => x !== 'n'); // n is the neutron
}
const ALIAS_TO_KIND = new Map(Object.entries(ALIASES).flatMap(([kind, names]) => names.map((n) => [n, kind])));
const NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const SKIP = new Set(['and', 'plus', 'with', '+', 'of', 'some', 'the', 'add', 'make', 'create', 'quark', 'quarks']);
export const MAX_PER_COMMAND = 12;

// "2 up and 1 down" -> ['up', 'up', 'down']
export function parseCommand(text) {
  const words = text.toLowerCase().replace(/−/g, '-').replace(/[,;.]/g, ' ').replace(/anti-/g, 'anti ').replace(/([a-z])-(?=\d)/g, '$1 ').split(/\s+/).filter(Boolean);
  const kinds = [];
  const unknown = [];
  let count = 1;
  for (let i = 0; i < words.length;) {
    let matched = 0;
    for (let len = Math.min(3, words.length - i); len > 0 && !matched; len--) {
      const kind = ALIAS_TO_KIND.get(words.slice(i, i + len).join(' '));
      if (kind) {
        for (let n = 0; n < count && kinds.length < MAX_PER_COMMAND; n++) kinds.push(kind);
        matched = len;
        count = 1;
      }
    }
    if (matched) { i += matched; continue; }
    const number = NUMBERS[words[i]] ?? (/^\d+$/.test(words[i]) ? Number(words[i]) : null);
    if (number !== null) count = number;
    else if (!SKIP.has(words[i])) unknown.push(words[i]);
    i++;
  }
  return { kinds, unknown };
}
