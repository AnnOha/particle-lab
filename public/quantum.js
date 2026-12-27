// The eight quantum experiments. All numbers come from quantumphysics.js; this file only draws them.
import * as THREE from 'three';
import { Kit, write, stroke, base } from './sims.js';
import { slider, button, choice, row } from './controls.js';
import * as Q from './quantumphysics.js';

const { min, max, sin, cos, sqrt, abs, exp, floor, round, hypot, PI } = Math;
const rnd = Math.random;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const css = (c, a = 1) => `rgb(${c.map((v) => round(v * 255)).join(' ')} / ${a})`;
const [COOL, PALE, AMBER, BLUE, LIGHT, INK, QUIET, GREEN, OTHER] = ['#38d3f5', '#bcc6ff', '#ffb45e', '#5fb4ff', '#fff4cf', '#eef2ff', '#a3b1dd', '#7de8b5', '#8c9dff'].map(rgb);
const [STEEL, DARK, NIGHT, SILVER] = ['#8b9cdb', '#3a4d9e', '#101f5c', '#dfe6ff'].map(rgb);
const LINE = 'rgb(163 177 221 / .28)', TEXT = css(INK), SOFT = css(QUIET), RAD = PI / 180;
const ease = (t) => 1 - (1 - min(1, max(0, t))) ** 3;
const smooth = (t) => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };
const follow = (rate, dt) => 1 - exp(-rate * dt); // same feel at any frame rate
const gauss = () => sqrt(-2 * Math.log(1 - rnd())) * cos(2 * PI * rnd());
const count = (n) => n.toLocaleString('en-US');
const percent = (p) => !p ? '0%' : `${p >= 0.0995 ? (p * 100).toFixed(0) : p >= 0.00995 ? (p * 100).toFixed(1) : (p * 100).toPrecision(2).replace(/e.*/, '')}%`;
// Two sliders side by side. On a phone they go below each other.
const pair = (...sliders) => { const r = row(...sliders.map((s) => s.row)); r.style.columnGap = '24px'; for (const c of r.children) c.style.flex = '1 1 180px'; return r; };
// Choices and buttons in one flowing line, so a phone needs fewer lines.
const choices = (pick, ...buttons) => { pick.row.style.display = 'contents'; return row(pick.row, ...buttons); };

// ---------- solid things ----------
// Built from simple shapes, joined into one mesh with one draw call, lit exactly like the balls of the drawing kit.
const SOLID = {
  vertexShader: `attribute vec3 aColor; varying vec3 vColor, vNormal, vAt;
void main(){ vec4 mv = modelViewMatrix*vec4(position, 1.); vColor = aColor; vNormal = normalMatrix*normal; vAt = mv.xyz; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform float uAlpha, uGhost; varying vec3 vColor, vNormal, vAt;
void main(){
  vec3 n = normalize(vNormal), eye = normalize(-vAt), sun = vec3(-.45, .6, .66);
  if (dot(n, eye) < 0.) n = -n;
  float lit = .3 + .78*max(0., dot(n, sun)), shine = pow(max(0., dot(reflect(-sun, n), eye)), 26.)*.4, rim = pow(1. - max(0., dot(n, eye)), 3.);
  vec3 c = vColor*(lit + rim*.22) + shine;
  gl_FragColor = vec4(c + uGhost*rim*vec3(.35, .6, 1.), uAlpha*mix(1., .8 + .7*rim, uGhost));
}`,
};
const shape = {
  ball: (r = 1) => (r < 0.09 && r > 0.03 ? new THREE.SphereGeometry(r, 12, 8) : new THREE.SphereGeometry(r, 24, 16)),
  box: (x, y, z) => new THREE.BoxGeometry(x, y, z),
  can: (top, bottom, h, open = false) => new THREE.CylinderGeometry(top, bottom, h, 28, 1, open),
  ring: (r, thick, arc = 2 * PI) => new THREE.TorusGeometry(r, thick, 8, 36, arc),
  tube: (points, r, pieces = 28) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), pieces, r, 10),
  // A flat outline [[z, y], ...] stretched along x.
  bar(points, long) { const s = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(-z, y))); return new THREE.ExtrudeGeometry(s, { depth: long, bevelEnabled: false }).translate(0, 0, -long / 2).rotateY(PI / 2); },
};
// parts: [[geometry, colour, [x, y, z], { size, turn }], ...]. A piece that was joined before keeps its own colours: its colour is null.
function join(parts) {
  const total = parts.reduce((s, [g]) => s + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
  const place = new Float32Array(total * 3), normal = new Float32Array(total * 3), color = new Float32Array(total * 3), index = [];
  let n = 0;
  for (const [g, c, at = [0, 0, 0], { size = 1, turn = [0, 0, 0] } = {}] of parts) {
    const { position, normal: way, aColor } = g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size))).attributes;
    place.set(position.array, n * 3); normal.set(way.array, n * 3);
    if (c) for (let i = 0; i < position.count; i++) color.set(c, (n + i) * 3); else color.set(aColor.array, n * 3);
    for (let i = 0; i < (g.index?.count ?? position.count); i++) index.push(n + (g.index ? g.index.array[i] : i));
    n += position.count;
    g.dispose();
  }
  [['position', place], ['normal', normal], ['aColor', color]].forEach(([name, a]) => out.setAttribute(name, new THREE.BufferAttribute(a, 3)));
  return out.setIndex(index);
}

const AT = new THREE.Vector3(), VIEW = new THREE.Vector2();
class Stage extends Kit {
  names = []; wait = 0; camera = null;
  // see: glass-like, never hides what is behind. depth: an invisible copy that only fills the depth buffer.
  solid(parts, { alpha = 1, order = 0, see = false, into = null, layered = false } = {}) {
    const g = this.own(parts.isBufferGeometry ? parts : join(parts));
    const uniforms = { uAlpha: { value: alpha }, uGhost: { value: 0 } };
    const mesh = this.add(new THREE.Mesh(g, this.own(new THREE.ShaderMaterial({ ...SOLID, uniforms, transparent: see || layered || alpha < 1, depthWrite: !see, side: see ? THREE.DoubleSide : THREE.FrontSide }))), order);
    into?.add(mesh);
    mesh.userData.look = uniforms;
    return mesh;
  }
  depthOnly(geometry, order, into) {
    const mesh = this.add(new THREE.Mesh(geometry, this.own(new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }))), order);
    into?.add(mesh);
    return mesh;
  }
  group(x = 0, y = 0, z = 0) { const g = this.add(new THREE.Group()); g.position.set(x, y, z); return g; }
  // Names made first are more important. A name that would cover an earlier one fades out until there is room.
  label(...args) {
    const s = super.label(...args), size = s.onBeforeRender;
    s.onBeforeRender = (renderer, scene, camera) => { size(renderer, scene, camera); renderer.getSize(VIEW); this.camera = camera; };
    s.material.opacity = 0;
    this.names.push(Object.assign(s, { strength: 1, room: false, box: [0, 0, 0, 0] }));
    return s;
  }
  flush(dt) {
    super.flush(dt);
    if ((this.wait -= dt) <= 0 && this.camera) {
      this.wait = 0.15;
      const f = (VIEW.y * this.camera.projectionMatrix.elements[5]) / 2;
      for (const s of this.names) {
        if (!s.visible || s.strength < 0.02 || s.scale.x < 0.002) { s.room = s.scale.x < 0.002; continue; }
        s.getWorldPosition(AT).project(this.camera);
        const w = s.scale.x * f, h = s.scale.y * f, x = ((AT.x + 1) / 2) * VIEW.x - w * s.center.x, y = ((1 - AT.y) / 2) * VIEW.y - h * (1 - s.center.y);
        s.box[0] = x; s.box[1] = y; s.box[2] = x + w; s.box[3] = y + h;
        s.room = x > -6 && x + w < VIEW.x + 6;
        for (const o of this.names) {
          if (o === s) break;
          if (o.visible && o.room && o.strength > 0.02 && o.box[0] < x + w && o.box[2] > x && o.box[1] < y + h - 4 && o.box[3] > y + 4) { s.room = false; break; }
        }
      }
    }
    const k = follow(9, dt);
    for (const s of this.names) { // half faded words look like dirt, so the last part of the way out is a cut
      const want = s.room ? s.strength : 0, now = s.material.opacity + (want - s.material.opacity) * k;
      s.material.opacity = want < 0.3 && now < 0.8 ? 0 : now;
    }
  }
}

// One wave packet of light or matter, drawn as a line in slot `slot` of a ribbon buffer with `n` pieces per slot.
// It sits at p, flies along d and swings along s. A corkscrew has no fixed direction of swing.
function pulse(rib, slot, n, [px, py, pz], [dx, dy, dz], [sx, sy, sz], { long = 1.3, high = 0.2, turns = 5, c = LIGHT, alpha = 1, width = 0.045, corkscrew = false }) {
  const tx = dy * sz - dz * sy, ty = dz * sx - dx * sz, tz = dx * sy - dy * sx;
  for (let i = 0, x0, y0, z0, a0; i <= n; i++) {
    const u = i / n - 0.5, bell = exp(-((u / 0.23) ** 2)), h = high * bell * sin(u * turns * 2 * PI), g = corkscrew ? high * bell * cos(u * turns * 2 * PI) : 0, r = u * long;
    const x = px + dx * r + sx * h + tx * g, y = py + dy * r + sy * h + ty * g, z = pz + dz * r + sz * h + tz * g, a = alpha * min(1, bell * 1.6);
    if (i) rib.put(slot * n + i - 1, x0, y0, z0, x, y, z, width, c, a0, a);
    x0 = x; y0 = y; z0 = z; a0 = a;
  }
}

// ---------- 1. Schrödinger's cat ----------
const FUR = rgb('#c3c8f0'), STRIPE = rgb('#8790cf'), WHITE = rgb('#f6f5ff'), PINK = rgb('#f2a9c0'), INKY = rgb('#0b1440');
const catHead = (asleep) => {
  const parts = [
    [shape.ball(), FUR, [0, 0, 0], { size: [0.56, 0.48, 0.48] }],
    [shape.ball(), WHITE, [-0.12, -0.17, 0.4], { size: [0.18, 0.13, 0.13] }], [shape.ball(), WHITE, [0.12, -0.17, 0.4], { size: [0.18, 0.13, 0.13] }],
    [shape.ball(), PINK, [0, -0.07, 0.505], { size: [0.055, 0.04, 0.04] }],
  ];
  for (const s of [-1, 1]) {
    parts.push([shape.can(0.012, 0.21, 0.4), FUR, [s * 0.34, 0.45, -0.02], { turn: [0, 0, -s * 0.32], size: [1, 1, 0.6] }], [shape.can(0.01, 0.13, 0.27), PINK, [s * 0.335, 0.43, 0.065], { turn: [0.1, 0, -s * 0.32], size: [1, 1, 0.55] }]);
    for (const k of [-1, 0, 1]) parts.push([shape.can(0.006, 0.006, 0.42), WHITE, [s * 0.43, -0.13 + k * 0.05, 0.4], { turn: [0, -s * 0.35, PI / 2 + s * k * 0.16] }]);
    if (asleep) parts.push([shape.ring(0.095, 0.016, PI), INKY, [s * 0.21, 0.075, 0.435], { turn: [0.05, s * 0.4, PI] }]);
  }
  for (const k of [-1, 0, 1]) parts.push([shape.ball(), STRIPE, [k * 0.13, 0.36 - abs(k) * 0.02, 0.27], { size: [0.032, 0.12, 0.07], turn: [-0.75, 0, -k * 0.2] }]);
  return parts;
};
const catEyes = () => [-1, 1].flatMap((s) => [
  [shape.ball(), GREEN, [s * 0.21, 0, 0], { size: [0.115, 0.13, 0.07], turn: [0, s * 0.4, 0] }],
  [shape.ball(), INKY, [s * 0.215, 0, 0.055], { size: [0.055, 0.105, 0.03], turn: [0, s * 0.4, 0] }],
  [shape.ball(), WHITE, [s * 0.215 - 0.03, 0.045, 0.085], { size: 0.024 }],
]);
const awakeBody = () => {
  const parts = [
    [shape.ball(), FUR, [0, -0.8, -0.12], { size: [0.52, 0.76, 0.56] }], [shape.ball(), WHITE, [0, -0.62, 0.2], { size: [0.33, 0.5, 0.27] }],
    [shape.ball(), FUR, [0, -0.25, 0.02], { size: [0.36, 0.36, 0.36] }],
  ];
  for (const s of [-1, 1]) parts.push(
    [shape.ball(), FUR, [s * 0.38, -1.17, 0.02], { size: [0.27, 0.34, 0.44] }], [shape.ball(), WHITE, [s * 0.4, -1.41, 0.38], { size: [0.14, 0.1, 0.2] }],
    [shape.can(0.13, 0.115, 0.6), FUR, [s * 0.16, -1.13, 0.33], { turn: [-0.12, 0, 0] }], [shape.ball(), WHITE, [s * 0.16, -1.41, 0.43], { size: [0.145, 0.1, 0.19] }],
  );
  for (const k of [0, 1, 2]) parts.push([shape.ring(0.5 - k * 0.035, 0.035, PI * 0.62), STRIPE, [0, -1.02 + k * 0.27, -0.125], { turn: [PI / 2 + 0.12, 0, PI * 1.19], size: [1.02, 1.1, 1] }]);
  return parts;
};
const lyingBody = () => {
  const parts = [
    [shape.ball(), FUR, [0.2, -1.12, -0.12], { size: [0.88, 0.4, 0.5] }], [shape.ball(), WHITE, [0.1, -1.24, 0.18], { size: [0.62, 0.26, 0.28] }],
    [shape.ball(), FUR, [0.72, -1.17, 0.05], { size: [0.42, 0.33, 0.42] }],
    [shape.tube([[1, -1.32, -0.05], [1.25, -1.4, 0.25], [1.05, -1.41, 0.62], [0.6, -1.41, 0.72]], 0.075), FUR], [shape.ball(), STRIPE, [0.58, -1.41, 0.72], { size: [0.12, 0.085, 0.085] }],
  ];
  for (const k of [0, 1, 2]) parts.push([shape.ring(0.42, 0.032, PI * 0.8), STRIPE, [0.05 + k * 0.27, -1.14, -0.12], { turn: [0, PI / 2, 0], size: [1.2, 0.94, 1] }]);
  for (const [x, z] of [[-0.28, 0.5], [0.05, 0.56], [0.5, 0.5]]) parts.push([shape.can(0.1, 0.1, 0.42), FUR, [x, -1.38, z - 0.1], { turn: [PI / 2, 0, 0.25] }], [shape.ball(), WHITE, [x - 0.04, -1.38, z + 0.14], { size: [0.125, 0.1, 0.15] }]);
  return parts;
};
const flask = (at, turn, full) => {
  const g = rgb('#a9c4ff'), parts = [[shape.can(0.09, 0.09, 0.2), g, [0, 0.33, 0]], [shape.can(0.09, 0.27, 0.42), g, [0, 0.03, 0]], [shape.ring(0.1, 0.022), WHITE, [0, 0.43, 0], { turn: [PI / 2, 0, 0] }], [shape.can(0.275, 0.275, 0.05), g, [0, -0.2, 0]]];
  if (full) parts.push([shape.can(0.185, 0.283, 0.21), GREEN, [0, -0.09, 0]]);
  return [join(parts), null, at, { turn }];
};

