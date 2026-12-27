// Five of the simulations (the others: zoom.js, slope.js). All numbers come from simphysics.js; this file only draws them.
import * as THREE from 'three';
import { slider, button, choice, row, chart } from './controls.js';
import { sample, radiusAt, LETTER } from './orbitals.js';
import * as P from './simphysics.js';

const { min, max, sin, cos, sqrt, hypot, exp, floor, round, PI } = Math;
const rnd = Math.random;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const css = (c, a = 1) => `rgb(${c.map((v) => round(v * 255)).join(' ')} / ${a})`;
const [WARM, COOL, PALE, AMBER, BLUE, LIGHT, INK, QUIET] = ['#ff7a63', '#38d3f5', '#bcc6ff', '#ffb45e', '#5fb4ff', '#fff4cf', '#eef2ff', '#a3b1dd'].map(rgb);
const LINE = 'rgb(163 177 221 / .28)', TEXT = css(INK), SOFT = css(QUIET);
const ease = (t) => 1 - (1 - min(1, max(0, t))) ** 3;

// ---------- drawing kit ----------
// Three building blocks draw nearly everything, each in a single draw call: ribbons (lines with a real width),
// lit balls and soft glows. Colours are the plain sRGB values of the palette.
const RIBBON = {
  vertexShader: `attribute vec4 aFrom, aTo, aTint; varying vec4 vTint; varying float vSide;
void main(){
  vec3 a = (modelViewMatrix*vec4(aFrom.xyz, 1.)).xyz, b = (modelViewMatrix*vec4(aTo.xyz, 1.)).xyz, p = mix(a, b, position.x);
  p += normalize(cross(b - a, -p) + 1e-7)*position.y*aFrom.w*.5*length(modelViewMatrix[0].xyz);
  vTint = vec4(aTint.rgb, mix(aTint.a, aTo.w, position.x)); vSide = position.y;
  gl_Position = projectionMatrix*vec4(p, 1.);
}`,
  fragmentShader: 'varying vec4 vTint; varying float vSide; void main(){ gl_FragColor = vec4(vTint.rgb, vTint.a*smoothstep(0., .7, 1. - abs(vSide))); }',
};
const BALL = {
  vertexShader: `attribute vec4 aTint; attribute float aSize; uniform float uHalf; varying vec4 vTint; varying vec3 vAt; varying float vR, vPx;
void main(){
  vec4 mv = modelViewMatrix*vec4(position, 1.);
  vTint = aTint; vAt = mv.xyz; vR = aSize*length(modelViewMatrix[0].xyz);
  vPx = vR*uHalf*projectionMatrix[1][1]/-mv.z;
  gl_PointSize = 2.*vPx;
  gl_Position = aSize > 0. ? projectionMatrix*mv : vec4(0., 0., 2., 1.);
}`,
  fragmentShader: `uniform mat4 projectionMatrix; varying vec4 vTint; varying vec3 vAt; varying float vR, vPx;
void main(){
  vec2 q = gl_PointCoord*2. - 1.; q.y = -q.y;
  float d = length(q); if (d > 1.) discard;
#ifdef SOFT
  gl_FragColor = vec4(vTint.rgb, vTint.a*pow(1. - d, 1.7));
#else
  vec3 n = vec3(q, sqrt(1. - d*d)), sun = vec3(-.45, .6, .66);
  float lit = .3 + .78*max(0., dot(n, sun)), shine = pow(max(0., reflect(-sun, n).z), 26.)*.4, rim = pow(1. - n.z, 3.)*.22;
  float edge = clamp((1. - d)*vPx, 0., 1.); if (edge < .4) discard;
  gl_FragColor = vec4(vTint.rgb*(lit + rim) + shine, vTint.a*edge);
#ifdef TOUCHING
  vec4 clip = projectionMatrix*vec4(vAt.xy, vAt.z + n.z*vR, 1.); // balls that touch need the true depth of every pixel
  gl_FragDepth = .5*clip.z/clip.w + .5;
#endif
#endif
}`,
};
const SIZE = new THREE.Vector2();

export class Kit {
  constructor(root) { this.root = root; this.bin = []; this.buffers = []; this.labels = []; this.charts = []; this.since = 0; this.eye = new THREE.Vector3(0, 0, 1); } // eye: direction to the viewer, as seen by root
  own(x) { this.bin.push(x); return x; }
  add(object, order = 0) { object.renderOrder = order; this.root.add(object); return object; }
  buffer(data) { const b = { data, lo: Infinity, hi: -1 }; this.buffers.push(b); return b; }

  ribbons(count, order = 1) {
    const g = this.own(new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const data = new THREE.InstancedInterleavedBuffer(new Float32Array(count * 12), 12);
    ['aFrom', 'aTo', 'aTint'].forEach((name, i) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(data, 4, i * 4)));
    g.instanceCount = count;
    const mesh = this.add(new THREE.Mesh(g, this.own(new THREE.ShaderMaterial({ ...RIBBON, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }))), order);
    mesh.frustumCulled = false;
    const b = this.buffer(data), a = data.array;
    return {
      mesh, count,
      put(i, x0, y0, z0, x1, y1, z1, width, c, from = 1, to = from) {
        const k = i * 12;
        a[k] = x0; a[k + 1] = y0; a[k + 2] = z0; a[k + 3] = width; a[k + 4] = x1; a[k + 5] = y1; a[k + 6] = z1; a[k + 7] = to;
        a[k + 8] = c[0]; a[k + 9] = c[1]; a[k + 10] = c[2]; a[k + 11] = from;
        b.lo = min(b.lo, i); b.hi = max(b.hi, i);
      },
      hide(from = 0, to = count) { if (to > from) { a.fill(0, from * 12, to * 12); b.lo = min(b.lo, from); b.hi = max(b.hi, to - 1); } },
    };
  }

