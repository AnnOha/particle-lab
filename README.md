# Particle Lab

**Build matter from its smallest pieces, in your browser, with your mouse or your bare hands.**

Put three quarks together and you get a proton. Add an electron and you get hydrogen. Bring matter and antimatter together and only light is left. Every reaction follows the rules of real physics, and the lab tells you why it works, or why it doesn't.

### [▶ Open the lab](https://annoha.github.io/particle-lab/)

Nothing to install. It works best on a computer with Chrome or Edge.

![Particles floating in the lab: a proton, a neutron, quarks, a helium nucleus and a water molecule](docs/build.jpg)

## What you can do

| | |
|---|---|
| **Build** | Type `2 up and 1 down`, or drag particles together. Double-click one to split it. |
| **Atoms** | Look at the electron clouds of the first 36 elements, one shell at a time. |
| **Reactions** | 109 reactions: decays, fusion in stars, antimatter, chemistry and more. Each one shows its symbols, its energy and the rules behind it. |
| **Simulations** | 7 simulations, such as a zoom from a drop of water down to a quark, the double slit and a particle collider. |
| **Quantum** | 8 animated experiments, such as Schrödinger's cat, tunnelling and entanglement. |
| **Guide** | 76 short pages in simple English that explain what each thing is and what it does. |

| Inside a proton | Schrödinger's cat |
|---|---|
| ![Three quarks in a glowing field of gluons](docs/proton.jpg) | ![A glass box with an awake cat and a lying cat at the same time](docs/cat.jpg) |
| **Fusion and fission** | **Particle collider** |
| ![A slope of nuclei with iron at the bottom](docs/fusion-and-fission.jpg) | ![Two muon tracks in a detector](docs/collider.jpg) |

## Try these first

1. **Simulations → Zoom to a quark → Fly in.** Travel from a drop of water to a quark, 1.4 billion times closer.
2. **Quantum → Schrödinger's cat → Close the lid.** Then open the box and see what happened.
3. **Simulations → Fusion and fission.** See why joining small nuclei and splitting big ones both give energy.

## Use your hands

Press **Use my hands** and allow the camera.

| Hand sign | What it does |
|---|---|
| Pinch | Grab a particle, or press a button |
| Pinch and move | Turn the view |
| Two hands pinched | Pull apart to zoom or to split |
| Two fingers up | Move up or down to zoom |
| Fist, held | Reset the view |
| Thumbs up, held | Press the main button |
| Open hand, swipe | Next or previous |

**Your video stays on your computer.** The hands are found inside your browser, and no picture is sent anywhere. Only the hand-finding model is downloaded from Google when you turn the camera on.

## What is real, and what is simplified

- **Real:** charges, quark contents, masses, energies, lifetimes and the shapes of electron clouds. The clouds are drawn from the wave equation of quantum mechanics, and the fusion and fission energies come from measured atomic masses.
- **Symbols:** quarks are drawn as balls, and gluons as glowing threads and coils. Nobody can see what they really look like.
- **Simplified:** rare reactions happen much more easily here, and time runs faster or slower than in nature.
- The collider makes its own simulated data. It is not real CERN data.

This is a learning project. If you find a mistake in the physics, please open an issue.

## Run it on your own computer

You need [Node.js](https://nodejs.org) 20 or newer.

```
git clone https://github.com/AnnOha/particle-lab.git
cd particle-lab
npm install
npm start
```

Then open http://localhost:4173. On Windows you can also double-click `start.bat`.

| Command | What it does |
|---|---|
| `npm test` | Runs the 98 tests of the physics, the texts and the hand signs |
| `npm run build` | Packs the website into the folder `dist` |

Every push to `main` runs the tests and then updates the website by itself (`.github/workflows/pages.yml`).

## How it is made

Plain JavaScript modules and [three.js](https://threejs.org), without a framework. The physics is kept apart from the drawing, so it can be tested alone.

| Files in `public` | What is inside |
|---|---|
| `physics.js`, `rules.js` | Particles, reactions and conservation laws |
| `orbitals.js`, `simphysics.js`, `quantumphysics.js`, `masses.js`, `scale.js` | The maths behind the atoms, simulations and experiments |
| `visuals.js`, `field.js`, `zoom.js`, `sims.js`, `slope.js`, `quantum.js` | The 3D drawing and animation |
| `hands.js`, `hand-worker.js`, `gestures.js` | Hand tracking and hand signs |
| `guide.js` | The guide book |
| `main.js`, `exhibits.js`, `tour.js` | The lab itself, the pages and the welcome tour |

## Sources and thanks

- Atomic masses: [NIST, Atomic Weights and Isotopic Compositions](https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl)
- Size of the proton: [Particle Data Group](https://pdg.lbl.gov)
- Upper limit for the size of a quark: [ZEUS collaboration, arXiv:1604.01280](https://arxiv.org/abs/1604.01280)
- 3D: [three.js](https://threejs.org) (MIT)
- Hand tracking: [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) by Google (Apache 2.0)
- Smooth hand movement: [1€ Filter](https://gery.casiez.net/1euro/) by Géry Casiez and others (BSD)
- Font: [Geologica](https://fonts.google.com/specimen/Geologica) (SIL Open Font License)

Made by [Anna Ohanian](https://github.com/AnnOha).