function schroedingerCat({ root, panel, say, calm }) {
  const kit = new Stage(root), PACE = 4, W = 2.55, H = 1.5, D = 1.45; // seconds per half-life, half sizes of the box
  const PIVOT = [-0.98, 0.15], DOWN = -0.88, RAISED = 1.0, ATOM = [-2.08, -0.42, 0.25];
  // The parts of the machine that are the same in both stories.
  const machine = join([
    [shape.box(W * 2 + 0.1, 0.08, D * 2 + 0.1), NIGHT, [0, -H - 0.04, 0]],
    [shape.can(0.2, 0.26, 0.82), DARK, [ATOM[0], -1.09, ATOM[2]]], [shape.can(0.27, 0.27, 0.05), STEEL, [ATOM[0], -0.67, ATOM[2]]],
    [shape.can(0.17, 0.17, 0.5), STEEL, [-1.42, -0.42, 0.25], { turn: [0, 0, PI / 2] }], [shape.can(0.17, 0.27, 0.14, true), PALE, [-1.73, -0.42, 0.25], { turn: [0, 0, -PI / 2] }],
    [shape.can(0.05, 0.05, 0.9), DARK, [-1.4, -1.0, 0.25]], [shape.can(0.17, 0.2, 0.06), DARK, [-1.4, -1.47, 0.25]],
    [shape.can(0.055, 0.07, 1.75), STEEL, [PIVOT[0], -0.62, -0.12]], [shape.can(0.2, 0.24, 0.07), DARK, [PIVOT[0], -1.47, -0.12]],
    [shape.can(0.09, 0.09, 0.26), PALE, [PIVOT[0], PIVOT[1], 0], { turn: [PI / 2, 0, 0] }],
    [shape.tube([[-1.2, -0.5, 0.25], [-1.08, -0.62, 0.2], [-1.0, -0.35, -0.02], [-0.98, 0.05, -0.05]], 0.022), PALE],
  ]);
  kit.solid(machine);
  const sharedDepth = kit.depthOnly(machine, 1.5);
  sharedDepth.onBeforeRender = (renderer) => renderer.clearDepth(); // the second ghost must not be hidden by the first
  const hammer = (angle) => {
    const c = cos(angle), s = sin(angle), at = (r, up = 0) => [PIVOT[0] + c * r - s * up, PIVOT[1] + s * r + c * up, 0.08];
    return [[shape.can(0.035, 0.035, 0.92), PALE, at(0.46), { turn: [0, 0, angle + PI / 2] }], [shape.can(0.13, 0.13, 0.4), STEEL, at(0.9), { turn: [0, 0, angle] }], [shape.ring(0.13, 0.02), INK, at(0.9, 0.2), { turn: [PI / 2, angle, 0] }]];
  };
  const [CX, TURN] = [1.02, -0.28];
  // One story: everything that differs, in up to four moving pieces. Drawn twice: first the depth, then the colours.
  const story = (order, base, pieces) => {
    const holder = kit.group(CX), group = kit.group();
    holder.rotation.y = TURN;
    const looks = [], put = (parts, into) => { const g = join(parts); kit.depthOnly(g, order, into); const m = kit.solid(g, { order: order + 0.2, layered: true, into }); looks.push(m); return m; };
    put(base, group);
    const moving = pieces.map(([parts, x, y, z]) => { const g = new THREE.Group(); g.position.set(x, y, z); holder.add(g); put(parts, g); return g; });
    return { looks, moving, holder, group, show(a, ghost) { holder.visible = group.visible = a > 0.01; for (const m of looks) { m.userData.look.uAlpha.value = a; m.userData.look.uGhost.value = ghost; } } };
  };
  const nucleus = (c) => Array.from({ length: 15 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 15, a = i * 2.39996, q = sqrt(1 - y * y) * 0.12; return [shape.ball(0.075), i % 2 ? c : PALE, [ATOM[0] + q * cos(a), ATOM[1] + y * 0.12, ATOM[2] + q * sin(a)]]; });
  const spot = [-0.36, -1.27, 0.08];
  const A = story(1, [...hammer(RAISED), ...nucleus(AMBER), [shape.ball(0.07), DARK, [-1.4, -0.2, 0.25]], flask(spot, [0, 0, 0], true)],
    [[awakeBody(), 0, 0, 0], [catHead(false), 0, 0.2, 0.16], [[[shape.tube([[0, 0, 0], [0.32, -0.08, 0.1], [0.55, 0.12, 0.2], [0.52, 0.48, 0.16], [0.66, 0.72, 0.1]], 0.075), FUR], [shape.ball(), STRIPE, [0.67, 0.74, 0.1], { size: 0.09 }]], 0.3, -1.34, -0.3]]);
  const B = story(1.6, [...hammer(DOWN), ...nucleus(rgb('#6f82d8')), [shape.ball(0.08), LIGHT, [-1.4, -0.2, 0.25]], [shape.can(0.42, 0.42, 0.012), GREEN, [-0.2, -1.49, 0.35], { size: [1.15, 1, 0.7] }], flask([-0.22, -1.22, 0.28], [0.35, 0.3, -1.45], false)],
    [[lyingBody(), 0, 0, 0], [catHead(true), -0.58, -1.08, 0.3]]);
  B.moving[1].rotation.set(0.12, -0.1, 0.42);
  const [body, head, tail] = A.moving;
  const eyes = kit.solid(catEyes(), { order: 1.3, layered: true, into: head });
  eyes.position.set(0, 0.075, 0.415);
  A.looks.push(eyes);

  // The box: a metal frame with glass, and a lid on a hinge.
  const bars = [], bar = (x, y, z, sx, sy, sz) => bars.push([shape.box(sx, sy, sz), STEEL, [x, y, z]]), T = 0.055;
  for (const y of [-H, H]) { for (const z of [-D, D]) bar(0, y, z, W * 2 + T, T, T); for (const x of [-W, W]) bar(x, y, 0, T, T, D * 2); }
  for (const x of [-W, W]) for (const z of [-D, D]) bar(x, 0, z, T, H * 2, T);
  kit.solid(bars, { order: 2.2, layered: true });
  const glass = kit.solid([[shape.box(W * 2, H * 2, D * 2), rgb('#5d7bea')]], { alpha: 0.07, order: 2.4, see: true });
  const hinge = kit.group(0, H + 0.03, -D);
  kit.solid([[shape.box(W * 2 + 0.12, 0.07, D * 2 + 0.12), rgb('#6d83dd'), [0, 0, D]], [shape.can(0.05, 0.05, 0.9), PALE, [0, 0.12, D * 2 - 0.25], { turn: [0, 0, PI / 2] }], [shape.box(0.05, 0.1, 0.05), PALE, [-0.42, 0.07, D * 2 - 0.25]], [shape.box(0.05, 0.1, 0.05), PALE, [0.42, 0.07, D * 2 - 0.25]]], { alpha: 0.42, order: 2.5, see: true, into: hinge });
  const glows = kit.balls(12, true, 3), air = kit.balls(90, true, 3), names = [];
  names.push(kit.label('Cat', CX, 0.98, 0), kit.label('Atom', ATOM[0], -0.02, ATOM[2]), kit.label('Hammer', PIVOT[0] + 0.1, 1.2, 0), kit.label('Flask', spot[0], -0.62, 0.3), kit.label('Detector', -1.42, -0.78, 0.6));
  const bits = Array.from({ length: air.count }, () => ({ p: [(rnd() * 2 - 1) * W, (rnd() * 2 - 1) * H, (rnd() * 2 - 1) * D], v: [gauss() * 1.6, gauss() * 1.6, gauss() * 1.6] }));

  let phase = 'open', time = 0, lid = 1, fallen = false, real = false, clock = 0, fog = 0, blink = 3, asked = 1;
  const tally = { awake: 0, down: 0, expected: 0 };
  const chance = () => Q.decayedChance(time);

  function act() {
    if (phase === 'closed') { // open it
      phase = 'open'; fallen = Q.openBox(time, rnd); asked = time;
      note(fallen, chance());
      const p = fallen ? chance() : 1 - chance(), lives = `${time.toFixed(1)} half-${time.toFixed(1) === '1.0' ? 'life' : 'lives'}`;
      if (fallen) say('The cat lies down', `The atom decayed and the poison came out. In Schrödinger’s story this cat is dead. The chance for this was ${percent(p)} after ${lives}. No real cat was ever in such a box.`);
      else say('The cat is awake', `The atom has not decayed after ${lives}. The chance for this was ${percent(p)}. You always find one clear result, never both.`);
      main.textContent = 'Close it again';
    } else {
      phase = 'closed'; time = 0; fallen = false;
      if (real) says.real(); else say('Both at the same time?', 'Taken word for word, the theory now describes a superposition: a cat that is awake and lies down at once. Schrödinger used this to show how strange the theory sounds for big things.');
      main.textContent = 'Open the box';
    }
    graph.dirty = true;
  }
  const note = (down, p) => { tally[down ? 'down' : 'awake']++; tally.expected += p; };
  const says = {
    real: () => say('Why a real cat is never both', 'Air, light and heat touch a real cat all the time and carry its state outside. Every trace of a superposition is lost almost at once. This is called decoherence. Nobody has to look.'),
    perfect: () => say('Back to the perfect box', 'No air, no light, no heat: only an idea, because nobody can shield a cat like that. With single atoms such superpositions are real, and laboratories make them every day.'),
  };
  const main = button('Close the lid', act, { primary: true });
  const graph = kit.chart(150, (pen, w, h) => {
    const x0 = 40, split = round(w * 0.56), x1 = split - 22, top = 30, floorY = h - 20, x = (t) => x0 + (min(t, 5) / 5) * (x1 - x0), y = (p) => floorY - p * (floorY - top), p = chance();
    write(pen, 'Chance of decay', 0, 13, { color: TEXT });
    for (const v of [0, 0.5, 1]) { write(pen, `${v * 100}%`, x0 - 5, y(v) + 4, { align: 'right', size: 12 }); stroke(pen, LINE, 1, () => { pen.moveTo(x0, y(v)); pen.lineTo(x1, y(v)); }); }
    stroke(pen, SOFT, 1.5, () => { for (let i = 0; i <= 50; i++) pen[i ? 'lineTo' : 'moveTo'](x(i / 10), y(Q.decayedChance(i / 10))); });
    if (time) {
      stroke(pen, css(AMBER), 2.5, () => { for (let i = 0; i <= 40; i++) { const t = (min(time, 5) * i) / 40; pen[i ? 'lineTo' : 'moveTo'](x(t), y(Q.decayedChance(t))); } });
      pen.fillStyle = css(AMBER); pen.beginPath(); pen.arc(x(time), y(p), 5, 0, 7); pen.fill();
      write(pen, percent(p), min(x(time) + 9, x1 - 24), min(floorY - 6, y(p) + 20), { color: TEXT, size: 15, weight: 500 });
    }
    for (let k = 0; k < 3; k++) write(pen, `${k}`, x(k), h - 4, { align: 'center', size: 12 });
    write(pen, '5 half-lives', x1, h - 4, { align: 'right', size: 12 });
    const all = tally.awake + tally.down, high = max(1, tally.awake, tally.down, tally.expected, all - tally.expected), wide = (w - split) / 2 - 8;
    write(pen, all ? `${count(all)} boxes opened` : 'No box opened yet', split, 13, { color: TEXT });
    [['Awake', tally.awake, all - tally.expected, GREEN], ['Lies down', tally.down, tally.expected, OTHER]].forEach(([name, n, want, c], i) => {
      const left = split + i * (wide + 16), up = (v) => floorY - (v / high) * (floorY - top - 16);
      pen.fillStyle = css(c, 0.85); pen.fillRect(left, up(n), wide, floorY - up(n));
      if (n || want) { stroke(pen, TEXT, 2, () => { pen.moveTo(left - 4, up(want)); pen.lineTo(left + wide + 4, up(want)); }); write(pen, count(n), left + wide / 2, min(up(n), up(want)) - 5, { align: 'center', color: TEXT }); }
      write(pen, name, left + wide / 2, h - 4, { align: 'center', size: 12 });
    });
    base(pen, w, floorY);
  }, 'Chance over time, and what was found in the boxes');
  panel.append(row(main, button('Repeat 500 times', () => {
    const t = phase === 'closed' ? time : asked;
    for (let i = 0; i < 500; i++) note(Q.openBox(t, rnd), Q.decayedChance(t));
    graph.dirty = true;
    say('One box is luck, many are not', `500 boxes were opened after ${t.toFixed(1)} half-lives. The white lines show the prediction. Nobody can know a single result before, but the numbers follow the rule.`);
  }), button('Let air in', (on) => { real = on; says[on ? 'real' : 'perfect'](); }, { pressed: false })), graph.canvas);

  return {
    radius: 3.05, tilt: [0.2, -0.32],
    frame(dt) {
      const still = calm();
      clock += dt;
      lid += ((phase === 'open' ? 1 : 0) - lid) * (still ? 1 : follow(7, dt));
      hinge.rotation.x = -4.62 * lid; // open, it hangs behind the box
      if (phase === 'closed' && lid < 0.15) { time += dt / PACE; graph.dirty = true; }
      fog += ((real && phase === 'closed' ? 1 : 0) - fog) * follow(5, dt);
      glass.userData.look.uAlpha.value = 0.07 + 0.3 * fog;
      const p = chance(), pulseA = still ? 0 : 0.06 * sin(clock * 2.6);
      if (phase === 'closed') { // two ghosts, as strong as their chances
        A.show(min(1, (1 - p) ** 0.7 * (0.92 + pulseA)) * (1 - 0.88 * fog), min(1, p * 4)); B.show(min(1, p ** 0.7 * (0.92 - pulseA)) * (1 - 0.88 * fog), 1);
      } else { A.show(fallen ? 0 : 1, 0); B.show(fallen ? 1 : 0, 0); }
      sharedDepth.visible = A.holder.visible && B.holder.visible;
      if (!still) {
        head.rotation.set(0.05 * sin(clock * 0.9), 0.16 * sin(clock * 0.55), 0.05 * sin(clock * 0.7));
        tail.rotation.set(0, 0.25 * sin(clock * 1.3), 0.1 * sin(clock * 1.7));
        body.scale.set(1, 1 + 0.012 * sin(clock * 2.1), 1);
        if ((blink -= dt) < -0.16) blink = 2 + rnd() * 3.5;
        eyes.scale.y = blink < 0 ? 0.12 : 1;
      }
      const a = phase === 'closed' ? 1 - p : +!fallen, b = 1 - a, beat = still ? 1 : 0.85 + 0.15 * sin(clock * 5);
      glows.put(0, ATOM[0], ATOM[1], ATOM[2], 0.62, AMBER, 0.75 * a * beat * (1 - fog)); glows.put(1, ATOM[0], ATOM[1], ATOM[2], 0.5, OTHER, 0.5 * b * (1 - fog));
      glows.put(2, -1.4, -0.2, 0.25, 0.4, LIGHT, 0.9 * b * (1 - fog));
      for (let i = 0; i < 9; i++) { const t = still ? i / 9 : (clock * 0.16 + i / 9) % 1; glows.put(3 + i, -0.2 + 0.35 * sin(i * 2.4 + t * 2), -1.35 + t * 1.3, 0.3 + 0.3 * cos(i * 1.7), 0.32 + 0.5 * t, GREEN, 0.26 * b * sin(PI * t) * (1 - fog)); }
      if (fog > 0.01 || real) for (let i = 0; i < bits.length; i++) {
        const { p: at, v } = bits[i];
        if (!still) [W, H, D].forEach((lim, k) => { at[k] += v[k] * dt; if (abs(at[k]) > lim - 0.05) { at[k] = Math.sign(at[k]) * (lim - 0.05); v[k] = -v[k]; } });
        air.put(i, at[0], at[1], at[2], 0.05, i % 3 ? PALE : LIGHT, real ? 0.8 : fog * 0.8);
      } else air.hide();
      for (const n of names) n.strength = 1 - fog;
      kit.flush(dt);
    },
    dispose() { kit.dispose(); },
  };
}