  balls(count, soft = false, order = soft ? 1 : 0, touching = false) {
    const g = this.own(new THREE.BufferGeometry());
    const data = new THREE.InterleavedBuffer(new Float32Array(count * 8), 8);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(data, 3, 0));
    g.setAttribute('aSize', new THREE.InterleavedBufferAttribute(data, 1, 3));
    g.setAttribute('aTint', new THREE.InterleavedBufferAttribute(data, 4, 4));
    const material = this.own(new THREE.ShaderMaterial({ ...BALL, defines: soft ? { SOFT: 1 } : touching ? { TOUCHING: 1 } : {}, uniforms: { uHalf: { value: 400 } }, transparent: true, depthWrite: !soft, blending: soft ? THREE.AdditiveBlending : THREE.NormalBlending }));
    const mesh = this.add(new THREE.Points(g, material), order);
    mesh.frustumCulled = false;
    mesh.onBeforeRender = (renderer, scene, camera) => {
      material.uniforms.uHalf.value = renderer.getDrawingBufferSize(SIZE).y / 2;
      this.root.worldToLocal(this.eye.setFromMatrixPosition(camera.matrixWorld)).normalize();
    };
    const b = this.buffer(data), a = data.array;
    return {
      mesh, count,
      put(i, x, y, z, size, c, alpha = 1) {
        const k = i * 8;
        a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = size; a[k + 4] = c[0]; a[k + 5] = c[1]; a[k + 6] = c[2]; a[k + 7] = alpha;
        b.lo = min(b.lo, i); b.hi = max(b.hi, i);
      },
      hide(from = 0, to = count) { for (let i = from; i < to; i++) a[i * 8 + 3] = 0; if (to > from) { b.lo = min(b.lo, from); b.hi = max(b.hi, to - 1); } },
    };
  }

  // Words in the scene. They face the viewer and keep the same size on screen.
  label(text, x = 0, y = 0, z = 0, { color = INK, px = 15, center = [0.5, 0.5] } = {}) {
    const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), scale = 2;
    const texture = this.own(new THREE.CanvasTexture(canvas));
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = this.add(new THREE.Sprite(this.own(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false }))), 5);
    sprite.center.set(...center);
    sprite.position.set(x, y, z);
    let wide = 0;
    const high = px * 1.5;
    const write = () => {
      const font = `450 ${px * scale}px Geologica, "Segoe UI", sans-serif`;
      pen.font = font;
      wide = pen.measureText(text).width / scale + 12;
      canvas.width = wide * scale; canvas.height = high * scale;
      Object.assign(pen, { font, textBaseline: 'middle', textAlign: 'center', lineJoin: 'round', lineWidth: 4 * scale, strokeStyle: 'rgb(6 18 64 / .7)', fillStyle: css(color) });
      pen.strokeText(text, canvas.width / 2, canvas.height / 2);
      pen.fillText(text, canvas.width / 2, canvas.height / 2);
      texture.dispose(); // the size may have changed, so it needs a fresh upload
      texture.needsUpdate = true;
    };
    write();
    this.labels.push(write);
    sprite.onBeforeRender = (renderer, scene, camera) => { // from the next frame on the size is right
      const k = 2 / (renderer.getSize(SIZE).y * camera.projectionMatrix.elements[5]);
      sprite.scale.set(wide * k, high * k, 1);
    };
    sprite.scale.set(0.001, 0.001, 1);
    return sprite;
  }
  // A thin outline through points [[x, y, z], ...]. Returns the next free index.
  outline(ribbons, i, points, c, alpha, width = 0.018) {
    for (let k = 1; k < points.length; k++) ribbons.put(i++, ...points[k - 1], ...points[k], width, c, alpha);
    return i;
  }

  chart(height, draw, label) {
    const c = Object.assign(chart(height, draw, label), { dirty: true, width: 0 });
    this.charts.push(c);
    return c;
  }
  // Once per frame: send changed buffers to the graphics card, redraw changed charts a few times per second.
  flush(dt) {
    for (const b of this.buffers) if (b.hi >= 0) {
      b.data.addUpdateRange(b.lo * b.data.stride, (b.hi - b.lo + 1) * b.data.stride);
      b.data.needsUpdate = true;
      b.lo = Infinity; b.hi = -1;
    }
    if ((this.since += dt) < 0.12) return;
    this.since = 0;
    if (!this.fontReady && document.fonts.check('450 15px Geologica')) { this.fontReady = true; this.labels.forEach((w) => w()); this.charts.forEach((c) => { c.dirty = true; }); }
    for (const c of this.charts) {
      const width = c.canvas.clientWidth;
      if (width && (c.dirty || width !== c.width)) { c.redraw(); c.dirty = false; c.width = width; }
    }
  }
  dispose() { this.bin.forEach((x) => x.dispose()); this.root.clear(); }
}

// ---------- chart helpers ----------
export const write = (pen, text, x, y, { color = SOFT, align = 'left', size = 13, weight = 380 } = {}) => {
  pen.font = `${weight} ${size}px Geologica, sans-serif`; pen.fillStyle = color; pen.textAlign = align; pen.textBaseline = 'alphabetic';
  pen.fillText(text, x, y);
};
export const stroke = (pen, color, width, path) => { pen.strokeStyle = color; pen.lineWidth = width; pen.beginPath(); path(); pen.stroke(); };
export const base = (pen, w, y) => stroke(pen, LINE, 1, () => { pen.moveTo(0, y + 0.5); pen.lineTo(w, y + 0.5); });

