// Measured masses of nuclei, and the energy that is free when one set of nuclei turns into another.
// Masses are of whole neutral atoms in u, from the NIST table "Atomic Weights and Isotopic Compositions".
// Using whole atoms counts the electrons on both sides, and also the two positrons that the Sun makes and destroys.
export const U_MEV = 931.49410, COAL = 29.3076e6; // 1 u in MeV. COAL: joules from 1 kg of coal (the unit "coal equivalent")
const JOULE = 1.602176634e-13, U_KG = 1.66053907e-27;

export const ATOMS = { // name: [protons, all particles, mass]
  n: [0, 1, 1.00866491588],
  H1: [1, 1, 1.00782503223], H2: [1, 2, 2.01410177812], H3: [1, 3, 3.0160492779], He4: [2, 4, 4.00260325413],
  Li6: [3, 6, 6.0151228874], Li7: [3, 7, 7.0160034366], Be9: [4, 9, 9.012183065], B11: [5, 11, 11.00930536],
  C12: [6, 12, 12], N14: [7, 14, 14.00307400443], O16: [8, 16, 15.99491461957], F19: [9, 19, 18.99840316273],
  Ne20: [10, 20, 19.9924401762], Mg24: [12, 24, 23.985041697], Al27: [13, 27, 26.98153853], Al28: [13, 28, 27.98191021], Si28: [14, 28, 27.97692653465],
  S32: [16, 32, 31.9720711744], Ca40: [20, 40, 39.962590863], Ti48: [22, 48, 47.94794198], Cr52: [24, 52, 51.94050623],
  Fe56: [26, 56, 55.93493633], Ni62: [28, 62, 61.92834537], Zn64: [30, 64, 63.92914201], Kr84: [36, 84, 83.9114977282],
  Sr88: [38, 88, 87.9056125], Zr90: [40, 90, 89.9046977], Kr92: [36, 92, 91.9261731], Mo98: [42, 98, 97.90540482],
  Ag107: [47, 107, 106.9050916], Te112: [52, 112, 111.9167279], Sn120: [50, 120, 119.90220163], Xe132: [54, 132, 131.9041550856],
  Ba138: [56, 138, 137.905247], Ce140: [58, 140, 139.9054431], Ba141: [56, 141, 140.9144033], Nd142: [60, 142, 141.907729],
  Gd158: [64, 158, 157.9241123], Er166: [68, 166, 165.9302995], Hf180: [72, 180, 179.946557], W184: [74, 184, 183.95093092],
  Os192: [76, 192, 191.961477], Au197: [79, 197, 196.96656879], Pb208: [82, 208, 207.9766525], Th232: [90, 232, 232.0380558],
  U235: [92, 235, 235.0439301], U238: [92, 238, 238.0507884],
};

const PER_PARTICLE = (name) => ATOMS[name][2] / ATOMS[name][1];
// How far a nucleus sits above iron-56, the lowest of all: extra mass per particle, in MeV.
export const height = (name) => (PER_PARTICLE(name) - PER_PARTICLE('Fe56')) * U_MEV;
// The slope itself: the nuclei that last (and tritium), from light to heavy. The others stand beside it at their own height.
export const SLOPE = Object.keys(ATOMS).filter((name) => !['n', 'Al28', 'Te112', 'Kr92', 'Ba141'].includes(name));

export const REACTIONS = {
  sun: { from: ['H1', 'H1', 'H1', 'H1'], to: ['He4'] },
  plant: { from: ['H2', 'H3'], to: ['He4', 'n'] },
  star: { from: ['He4', 'He4', 'He4'], to: ['C12'] },
  uranium: { from: ['U235', 'n'], to: ['Kr92', 'n', 'n', 'n', 'Ba141'] },
  join: { from: ['Fe56', 'Fe56'], to: ['Te112'] },
  split: { from: ['Fe56'], to: ['Al28', 'Al28'] },
};
const sum = (names, k) => names.reduce((s, name) => s + ATOMS[name][k], 0);
export const particles = (names) => sum(names, 1);
export const released = ({ from, to }) => (sum(from, 2) - sum(to, 2)) * U_MEV; // MeV. Below zero: it costs energy
export const massLost = (r) => released(r) / (sum(r.from, 2) * U_MEV); // part of the mass that leaves as energy
export const coalFor = (r) => (released(r) * JOULE) / (sum(r.from, 2) * U_KG) / COAL; // kg of coal with the same energy as 1 kg of this fuel