// ---------- 2. light on a metal ----------
function photoelectric({ root, panel, say, calm }) {
  const kit = new Stage(root), PHOTONS = 70, PIECES = 40, ELECTRONS = 70, FACE = -1.25;
  const TINTS = { cs: rgb('#e6dbb4'), na: rgb('#d3d9f0'), zn: rgb('#a9b8dc'), pt: rgb('#eceef8') };
  const lines = kit.ribbons(PHOTONS * PIECES, 2), atoms = kit.balls(13 * 9 * 2), electrons = kit.balls(ELECTRONS, false, 1), trails = kit.ribbons(ELECTRONS, 1), glows = kit.balls(ELECTRONS + 30, true, 3), cone = kit.ribbons(16, 1);
  const LAMP = new THREE.Vector3(-2.35, 2.05, 0.2), GOAL = new THREE.Vector3(0.1, FACE, 0), way = GOAL.clone().sub(LAMP), far = way.length();
  way.normalize();
  const side = new THREE.Vector3(0, 0, 1).cross(way).normalize(), up2 = way.clone().cross(side), tiltLamp = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), way);
  const lamp = kit.solid([[shape.can(0.2, 0.44, 0.62, true), STEEL, [0, 0.1, 0]], [shape.can(0.2, 0.2, 0.3), DARK, [0, 0.52, 0]], [shape.ring(0.44, 0.035), PALE, [0, -0.21, 0], { turn: [PI / 2, 0, 0] }], [shape.ball(0.2), INK, [0, 0.1, 0]]]);
  lamp.material.side = THREE.DoubleSide;
  lamp.position.copy(LAMP).addScaledVector(way, -0.2); lamp.quaternion.copy(tiltLamp);
  kit.solid([[shape.box(4.9, 0.12, 3.2), NIGHT, [0, FACE - 0.92, 0]], [shape.box(4.9, 0.03, 3.2), DARK, [0, FACE - 0.84, 0]]]);
  kit.label('Lamp', LAMP.x + 0.95, LAMP.y + 0.2, LAMP.z);
  const metalNames = Object.fromEntries(Q.METALS.map((m) => [m.id, kit.label(m.name, 0, FACE - 1.3, 1.5)]));
  const flyName = kit.label('Electrons', 1.6, 1.75, 0, { color: rgb('#a9e9fb') });

  let metal = Q.METALS[1], nm = 620, bright = 4, light = Q.lightColor(nm), acc = 0, burst = 0, told = {}, recent = 0;
  const photons = Array.from({ length: PHOTONS }, () => ({ on: false, t: 0, x: 0, z: 0 }));
  const flying = Array.from({ length: ELECTRONS }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1 }));
  const hits = Array.from({ length: 30 }, () => ({ left: 0, x: 0, z: 0 }));
  const seen = new Map(), last = new Float32Array(36).fill(-1); // fastest electron per setting, energies of the newest ones
  let nextHit = 0, nextLast = 0;
  const key = () => `${metal.id}${nm}`, colour = [0, 0, 0];

  function paintMetal() {
    const tint = TINTS[metal.id];
    let i = 0;
    for (let layer = 0; layer < 2; layer++) for (let a = 0; a < 13; a++) for (let b = 0; b < 9; b++) atoms.put(i++, (a - 6) * 0.355 + (layer ? 0.17 : 0), FACE - 0.18 - layer * 0.33, (b - 4) * 0.355 + (layer ? 0.17 : 0), 0.185, tint);
    for (const [id, n] of Object.entries(metalNames)) n.visible = id === metal.id;
  }
  function paintLight() {
    light = Q.lightColor(nm);
    for (let k = 0; k < 3; k++) colour[k] = 0.25 + 0.75 * light.rgb[k];
    for (let i = 0; i < 16; i++) { // the edge of the beam
      const a = (i / 16) * 2 * PI, s = cos(a), t = sin(a), o = 0.3, e = 0.72;
      cone.put(i, LAMP.x + side.x * s * o + up2.x * t * o, LAMP.y + side.y * s * o + up2.y * t * o, LAMP.z + side.z * s * o + up2.z * t * o,
        GOAL.x + side.x * s * e + up2.x * t * e, GOAL.y, GOAL.z + side.z * s * e + up2.z * t * e, 0.3, light.rgb, 0.025 + 0.012 * bright, 0.01);
    }
  }
  function shoot() {
    const p = photons.find((q) => !q.on);
    if (!p) return;
    const r = 0.6 * sqrt(rnd()), a = rnd() * 2 * PI;
    Object.assign(p, { on: true, t: 0, x: r * cos(a), z: r * sin(a) });
  }
  function arrive(p) {
    const x = GOAL.x + p.x * 1.25, z = GOAL.z + p.z, h = hits[nextHit = (nextHit + 1) % hits.length];
    Object.assign(h, { left: 1, x, z });
    if (!Q.freed(nm, metal.work)) return;
    if (rnd() < 0.5) return; // here every second photon frees an electron, in real metals far fewer do
    const e = Q.electronEnergy(nm, metal.work, rnd), f = flying.find((q) => !q.on);
    seen.set(key(), max(seen.get(key()) ?? 0, e)); last[nextLast = (nextLast + 1) % last.length] = e; graph.dirty = true; recent = 1.5;
    if (f) {
      const v = 0.35 + 2.1 * sqrt(e), a = rnd() * 2 * PI, c = sqrt(0.25 + 0.75 * rnd()), s = sqrt(1 - c * c); // mostly away from the surface
      Object.assign(f, { on: true, x, y: FACE + 0.05, z, vx: v * s * cos(a) + 0.25 * v, vy: v * c, vz: v * s * sin(a), age: 0, life: min(4, 3.6 / v) });
      if (f && calm()) { const go = f.life * (0.2 + 0.4 * rnd()); f.x += f.vx * go; f.y += f.vy * go; f.z += f.vz * go; } // no flight, it just shows up on its way
    }
    if (!told.out) { told.out = true; say('Now electrons fly out', `One photon of this colour brings ${Q.photonEnergy(nm).toFixed(2)} eV. ${metal.name} needs ${metal.work} eV. What is left over becomes speed. One eV is the energy an electron gets from 1 volt.`); }
  }
  const graph = kit.chart(136, (pen, w, h) => {
    const x0 = 34, floorY = h - 19, top = 42, F = [400, 1500], TOP = 4.2, x = (f) => x0 + ((f - F[0]) / (F[1] - F[0])) * (w - x0), y = (e) => floorY - (e / TOP) * (floorY - top), f = Q.frequency(nm), best = Q.fastest(nm, metal.work);
    write(pen, `One photon: ${Q.photonEnergy(nm).toFixed(2)} eV. ${metal.name} needs ${metal.work.toFixed(2)} eV.`, 0, 13, { color: TEXT, size: w < 400 ? 14 : 15, weight: 500 });
    write(pen, best ? `Fastest electrons: ${best.toFixed(2)} eV, ${count(round(Q.electronSpeed(best) / 10) * 10)} km/s` : 'Too weak. No electron comes out.', 0, 32);
    for (const e of [0, 2, 4]) { write(pen, e === 4 ? '4 eV' : `${e}`, x0 - 6, y(e) + 4, { align: 'right', size: 12 }); stroke(pen, LINE, 1, () => { pen.moveTo(x0, y(e)); pen.lineTo(w, y(e)); }); }
    for (const m of Q.METALS) {
      const on = m === metal, from = (1000 * m.work) / Q.PLANCK, to = min(F[1], (1000 * (m.work + TOP)) / Q.PLANCK);
      stroke(pen, on ? TEXT : 'rgb(163 177 221 / .4)', on ? 2 : 1, () => { pen.moveTo(x(from), y(0)); pen.lineTo(x(to), y((Q.PLANCK * to) / 1000 - m.work)); });
    }
    stroke(pen, css(colour, 0.9), 1.5, () => { pen.moveTo(x(f), top); pen.lineTo(x(f), floorY); });
    for (const e of last) if (e >= 0 && best) { pen.fillStyle = css(COOL, 0.35); pen.fillRect(x(f) - 5, y(e) - 0.75, 10, 1.5); }
    pen.fillStyle = css(COOL);
    for (const [k, e] of seen) if (k.startsWith(metal.id)) { pen.beginPath(); pen.arc(x(Q.frequency(+k.slice(2))), y(e), 3.5, 0, 7); pen.fill(); }
    write(pen, '400', x0, h - 4, { size: 12 }); write(pen, 'Frequency of the light', (x0 + w) / 2, h - 4, { align: 'center', size: 12 }); write(pen, '1,500 THz', w, h - 4, { align: 'right', size: 12 });
  }, 'Energy of the fastest electrons against the frequency of the light');

  const changed = () => { last.fill(-1); paintLight(); graph.dirty = true; };
  const colourName = (v) => `${v} nm, ${Q.lightColor(v).name.toLowerCase()}`;
  panel.append(
    pair(
      slider({ label: 'Colour', min: 200, max: 700, step: 10, value: nm, format: colourName, onInput: (v) => { nm = v; changed(); } }),
      slider({ label: 'Brightness', min: 1, max: 10, value: bright, format: (v) => `${v * 10}%`, onInput: (v) => {
        const more = v > bright; bright = v; changed();
        if (more && !Q.freed(nm, metal.work) && !told.dim) { told.dim = true; say('Brighter does not help', 'More light means more photons, but each one alone is still too weak. Einstein explained this in 1905, and it brought him the Nobel Prize of 1921. Try a colour closer to violet.'); }
        if (more && Q.freed(nm, metal.work) && !told.more) { told.more = true; say('More electrons, not faster', 'Brighter light brings more photons, so more electrons leave. The fastest ones are as fast as before. Only the colour of the light changes that.'); }
      } }),
    ),
    choices(choice({ label: 'Metal', options: Q.METALS.map((m) => [m.id, m.name]), value: metal.id, onChange: (id) => {
      metal = Q.METALS.find((m) => m.id === id); paintMetal(); changed();
      const limit = Q.longestWave(metal.work), l = Q.lightColor(limit);
      say(metal.name, `It takes ${metal.work} eV to pull an electron out. Only light shorter than ${limit.toFixed(0)} nm can do it${l.visible ? '' : ', and that is invisible ultraviolet'}. In real metals far fewer photons succeed than shown here.`);
    } }), button('Flash', () => { burst += 40; }, { primary: true })),
    graph.canvas,
  );
  paintMetal(); paintLight();
  const at = [0, 0, 0], dir = way.toArray(), swing = side.toArray();

  return {
    radius: 3.15, tilt: [0.22, -0.4],
    frame(dt) {
      const still = calm();
      acc += dt * bright * 2.6;
      if (burst > 0) { const n = min(burst, dt * 60); burst -= n; acc += n; }
      while (acc > 1) { acc--; still ? arrive({ x: gauss() * 0.3, z: gauss() * 0.3 }) : shoot(); }
      for (let i = 0; i < PHOTONS; i++) {
        const p = photons[i];
        if (!p.on) continue;
        p.t += (dt * 4.2) / far;
        if (p.t >= 1) { p.on = false; lines.hide(i * PIECES, (i + 1) * PIECES); arrive(p); continue; }
        const r = p.t * far, w = 0.35 + 0.65 * p.t;
        at[0] = LAMP.x + way.x * r + side.x * p.x * w + up2.x * p.z * w; at[1] = LAMP.y + way.y * r + side.y * p.x * w; at[2] = LAMP.z + way.z * r + side.z * p.x * w + up2.z * p.z * w;
        PHOTON.long = 0.62; PHOTON.high = 0.085; PHOTON.turns = 2 + 1100 / nm; PHOTON.c = light.rgb; PHOTON.alpha = min(1, p.t * 7) * (light.visible ? 1 : 0.75); PHOTON.width = 0.036;
        pulse(lines, i, PIECES, at, dir, swing, PHOTON);
      }
      for (let i = 0; i < ELECTRONS; i++) {
        const f = flying[i];
        if (!f.on) continue;
        f.age += dt;
        if (f.age > f.life) { f.on = false; electrons.hide(i, i + 1); glows.hide(i, i + 1); trails.hide(i, i + 1); continue; }
        if (!still) { f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; }
        const a = min(1, (1 - f.age / f.life) * 3), tail = min(0.22, f.age);
        electrons.put(i, f.x, f.y, f.z, 0.062, COOL, a); glows.put(i, f.x, f.y, f.z, 0.2, COOL, 0.5 * a);
        trails.put(i, f.x - f.vx * tail, f.y - f.vy * tail, f.z - f.vz * tail, f.x, f.y, f.z, 0.05, COOL, 0, 0.55 * a);
      }
      hits.forEach((h, i) => { if (h.left > 0) { h.left -= dt * 3; h.left > 0 ? glows.put(ELECTRONS + i, h.x, FACE + 0.02, h.z, 0.34, light.rgb, 0.6 * h.left) : glows.hide(ELECTRONS + i, ELECTRONS + i + 1); } });
      recent = max(0, recent - dt);
      flyName.strength = recent > 0 ? 1 : 0;
      kit.flush(dt);
    },
    dispose() { kit.dispose(); },
  };
}
const PHOTON = { long: 1, high: 0.1, turns: 4, c: LIGHT, alpha: 1, width: 0.04, corkscrew: false }; // reused, so a frame makes no garbage