// ---------- 1. hydrogen light ----------
const shapeName = (l, m) => ['A round ball', 'Two halves, like a dumbbell', m ? 'Four petals' : 'Two halves and a ring', m ? 'Six or eight petals' : 'Two halves and two rings'][l];
function hydrogenLight({ root, panel, say, calm }) {
  const kit = new Kit(root), N = 2600, WAVE = 90;
  const cloud = kit.balls(N, true), core = kit.balls(1, false, 2), halo = kit.balls(1, true), waves = kit.ribbons(4 * WAVE, 2);
  core.put(0, 0, 0, 0, 0.075, WARM);
  halo.put(0, 0, 0, 0, 0.42, WARM, 0.55);
  const from = new Float32Array(N * 3), to = new Float32Array(N * 3), mine = new Float32Array(N);
  const state = { n: 1, l: 0, m: 0, bright: 0.4 };
  let morph = 1, wanted = 0, busy = false, wait = 0, then = null, path = [], given = [], fromHome = true, status = '', told = false;
  const counts = new Map(), names = new Map(), photons = [];
  const OTHER = rgb('#8c9dff'), tint = [0, 0, 0];

  const drawCloud = () => {
    const k = ease(morph), size = 0.055;
    for (let i = 0; i < N; i++) {
      const j = i * 3;
      cloud.put(i, from[j] + (to[j] - from[j]) * k, from[j + 1] + (to[j + 1] - from[j + 1]) * k, from[j + 2] + (to[j + 2] - from[j + 2]) * k, size, mine[i] > 0 ? COOL : OTHER, state.bright);
    }
  };
  function settle(n, l) {
    const m = floor(rnd() * (2 * l + 1)), scale = (1.3 + 0.24 * (n - 1)) / radiusAt(n, l, 1, 0.92);
    Object.assign(state, { n, l, m, bright: [0, 0.3, 0.42, 0.52, 0.6, 0.66, 0.7][n] }); // small clouds are dense, so their dots are fainter
    from.set(to);
    for (let i = 0; i < N; i++) {
      const p = sample(n, l, m, 1);
      to[i * 3] = p.x * scale; to[i * 3 + 1] = p.y * scale; to[i * 3 + 2] = p.z * scale; mine[i] = p.sign;
    }
    morph = calm() ? 1 : 0;
    drawCloud();
    ladder.dirty = true;
  }
  const later = (seconds, action) => { wait = seconds; then = action; };
  const note = (text) => { status = text; ladder.dirty = true; ladder.canvas.setAttribute('aria-label', `Energy levels of hydrogen. ${text}`); };

  function photon(nm, inward) {
    const light = P.lightColor(nm), key = `${nm.toFixed(1)}${inward}`;
    if (!names.has(key)) names.set(key, kit.label(`${light.name}${light.visible ? '' : ', invisible'}, ${nm.toFixed(0)} nm`, 0, 0, 0, { color: light.rgb.map((v) => 0.45 + 0.55 * v), px: 16 }));
    // Any direction is possible. Only the part straight at or away from the viewer is reduced, so the wave can be seen.
    const way = new THREE.Vector3().randomDirection();
    way.addScaledVector(kit.eye, -0.8 * way.dot(kit.eye)).normalize();
    const slot = [0, 1, 2, 3].find((s) => !photons.some((p) => p.slot === s)) ?? 0;
    photons.push({ slot, way, side: new THREE.Vector3(), light, inward, age: 0, name: names.get(key), turns: 1.1 + 1.5 * min(1.6, sqrt(486 / nm)) });
  }
  function drawPhoton(p) {
    const still = calm(), t = p.age / (p.inward ? 0.9 : 1.7);
    const at = still ? 2.7 : p.inward ? 3.9 * (1 - t) : 0.2 + 4 * t;
    const fade = min(1, t * 8) * min(1, (1 - t) * (p.inward ? 8 : 3));
    const { way, slot } = p, side = p.side.crossVectors(way, kit.eye).normalize(), long = 2;
    p.name.visible = fade > 0.02;
    p.name.material.opacity = fade;
    p.name.position.copy(way).multiplyScalar(max(1.2, at)).y += 0.46;
    for (let i = 0, x0, y0, z0, a0; i <= WAVE; i++) {
      const s = (i / WAVE - 0.5) * long, bell = exp(-((s / 0.46) ** 2)), h = 0.27 * bell * sin(s * p.turns * 2 * PI), r = max(0, at + s);
      const x = way.x * r + side.x * h, y = way.y * r + side.y * h, z = way.z * r + side.z * h, a = fade * min(1, bell * 1.6) * (p.light.visible ? 1 : 0.6);
      if (i) waves.put(slot * WAVE + i - 1, x0, y0, z0, x, y, z, 0.065, p.light.rgb, a0, a);
      x0 = x; y0 = y; z0 = z; a0 = a;
    }
  }

  function lift(n) {
    const nm = P.wavelength(n, state.n), low = state.n;
    busy = true; wanted = 0; path = []; given = []; fromHome = state.n === 1;
    photon(nm, true);
    note(`A photon of ${P.photonEnergy(nm).toFixed(2)} eV comes in.`);
    later(0.85, () => {
      const l = state.l + 1 > P.TOP_L || (state.l && rnd() < 0.5) ? state.l - 1 : state.l + 1; // one photon always changes l by 1
      settle(n, min(l, P.TOP_L));
      path.push([low, n, QUIET]);
      note('The atom took in the photon. Its electron is up.');
      if (!told) { told = true; say('The electron jumped up', 'Only light with exactly the right energy can do this. Energy is counted in eV here, and wavelength in nm, a millionth of a millimetre.'); }
      later(1.5, () => shake(n));
    });
  }
  function shake(n) {
    const l = P.bump(n, rnd);
    if (l !== state.l) { settle(n, l); note('Another atom bumped it. New shape, same energy.'); }
    later(1.3, drop);
  }
  function drop() {
    if (wanted > state.n) return lift(wanted);
    if (state.n === 1) {
      busy = false;
      note('Lowest level. Nothing left to give.');
      const seen = given.filter((g) => P.lightColor(g).visible);
      const list = given.map((g) => { const c = P.lightColor(g); return `${c.name.toLowerCase()} (${g.toFixed(0)} nm)`; }).join(', then ');
      say(seen.length ? 'You made visible light' : 'Light nobody can see', `The electron fell home and gave off ${list}.${fromHome ? ` ${given.length > 1 ? 'Together they carry' : 'It carries'} exactly the energy the atom took in.` : ''}${seen.length ? '' : ' Try level 3 again to catch its red light.'}`);
      if (wanted) lift(wanted);
      return;
    }
    const next = P.fall(state.n, state.l, rnd);
    if (!next) { // 2s: no single photon can leave
      note('Stuck: this shape cannot send light. A bump helps.');
      return later(1.4, () => { settle(2, 1); later(1.1, drop); });
    }
    const nm = P.wavelength(state.n, next.n), light = P.lightColor(nm);
    path.push([state.n, next.n, light.rgb]);
    photon(nm, false);
    collect(nm);
    given.push(nm);
    settle(next.n, next.l);
    note(`It fell and gave off ${P.photonEnergy(nm).toFixed(2)} eV.`);
    later(1.7, drop);
  }
  const collect = (nm) => { counts.set(nm, (counts.get(nm) ?? 0) + 1); spectrum.dirty = true; };

  const ladder = kit.chart(108, (pen, w, h) => {
    const y = (n) => h - 8 - (n - 1) * 18;
    for (let n = 1; n <= P.TOP_LEVEL; n++) {
      const here = n === state.n;
      stroke(pen, here ? css(COOL) : 'rgb(163 177 221 / .5)', here ? 2.5 : 1, () => { pen.moveTo(0, y(n)); pen.lineTo(104, y(n)); });
      write(pen, `${n}`, 112, y(n) + 4.5, { color: here ? TEXT : SOFT, weight: here ? 600 : 380 });
      write(pen, `−${(13.598 / n ** 2).toFixed(2)} eV`, 196, y(n) + 4.5, { align: 'right', color: here ? TEXT : SOFT });
    }
    path.forEach(([a, b, c], i) => {
      const x = 14 + i * 17, d = b > a ? -1 : 1, end = y(b) - d * 2;
      stroke(pen, css(c), 2, () => { pen.moveTo(x, y(a)); pen.lineTo(x, end); pen.moveTo(x - 4, end - d * 5); pen.lineTo(x, end); pen.lineTo(x + 4, end - d * 5); });
    });
    pen.fillStyle = css(COOL); pen.beginPath(); pen.arc(path.length ? 14 + (path.length - 1) * 17 : 52, y(state.n), 4.5, 0, 7); pen.fill();
    const x = 216, wide = 2 * radiusAt(state.n, state.l, 1, 0.9) * 0.0529177;
    write(pen, `Level ${state.n}, shape ${LETTER[state.l]}`, x, 14, { color: TEXT, size: 15, weight: 500 });
    write(pen, shapeName(state.l, state.m), x, 33);
    write(pen, `Real width: ${wide.toFixed(1)} nm`, x, 51);
    let line = '', at = 78;
    for (const word of status.split(' ')) { pen.font = '380 13px Geologica, sans-serif'; if (pen.measureText(`${line} ${word}`).width > w - x) { write(pen, line, x, at, { color: TEXT }); at += 18; line = word; } else line = line ? `${line} ${word}` : word; }
    write(pen, line, x, at, { color: TEXT });
  }, 'Energy levels of hydrogen');

  const spectrum = kit.chart(76, (pen, w, h) => {
    const gap = 8, top = 18, bottom = h - 18, a = w * 0.2, b = w * 0.72;
    const zones = [
      [0, a - gap, 'Ultraviolet', (nm) => (nm - 88) / 38, (nm) => nm < 380],
      [a, b - gap, 'Light you can see', (nm) => (nm - 380) / 330, (nm) => nm >= 380 && nm <= 750],
      [b, w, 'Infrared', (nm) => Math.log(nm / 850) / Math.log(9500 / 850), (nm) => nm > 750],
    ];
    const most = max(1, ...counts.values());
    for (const [x0, x1, name, place, mine2] of zones) {
      if (name[0] === 'L') { // a faint rainbow behind the visible part
        for (let x = x0; x < x1; x += 2) { pen.fillStyle = css(P.lightColor(380 + (330 * (x - x0)) / (x1 - x0)).rgb, 0.16); pen.fillRect(x, top, 2, bottom - top); }
      } else { pen.fillStyle = 'rgb(163 177 221 / .09)'; pen.fillRect(x0, top, x1 - x0, bottom - top); }
      write(pen, name, x0, 12);
      for (const [nm, n] of counts) if (mine2(nm)) {
        const x = x0 + place(nm) * (x1 - x0), c = P.lightColor(nm);
        pen.fillStyle = css(c.rgb, 0.4 + 0.6 * (n / most) ** 0.35); pen.fillRect(x - 1.25, top, 2.5, bottom - top);
        if (c.visible) write(pen, nm.toFixed(0), nm < 420 ? x + 6 : nm < 450 ? x - 6 : x, h - 4, { align: nm < 420 ? 'right' : nm < 450 ? 'left' : 'center', color: css(c.rgb.map((v) => 0.35 + 0.65 * v)) });
      }
      if (name[0] !== 'L') { write(pen, name[0] === 'U' ? '90' : '900', x0, h - 4); write(pen, name[0] === 'U' ? '125 nm' : '9,000 nm', x1, h - 4, { align: 'right' }); }
    }
  }, 'Collected light, sorted by wavelength');

  const lamp = () => { // each atom starts in a random level and shape
    for (let i = 0; i < 1000; i++) { const n = 2 + floor(rnd() * 5); for (const x of P.cascade(n, P.bump(n, rnd), rnd)) collect(x.nm); }
    say('A lamp full of hydrogen', 'A thousand atoms fell at once. Hydrogen always shows these same lines. Every element has its own set, and that is how we know what stars are made of.');
  };
  panel.append(
    row(...[2, 3, 4, 5, 6].map((n) => {
      const b = button(n === 2 ? 'Level 2' : `${n}`, () => { if (!busy) lift(n); else { wanted = n; note(`Level ${n} is next, once the electron is below it.`); } });
      b.setAttribute('aria-label', `Lift the electron to level ${n}`);
      return b;
    }), button('Light 1,000 atoms', lamp, { primary: true })),
    ladder.canvas, spectrum.canvas,
  );
  for (let n = 2; n <= P.TOP_LEVEL; n++) for (let l = 0; l < min(n, 4); l++) P.jumpChances(n, l); // work these out now, not in the middle of an animation
  settle(1, 0);
  from.set(to); morph = 1; drawCloud();
  note('Lowest level. Press a level to lift it.');
  later(1.2, () => { if (!busy) lift(3); });

  return {
    radius: 3.2, tilt: [0.25, -0.4],
    frame(dt) {
      if (then && (wait -= dt) <= 0) { const go = then; then = null; go(); }
      if (morph < 1) { morph = min(1, morph + dt / 0.75); drawCloud(); }
      if (!calm()) cloud.mesh.rotation.y += dt * 0.12;
      for (let i = photons.length - 1; i >= 0; i--) {
        const p = photons[i];
        p.age += dt;
        if (p.age > (p.inward ? 0.9 : 1.7)) { waves.hide(p.slot * WAVE, (p.slot + 1) * WAVE); p.name.visible = false; photons.splice(i, 1); } else drawPhoton(p);
      }
      kit.flush(dt);
    },
    dispose() { kit.dispose(); },
  };
}