// ---------- 3. tunnelling ----------
function tunnelling({ root, panel, say, calm }) {
  const kit = new Stage(root), ZOOM = 0.36, VIEW_NM = 9.4, N = 2600, END = 22, WIDTH = 1.25, START = -6.5, ENERGY = 1, SIZE = 1.4; // units per nm, nm, dots, fs, nm, nm, eV
  const wave = new Q.Packet(), first = floor((wave.half - VIEW_NM) / wave.dx), pieces = floor((2 * VIEW_NM) / wave.dx);
  const spiral = kit.ribbons(pieces, 2), cloud = kit.balls(N, true, 1), found = kit.balls(2, true, 4), core = kit.balls(1, false, 4), track = kit.ribbons(1 + 2 * 24, 0);
  track.put(0, -3.4, 0, 0, 3.4, 0, 0, 0.012, QUIET, 0.35);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI; for (const s of [0, 1]) track.put(1 + i + s * 24, (s ? 1 : -1) * 3.4, 0.62 * cos(a), 0.62 * sin(a), (s ? 1 : -1) * 3.4, 0.62 * cos(a + PI / 12), 0.62 * sin(a + PI / 12), 0.02, QUIET, 0.35); }
  const wall = kit.solid([[shape.box(1, 1, 2.3), rgb('#7f93ea'), [0, 0.5, 0]]], { alpha: 0.3, order: 3, see: true }), rimBuffer = kit.ribbons(12, 3);
  const foot = -1.4;
  wall.position.y = foot;
  const wallName = kit.label('Wall', 0, 1.6, 0), here = kit.label('In front', -2.2, -1.25, 0), there = kit.label('Behind', 2.2, -1.25, 0);
  const q = Float64Array.from({ length: N }, (_, i) => (i + 0.5) / N), spots = new Float64Array(N), turnY = new Float32Array(N), turnZ = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = rnd() * 2 * PI, r = sqrt(rnd()); turnY[i] = r * cos(a); turnZ[i] = r * sin(a); }

  let height = 2, thick = 0.3, acc = 0, hold = 0, done = false, asked = true, passed = 0, result = null, runs = 0, tale = 0, sent = 0, behind = 0, flash = 0, spotAt = 0;
  const points = new Map(); // what the solver found: thickness -> chance, for this wall height
  let curve = [];
  const STORIES = [
    ['Part of the wave got through', () => `The electron can now be found behind the wall with a chance of ${percent(passed)}. The wave splits in two, but the electron is always found whole, on one side only.`],
    ['Why the Sun shines', () => 'Nuclei in the Sun push each other away, and most are far too slow to touch. Tunnelling lets a few of them join anyway. Without it the Sun would hardly shine.'],
    ['A microscope that tunnels', () => 'In a scanning tunnelling microscope, electrons cross the gap between a fine tip and a surface. A gap wider by 0.1 nm means about ten times less current. This shows single atoms.'],
    ['Memory that needs no power', () => 'Flash memory in phones and USB sticks keeps electrons behind a very thin wall. A voltage makes them tunnel through to write or erase. Without it they stay for years.'],
  ];

  const rim = (i, x, y, z, x2, y2, z2) => rimBuffer.put(i, x, y, z, x2, y2, z2, 0.022, PALE, 0.75);
  function setWall() {
    wave.setWall(height, thick);
    const w = max(0.035, thick * ZOOM), h = 2.35 + (height - 1.2) * 0.5, x = w / 2, y = foot + h, z = 1.15;
    wall.scale.set(w, h, 1);
    [[-z, -z], [z, z]].forEach(([a], k) => { rim(k * 4, -x, foot, a, -x, y, a); rim(k * 4 + 1, x, foot, a, x, y, a); rim(k * 4 + 2, -x, y, a, x, y, a); rim(k * 4 + 3, -x, foot, a, x, foot, a); });
    rim(8, -x, y, -z, -x, y, z); rim(9, x, y, -z, x, y, z); rim(10, -x, foot, -z, -x, foot, z); rim(11, x, foot, -z, x, foot, z);
    wallName.position.y = y + 0.22;
    curve = Array.from({ length: 41 }, (_, i) => Q.packetChance(ENERGY, WIDTH, height, 0.1 + (0.7 * i) / 40, 160));
    send(false);
  }
  function send(mine) {
    wave.launch(ENERGY, WIDTH, START);
    done = false; result = null; acc = 0; flash = 0; asked = mine;
    found.hide(); core.hide();
    if (calm()) { wave.step(round(END / wave.dt)); finish(); }
    draw(); graph.dirty = true;
  }
  function finish() {
    done = true; hold = 2.6; runs++;
    passed = wave.beyond(thick / 2);
    points.set(thick, passed);
    Q.spread(wave.chance, -wave.half, wave.dx, ONE.fill(rnd()), HIT); // look for the electron: one place, by chance
    result = HIT[0] > 0 ? 'behind' : 'front'; spotAt = max(-3.3, min(3.3, HIT[0] * ZOOM)); flash = 1;
    sent++; if (result === 'behind') behind++;
    if (asked || runs === 1) { const [title, text] = STORIES[tale++ % STORIES.length]; say(title, text()); }
    graph.dirty = true;
  }
  const ONE = new Float64Array(1), HIT = new Float64Array(1);
  function draw() {
    Q.spread(wave.chance, -wave.half, wave.dx, q, spots);
    for (let i = 0; i < N; i++) {
      const j = min(wave.n - 1, max(0, round((spots[i] + wave.half) / wave.dx))), r = min(1.25, sqrt(wave.chance[j]) * SIZE), x = spots[i] * ZOOM, beyond = spots[i] > thick / 2;
      cloud.put(i, x, turnY[i] * r, turnZ[i] * r, abs(x) > 3.45 ? 0 : beyond ? 0.062 : 0.05, beyond ? LIGHT : COOL, beyond ? 0.4 : 0.42);
    }
    for (let i = 0; i < pieces; i++) {
      const j = first + i, x = wave.x(j) * ZOOM, a = min(0.9, 2.4 * sqrt(wave.chance[j])), b = min(0.9, 2.4 * sqrt(wave.chance[j + 1]));
      if (a + b < 0.02) spiral.put(i, 0, 0, 0, 0, 0, 0, 0, PALE, 0);
      else spiral.put(i, x, wave.re[j] * SIZE, wave.im[j] * SIZE, x + wave.dx * ZOOM, wave.re[j + 1] * SIZE, wave.im[j + 1] * SIZE, 0.035, PALE, a, b);
    }
  }
  const graph = kit.chart(144, (pen, w, h) => {
    const x0 = 46, floorY = h - 19, top = 42, x = (t) => x0 + 6 + ((t - 0.1) / 0.7) * (w - x0 - 12), y = (p) => floorY - ((Math.log10(max(1e-5, p)) + 5) / 5) * (floorY - top), exact = Q.packetChance(ENERGY, WIDTH, height, thick);
    write(pen, done ? `Behind the wall: ${percent(passed)}` : 'The wave is on its way', 0, 13, { color: TEXT, size: 15, weight: 500 });
    write(pen, `Exact formula: ${percent(exact)}`, w, 13, { align: 'right', color: TEXT });
    write(pen, result ? `Last electron: found ${result === 'behind' ? 'behind' : 'in front of'} the wall${sent > 1 ? `. So far ${count(behind)} of ${count(sent)} behind.` : '.'}` : 'Line: exact formula. Dots: what your waves did.', 0, 32);
    for (const [p, t] of [[1, '100%'], [0.1, '10%'], [0.01, '1%'], [0.001, '0.1%'], [1e-4, '0.01%']]) { if (p !== 0.1 && p !== 0.001) write(pen, t, x0 - 6, y(p) + 4, { align: 'right', size: 12 }); stroke(pen, LINE, 1, () => { pen.moveTo(x0, y(p)); pen.lineTo(w, y(p)); }); }
    stroke(pen, TEXT, 1.75, () => curve.forEach((p, i) => pen[i ? 'lineTo' : 'moveTo'](x(0.1 + (0.7 * i) / 40), y(p))));
    for (const [t, p] of points) { pen.fillStyle = css(COOL); pen.beginPath(); pen.arc(x(t), y(p), t === thick ? 5.5 : 4, 0, 7); pen.fill(); }
    if (!points.has(thick)) stroke(pen, css(COOL), 1.5, () => pen.arc(x(thick), y(exact), 5.5, 0, 7));
    write(pen, '0.1', x(0.1), h - 4, { align: 'center', size: 12 }); write(pen, 'Thickness of the wall', (x0 + w) / 2, h - 4, { align: 'center', size: 12 }); write(pen, '0.8 nm', w, h - 4, { align: 'right', size: 12 });
  }, 'Chance to pass the wall against its thickness');
  const reset = () => { sent = behind = 0; };
  panel.append(
    pair(
      slider({ label: 'Wall height', min: 1.2, max: 3, step: 0.1, value: height, format: (v) => `${v.toFixed(1)} eV`, onInput: (v) => { height = v; points.clear(); reset(); setWall(); } }),
      slider({ label: 'Thickness', min: 0.1, max: 0.8, step: 0.05, value: thick, format: (v) => `${v.toFixed(2)} nm`, onInput: (v) => { thick = +v.toFixed(2); reset(); setWall(); } }),
    ),
    row(button('Send the electron', () => send(true), { primary: true }), button('Repeat 1,000', () => {
      const p = Q.packetChance(ENERGY, WIDTH, height, thick);
      let n = 0; for (let i = 0; i < 1000; i++) n += rnd() < p;
      sent += 1000; behind += n; result ??= 'front'; graph.dirty = true;
      say(n ? `${count(n)} of 1,000 came through` : 'None of 1,000 came through', 'Each electron is found in front of the wall or behind it, never half and half. Make the wall a little thicker and the number drops very fast.');
    })),
    graph.canvas,
  );
  setWall();

  return {
    radius: 3.15, tilt: [0.2, -0.5],
    frame(dt) {
      if (!done) {
        acc += dt * 190;
        const n = min(20, floor(acc));
        if (n) { acc -= n; wave.step(n); if (wave.time >= END) finish(); draw(); }
      } else if (!calm() && (hold -= dt) < 0) send(false);
      if (flash > 0) {
        flash = max(0, flash - dt * 0.42);
        const c = result === 'behind' ? LIGHT : COOL;
        core.put(0, spotAt, 0, 0, 0.09, c); found.put(0, spotAt, 0, 0, 0.3 + 0.9 * (1 - flash), c, flash * flash); found.put(1, spotAt, 0, 0, 0.36, c, 0.9);
      }
      const p = done ? passed : wave.beyond(thick / 2);
      here.strength = 1; there.strength = 1;
      kit.flush(dt);
    },
    dispose() { kit.dispose(); },
  };
}

// ---------- 4. Stern and Gerlach ----------
function sternGerlach({ root, panel, say, calm }) {
  const kit = new Stage(root), OVEN = -3.05, M1 = -1.0, STOP = 0.22, M2 = 1.05, SCREEN = 3.0, SLOPE = 0.27, FLYING = 40, DOTS = 4000, SPEED = 2.5;
  const magnet = () => { // a sharp pole above a grooved one: the field is stronger near the edge
    const long = 1.15;
    return [
      [shape.bar([[-0.42, 0.98], [0.42, 0.98], [0.42, 0.66], [0, 0.32], [-0.42, 0.66]], long), STEEL],
      [shape.bar([[-0.46, -0.98], [0.46, -0.98], [0.46, -0.3], [0.2, -0.3], [0.14, -0.46], [-0.14, -0.46], [-0.2, -0.3], [-0.46, -0.3]], long), PALE],
      [shape.box(long * 0.8, 2.2, 0.1), DARK, [0, 0, -0.62]], [shape.box(long * 0.8, 0.12, 0.62), DARK, [0, 1.04, -0.32]], [shape.box(long * 0.8, 0.12, 0.62), DARK, [0, -1.04, -0.32]],
    ];
  };
  kit.solid([
    [shape.can(0.32, 0.32, 0.5), DARK, [OVEN, 0, 0], { turn: [0, 0, PI / 2] }], [shape.ring(0.32, 0.035), AMBER, [OVEN + 0.25, 0, 0], { turn: [0, PI / 2, 0] }], [shape.ball(0.1), LIGHT, [OVEN + 0.24, 0, 0]],
    [shape.box(0.05, 0.62, 0.9), STEEL, [-2.15, 0.37, 0]], [shape.box(0.05, 0.62, 0.9), STEEL, [-2.15, -0.37, 0]],
  ]);
  const first = kit.solid(magnet(), { alpha: 0.9 }), second = kit.solid(magnet(), { alpha: 0.9 }), stop = kit.solid([[shape.box(0.07, 0.62, 0.7), DARK, [STOP, -0.46, 0]], [shape.box(0.075, 0.04, 0.72), PALE, [STOP, -0.14, 0]]]);
  first.position.x = M1; second.position.set(M2, SLOPE * (M2 - M1), 0);
  second.scale.set(0.85, 0.72, 0.72);
  const plate = kit.solid([[shape.box(0.05, 3.3, 2.3), NIGHT, [SCREEN + 0.05, 0.1, 0]]], { alpha: 0.9 }), rim = kit.ribbons(4, 2);
  kit.outline(rim, 0, [[SCREEN, -1.55, -1.15], [SCREEN, -1.55, 1.15], [SCREEN, 1.75, 1.15], [SCREEN, 1.75, -1.15], [SCREEN, -1.55, -1.15]], QUIET, 0.7, 0.025);
  const atoms = kit.balls(FLYING, false, 1), glow = kit.balls(FLYING + 1, true, 2), arrows = kit.ribbons(FLYING * 3, 3), dots = kit.balls(DOTS, true, 2), paths = kit.ribbons(8, 1);
  kit.label('Screen', SCREEN, 2.0, 0); kit.label('Magnet', M1, 1.4, 0); const secondName = kit.label('Turned magnet', M2, 2.05, 0); kit.label('Silver oven', OVEN + 0.1, -0.62, 0); const stopName = kit.label('Stop', STOP, -1.0, 0);

  let two = false, classical = false, angle = 90, acc = 0, landed = 0, turnNow = angle * RAD;
  const fly = Array.from({ length: FLYING }, () => ({ on: false, x: 0, first: 0, second: null, y: 0, z: 0, lean: 0, spinY: 0, spinZ: 0 }));
  const hist = new Q.Histogram(-1.5, 1.5, 60), tested = new Map();
  const place = (a) => { // where this atom hits the screen; hot atoms have different speeds, so the spots are a little soft
    const soft = 1 + 0.09 * gauss(), y1 = SLOPE * (SCREEN - M1) * a.first * soft, side = two && a.second !== null ? SLOPE * 1.05 * (SCREEN - M2) * a.second * soft : 0;
    a.hitY = y1 + side * cos(angle * RAD) + 0.02 * gauss(); a.hitZ = side * sin(angle * RAD) + (0.3 - 0.1 * two) * (rnd() + rnd() - 1);
  };
  const tests = () => { if (!tested.has(angle)) tested.set(angle, [0, 0]); return tested.get(angle); };
  function land(a) {
    if (two && a.second === null) return;
    dots.put(landed++ % DOTS, SCREEN, a.hitY, a.hitZ, 0.045, SILVER, 0.32);
    if (two) { const t = tests(); t[0] += a.second > 0; t[1]++; } else hist.add(a.first);
    graph.dirty = true;
  }
  const make = () => { const a = Q.sternAtom({ classical, second: two, angle }, rnd); place(a); return a; };
  function clear() {
    landed = 0; hist.clear(); dots.hide(); fly.forEach((f) => { f.on = false; }); atoms.hide(); glow.hide(0, FLYING); arrows.hide();
    second.visible = secondName.visible = stop.visible = stopName.visible = two;
    graph.dirty = true;
  }
  const graph = kit.chart(136, (pen, w, h) => {
    const floorY = h - 19, top = 40;
    if (!two) {
      write(pen, `${count(hist.total)} silver atoms`, 0, 13, { color: TEXT, size: 15, weight: 500 });
      write(pen, classical ? 'Classical magnets: a smear' : 'Quantum theory: two spots', w, 13, { align: 'right' });
      const all = max(hist.total, 60), high = classical ? 0.08 : 0.56, sumBars = new Float64Array(30), step = w / 30;
      for (let i = 0; i < 60; i++) sumBars[i >> 1] += hist.bins[i];
      const y = (v) => floorY - min(1, v / high) * (floorY - top);
      pen.fillStyle = css(SILVER, 0.75);
      sumBars.forEach((n, i) => { if (n) pen.fillRect(i * step + 1, y(n / all), step - 2, floorY - y(n / all)); });
      stroke(pen, SOFT, 1.5, () => { pen.setLineDash([4, 4]); const l = (w * 0.5) / 3, r = (w * 2.5) / 3, t = y(1 / 20); pen.moveTo(l, floorY); pen.lineTo(l, t); pen.lineTo(r, t); pen.lineTo(r, floorY); });
      pen.setLineDash([]);
      base(pen, w, floorY);
      const small = w < 400;
      write(pen, small ? 'down' : 'pushed down', 0, h - 4, { size: 12 }); write(pen, classical ? 'dashes: every push equally likely' : 'dashes: the smear of ordinary magnets', w / 2, h - 4, { align: 'center', size: 12 }); write(pen, small ? 'up' : 'pushed up', w, h - 4, { align: 'right', size: 12 });
      return;
    }
    const x0 = 40, x = (d) => x0 + (d / 180) * (w - x0 - 4), y = (p) => floorY - p * (floorY - top), t = tested.get(angle);
    write(pen, t?.[1] ? `${percent(t[0] / t[1])} go up again at ${angle}°` : `Turned by ${angle}°`, 0, 13, { color: TEXT, size: 15, weight: 500 });
    write(pen, `Quantum theory: ${percent(Q.upAgain(angle))}`, w, 13, { align: 'right', color: TEXT });
    for (const p of [0, 0.5, 1]) { write(pen, `${p * 100}%`, x0 - 6, y(p) + 4, { align: 'right', size: 12 }); stroke(pen, LINE, 1, () => { pen.moveTo(x0, y(p)); pen.lineTo(w, y(p)); }); }
    stroke(pen, SOFT, 1.5, () => { pen.setLineDash([4, 4]); pen.moveTo(x(0), y(1)); pen.lineTo(x(180), y(0)); }); pen.setLineDash([]);
    stroke(pen, TEXT, 2, () => { for (let d = 0; d <= 180; d += 4) pen[d ? 'lineTo' : 'moveTo'](x(d), y(Q.upAgain(d))); });
    for (const [d, [up, n]] of tested) if (n > 20) { pen.fillStyle = css(d === angle ? AMBER : SILVER); pen.beginPath(); pen.arc(x(d), y(up / n), d === angle ? 5.5 : 4, 0, 7); pen.fill(); }
    write(pen, '0°', x0, h - 4, { size: 12 }); write(pen, w < 400 ? 'Angle. Dashes: classical.' : 'Angle of the second magnet. Dashes: classical.', (x0 + w) / 2, h - 4, { align: 'center', size: 12 }); write(pen, '180°', w, h - 4, { align: 'right', size: 12 });
  }, 'Where the silver atoms land');
  const setTwo = (on, quiet) => {
    if (two === on) return;
    two = on; pick.set(on ? 2 : 1); clear();
    if (quiet) return;
    if (on) say('Ask a second time', 'Only atoms that went up fly on. Now turn the second magnet. At 0° all go up again. At 90° it is half and half. The new answer is not fixed by the old one.');
    else say('Two spots', 'Every atom goes up or down, and never in between. The cause is spin, a property of the electron. Spin was only understood in 1925.');
  };
  const pick = choice({ label: 'Number of magnets', options: [[1, 'One magnet'], [2, 'Two magnets']], value: 1, onChange: (v) => setTwo(v === 2) });
  panel.append(
    choices(pick, button('Classical', (on) => {
      classical = on; tested.clear(); clear();
      if (on) say('What ordinary magnets would do', 'An ordinary magnet can point anywhere, so it would be pushed a lot, a little or not at all. The screen would show one long smear. Real silver atoms never do this.');
      else say('What nature does', 'Only two answers, up or down. Otto Stern and Walther Gerlach saw this in Frankfurt in 1922. It was one of the first direct looks at the quantum world.');
    }, { pressed: false }), button('Fire 1,000', () => { for (let i = 0; i < 1000; i++) land(make()); }, { primary: true })),
    slider({ label: 'Turn the second magnet', min: 0, max: 180, step: 15, value: angle, format: (v) => `${v}°`, onInput: (v) => { angle = v; if (!two) setTwo(true); else clear(); } }).row,
    graph.canvas,
  );
  clear();
  const path = (i, x0, y0, z0, x1, y1, z1, a) => paths.put(i, x0, y0, z0, x1, y1, z1, 0.02, SILVER, a);

  return {
    radius: 3.3, tilt: [0.2, 0.55],
    frame(dt) {
      const still = calm();
      turnNow += (angle * RAD - turnNow) * (still ? 1 : follow(9, dt));
      second.rotation.x = turnNow;
      acc += dt * 9;
      while (acc > 1) { acc--; const a = make(); if (still) land(a); else { const f = fly.find((g) => !g.on); if (f) Object.assign(f, a, { on: true, x: OVEN + 0.25, lean: 2 * PI * rnd(), spinY: 0, spinZ: 0 }); } }
      for (let i = 0; i < FLYING; i++) {
        const f = fly[i];
        if (!f.on) continue;
        f.x += dt * SPEED;
        const blocked = two && f.first < 0 && f.x > STOP - 0.03;
        if (f.x > SCREEN || blocked) { f.on = false; atoms.hide(i, i + 1); glow.hide(i, i + 1); arrows.hide(i * 3, i * 3 + 3); if (!blocked) land(f); continue; }
        // Both magnets bend the path softly over their length.
        const bend = (m) => { const u = f.x - m + 0.5; return u <= 0 ? 0 : u < 1 ? (u * u) / 2 : u - 0.5; }, y1 = SLOPE * f.first * bend(M1), b2 = two && f.second !== null ? SLOPE * 1.05 * f.second * bend(M2) : 0;
        const y = y1 + b2 * cos(angle * RAD), z = b2 * sin(angle * RAD) + (f.x + 3) * 0.01 * sin(f.lean);
        // The arrow shows which way the little magnet points, once a magnet has asked.
        const after = two && f.x > M2, asked = f.x > M1, k = follow(12, dt);
        const wantY = classical ? cos(f.lean + f.x * 1.2 * !asked) : after ? f.second * cos(angle * RAD) : asked ? f.first : 0, wantZ = classical ? sin(f.lean) : after ? f.second * sin(angle * RAD) : 0;
        f.spinY += ((classical && asked ? f.first : wantY) - f.spinY) * k; f.spinZ += (wantZ - f.spinZ) * k;
        atoms.put(i, f.x, y, z, 0.075, SILVER); glow.put(i, f.x, y, z, 0.24, PALE, 0.4);
        const L = 0.27, ay = f.spinY * L, az = f.spinZ * L, on = min(1, hypot(f.spinY, f.spinZ));
        arrows.put(i * 3, f.x, y - ay, z - az, f.x, y + ay, z + az, 0.05, LIGHT, 0.25 * on, on);
        arrows.put(i * 3 + 1, f.x - 0.07, y + ay * 0.62, z + az * 0.62, f.x, y + ay, z + az, 0.045, LIGHT, on); arrows.put(i * 3 + 2, f.x + 0.07, y + ay * 0.62, z + az * 0.62, f.x, y + ay, z + az, 0.045, LIGHT, on);
      }
      glow.put(FLYING, OVEN + 0.27, 0, 0, 0.5, AMBER, 0.5);
      const reach = (x) => SLOPE * (x - M1);
      path(0, OVEN + 0.25, 0, 0, M1, 0, 0, 0.35);
      if (classical) for (let i = 1; i < 6; i++) { const s = (i - 3) / 2, stopHere = two && s < 0; path(i, M1, 0, 0, stopHere ? STOP : two ? M2 : SCREEN, s * reach(stopHere ? STOP : two ? M2 : SCREEN), 0, 0.16); }
      else { path(1, M1, 0, 0, two ? M2 : SCREEN, reach(two ? M2 : SCREEN), 0, 0.3); path(2, M1, 0, 0, two ? STOP : SCREEN, -reach(two ? STOP : SCREEN), 0, 0.3); paths.hide(3, 6); }
      if (two) for (const s of [-1, 1]) { const d = s * SLOPE * 1.05 * (SCREEN - M2); path(s > 0 ? 6 : 7, M2, reach(M2), 0, SCREEN, reach(SCREEN) + d * cos(turnNow), d * sin(turnNow), 0.3); } else paths.hide(6, 8);
      kit.flush(dt);
    },
    dispose() { kit.dispose(); },
  };
}

// ---------- 5. uncertainty ----------
const FAN = {
  vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
  // Before the slit straight waves. Behind it a fan: narrow at the slit, and far away exactly the pattern on the screen.
  fragmentShader: `uniform float uGap, uOpen, uWall, uPhase, uSoft; uniform vec3 uTint; varying vec2 vAt;
void main(){
  float z = uWall - vAt.y, x = vAt.x, v, k = 26.;
  if (z > 0.) {
    float wide = sqrt(uGap*uGap + uOpen*uOpen*z*z), u = x/wide, s = 3.14159265*u;
    float bright = uSoft > 0. ? exp(-pow(u/uSoft, 2.)*.5) : abs(s) < 1e-3 ? 1. : pow(sin(s)/s, 2.);
    float round = uOpen*uOpen*z/(uGap*uGap + uOpen*uOpen*z*z);
    float f = k*(z + .5*x*x*round) - uPhase;
    v = pow(bright, .55)*(.32 + .68*pow(.5 + .5*cos(f), 2.))*mix(1., .55, clamp(z/3.6, 0., 1.))*min(1., sqrt(uGap/wide)*1.5 + .2);
  } else {
    v = pow(.5 + .5*cos(k*z - uPhase), 2.)*.5*smoothstep(1.25, .55, abs(x))*smoothstep(-1.75, -1.1, z);
  }
  gl_FragColor = vec4(uTint, clamp(v, 0., 1.)*.95);
}`,
};
function uncertainty({ root, panel, say, calm }) {
  const kit = new Stage(root), WALL = 1.25, FAR = -2.45, HALF = 2.5, HIGH = 1.2, DOTS = 6000, BINS = 78, WAVE = 0.532, SCREEN_MM = 60; // green light, wavelength in thousandths of a millimetre; the screen is 1 m away and 120 mm wide
  const TINT = Q.lightColor(532).rgb.map((v) => 0.12 + 0.88 * v), PATTERN = rgb('#c9ffd9'), LOW = Q.lowestProduct();
  let gap = 60, soft = false, sent = 0, acc = 0, age = 0, phase = 0, told = {}, shown = gap;
  const hits = new Q.Histogram(-1, 1, BINS), sizes = new Uint32Array(4001); // how far from the middle, in steps of 0.005 h per slit width
  let curve = [];
  const uniforms = { uGap: { value: 0.3 }, uOpen: { value: 0.2 }, uWall: { value: WALL }, uPhase: { value: 0 }, uSoft: { value: 0 }, uTint: { value: new THREE.Vector3(...TINT) } };
  const sheet = kit.add(new THREE.Mesh(kit.own(new THREE.PlaneGeometry(HALF * 2, 3 - FAR).translate(0, (3 + FAR) / 2, 0)), kit.own(new THREE.ShaderMaterial({ ...FAN, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }))), 1);
  sheet.rotation.x = PI / 2;
  const jaw = () => kit.solid([[shape.box(1.4, 1.25, 0.09), STEEL, [0.7, 0, 0]], [shape.box(0.05, 1.25, 0.13), PALE, [0.025, 0, 0]]], { order: 0 });
  const jaws = [jaw(), jaw()];
  jaws.forEach((j, i) => { j.position.z = WALL; if (i) j.rotation.y = PI; });
  const veil = kit.balls(28, true, 2); // the soft slit fades out instead of having an edge
  const screen = kit.solid([[shape.box(HALF * 2, HIGH * 2, 0.04), NIGHT, [0, 0, FAR - 0.04]]]), rim = kit.ribbons(4, 1), dots = kit.balls(DOTS, true, 2), flash = kit.balls(3, true, 3), marks = kit.ribbons(9, 3);
  kit.outline(rim, 0, [[-HALF, -HIGH, FAR], [HALF, -HIGH, FAR], [HALF, HIGH, FAR], [-HALF, HIGH, FAR], [-HALF, -HIGH, FAR]], QUIET, 0.6, 0.02);
  screen.renderOrder = -1;
  kit.label('80% land here', 0, HIGH + 0.44, FAR, { color: rgb('#d9ffe6') }); kit.label('Slit', 0, 0.86, WALL); kit.label('Screen', HALF - 0.4, HIGH + 0.24, FAR); kit.label('Green light', 0, -0.4, 2.8);
  const flashes = Array.from({ length: 3 }, () => ({ x: 0, y: 0, left: 0 }));
  let nextFlash = 0;
  const mm = (u) => (u * WAVE * 1000) / gap; // momentum kick to a place on the screen, in mm
  const half80 = () => { let n = 0; for (let i = 0; i < sizes.length; i++) if ((n += sizes[i]) >= sent * Q.HOLD) return (i + 0.5) * 0.005; return 20; };
  const kick = () => (sent > 200 ? 2 * half80() : Q.kickWidth(soft));
  function reset() {
    hits.clear(); sizes.fill(0); sent = 0; acc = 0.5; age = 0;
    dots.hide(); flash.hide(); flashes.forEach((f) => { f.left = 0; });
    uniforms.uSoft.value = soft ? Q.SOFT_U : 0;
    curve = Array.from({ length: 157 }, (_, i) => Q.slitDensity((((i / 78 - 1) * SCREEN_MM) * gap) / (WAVE * 1000), soft) * ((SCREEN_MM * 2) / BINS) * (gap / (WAVE * 1000)));
    graph.dirty = true;
  }
  function land(show) {
    const u = Q.slitKick(soft, rnd), x = mm(u) / SCREEN_MM, y = (rnd() * 2 - 1) * HIGH * 0.92;
    sent++; hits.add(x); sizes[min(sizes.length - 1, floor(abs(u) / 0.005))]++;
    if (abs(x) < 1) { dots.put(sent % DOTS, x * HALF, y, FAR, 0.04, PATTERN, 0.6); if (show) { Object.assign(flashes[nextFlash], { x: x * HALF, y, left: 1 }); nextFlash = (nextFlash + 1) % 3; } }
    graph.dirty = true;
  }
  const graph = kit.chart(150, (pen, w, h) => {
    const floorY = 84, top = 22, step = w / BINS, all = max(sent, 200), high = max(max(...curve) * 1.12, max(...hits.bins) / all), mid = w / 2, reach = (mm(kick() / 2) / SCREEN_MM) * mid;
    write(pen, `${count(sent)} photons`, 0, 13, { color: TEXT, size: 15, weight: 500 });
    write(pen, `80% within ${mm(kick()).toFixed(0)} mm`, w, 13, { align: 'right', color: css(PATTERN) });
    pen.fillStyle = css(TINT, 0.12); pen.fillRect(mid - reach, top, reach * 2, floorY - top);
    pen.fillStyle = css(TINT, 0.75);
    for (let i = 0; i < BINS; i++) if (hits.bins[i]) { const y = floorY - (hits.bins[i] / all / high) * (floorY - top); pen.fillRect(i * step + 0.5, y, step - 1, floorY - y); }
    stroke(pen, TEXT, 1.5, () => curve.forEach((c, i) => pen[i ? 'lineTo' : 'moveTo']((i / 156) * w, floorY - (c / high) * (floorY - top))));
    base(pen, w, floorY);
    // Width in position times width in momentum, on a scale from 0 to 1.5 h.
    const now = Q.HOLD * kick(), y = h - 24, x = (v) => (min(v, 1.5) / 1.5) * w;
    write(pen, `Position width × momentum width = ${now.toFixed(2)} h`, 0, h - 40, { color: TEXT, size: w < 400 ? 13 : 14, weight: 500 });
    pen.fillStyle = 'rgb(163 177 221 / .16)'; pen.fillRect(0, y - 7, w, 12);
    pen.fillStyle = 'rgb(163 177 221 / .22)'; pen.fillRect(0, y - 7, x(LOW), 12);
    pen.fillStyle = css(soft ? GREEN : AMBER, 0.95); pen.fillRect(x(now) - 2.5, y - 11, 5, 20);
    stroke(pen, TEXT, 2, () => { pen.moveTo(x(LOW), y - 11); pen.lineTo(x(LOW), y + 9); });
    write(pen, `lowest possible: ${LOW.toFixed(2)} h`, x(LOW), h - 2, { align: 'center', size: 12 }); write(pen, '1.5 h', w, h - 2, { align: 'right', size: 12 });
  }, 'Where the photons land, and the product of the two widths');
  panel.append(
    slider({ label: 'Width of the slit', min: 10, max: 100, step: 5, value: gap, format: (v) => `${(v / 1000).toFixed(3)} mm`, onInput: (v) => {
      const less = v < gap; gap = v; reset();
      if (less && v <= 40 && !told.narrow) { told.narrow = true; say('Narrow slit, wide pattern', 'A narrow slit tells you better where each photon was. Its sideways momentum, the push to the side, then becomes less certain. The two widths multiplied never go below a limit.'); }
      if (!less && v >= 80 && told.narrow && !told.wide) { told.wide = true; say('Wide slit, narrow pattern', 'Now the place is less certain, and the photons fly almost straight on. The product of the two widths stays the same.'); }
    } }).row,
    choices(choice({ label: 'Kind of slit', options: [['sharp', 'Sharp edges'], ['soft', 'Soft edges']], value: 'sharp', onChange: (v) => {
      soft = v === 'soft'; reset();
      if (soft) say('Close to the limit', `A slit that fades out at its edges does better: ${Q.slitProduct(true).toFixed(2)} h, and no wave can get below ${LOW.toFixed(2)} h. With standard deviations, the measure in most books, it reaches the limit ħ/2 exactly.`);
      else say('Why we count 80%', 'Sharp edges throw a few photons very far out. The usual measure, the standard deviation, then becomes infinite. So here a width is the range that holds 80% of the photons.');
    } }), button('Send 1,000', () => { for (let i = 0; i < 1000; i++) land(false); if (!told.h) { told.h = true; say('A rule without exceptions', 'h is Planck’s constant, a tiny number that sets the scale of quantum physics. Change the slit as you like: the product never drops below the white mark.'); } }, { primary: true })),
    graph.canvas,
  );
  reset();

  return {
    radius: 3.3, tilt: [0.6, -0.48],
    frame(dt) {
      age += dt;
      const still = calm(), rate = min(90, 3 + 0.5 * age * age);
      acc += dt * rate;
      while (acc > 1) { acc--; land(rate < 40); }
      shown += (gap - shown) * (still ? 1 : follow(12, dt));
      const open = 0.09 + (shown / 100) * 0.85; // drawn much wider than it is, or nobody would see it
      uniforms.uGap.value = open; uniforms.uOpen.value = ((WAVE * 1000) / shown / SCREEN_MM) * HALF / (WALL - FAR);
      jaws[0].position.x = open / 2 + (soft ? 0.16 : 0); jaws[1].position.x = -open / 2 - (soft ? 0.16 : 0);
      if (soft) for (let i = 0; i < 28; i++) veil.put(i, (i % 2 ? 1 : -1) * (open / 2 + 0.08), -0.58 + ((i >> 1) / 13) * 1.16, WALL, 0.24, STEEL, 0.5); else veil.hide();
      if (!still) uniforms.uPhase.value = phase = (phase + dt * 7) % (2 * PI);
      flashes.forEach((f, i) => { if (f.left > 0) { f.left = max(0, f.left - dt * 2.4); f.left ? flash.put(i, f.x, f.y, FAR, 0.1 + 0.3 * f.left, PATTERN, f.left) : flash.hide(i, i + 1); } });
      const r = min(HALF, (mm(kick() / 2) / SCREEN_MM) * HALF), y = HIGH + 0.14;
      marks.put(0, -r, y, FAR, r, y, FAR, 0.03, PATTERN, 0.95);
      for (const s of [-1, 1]) { marks.put(s > 0 ? 1 : 2, s * r, y - 0.09, FAR, s * r, y + 0.09, FAR, 0.03, PATTERN, 0.95); marks.put(s > 0 ? 3 : 4, s * r, -HIGH, FAR, s * r, HIGH, FAR, 0.014, PATTERN, 0.5); }
      kit.flush(dt);
    },
    dispose() { kit.dispose(); },
  };
}