// ---------- 2. gold foil ----------
function goldFoil({ root, panel, say, calm }) {
  const kit = new Kit(root);
  const ZOOM = 45, VIEW = 155, BEAM = 100, TRACKS = 90, SEG = 72, PACE = 4000; // fm per unit, fm, fm, tracks kept, pieces each, fm/c per second
  const lines = kit.ribbons(TRACKS * SEG), alphas = kit.balls(TRACKS), glow = kit.balls(TRACKS + 1, true), frame = kit.ribbons(100);
  const nucleus = kit.balls(197, false, 0, true), haze = kit.balls(14, true, -1);
  // 197 protons and neutrons, packed evenly into a ball of the true size.
  const order = Array.from({ length: 197 }, (_, i) => i).sort(() => rnd() - 0.5);
  for (let i = 0; i < 197; i++) {
    const r = (P.GOLD_NUCLEUS / ZOOM) * Math.cbrt((i + 0.5) / 197) * 0.93, y = 1 - 2 * ((i * 0.7548777) % 1), a = i * 3.5804, q = sqrt(1 - y * y);
    nucleus.put(i, r * q * cos(a), r * y, r * q * sin(a), 0.027, order[i] < 79 ? WARM : PALE);
  }
  const ring = Array.from({ length: 65 }, (_, i) => [-3.35, (BEAM / ZOOM) * cos((i / 32) * PI), (BEAM / ZOOM) * sin((i / 32) * PI)]);
  kit.outline(frame, 0, ring, QUIET, 0.4);
  for (let i = 0; i < haze.count; i++) { const y = 1 - (2 * (i + 0.5)) / haze.count, a = i * 2.39996, q = sqrt(1 - y * y); haze.put(i, 1.5 * q * cos(a), 1.5 * y, 1.5 * q * sin(a), 3, WARM, 0.07); }
  const beamName = kit.label('Alpha particles fly in', -3.35, -BEAM / ZOOM - 0.25, 0), goldName = kit.label('Gold nucleus', 0, -0.42, 0), hazeName = kit.label('Positive charge, spread out thin', 0, -2.6, 0, { color: rgb('#ffc2b5') });

  const tracks = Array.from({ length: TRACKS }, () => ({ at: new Float32Array((SEG + 1) * 4), count: 0, clock: 0, drawn: 0, flying: false, angle: 0 }));
  const hits = new P.Histogram(0, 180, 18);
  let energy = 5, pudding = false, turn = 0, acc = 0.9, back = 0, told = false, bend = 0;

  function launch() {
    const i = turn++ % TRACKS, t = tracks[i], b = BEAM * sqrt(rnd()), phi = rnd() * 2 * PI;
    const run = P.alphaPath({ energy, b, spread: pudding ? P.GOLD_ATOM : 0, step: pudding ? 0.02 : 0.012, view: VIEW, gap: 5 });
    t.count = min(SEG + 1, floor(run.points.length / 3));
    for (let k = 0; k < t.count; k++) t.at.set([run.points[k * 3] / ZOOM, (run.points[k * 3 + 1] * cos(phi)) / ZOOM, (run.points[k * 3 + 1] * sin(phi)) / ZOOM, run.points[k * 3 + 2] / PACE], k * 4);
    Object.assign(t, { clock: 0, drawn: 0, flying: true, angle: (run.angle * 180) / PI });
    lines.hide(i * SEG, (i + 1) * SEG);
    return t;
  }
  const part = (t, i, k, x, y, z, c, alpha) => lines.put(i * SEG + k, t.at[k * 4], t.at[k * 4 + 1], t.at[k * 4 + 2], x, y, z, c === AMBER ? 0.042 : 0.028, c, alpha);
  function land(t) {
    const i = tracks.indexOf(t), wide = t.angle > 90, c = wide ? AMBER : t.angle > 45 ? LIGHT : BLUE;
    for (let k = 0; k + 1 < t.count; k++) part(t, i, k, t.at[k * 4 + 4], t.at[k * 4 + 5], t.at[k * 4 + 6], c, wide ? 0.95 : 0.3);
    t.flying = false;
    alphas.hide(i, i + 1); glow.hide(i, i + 1);
    hits.add(min(179.99, t.angle)); if (wide) back++;
    graph.dirty = true;
    if (wide && !told) {
      told = true;
      say('One bounced back', 'Only something tiny and heavy can do that. If this nucleus were a marble, its atom would be 200 metres wide. In 1909, only about 1 in 8,000 bounced back from a platinum plate. Here we aim close.');
    }
  }
  function clear() {
    if (pudding) bend = (max(...[0.6, 0.7, 0.8].map((part) => P.alphaPath({ energy, b: part * P.GOLD_ATOM, spread: P.GOLD_ATOM, step: 0.02 }).angle)) * 180) / PI;
    tracks.forEach((t) => { t.flying = false; t.count = 0; });
    lines.hide(); alphas.hide(); glow.hide(0, TRACKS);
    hits.clear(); back = 0; turn = 0; graph.dirty = true;
  }

  const graph = kit.chart(136, (pen, w, h) => {
    const floorY = h - 18, top = 42, step = w / 18;
    write(pen, `${back} of ${hits.total} turned more than 90°`, 0, 13, { color: TEXT, size: 15, weight: 500 });
    write(pen, pudding ? `Even far from the middle of the atom, the turn is at most ${bend.toFixed(2)}°` : 'Line: what Rutherford calculated', 0, 32);
    const expected = (i) => (pudding ? +(i === 0) : P.partBeyond(energy, (i * PI) / 18, BEAM) - P.partBeyond(energy, ((i + 1) * PI) / 18, BEAM));
    const all = max(hits.total, 25); // the first few bars grow up to the line
    let high = 0.2;
    for (let i = 0; i < 18; i++) high = max(high, expected(i), hits.bins[i] / all);
    const y = (v) => floorY - (v / high) * (floorY - top);
    for (let i = 0; i < 18; i++) if (hits.bins[i]) {
      const v = hits.bins[i] / all;
      pen.fillStyle = css(i >= 9 ? AMBER : BLUE, 0.8);
      pen.fillRect(i * step + 1, min(y(v), floorY - 2), step - 2, max(2, floorY - y(v)));
    }
    base(pen, w, floorY);
    stroke(pen, TEXT, 1.75, () => { for (let i = 0; i < 18; i++) pen[i ? 'lineTo' : 'moveTo']((i + 0.5) * step, y(expected(i))); });
    write(pen, '0°, straight on', 0, h - 3); write(pen, '90°', w / 2, h - 3, { align: 'center' }); write(pen, '180°, straight back', w, h - 3, { align: 'right' });
  }, 'How far the alpha particles turned');

  const setPudding = (on) => {
    pudding = on; clear();
    haze.mesh.visible = hazeName.visible = on;
    nucleus.mesh.visible = goldName.visible = !on;
    on ? glow.hide(TRACKS, TRACKS + 1) : glow.put(TRACKS, 0, 0, 0, 0.6, WARM, 0.4);
  };
  panel.append(
    slider({ label: 'Alpha particle energy', min: 3, max: 10, step: 0.5, value: energy, format: (v) => `${v} MeV`, onInput: (v) => { energy = v; clear(); } }).row,
    row(
      button('Plum pudding atom', (on) => {
        setPudding(on);
        if (on) say('The older idea', 'Before 1911, many scientists thought positive charge fills the whole atom like a pudding. Then it is far too thin to push hard. Every alpha flies straight on.');
        else say('A tiny, heavy centre', 'All positive charge sits in one small spot. An alpha that comes close is pushed away hard. That is what Rutherford’s team really saw.');
      }, { pressed: false }),
      button('Fire 300 more', () => { for (let i = 0; i < 300; i++) land(launch()); }), button('Clear', clear),
    ),
    graph.canvas,
  );
  setPudding(false);

  return {
    radius: 3.55, tilt: [0.3, -0.45],
    frame(dt) {
      acc += dt * 6;
      while (acc > 1) { acc--; const t = launch(); if (calm()) land(t); }
      for (let i = 0; i < TRACKS; i++) {
        const t = tracks[i];
        if (!t.flying) continue;
        t.clock += dt;
        while (t.drawn + 1 < t.count && t.at[t.drawn * 4 + 7] <= t.clock) { const k = t.drawn++; part(t, i, k, t.at[k * 4 + 4], t.at[k * 4 + 5], t.at[k * 4 + 6], PALE, 0.55); }
        if (t.drawn + 1 >= t.count) { land(t); continue; }
        const k = t.drawn * 4, f = (t.clock - t.at[k + 3]) / (t.at[k + 7] - t.at[k + 3]);
        const x = t.at[k] + (t.at[k + 4] - t.at[k]) * f, y = t.at[k + 1] + (t.at[k + 5] - t.at[k + 1]) * f, z = t.at[k + 2] + (t.at[k + 6] - t.at[k + 2]) * f;
        part(t, i, t.drawn, x, y, z, PALE, 0.55);
        alphas.put(i, x, y, z, 0.055, WARM); glow.put(i, x, y, z, 0.2, WARM, 0.5);
      }
      kit.flush(dt);
    },
    dispose() { kit.dispose(); },
  };
}