// ---------- 6. entanglement ----------
function entanglement({ root, panel, say, calm }) {
  const kit = new Stage(root), GATE = 1.75, END = 3.0, SLOTS = 3, PIECES = 56, NO = rgb('#6d7fc4');
  const lines = kit.ribbons(SLOTS * 2 * PIECES, 3), threads = kit.ribbons(SLOTS * 12, 1), glows = kit.balls(6, true, 3), rail = kit.ribbons(3, 0);
  rail.put(0, -END, 0, 0, END, 0, 0, 0.014, QUIET, 0.4);
  kit.solid([
    [shape.box(0.42, 0.42, 0.42), rgb('#7f8ff0'), [0, 0, 0], { turn: [0.6, 0.78, 0] }], [shape.can(0.3, 0.38, 0.1), DARK, [0, -0.62, 0]], [shape.can(0.06, 0.06, 0.5), DARK, [0, -0.42, 0]],
    ...[-1, 1].flatMap((s) => [[shape.can(0.3, 0.3, 0.42), DARK, [s * (END + 0.22), 0, 0], { turn: [0, 0, PI / 2] }], [shape.ring(0.3, 0.035), PALE, [s * END, 0, 0], { turn: [0, PI / 2, 0] }], [shape.can(0.25, 0.25, 0.02), rgb('#4c63c9'), [s * (END + 0.005), 0, 0], { turn: [0, 0, PI / 2] }], [shape.can(0.05, 0.05, 0.9), DARK, [s * (END + 0.22), -0.7, 0]]]),
  ]);
  // A filter: a turning disc with lines along the direction that it lets through, and a pointer.
  const disc = () => {
    const parts = [[shape.ring(0.82, 0.05), STEEL, [0, 0, 0], { turn: [0, PI / 2, 0] }], [shape.can(0.07, 0.07, 0.1), LIGHT, [0, 0.98, 0]], [shape.can(0.01, 0.1, 0.16), LIGHT, [0, 1.08, 0]]];
    for (let k = -4; k <= 4; k++) { const z = k * 0.165, long = 2 * sqrt(0.8 ** 2 - z * z); parts.push([shape.can(0.012, 0.012, long), PALE, [0, 0, z]]); }
    return parts;
  };
  const filters = [-1, 1].map((s) => { const m = kit.solid(disc()); m.position.x = s * GATE; return m; });
  const panes = [-1, 1].map((s) => { const m = kit.solid([[shape.can(0.8, 0.8, 0.015), BLUE, [0, 0, 0], { turn: [0, 0, PI / 2] }]], { alpha: 0.13, see: true, order: 2 }); m.position.x = s * GATE; return m; });
  kit.label('Source', 0, 0.58, 0); kit.label('Left filter', -GATE, -1.12, 0); kit.label('Right filter', GATE, -1.12, 0);
  const lights = [-1, 1].flatMap((s) => [kit.label('Through', s * (END + 0.1), 0.72, 0, { color: GREEN }), kit.label('Stopped', s * GATE, 1.42, 0, { color: PALE })]);
  lights.forEach((l) => { l.strength = 0; });

  let agreed = false, wait = 0.4, swing = 0;
  const turn = [0, 30], shown = [0, 30 * RAD], off = [0, 0, 0, 0];
  const pairs = Array.from({ length: SLOTS }, () => ({ on: false, t: 0, answers: [1, 1], counted: false }));
  const seen = new Map(), bell = new Q.BellTest();
  const gapOf = () => { const d = abs(turn[0] - turn[1]) % 180; return min(d, 180 - d); };
  const shoot = () => (agreed ? Q.agreedPair : Q.quantumPair)(turn[0], turn[1], rnd);
  function record([l, r]) { const d = gapOf(); if (!seen.has(d)) seen.set(d, [0, 0]); const s = seen.get(d); s[0] += l === r; s[1]++; graph.dirty = true; }
  const graph = kit.chart(136, (pen, w, h) => {
    const x0 = 38, split = round(w * 0.62), x1 = split - 20, floorY = h - 19, top = 40, x = (d) => x0 + (d / 90) * (x1 - x0), y = (p) => floorY - p * (floorY - top), d = gapOf(), now = seen.get(d);
    write(pen, now ? `Same answer: ${percent(now[0] / now[1])}` : 'Same answer: not counted yet', 0, 13, { color: TEXT, size: 15, weight: 500 });
    write(pen, now ? `of ${count(now[1])} pairs at ${d}°` : `Filters ${d}° apart`, 0, 31);
    for (const p of [0, 0.5, 1]) { write(pen, `${p * 100}%`, x0 - 5, y(p) + 4, { align: 'right', size: 12 }); stroke(pen, LINE, 1, () => { pen.moveTo(x0, y(p)); pen.lineTo(x1, y(p)); }); }
    stroke(pen, SOFT, 1.5, () => { pen.setLineDash([4, 4]); pen.moveTo(x(0), y(1)); pen.lineTo(x(90), y(0)); }); pen.setLineDash([]);
    stroke(pen, TEXT, 2, () => { for (let a = 0; a <= 90; a += 3) pen[a ? 'lineTo' : 'moveTo'](x(a), y(Q.matchQuantum(a, 0))); });
    for (const [a, [n, all]] of seen) if (all > 9) { pen.fillStyle = css(a === d ? GREEN : PALE); pen.beginPath(); pen.arc(x(a), y(n / all), a === d ? 5.5 : 4, 0, 7); pen.fill(); }
    write(pen, '0°', x0, h - 4, { size: 12 }); write(pen, 'between filters', (x0 + x1) / 2, h - 4, { align: 'center', size: 12 }); write(pen, '90°', x1, h - 4, { align: 'right', size: 12 });
    // The Bell score, from 0 to 3.
    const wide = w - split, up = (s) => floorY - (max(0, s) / 3) * (floorY - top), barX = split + 4, S = bell.score;
    write(pen, bell.pairs ? `Bell score: ${S.toFixed(2)}` : 'Bell score', split, 13, { color: TEXT, size: 15, weight: 500 });
    write(pen, bell.pairs ? `± ${bell.error.toFixed(2)}, ${count(bell.pairs)} pairs` : 'Run the test', split, 31, { size: wide < 150 ? 11.5 : 13 });
    pen.fillStyle = 'rgb(163 177 221 / .13)'; pen.fillRect(barX, top, 34, floorY - top);
    if (bell.pairs) { pen.fillStyle = css(S > 2 + 3 * bell.error ? GREEN : AMBER, 0.9); pen.fillRect(barX, up(S), 34, floorY - up(S)); }
    for (const [v, t, c] of [[Q.QUANTUM_LIMIT, wide < 150 ? 'quantum 2.83' : 'quantum theory 2.83', TEXT], [Q.AGREED_LIMIT, wide < 150 ? 'agreed 2' : 'agreed answers 2', SOFT]]) { stroke(pen, c, 1.5, () => { pen.moveTo(barX - 4, up(v)); pen.lineTo(barX + 40, up(v)); }); write(pen, t, barX + 44, up(v) + 4, { size: 12, color: c }); }
    base(pen, w, floorY);
  }, 'How often both photons give the same answer, and the Bell score');
  const setTurn = (i) => (v) => { turn[i] = v; graph.dirty = true; };
  const kind = choice({ label: 'Kind of pairs', options: [['quantum', 'Entangled'], ['agreed', 'Agreed before']], value: 'quantum', onChange: (v) => {
    agreed = v === 'agreed'; seen.clear(); bell.clear(); pairs.forEach((p) => { p.on = false; }); lines.hide(); threads.hide(); graph.dirty = true;
    if (agreed) say('Answers agreed in advance', 'Here each pair leaves with a secret plan, and no photon knows how the other filter is turned. You may choose any plan you like. In the Bell test none can do better than 2.');
    else say('Linked, but no message', 'Each side alone sees pure chance, half and half. The link only shows when both lists are compared later. So no signal travels faster than light.');
  } });
  panel.append(
    pair(slider({ label: 'Left filter', min: 0, max: 90, step: 7.5, value: turn[0], format: (v) => `${v}°`, onInput: setTurn(0) }), slider({ label: 'Right filter', min: 0, max: 90, step: 7.5, value: turn[1], format: (v) => `${v}°`, onInput: setTurn(1) })),
    choices(kind, button('Run the Bell test', () => {
      bell.run(4000, agreed, rnd); swing = calm() ? 0 : 1.6; graph.dirty = true;
      pairs.forEach((p) => { p.on = false; }); lines.hide(); threads.hide(); // the filters now turn for the test
      for (let i = 0; i < 400; i++) record(shoot());
      const S = bell.score;
      if (agreed) say(`Score ${S.toFixed(2)}`, 'Answers agreed in advance can reach 2, but not beat it. A little above 2 is luck, and it goes away with more pairs. Now switch to entangled photons and run it again.');
      else say(`Score ${S.toFixed(2)}, above 2`, 'Four filter settings, chosen at random. Agreed answers can reach 2 at most. Quantum theory allows up to 2.83, and the best experiments come very close. Aspect, Clauser and Zeilinger won the Nobel Prize for this in 2022.');
    }, { primary: true })),
    graph.canvas,
  );
  const at = [0, 0, 0], dir = [1, 0, 0], side = [0, 1, 0];

  return {
    radius: 3.2, tilt: [0.2, -0.78],
    frame(dt) {
      const still = calm();
      let aim0 = turn[0], aim1 = turn[1];
      if (swing > 0) { swing = max(0, swing - dt); const k = floor(swing * 7) % 4; aim0 = Q.TEST_LEFT[k >> 1]; aim1 = Q.TEST_RIGHT[k & 1]; }
      const k = still ? 1 : follow(swing > 0 ? 22 : 10, dt);
      shown[0] += (aim0 * RAD - shown[0]) * k; shown[1] += (aim1 * RAD - shown[1]) * k;
      filters[0].rotation.x = shown[0]; filters[1].rotation.x = shown[1];
      if ((wait -= dt) < 0 && swing <= 0) {
        wait = 1.05;
        if (still) { const a = shoot(); record(a); a.forEach((v, i) => { off[i * 2] = v > 0 ? 1 : 0; off[i * 2 + 1] = v > 0 ? 0 : 1; }); }
        else { const p = pairs.find((q) => !q.on); if (p) Object.assign(p, { on: true, t: 0, counted: false }); }
      }
      for (let n = 0; n < SLOTS; n++) {
        const p = pairs[n];
        if (!p.on) continue;
        p.t += dt * 1.9;
        if (!p.counted && p.t > GATE) { p.counted = true; p.answers = shoot(); record(p.answers); } // asked and counted at the filters, as they are turned now
        if (p.t > END + 0.7) { p.on = false; lines.hide(n * 2 * PIECES, (n + 1) * 2 * PIECES); threads.hide(n * 12, n * 12 + 12); continue; }
        for (let i = 0; i < 2; i++) {
          const s = i ? 1 : -1, pass = p.answers[i] > 0, past = p.t > GATE;
          at[0] = s * p.t; dir[0] = s;
          side[1] = past ? cos(shown[i]) : 1; side[2] = past ? sin(shown[i]) : 0;
          const a = min(1, p.t * 3) * (past ? (pass ? min(1, (END + 0.45 - p.t) * 3) : max(0, 1 - (p.t - GATE) * 5)) : 1);
          PHOTON.long = 1.25; PHOTON.high = 0.27; PHOTON.turns = 5; PHOTON.c = past && pass ? GREEN : LIGHT; PHOTON.alpha = max(0, a); PHOTON.width = 0.05; PHOTON.corkscrew = !past;
          pulse(lines, n * 2 + i, PIECES, at, dir, side, PHOTON);
          if (past && !pass && p.t - dt * 1.9 <= GATE) off[i * 2 + 1] = 1;
          if (past && pass && p.t > END && p.t - dt * 1.9 <= END) off[i * 2] = 1;
        }
        PHOTON.corkscrew = false;
        const link = agreed ? 0 : p.t < GATE ? 0.55 : max(0, 0.55 - (p.t - GATE) * 2); // the link is used up by the first measurement
        for (let j = 0; j < 12; j++) { const u = (v) => -p.t + (2 * p.t * v) / 12, wob = (v) => 0.07 * sin(v * 1.6 + p.t * 5) * sin((PI * v) / 12); threads.put(n * 12 + j, u(j), wob(j), 0, u(j + 1), wob(j + 1), 0, 0.05, PALE, link * 0.6); }
      }
      for (let i = 0; i < 4; i++) {
        off[i] = max(0, off[i] - dt * 1.35);
        const s = i < 2 ? -1 : 1, through = i % 2 === 0;
        glows.put(i, s * (through ? END : GATE), 0, 0, through ? 0.75 : 0.95, through ? GREEN : NO, off[i] * (through ? 0.9 : 0.6));
        lights[i].strength = off[i] > 0.3 ? 1 : 0;
      }
      glows.put(4, 0, 0, 0, 0.7, PALE, 0.4 + 0.3 * max(0, (wait - 0.7) / 0.35));
      kit.flush(dt);
    },
    dispose() { kit.dispose(); },
  };
}

// ---------- 7. particle in a box ----------
function particleBox({ root, panel, say, calm }) {
  const kit = new Stage(root), N = 3200, BINS = 240, LONG = 5.7, PIECES = 160, UP = 0.75, WAVE = 90; // units per nm on screen
  const cloud = kit.balls(N, true, 1), line = kit.ribbons(PIECES, 3), glows = kit.balls(16, true, 2), photonLines = kit.ribbons(WAVE, 4), frame = kit.ribbons(4 + 48, 2), dots = kit.balls(5);
  const ends = [-1, 1].map(() => kit.solid([[shape.can(0.92, 0.92, 0.12), STEEL, [0, 0, 0], { turn: [0, 0, PI / 2] }], [shape.ring(0.92, 0.05), PALE, [0, 0, 0], { turn: [0, PI / 2, 0] }]], { alpha: 0.62, see: true, order: 3 }));
  ends.forEach((e) => { e.position.y = UP; });
  // Quantum dots: small crystals of one material, in the colours that their size gives them.
  const DOTS = [2, 2.4, 3, 4.2, 7], dotAt = [-2.05, -1.16, -0.2, 0.86, 2.1], DOT_Y = -1.55;
  DOTS.forEach((d, i) => { const c = Q.lightColor(Q.dotLight(d)).rgb.map((v) => 0.1 + 0.9 * v), r = d * 0.068; dots.put(i, dotAt[i], DOT_Y, 0, r, c); glows.put(i, dotAt[i], DOT_Y, 0, r * 3.1, c, 0.6); glows.put(i + 5, dotAt[i], DOT_Y, 0, r * 1.7, c, 0.5); });
  kit.label('Electron in a box', 0, UP + 1.2, 0); kit.label('Quantum dots', 0, DOT_Y + 0.85, 0); kit.label('2 nm', dotAt[0], DOT_Y - 0.62, 0); kit.label('7 nm', dotAt[4], DOT_Y + 0.72, 0);
  const lightNames = new Map();

  let width = 0.7, level = 1, mixed = false, turn = 0, morph = 1, shown = width, clock = 0, flight = null, told = {}, was = 0;
  const q = Float64Array.from({ length: N }, (_, i) => (i + 0.5) / N), chance = new Float64Array(BINS), spots = new Float64Array(N);
  const from = new Float32Array(N * 2), now = new Float32Array(N * 2), dirY = new Float32Array(N), dirZ = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = rnd() * 2 * PI, r = sqrt(rnd()); dirY[i] = r * cos(a); dirZ[i] = r * sin(a); }
  const psi = (x) => (mixed ? (Q.boxWave(1, x) + Q.boxWave(2, x) * cos(turn)) / Math.SQRT2 : Q.boxWave(level, x));
  function draw() {
    for (let i = 0; i < BINS; i++) { const x = (i + 0.5) / BINS; chance[i] = mixed ? Q.mixChance(1, 2, x, turn) : Q.boxWave(level, x) ** 2; }
    Q.spread(chance, 0.5 / BINS, 1 / BINS, q, spots);
    const k = ease(morph), L = shown * LONG;
    for (let i = 0; i < N; i++) {
      const x = spots[i], r = 0.52 * sqrt(chance[min(BINS - 1, max(0, floor(x * BINS)))]), j = i * 2;
      now[j] = from[j] + (x - from[j]) * k; now[j + 1] = from[j + 1] + (r - from[j + 1]) * k;
      cloud.put(i, (now[j] - 0.5) * L, UP + dirY[i] * now[j + 1], dirZ[i] * now[j + 1], 0.055, psi(x) >= 0 ? COOL : OTHER, 0.33);
    }
    const beat = calm() ? 1 : cos(clock * 3.2), high = 0.52 * ease(morph);
    for (let i = 0; i < PIECES; i++) {
      const a = i / PIECES, b = (i + 1) / PIECES, f = (x) => (mixed ? (Q.boxWave(1, x) * beat + Q.boxWave(2, x) * cos(clock * 3.2 + turn)) / Math.SQRT2 : Q.boxWave(level, x) * beat) * high;
      line.put(i, (a - 0.5) * L, UP + f(a), 0, (b - 0.5) * L, UP + f(b), 0, 0.04, INK, 0.95);
    }
  }
  function frameBox() {
    const L = (shown * LONG) / 2, R = 0.92;
    ends[0].position.x = -L - 0.06; ends[1].position.x = L + 0.06;
    for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; frame.put(i, -L, UP + R * cos(a), R * sin(a), L, UP + R * cos(a), R * sin(a), 0.02, QUIET, 0.55); }
    for (let i = 0; i < 48; i++) { const a = ((i % 24) / 24) * 2 * PI, b = a + PI / 12, x = i < 24 ? -L / 3 : L / 3; frame.put(4 + i, x, UP + R * cos(a), R * sin(a), x, UP + R * cos(b), R * sin(b), 0.012, QUIET, 0.22); }
  }
  function go(n, mix = false) { from.set(now); morph = calm() ? 1 : 0; level = n; mixed = mix; turn = 0; graph.dirty = true; }
  function drop() {
    if (flight) return;
    const start = mixed ? 2 : level;
    if (start === 1) { go(2); pick.set('2'); told.lift = true; say('Lifted to level 2', 'The electron took in some energy. Two humps fit into the box now. Press the button again to let it fall back.'); return; }
    const nm = Q.boxLight(start, start - 1, width), light = Q.lightColor(nm), key = nm.toFixed(0);
    if (!lightNames.has(key)) lightNames.set(key, kit.label(`${light.name}, ${key} nm`, 0, 0, 0, { px: 16, color: light.rgb.map((v) => 0.45 + 0.55 * v) }));
    flight = { t: 0, light, name: lightNames.get(key), nm };
    flight.name.visible = true;
    go(start - 1); pick.set(`${start - 1}`);
    say(light.visible ? `${light.name} light` : 'Invisible light', `The electron fell from level ${start} to ${start - 1} and gave off a photon of ${key} nm, millionths of a millimetre. ${start === 2 ? 'Make the box smaller and the light gets bluer.' : `Higher levels are further apart, so this light is ${light.visible ? 'bluer' : 'ultraviolet'}.`}`);
  }
  const graph = kit.chart(150, (pen, w, h) => {
    const x0 = 8, x1 = round(w * 0.46), top = 12, floorY = h - 6, TOP = Q.boxEnergy(4, 0.6), y = (n) => floorY - (Q.boxEnergy(n, width) / TOP) * (floorY - top);
    base(pen, x1, floorY);
    for (let n = 1; n <= 4; n++) {
      const on = mixed ? n < 3 : n === level;
      stroke(pen, on ? css(COOL) : 'rgb(163 177 221 / .55)', on ? 2.5 : 1.25, () => { pen.moveTo(x0, y(n)); pen.lineTo(x1 - 62, y(n)); });
      write(pen, `${Q.boxEnergy(n, width).toFixed(1)} eV`, x1 - 8, y(n) + 4, { align: 'right', color: on ? TEXT : SOFT });
      if (on) { pen.fillStyle = css(COOL); pen.beginPath(); pen.arc(x0 + 26, y(n), 4.5, 0, 7); pen.fill(); }
    }
    const nm = Q.boxLight(2, 1, width), light = Q.lightColor(nm), c = light.rgb.map((v) => 0.3 + 0.7 * v), ax = x0 + 62;
    stroke(pen, css(c), 2, () => { pen.moveTo(ax, y(2)); pen.lineTo(ax, y(1) - 2); pen.moveTo(ax - 4, y(1) - 8); pen.lineTo(ax, y(1) - 2); pen.lineTo(ax + 4, y(1) - 8); });
    const x = x1 + 14, small = w < 400;
    write(pen, mixed ? 'Levels 1 and 2 mixed' : `Level ${level}: ${level} ${level > 1 ? 'humps' : 'hump'}`, x, 16, { color: TEXT, size: 15, weight: 500 });
    write(pen, small ? 'Energy goes with n²:' : 'Energy goes with the level squared:', x, 38); write(pen, '1, 4, 9, 16 times the lowest', x, 56, { size: small ? 12 : 13 });
    write(pen, 'From level 2 to 1:', x, 84); write(pen, `${light.name.toLowerCase()}, ${nm.toFixed(0)} nm`, x + (small ? 0 : 116), small ? 102 : 84, { color: css(c), weight: 500 });
    if (mixed) write(pen, `One swing: ${Q.swingTime(1, 2, width).toFixed(1)} fs`, x, small ? 138 : 126, { color: TEXT });
    pen.fillStyle = css(light.rgb, 0.9); pen.fillRect(x, small ? 110 : 94, w - x, 8);
  }, 'Energy levels in the box');
  const pick = choice({ label: 'Level', options: [['1', 'Level 1'], ['2', '2'], ['3', '3'], ['4', '4'], ['mix', 'Mix 1 and 2']], value: '1', onChange: (v) => {
    if (v === 'mix') { go(2, true); say('It swings from side to side', `In a mix of two levels the waves drift in and out of step, so the electron’s likely place swings. Here one swing takes ${Q.swingTime(1, 2, width).toFixed(1)} fs. One fs is a millionth of a billionth of a second.`); }
    else { go(+v); if (!told.level) { told.level = true; say('Only certain waves fit', 'The wave must be zero at both walls, like a guitar string. So one, two or three humps fit, but never one and a half. Energy therefore comes in steps. One eV is the energy an electron gets from 1 volt.'); } }
  } });
  panel.append(
    choices(pick, button('Jump', drop, { primary: true })),
    slider({ label: 'Width of the box', min: 0.6, max: 0.82, step: 0.01, value: width, format: (v) => `${v.toFixed(2)} nm`, onInput: (v) => {
      width = v; graph.dirty = true;
      if (!told.size) { told.size = true; say('Size makes the colour', 'A smaller box means more energy and bluer light. The balls below show the same with quantum dots, crystals a few nm small. Making them won the Nobel Prize in Chemistry in 2023.'); }
    } }).row,
    graph.canvas,
  );
  frameBox(); draw(); from.set(now);
  const at = [0, 0, 0], dir = [0.35, 0.94, 0], side = [0.94, -0.35, 0];

  return {
    radius: 3.0, tilt: [0.15, -0.38],
    frame(dt) {
      const still = calm();
      clock += dt;
      if (morph < 1) morph = min(1, morph + dt / 0.7);
      if (abs(width - shown) > 1e-4) { shown += (width - shown) * (still ? 1 : follow(12, dt)); frameBox(); }
      if (mixed) turn = still ? (floor(clock / 2) % 2) * PI : (turn + dt * 2.4) % (2 * PI);
      if (!still || morph < 1 || clock - was > 0.3) { was = clock; draw(); }
      if (flight) {
        const t = (flight.t += dt / 1.9), r = still ? 1.3 : 0.2 + 2.1 * t, a = min(1, t * 8) * min(1, (1 - t) * 3);
        if (t >= 1) { photonLines.hide(); flight.name.visible = false; flight = null; glows.hide(10, 11); } else {
          at[0] = dir[0] * r + 0.5; at[1] = UP + dir[1] * r;
          PHOTON.long = 1.5; PHOTON.high = 0.2; PHOTON.turns = 1.5 + 1900 / flight.nm; PHOTON.c = flight.light.rgb; PHOTON.alpha = a; PHOTON.width = 0.055; PHOTON.corkscrew = false;
          pulse(photonLines, 0, WAVE, at, dir, side, PHOTON);
          glows.put(10, at[0], at[1], 0, 0.7, flight.light.rgb, a * 0.6);
          flight.name.position.set(at[0] + 1.05, at[1] - 0.1, 0); flight.name.strength = a;
        }
      }
      kit.flush(dt);
    },
    dispose() { kit.dispose(); },
  };
}