// ---------- 3. double slit ----------
const WAVE_SHADER = {
  vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
  // Each slit sends out a wave (Fresnel approximation, the same one that gives the pattern on the screen).
  fragmentShader: `uniform float uD, uA, uWave, uPhase, uWatch, uWall, uFar, uSource; uniform vec3 uTint; varying vec2 vAt;
const float PI = 3.14159265;
vec2 slit(float x, float z){ float s = PI*uA*x/(uWave*z), k = 2.*PI/uWave, a = abs(s) < 1e-3 ? 1. : sin(s)/s, f = k*(z + x*x/(2.*z)) - uPhase; return a*vec2(cos(f), sin(f)); }
void main(){
  float z = uWall - vAt.y, x = vAt.x, v;
  if (z > 0.) {
    vec2 a = slit(x - uD*.5, z), b = slit(x + uD*.5, z), both = a + b;
    float ca = a.x + length(a), cb = b.x + length(b);
    v = uWatch > .5 ? (ca*ca + cb*cb)*.25 : pow(both.x + length(both), 2.)*.25;
    v *= .8*smoothstep(0., .35, z)*(1. - .35*z/uFar);
  } else {
    float r = length(vec2(x, uSource - vAt.y));
    v = pow(.5 + .5*cos(2.*PI*r/uWave - uPhase), 2.)*smoothstep(1.1, .2, abs(x)/(.25 + (uSource - vAt.y)))*.55;
  }
  gl_FragColor = vec4(uTint, clamp(v, 0., 1.)*.5);
}`,
};
function doubleSlit({ root, panel, say, calm }) {
  const kit = new Kit(root);
  const SOURCE = 3, WALL = 1.15, FAR = -2.45, HALF = 2.5, HIGH = 1.25, DOTS = 6000, BINS = 78;
  // Real sizes. Electrons: like the 2013 experiment by Bach and others. Light: a laser pointer and two scratches in foil.
  const KINDS = {
    electron: { a: 62e-9, L: 1, half: 5e-4, d: [150, 400, 10, 270, 1e-9, 'nm'], wave: [30, 80, 1, 50, 1e-12, 'pm'] },
    light: { a: 4e-5, L: 1, half: 1e-2, d: [0.1, 0.3, 0.01, 0.16, 1e-3, 'mm'], wave: [400, 700, 5, 640, 1e-9, 'nm'] },
  };
  let kind = 'electron', watched = false, setup, sent = 0, acc = 0, age = 0, told = 0, phase = 0;
  const hits = new P.Histogram(-1, 1, BINS);
  let curve = [];

  const uniforms = { uD: { value: 1 }, uA: { value: 0.2 }, uWave: { value: 0.2 }, uPhase: { value: 0 }, uWatch: { value: 0 }, uWall: { value: WALL }, uFar: { value: WALL - FAR }, uSource: { value: SOURCE }, uTint: { value: new THREE.Vector3() } };
  const plane = kit.own(new THREE.PlaneGeometry(HALF * 2, SOURCE - FAR).translate(0, (SOURCE + FAR) / 2, 0));
  const sheet = kit.add(new THREE.Mesh(plane, kit.own(new THREE.ShaderMaterial({ ...WAVE_SHADER, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }))), 1);
  sheet.rotation.x = PI / 2; // its y runs along z
  const wallStuff = kit.own(new THREE.MeshBasicMaterial({ color: '#2b3f8f', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  const unit = kit.own(new THREE.PlaneGeometry(1, 1));
  const walls = [0, 1, 2].map(() => { const m = kit.add(new THREE.Mesh(unit, wallStuff)); m.position.z = WALL; return m; });
  const screen = kit.add(new THREE.Mesh(unit, kit.own(new THREE.MeshBasicMaterial({ color: '#071340', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }))), -1);
  screen.position.z = FAR - 0.02; screen.scale.set(HALF * 2, HIGH * 2, 1);
  const edges = kit.ribbons(24), dots = kit.balls(DOTS, true, 2), flash = kit.balls(5, true, 3), source = kit.balls(1);
  const box = (i, x0, x1, y, z, c, a) => kit.outline(edges, i, [[x0, -y, z], [x1, -y, z], [x1, y, z], [x0, y, z], [x0, -y, z]], c, a);
  source.put(0, 0, 0, SOURCE, 0.12, PALE);
  kit.label('Source', 0, 0.35, SOURCE); kit.label('Two slits', 0, HIGH * 0.8 + 0.25, WALL); kit.label('Screen', 0, HIGH + 0.25, FAR);
  const flashes = Array.from({ length: 3 }, () => ({ x: 0, y: 0, left: 0 }));
  let nextFlash = 0, slitX = 0.5;
  const SIDE = [AMBER, COOL], tint = () => (kind === 'light' ? P.lightColor(setup.wave * 1e9).rgb : COOL);

  function reset() {
    const k = KINDS[kind];
    setup = { d: d.value * k.d[4], wave: wave.value * k.wave[4], a: k.a, L: k.L, watched };
    // The drawn waves use the same proportions as the real ones, so their dark lanes end on the dark stripes.
    const gap = (P.stripeDistance(setup) / k.half) * HALF, dDrawn = 0.55 * (setup.d / (k.d[3] * k.d[4])) ** 0.5;
    uniforms.uD.value = dDrawn; uniforms.uA.value = (dDrawn * k.a) / setup.d; uniforms.uWave.value = (gap * dDrawn) / (WALL - FAR); uniforms.uWatch.value = +watched;
    uniforms.uTint.value.fromArray(tint());
    const hole = max(0.07, uniforms.uA.value) / 2, inside = dDrawn / 2;
    slitX = inside;
    [[-1.7, -inside - hole], [-inside + hole, inside - hole], [inside + hole, 1.7]].forEach(([a, b], i) => { walls[i].position.x = (a + b) / 2; walls[i].scale.set(b - a, HIGH * 1.6, 1); box(4 + i * 4, a, b, HIGH * 0.8, WALL, BLUE, 0.6); });
    box(0, -HALF, HALF, HIGH, FAR, QUIET, 0.55);
    hits.clear(); sent = 0; age = 0; acc = 0.5; told = 0;
    dots.hide(); flash.hide(); flashes.forEach((f) => { f.left = 0; });
    curve = P.slitCurve(setup, k.half, BINS * 4).map((v) => v * 4);
    graph.dirty = true;
  }
  function land(show) {
    const x = P.landing(setup, KINDS[kind].half, rnd) / KINDS[kind].half, slit = rnd() < 0.5 ? 0 : 1; // watched: either slit, by pure chance
    const y = (rnd() * 2 - 1) * HIGH * 0.94, c = watched ? SIDE[slit] : tint();
    hits.add(x);
    dots.put(sent % DOTS, x * HALF, y, FAR, 0.04, c, 0.85);
    sent++;
    if (show) {
      Object.assign(flashes[nextFlash], { x: x * HALF, y, left: 1, c }); nextFlash = (nextFlash + 1) % 3;
      if (watched) flash.put(3 + slit, slit ? slitX : -slitX, 0, WALL, 0.32, SIDE[slit], 0.9);
    }
    graph.dirty = true;
  }

  const graph = kit.chart(100, (pen, w, h) => {
    const floorY = h - 18, top = 20, step = w / BINS, k = KINDS[kind];
    const all = max(sent, 150), high = max(max(...curve) * 1.1, max(...hits.bins) / all); // bars grow up to the line first
    write(pen, `${sent.toLocaleString('en-US')} ${kind === 'light' ? 'photons' : 'electrons'} landed`, 0, 13, { color: TEXT, size: 15, weight: 500 });
    write(pen, watched ? 'Line: two slits added up' : 'Line: what waves predict', w, 13, { align: 'right' });
    pen.fillStyle = css(watched ? QUIET : tint(), 0.7);
    for (let i = 0; i < BINS; i++) if (hits.bins[i]) { const y = floorY - (hits.bins[i] / all / high) * (floorY - top); pen.fillRect(i * step + 0.5, y, step - 1, floorY - y); }
    base(pen, w, floorY);
    stroke(pen, TEXT, 1.75, () => curve.forEach((c, i) => pen[i ? 'lineTo' : 'moveTo'](((i + 0.5) * step) / 4, floorY - (c / high) * (floorY - top))));
    const mm = P.stripeDistance(setup) * 1000;
    write(pen, watched ? 'No stripes' : `Stripes are ${mm.toFixed(mm < 1 ? 2 : 1)} mm apart`, 0, h - 3);
    write(pen, `Screen: ${k.half * 2000} mm wide`, w, h - 3, { align: 'right' });
  }, 'Where the particles landed');

  const range = ([lo, hi, step, value, , unit], label) => slider({ label, min: lo, max: hi, step, value, format: (v) => `${+v.toFixed(2)} ${unit}`, onInput: () => reset() });
  let d = range(KINDS[kind].d, 'Distance between the slits'), wave = range(KINDS[kind].wave, 'Wavelength');
  const pick = choice({ label: 'What to send', options: [['electron', 'Electrons'], ['light', 'Light']], value: kind, onChange: (v) => {
    kind = v;
    const [d2, wave2] = [range(KINDS[v].d, 'Distance between the slits'), range(KINDS[v].wave, 'Wavelength')];
    d.row.replaceWith(d2.row); wave.row.replaceWith(wave2.row);
    d = d2; wave = wave2;
    reset();
  } });
  panel.append(
    row(pick.row, button('Watch the slits', (on) => {
      watched = on; reset();
      if (on) say('Now we know the way', 'A detector tells which slit each one used. The stripes are gone. Knowing the way destroys the pattern, even if nobody reads the detector.');
      else say('Nobody is watching', 'No one can say which slit each one used, not even in principle. The waves from both slits mix again, and the stripes return.');
    }, { pressed: false }), button('Send 1,000', () => { for (let i = 0; i < 1000; i++) land(false); })),
    d.row, wave.row, graph.canvas,
  );
  reset();

  return {
    radius: 3.45, tilt: [0.5, -0.5],
    frame(dt) {
      age += dt;
      const rate = min(70, 1.6 + 0.12 * age * age); // slow at first, so you see single hits
      acc += dt * rate;
      while (acc > 1) { acc--; land(true); }
      if (!calm()) uniforms.uPhase.value = phase = (phase + dt * 7) % (2 * PI);
      flashes.forEach((f, i) => { if (f.left > 0) { f.left = max(0, f.left - dt * 2.2); f.left ? flash.put(i, f.x, f.y, FAR, 0.1 + 0.3 * f.left, f.c, f.left) : flash.hide(i, i + 1); } });
      if (watched && rate < 12) for (const s of [0, 1]) flash.put(3 + s, s ? slitX : -slitX, 0, WALL, 0.22, SIDE[s], max(0.25, (flashes.some((f) => f.left > 0.5 && f.c === SIDE[s]) ? 1 : 0.25)));
      if (!watched && told < 1 && sent >= 700) { told = 1; say('Stripes out of single dots', `Each ${kind === 'light' ? 'photon' : 'electron'} went alone and made one dot, at a place nobody can predict. Together they draw the pattern of a wave. The wave of each one goes through both slits.`); }
      kit.flush(dt);
    },
    dispose() { kit.dispose(); },
  };
}

// ---------- 4. half-life ----------
function halfLife({ root, panel, say, calm }) {
  const kit = new Kit(root), COUNT = 400, ROUND = 5, SPAN = 6, RAYS = 72; // 5 seconds per half-life, 6 half-lives on the chart
  const DONE = rgb('#4a5fae'), PROTON = WARM;
  // A tight crystal: every nucleus has room to be seen.
  const spots = [];
  for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) for (let k = -7; k <= 7; k++) {
    const odd = Math.abs(k) % 2, x = i + (j % 2 ? 0.5 : 0) + odd * 0.5, y = k * 0.8165, z = j * 0.866 + odd * 0.2887;
    spots.push([x, y, z, hypot(x - 0.2, y, z - 0.1)]);
  }
  spots.sort((a, b) => a[3] - b[3]).length = COUNT;
  const PACK = 2.95 / spots.at(-1)[3], R = 0.29 * PACK;
  for (const s of spots) { s[0] = (s[0] - 0.2) * PACK; s[1] *= PACK; s[2] = (s[2] - 0.1) * PACK; }

  const balls = kit.balls(COUNT), rays = kit.ribbons(RAYS), sparks = kit.balls(RAYS), glows = kit.balls(RAYS + 1, true, 2);
  const alive = new Uint8Array(COUNT), left = new Uint16Array(COUNT);
  const flying = Array.from({ length: RAYS }, () => ({ age: 9, at: [0, 0, 0], way: new THREE.Vector3() }));
  let isotope = P.ISOTOPES[0], time = 0, remain = COUNT, nextRay = 0, chosen = -1, told = 0, history = new Float32Array(1200), logged = 0;
  const fresh = () => (isotope.id === 'neutron' ? PALE : AMBER), spent = () => (isotope.id === 'neutron' ? PROTON : DONE);
  const paint = (i, pop = 0) => balls.put(i, spots[i][0], spots[i][1], spots[i][2], R * (i === chosen ? 1.3 : alive[i] ? 1 : 0.82 + 0.35 * pop), i === chosen ? INK : alive[i] ? fresh() : spent());
  const mark = kit.label('Yours', 0, 0, 0);

  function start() {
    time = 0; remain = COUNT; logged = 0; told = 0; chosen = -1; mark.visible = false; follow.setAttribute('aria-pressed', false);
    alive.fill(1);
    for (let i = 0; i < COUNT; i++) { left[i] = i; paint(i); }
    rays.hide(); sparks.hide(); glows.hide(); flying.forEach((f) => { f.age = 9; });
    graph.dirty = true;
  }
  function decay(i) {
    alive[i] = 0;
    const s = nextRay++ % RAYS, f = flying[s];
    f.age = 0; f.who = i; f.at = spots[i]; f.way.randomDirection();
    if (i === chosen) {
      say('Your nucleus is gone', `It lived for ${P.niceTime(time * isotope.life)}. That is ${time.toFixed(1)} half-lives. Its neighbours were exactly the same, but nobody could have told you which goes first.`);
      chosen = -1; mark.visible = false; glows.hide(RAYS, RAYS + 1); follow.setAttribute('aria-pressed', false);
    }
    paint(i);
  }

  const graph = kit.chart(150, (pen, w, h) => {
    const x0 = 30, floorY = h - 38, top = 34, x = (t) => x0 + (t / SPAN) * (w - x0), y = (n) => floorY - (n / COUNT) * (floorY - top);
    write(pen, `${isotope.name}: ${P.niceTime(time * isotope.life)}`, 0, 13, { color: TEXT, size: 15, weight: 500 });
    write(pen, `${remain} left, about ${round(COUNT * P.partLeft(time, 1))} expected`, w, 13, { align: 'right', color: TEXT });
    for (const n of [COUNT, COUNT / 2, 0]) { write(pen, `${n}`, x0 - 6, y(n) + 4, { align: 'right' }); stroke(pen, LINE, 1, () => { pen.moveTo(x0, y(n)); pen.lineTo(w, y(n)); }); }
    for (let k = 1; k < SPAN; k++) stroke(pen, LINE, 1, () => { pen.moveTo(x(k), top); pen.lineTo(x(k), floorY + 3); });
    stroke(pen, SOFT, 1.5, () => { pen.setLineDash([4, 4]); for (let i = 0; i <= 60; i++) pen[i ? 'lineTo' : 'moveTo'](x((i * SPAN) / 60), y(COUNT * P.partLeft((i * SPAN) / 60, 1))); });
    pen.setLineDash([]);
    if (logged > 1) stroke(pen, css(AMBER), 2.25, () => { for (let i = 0; i < logged; i += 2) pen[i ? 'lineTo' : 'moveTo'](x(history[i]), y(history[i + 1])); });
    for (const k of [1, 3, 5]) write(pen, P.niceTime(k * isotope.life), x(k), h - 20, { align: 'center' });
    write(pen, 'Each line across is one more half-life. Dashes: the prediction.', x0, h - 4);
  }, 'Nuclei left over time');

  const follow = button('Follow one nucleus', () => {
    if (!remain) return;
    const all = [...left.subarray(0, remain)], e = kit.eye; // best one on the side we look at
    const near = all.filter((i) => spots[i][0] * e.x + spots[i][1] * e.y + spots[i][2] * e.z > 2.3), list = near.length ? near : all;
    const before = chosen;
    chosen = list[floor(rnd() * list.length)];
    if (before >= 0) paint(before);
    paint(chosen);
    const s = spots[chosen];
    mark.position.set(s[0], s[1] + R * 2.1, s[2]); mark.visible = true;
    glows.put(RAYS, s[0], s[1], s[2], R * 2.6, LIGHT, 0.95);
    follow.setAttribute('aria-pressed', true);
    say('Guess when it goes', 'It could be in a moment, or long after the others. A nucleus does not get old: its chance is the same every second.');
  });
  panel.append(
    choice({ label: 'Isotope', options: P.ISOTOPES.map((i) => [i.id, i.name.split('-')[0]]), value: isotope.id, onChange: (id) => {
      isotope = P.ISOTOPES.find((i) => i.id === id); start();
      say(isotope.name, `Half-life: ${P.niceTime(isotope.life)}. It turns into ${isotope.after} and sends out ${isotope.ray === 'alpha' ? 'an alpha particle: two protons and two neutrons' : 'a fast electron, called beta'}. ${isotope.use}`);
    } }).row,
    graph.canvas,
    row(follow, button('Start again', start)),
  );
  start();

  return {
    radius: 3.4, tilt: [0.35, 0.5],
    frame(dt) {
      if (remain && time < 40) {
        const chance = P.decayChance(dt / ROUND, 1);
        time += dt / ROUND;
        for (let k = remain - 1; k >= 0; k--) if (rnd() < chance) { const i = left[k]; left[k] = left[--remain]; decay(i); }
        if (time <= SPAN && logged < history.length - 2 && (!logged || time - history[logged - 2] > 0.012)) { history[logged++] = time; history[logged++] = remain; }
        graph.dirty = true;
        if (!told && time >= 1) { told = 1; say('One half-life has passed', `${remain} of ${COUNT} are left. Nobody can predict which nucleus goes next. But for many of them together, the curve is very reliable.`); }
        if (!remain) say('All of them are gone', `The last one held out for ${P.niceTime(time * isotope.life)}, or ${time.toFixed(1)} half-lives. With real matter there are so many nuclei that some are always left.`);
      }
      const heavy = isotope.ray === 'alpha', c = heavy ? WARM : COOL, still = calm();
      for (let s = 0; s < RAYS; s++) {
        const f = flying[s];
        if (f.age > 1) continue;
        f.age += dt / (heavy ? 1 : 0.7);
        paint(f.who, max(0, 1 - f.age * 3));
        if (f.age > 1) { rays.hide(s, s + 1); sparks.hide(s, s + 1); glows.hide(s, s + 1); continue; }
        const go = still ? 0.8 : R + f.age * (heavy ? 1.9 : 3.2), tail = still ? R : max(R, go - (heavy ? 0.5 : 1.1)), a = 1 - f.age ** 2, w = f.way, p = f.at;
        rays.put(s, p[0] + w.x * tail, p[1] + w.y * tail, p[2] + w.z * tail, p[0] + w.x * go, p[1] + w.y * go, p[2] + w.z * go, heavy ? 0.07 : 0.04, c, still ? a * 0.5 : 0, a);
        sparks.put(s, p[0] + w.x * go, p[1] + w.y * go, p[2] + w.z * go, heavy ? 0.075 : 0.045, c, a);
        glows.put(s, p[0], p[1], p[2], R * 2.4, LIGHT, max(0, 1 - f.age * 2.2) * 0.5);
      }
      kit.flush(dt);
    },
    dispose() { kit.dispose(); },
  };
}

// ---------- 5. particle collider ----------
function collider({ root, panel, say, calm }) {
  const kit = new Kit(root), SCALE = 0.4, STEPS = 90, MOST = 14; // units per metre, pieces per track, particles per event
  // Beam (z in the maths) runs along x on screen.
  const put = (ribbons, i, a, b, width, c, from, to) => ribbons.put(i, a.z * SCALE, a.y * SCALE, -a.x * SCALE, b.z * SCALE, b.y * SCALE, -b.x * SCALE, width, c, from, to);
  const LOOK = { tracker: [PALE, 'Tracker'], ecal: [rgb('#7de8b5'), 'Catches electrons and light'], hcal: [AMBER, 'Catches pions'], muon: [BLUE, 'Muon chambers'] };
  const frame = kit.ribbons(4 * (3 * 48 + 8) + 2, 0);
  let n = 0;
  for (const [name, [r, half]] of Object.entries(P.LAYERS)) {
    const [c, text] = LOOK[name], R = r * SCALE, X = half * SCALE;
    const shell = kit.own(new THREE.CylinderGeometry(R, R, X * 2, 64, 1, true).rotateZ(PI / 2));
    kit.add(new THREE.Mesh(shell, kit.own(new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...c, THREE.SRGBColorSpace), transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }))), -1);
    for (const x of [-X, 0, X]) n = kit.outline(frame, n, Array.from({ length: 49 }, (_, i) => [x, R * cos((i / 24) * PI), R * sin((i / 24) * PI)]), c, x ? 0.6 : 0.22, 0.018);
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 4) * PI; frame.put(n++, -X, R * cos(a), R * sin(a), X, R * cos(a), R * sin(a), 0.014, c, 0.2); }
    kit.label(text, X, R, 0, { color: c.map((v) => 0.3 + 0.7 * v), center: [0, 0.2] });
  }
  frame.put(n++, -3.6, 0, 0, 3.6, 0, 0, 0.02, QUIET, 0.5);

  const tracks = kit.ribbons(MOST * STEPS, 2), bars = kit.ribbons(MOST, 2), dots = kit.balls(MOST * 8, true, 3), bunches = kit.balls(2), flash = kit.balls(3, true, 3);
  const KIND = { muon: ['muon', BLUE], electron: ['electron', rgb('#7de8b5')], photon: ['photon', LIGHT], pion: ['pion', AMBER] };
  const hits = new P.Histogram(...P.MASS_RANGE, 60);
  let field = 2, event = null, clock = 0, found = false;
  const A = {}, B = {}, HITS = [[0.5, 1.6], [0.9, 2.1], [1.3, 2.6], [1.7, 3.1], [2, 3.6], [4.9, 6.2], [5.4, 6.7], [6, 7.2]]; // radius and half length in metres: 5 tracker layers, 3 muon chambers

  // Draws the event as it looks when the particles have run the part `t` (0 to 1) of their way.
  function draw(t) {
    tracks.hide(); bars.hide(); dots.hide();
    if (t <= 0) return;
    event.particles.forEach((it, i) => {
      const c = KIND[it.type][1], end = P.stopLength(it, field), run = end * min(1, t);
      P.helixPoint(it.p, it.q, field, 0, A);
      for (let k = 0; k < STEPS; k++) {
        P.helixPoint(it.p, it.q, field, (run * (k + 1)) / STEPS, B);
        if (it.type !== 'photon') put(tracks, i * STEPS + k, A, B, 0.032, c, 0.95);
        else if (t >= 1 && k % 4 < 1) put(tracks, i * STEPS + k, A, B, 0.014, c, 0.45); // no track in a real detector: the dashes only show the way
        Object.assign(A, B);
      }
      if (t < 1) dots.put(i * 8, B.z * SCALE, B.y * SCALE, -B.x * SCALE, 0.12, c, 1);
      else {
        if (it.q) HITS.forEach((can, k) => { // where it crossed a sensor
          const s = P.trackLength(it.p, it.q, field, can);
          if (s >= end || (k > 4 && it.type !== 'muon') || !P.crosses(it, field, can, s)) return;
          P.helixPoint(it.p, it.q, field, s, B);
          dots.put(i * 8 + k, B.z * SCALE, B.y * SCALE, -B.x * SCALE, it.type === 'pion' ? 0.045 : 0.07, INK, it.type === 'pion' ? 0.6 : 0.9);
        });
        if (it.type !== 'muon' && P.crosses(it, field, P.STOPS[it.type], end)) { // energy left behind: the longer the bar, the more energy
          P.helixPoint(it.p, it.q, field, end, A);
          const far = hypot(A.x, A.y, A.z), long = 1 + (0.25 + 0.3 * Math.log1p(it.p.E)) / far;
          for (const k of ['x', 'y', 'z']) B[k] = A[k] * long;
          put(bars, i, A, B, 0.15, c, 0.95, 0.75);
        }
      }
    });
  }
  function collideOnce(quiet) {
    event = P.collide(rnd);
    clock = calm() ? 9 : 0;
    draw(calm() ? 1 : 0);
    if (event.kind === 'muon') { hits.add(event.mass); graph.dirty = true; }
    if (quiet) return;
    const m = event.mass?.toFixed(1), TEXTS = {
      muon: ['Two muons', `They run through everything. Together they make a mass of ${m} GeV, like ${round(event.mass / 0.938)} protons. ${Math.abs(event.mass - P.Z_MASS) < 6 ? 'That fits a Z particle, but one pair alone proves nothing.' : 'That is far from the 91 of a Z, so it is probably something else.'}`],
      electron: ['Electron and positron', `Two tracks that both stop in the green layer. Together they make ${m} GeV, ${Math.abs(event.mass - P.Z_MASS) < 6 ? 'close to the 91 of a Z particle. The Z itself fell apart at once.' : 'a bit away from the 91 of a Z particle. That happens now and then.'}`],
      photon: ['Two photons', `No tracks, just two hits in the green layer. Together they make ${m} GeV. This is how the Higgs was found in 2012. In real life it is far rarer.`],
      pion: ['Two sprays of pions', 'Two quarks or gluons flew apart and turned into pions. In a real collider, sprays like this are far more common than pairs of muons.'],
    };
    say(...TEXTS[event.kind]);
  }

  const graph = kit.chart(150, (pen, w, h) => {
    const floorY = h - 18, top = 40, [lo, hi] = P.MASS_RANGE, x = (m) => ((m - lo) / (hi - lo)) * w, high = max(4, ...hits.bins) * 1.05, step = w / hits.bins.length;
    write(pen, `Mass of ${hits.total.toLocaleString('en-US')} muon pair${hits.total === 1 ? '' : 's'}`, 0, 13, { color: TEXT, size: 15, weight: 500 });
    write(pen, w < 400 ? 'Simulated' : 'Simulated, not real CERN data', w, 13, { align: 'right' });
    stroke(pen, css(LIGHT, 0.55), 1, () => { pen.setLineDash([3, 4]); pen.moveTo(x(P.Z_MASS), top - 4); pen.lineTo(x(P.Z_MASS), floorY); });
    pen.setLineDash([]);
    write(pen, 'Z particle, 91.2 GeV', x(P.Z_MASS) + 6, top + 4, { color: css(LIGHT) });
    for (let i = 0; i < hits.bins.length; i++) if (hits.bins[i]) { const y = floorY - (hits.bins[i] / high) * (floorY - top); pen.fillStyle = css(BLUE, 0.85); pen.fillRect(i * step + 0.5, y, step - 1, floorY - y); }
    base(pen, w, floorY);
    for (const m of [60, 80, 100, 120]) write(pen, m === 120 ? '120 GeV' : `${m}`, x(m), h - 3, { align: m === 60 ? 'left' : m === 120 ? 'right' : 'center' });
    if (hits.total > 300) write(pen, `Your peak: ${hits.peak(P.Z_MASS).toFixed(1)} GeV`, 0, 32, { color: TEXT });
  }, 'Masses of the muon pairs');

  panel.append(
    slider({ label: 'Magnetic field', min: 0, max: 4, step: 0.1, value: field, format: (v) => `${v.toFixed(1)} tesla`, onInput: (v) => { field = v; if (event && clock > 1.4) draw(1); } }).row,
    row(button('Collide', () => collideOnce(), { primary: true }), button('Run 1,000 collisions', () => {
      for (let i = 0; i < 1000; i++) { const e = P.collide(rnd); if (e.kind === 'muon') hits.add(e.mass); }
      collideOnce(true);
      graph.dirty = true;
      if (!found) { found = true; say('You found a particle', 'One pair proves nothing. But many pairs pile up at 91 GeV, and the smooth background does not. This bump is the Z particle. Real discoveries at CERN are made the same way.'); }
    }), button('Clear', () => { hits.clear(); found = false; graph.dirty = true; })),
    graph.canvas,
  );
  collideOnce(true);

  return {
    radius: 3.6, tilt: [0.35, -0.75],
    frame(dt) {
      const before = clock;
      clock += dt;
      const inward = 1 - clock / 0.6;
      if (inward > 0) for (const s of [0, 1]) { const x = (s ? 1 : -1) * inward * 3.6; bunches.put(s, x, 0, 0, 0.07, WARM); flash.put(s, x, 0, 0, 0.32, WARM, 0.6); }
      else if (before < 0.6 || !before) { bunches.hide(); flash.hide(0, 2); }
      if (clock > 0.6 && before < 1.6) { const t = (clock - 0.6) / 0.8; draw(min(1, t)); flash.put(2, 0, 0, 0, 0.3 + 0.9 * min(1, t), LIGHT, max(0, 1 - t)); if (t > 1) flash.hide(2, 3); }
      kit.flush(dt);
    },
    dispose() { kit.dispose(); },
  };
}

export const SIMS = [
  { id: 'hydrogen-light', name: 'Hydrogen light', title: 'Hydrogen makes light', text: 'The dots show where the electron can be. Lift it to a higher level, then watch it fall and send out light.', create: hydrogenLight },
  { id: 'gold-foil', name: 'Gold foil', title: 'The atom is mostly empty', text: 'We zoomed in enormously on one gold nucleus and fire alpha particles at it. Change their energy and count how many bounce back.', create: goldFoil },
  { id: 'double-slit', name: 'Double slit', title: 'One at a time', text: 'Each particle flies alone and makes one dot. Wait for the pattern, then press Watch the slits.', create: doubleSlit },
  { id: 'half-life', name: 'Half-life', title: 'Which one goes next?', text: 'Every nucleus here can fall apart at any moment, by pure chance. After one half-life, about half are left.', create: halfLife },
  { id: 'collider', name: 'Particle collider', title: 'Smash and look', text: 'Two protons meet in the middle of a detector. Press Collide to see what flies out, and change the magnetic field to bend the tracks.', create: collider },
];