// ---------- 8. two paths ----------
function twoPathsLab({ root, panel, say, calm }) {
  const kit = new Stage(root), X = 1.45, FRONT = 1.75, BACK = -0.45, OUT = 1.35, IN = 1.2, PIECES = 46, SLOTS = 3, ONE = AMBER, TWO = GREEN, PLUS = BLUE, MINUS = PALE;
  // Corner points of the ways: in, then path A along the front or path B along the left, then out to detector 1 or 2.
  const WAY = {
    in: [[-X - IN, FRONT], [-X, FRONT]], a: [[-X, FRONT], [X, FRONT], [X, BACK]], b: [[-X, FRONT], [-X, BACK], [X, BACK]], 1: [[X, BACK], [X + OUT, BACK]], 2: [[X, BACK], [X, BACK - OUT]],
  };
  const INNER = 2 * X + FRONT - BACK, floorY = -0.42;
  const lines = kit.ribbons(SLOTS * 7 * PIECES, 3), rails = kit.ribbons(8, 0), glows = kit.balls(8, true, 4);
  let n = 0;
  for (const [name, way] of Object.entries(WAY)) for (let i = 1; i < way.length; i++) rails.put(n++, way[i - 1][0], 0, way[i - 1][1], way[i][0], 0, way[i][1], 0.022, QUIET, 0.45);
  const post = (x, z) => [[shape.can(0.035, 0.035, 0.3), DARK, [x, floorY + 0.05, z]], [shape.can(0.15, 0.17, 0.06), DARK, [x, floorY - 0.1, z]]];
  const eye = (x, z, along) => { const t = along ? [0, 0, PI / 2] : [PI / 2, 0, 0], f = along ? [x - 0.24, 0, z] : [x, 0, z + 0.24]; return [[shape.can(0.24, 0.24, 0.46), DARK, [x, 0, z], { turn: t }], [shape.ring(0.24, 0.035), PALE, f, { turn: [0, along ? PI / 2 : 0, 0] }], [shape.can(0.2, 0.2, 0.02), rgb('#4c63c9'), f, { turn: t }], ...post(x, z)]; };
  kit.solid([
    [shape.box(6.1, 0.07, 4.6), NIGHT, [0.05, floorY - 0.17, -0.1]],
    [shape.can(0.17, 0.17, 0.55), DARK, [-X - IN - 0.2, 0, FRONT], { turn: [0, 0, PI / 2] }], [shape.ring(0.17, 0.03), LIGHT, [-X - IN + 0.08, 0, FRONT], { turn: [0, PI / 2, 0] }], ...post(-X - IN - 0.2, FRONT),
    ...[[X, FRONT], [-X, BACK]].flatMap(([x, z]) => [[shape.box(0.07, 0.62, 0.8), SILVER, [x, 0, z], { turn: [0, -PI / 4, 0] }], [shape.box(0.05, 0.68, 0.86), DARK, [x + (x > 0 ? 0.045 : -0.045), 0, z + (x > 0 ? 0.045 : -0.045)], { turn: [0, -PI / 4, 0] }], ...post(x, z)]),
    ...eye(X + OUT + 0.24, BACK, true), ...eye(X, BACK - OUT - 0.24, false), ...post(-X, FRONT), ...post(X, BACK),
  ]);
  kit.solid([[-X, FRONT], [X, BACK]].map(([x, z]) => [shape.box(0.05, 0.62, 0.8), rgb('#9fc0ff'), [x, 0, z], { turn: [0, -PI / 4, 0] }]), { alpha: 0.42, see: true, order: 2 });
  const wedge = kit.solid([[shape.box(1, 0.46, 0.46), rgb('#a9c4ff')]], { alpha: 0.4, see: true, order: 2 });
  wedge.position.set(-0.1, 0, BACK);
  const ring = (c) => [[shape.ring(0.3, 0.045), c, [0, 0, 0], { turn: [0, PI / 2, 0] }]];
  const marker = kit.solid([...ring(ONE), [shape.can(0.28, 0.28, 0.015), ONE, [0, 0, 0], { turn: [0, 0, PI / 2] }]], { alpha: 0.7, see: true, order: 2 });
  marker.position.set(0.1, 0, FRONT);
  const erasers = [kit.solid(ring(PLUS), { order: 2 }), kit.solid(ring(PLUS), { order: 2 })];
  erasers[0].position.set(X + OUT * 0.55, 0, BACK); erasers[1].position.set(X, 0, BACK - OUT * 0.55); erasers[1].rotation.y = PI / 2;
  kit.label('Detector 1', X + OUT + 0.15, 0.55, BACK); kit.label('Detector 2', X, 0.62, BACK - OUT - 0.2); kit.label('Source', -X - IN + 0.1, 0.5, FRONT); const markName = kit.label('Mark', 0.1, 0.56, FRONT, { color: rgb('#ffd7a6') }), eraseName = kit.label('Eraser', X + OUT * 0.5, -0.62, BACK + 0.35, { color: rgb('#b5dcff') });

  let mode = 'open', longer = 0, wait = 0.3, told = {}, shownLong = 0;
  const flying = Array.from({ length: SLOTS }, () => ({ on: false, s: 0, detector: 1, mark: 0 }));
  const flash = [0, 0], flashColor = [LIGHT, LIGHT], tally = new Uint32Array(6); // detector 1 and 2 for: no mark or unsorted, plus, minus
  const add = ({ detector, mark }) => { tally[detector - 1]++; if (mark) tally[(mark > 0 ? 2 : 4) + detector - 1]++; graph.dirty = true; };
  function clear() { tally.fill(0); flying.forEach((f) => { f.on = false; }); lines.hide(); marker.visible = markName.visible = mode !== 'open'; erasers[0].visible = erasers[1].visible = eraseName.visible = mode === 'erased'; graph.dirty = true; }
  // A wave packet that follows the corners of its way. lift: how much it swings up and down, turned: how much to the side.
  const P = [0, 0, 0, 0];
  function along(way, s) {
    let k = 1;
    for (; k < way.length; k++) { const l = hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1]); if (s <= l || k === way.length - 1) { P[2] = (way[k][0] - way[k - 1][0]) / l; P[3] = (way[k][1] - way[k - 1][1]) / l; P[0] = way[k - 1][0] + P[2] * s; P[1] = way[k - 1][1] + P[3] * s; return; } s -= l; }
  }
  function packet(slot, way, s, from, to, colour, alpha, turned, shift = 0) {
    for (let i = 0, x0, y0, z0, a0; i <= PIECES; i++) {
      const u = i / PIECES - 0.5, r = s + u * 1.15, inside = r >= from && r <= to, bell = exp(-((u / 0.23) ** 2)), h = 0.21 * bell * sin(2 * PI * (u * 5.5 + shift)), a = inside ? alpha * min(1, bell * 1.6) : 0;
      along(way, max(from, min(to, r)));
      const x = P[0] - P[3] * h * turned, z = P[1] + P[2] * h * turned, y = h * (1 - turned);
      if (i) lines.put(slot * PIECES + i - 1, x0, y0, z0, x, y, z, 0.045, colour, a0, a);
      x0 = x; y0 = y; z0 = z; a0 = a;
    }
  }
  // Behind the second glass. Without a mark the two waves have become one. With a mark both stay apart, and the glass sends half of each to both detectors.
  const join2 = (slot, s, colour, one, turned) => { packet(slot, WAY[1], s, 0, OUT, colour, sqrt(one), turned); packet(slot + 1, WAY[2], s, 0, OUT, colour, sqrt(1 - one), turned); lines.hide((slot + 2) * PIECES, (slot + 4) * PIECES); };
  const leave = (slot, s) => { for (const d of [1, 2]) { packet(slot + d * 2 - 2, WAY[d], s, 0, OUT, ONE, 0.55, 1); packet(slot + d * 2 - 1, WAY[d], s, 0, OUT, TWO, 0.55, 0); } };
  const graph = kit.chart(136, (pen, w, h) => {
    const floor0 = h - 36, top = 40, all = tally[0] + tally[1], p = Q.firstChance(longer), erased = mode === 'erased';
    write(pen, `${count(all)} photon${all === 1 ? '' : 's'}`, 0, 13, { color: TEXT, size: 15, weight: 500 });
    write(pen, 'White lines: quantum theory', w, 13, { align: 'right' });
    const groups = erased ? [['All together', 0, 0.5, QUIET], ['Eraser says A', 2, p, PLUS], ['Eraser says B', 4, 1 - p, MINUS]] : [[mode === 'open' ? 'Nobody can tell the path' : 'The path is marked', 0, mode === 'open' ? p : 0.5, mode === 'open' ? LIGHT : AMBER]];
    const wide = w / groups.length;
    groups.forEach(([name, k, want, colour], g) => {
      const sum = max(1, tally[k] + tally[k + 1]), left = g * wide, bw = min(76, wide / 2 - 14), mid = left + wide / 2;
      for (const i of [0, 1]) {
        const x = mid + (i ? 7 : -7 - bw), part = tally[k + i] / sum, y = floor0 - part * (floor0 - top), line = floor0 - (i ? 1 - want : want) * (floor0 - top);
        pen.fillStyle = css(colour, 0.85); pen.fillRect(x, y, bw, floor0 - y);
        stroke(pen, TEXT, 2, () => { pen.moveTo(x - 4, line); pen.lineTo(x + bw + 4, line); });
        if (tally[k] + tally[k + 1]) write(pen, percent(part).replace('0.0%', '0%'), x + bw / 2, min(y, line) - 6, { align: 'center', color: TEXT });
        write(pen, erased ? `${i + 1}` : `Detector ${i + 1}`, x + bw / 2, floor0 + 15, { align: 'center', size: 12 });
      }
      write(pen, name, mid, h - 3, { align: 'center', color: TEXT, size: w < 400 && erased ? 11.5 : 13 });
    });
    base(pen, w, floor0);
  }, 'Photons in each detector');
  const pick = choice({ label: 'What happens to the path', options: [['open', 'Both open'], ['marked', 'Mark a path'], ['erased', 'Erase it']], value: 'open', onChange: (v) => {
    mode = v; clear();
    if (v === 'open') say('Nobody can tell the path', 'The wave of each photon takes both ways. At the second glass the two parts meet again. Towards detector 2 they cancel, so every photon goes to detector 1.');
    if (v === 'marked') say('Now the path is marked', 'On one path the photon’s wave is turned on its side. It carries a sign of its way, even if nobody reads it. The two parts no longer cancel, and each detector gets half.');
    if (v === 'erased') say('The mark is erased', 'A filter mixes the marks, so the way can no longer be read. All counts together stay half and half. Only when sorted by the filter’s answer, A or B, the pattern returns. The past does not change.');
  } });
  panel.append(
    choices(pick, button('Send 500', () => { for (let i = 0; i < 500; i++) add(Q.twoPaths(mode, longer, rnd)); }, { primary: true })),
    slider({ label: 'Make one path longer', min: 0, max: 1, step: 0.05, value: 0, format: (v) => `${v.toFixed(2)} wavelengths`, onInput: (v) => {
      longer = v; clear();
      if (!told.long && mode === 'open') { told.long = true; say('The waves are out of step', 'Glass slows the light on one path. At half a wavelength the parts cancel towards detector 1, and every photon goes to detector 2. Each photon feels both paths, although it flies alone.'); }
    } }).row,
    graph.canvas,
  );
  clear();

  return {
    radius: 3.45, tilt: [0.72, -0.3],
    frame(dt) {
      const still = calm();
      shownLong += (longer - shownLong) * (still ? 1 : follow(12, dt));
      wedge.visible = shownLong > 0.01; wedge.scale.x = max(0.01, shownLong * 1.1);
      if ((wait -= dt) < 0) {
        wait = 1.15;
        const r = Q.twoPaths(mode, longer, rnd);
        if (still) { add(r); flash[r.detector - 1] = 1; } else { const f = flying.find((g) => !g.on); if (f) { f.on = true; f.s = 0; f.detector = r.detector; f.mark = r.mark; } }
      }
      const marked = mode !== 'open', p1 = Q.firstChance(longer);
      if (still) { // a still picture: both halves of the wave under way, and what leaves the second glass
        packet(0, WAY.a, 2.15, 0, INNER, marked ? ONE : LIGHT, 0.72, +marked); packet(1, WAY.b, 3.4, 0, INNER, marked ? TWO : LIGHT, 0.72, 0);
        marked ? leave(2, 0.68) : join2(2, 0.68, LIGHT, p1, 0);
      }
      for (let i = 0; i < SLOTS; i++) {
        const f = flying[i], k = i * 7;
        if (!f.on) continue;
        f.s += dt * 3.1;
        const s = f.s, onA = s - IN, out = onA - INNER;
        if (out > OUT + 0.45) { f.on = false; lines.hide(k * PIECES, (k + 7) * PIECES); continue; }
        if (s < IN + 0.7) packet(k, WAY.in, s, 0, IN, LIGHT, min(1, s * 3), 0); else lines.hide(k * PIECES, (k + 1) * PIECES);
        const both = onA > -0.7 && out < 0.7, markAt = X + 0.1; // the mark sits in the middle of the front path
        if (both) {
          const t = marked ? smooth((onA - markAt + 0.15) / 0.3) : 0;
          packet(k + 1, WAY.a, onA, 0, INNER, t > 0.5 ? ONE : LIGHT, 0.72, t); packet(k + 2, WAY.b, onA, 0, INNER, marked && onA > markAt ? TWO : LIGHT, 0.72, 0, -longer * smooth((onA - 2.9) / 0.9));
        } else lines.hide((k + 1) * PIECES, (k + 3) * PIECES);
        if (out > -0.7) {
          const c1 = f.mark ? (f.mark > 0 ? PLUS : MINUS) : LIGHT, erasedNow = mode === 'erased' && out > OUT * 0.55;
          if (erasedNow) join2(k + 3, out, c1, f.mark > 0 ? p1 : 1 - p1, 0.5); else if (marked) leave(k + 3, out); else join2(k + 3, out, LIGHT, p1, 0);
          if (out >= OUT && out - dt * 3.1 < OUT) { flash[f.detector - 1] = 1; flashColor[f.detector - 1] = f.mark ? c1 : LIGHT; add(f); }
        }
      }
      for (let i = 0; i < 2; i++) {
        flash[i] = max(0, flash[i] - dt * 1.7);
        glows.put(i * 2, i ? X : X + OUT, 0, i ? BACK - OUT : BACK, 0.45 + 0.6 * (1 - flash[i]), flashColor[i], flash[i]); glows.put(i * 2 + 1, i ? X : X + OUT, 0, i ? BACK - OUT : BACK, 0.35, INK, min(1, flash[i] * 1.6));
      }
      glows.put(4, -X - IN + 0.08, 0, FRONT, 0.4, LIGHT, 0.35 + 0.5 * max(0, (wait - 0.85) / 0.3));
      kit.flush(dt);
    },
    dispose() { kit.dispose(); },
  };
}

export const QUANTUM = [
  { id: 'cat', name: 'Schrödinger’s cat', title: 'Schrödinger’s cat', text: 'A thought experiment from 1935 that nobody ever did. If one atom decays, a hammer breaks a flask of poison. Close the lid and let time run. After one half-life the chance is 50%.', create: schroedingerCat },
  { id: 'photoelectric', name: 'Light on metal', title: 'Light knocks electrons out', text: 'Light comes in small portions called photons, and each one can free one electron. This orange light is too weak. Slide the colour towards violet.', create: photoelectric },
  { id: 'tunnelling', name: 'Tunnelling', title: 'Through the wall', text: 'The electron has 1 eV of energy, but the wall needs 2 eV. A ball would always bounce back. The wave of an electron leaks in, and a little comes out behind.', create: tunnelling },
  { id: 'stern-gerlach', name: 'Stern and Gerlach', title: 'Only two answers', text: 'Silver atoms act like tiny magnets. A magnet with an uneven field pushes them up or down. Ordinary magnets would leave a smear on the screen. In 1922 there were two spots.', create: sternGerlach },
  { id: 'uncertainty', name: 'Uncertainty', title: 'Squeeze it and it spreads', text: 'Light goes through one narrow slit. Make the slit narrower, and the pattern on the screen gets wider, not smaller. Heisenberg found the rule behind it in 1927.', create: uncertainty },
  { id: 'entanglement', name: 'Entanglement', title: 'Two photons, one link', text: 'Each pair leaves the source together. A filter lets a photon through or stops it. Turn the filters and see how often both sides give the same answer.', create: entanglement },
  { id: 'box', name: 'Wave in a box', title: 'Only some waves fit', text: 'An electron is locked between two walls. The glow shows where it is likely to be. Pick a level, press Jump, or make the box smaller.', create: particleBox },
  { id: 'two-paths', name: 'Two paths', title: 'One photon, two paths', text: 'The first glass splits the wave of each photon, the second brings it together again. With both paths open, every photon ends in detector 1.', create: twoPathsLab },
];
