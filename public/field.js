// The inside of a proton and its relatives: a glowing gluon field, strings between the quarks, gluons that
// jump from quark to quark, and quark pairs that appear and vanish. Also the lit spheres everything else uses.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const raw = (style) => new THREE.Color().setStyle(style, THREE.LinearSRGBColorSpace); // our shaders write screen colours directly
const { smoothstep } = THREE.MathUtils;

// ---------- lit spheres ----------
// Light comes from the upper left, with a soft edge light so they stand out from the dark.
// Large ones need a round edge, many small ones need speed.
const round = [[4, 14], [20, 9], [Infinity, 5]].map(([most, detail]) => [most, new THREE.IcosahedronGeometry(1, detail)]);
const solidVertex = `
attribute vec3 aColor; varying vec3 vColor, vNormalV, vView, vLocal;
void main(){ vColor = aColor; vLocal = position; vec4 mv = modelViewMatrix*instanceMatrix*vec4(position, 1.); vNormalV = normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal); vView = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
const solidFragment = `
uniform float uFade, uTime; varying vec3 vColor, vNormalV, vView, vLocal;
void main(){
  vec3 n = normalize(vNormalV), l = normalize(vec3(-.5, .75, .6));
  float d = max(0., dot(n, l)*.6 + .4), s = pow(max(0., dot(n, normalize(l + vView))), 42.), rim = pow(1. - max(0., dot(n, vView)), 2.6);
  vec3 q = vLocal*4.; q += .7*sin(q.yzx*1.7 + uTime*.7); // slow swirls, so the surface is never still
  float flow = sin(q.x + uTime*.5)*sin(q.y*1.3 - uTime*.4)*sin(q.z*1.1 + uTime*.3);
  vec3 c = vColor*(.16 + .9*d*d)*(1. + .3*flow) + vColor*rim*.55 + vec3(1.)*s*.5;
  gl_FragColor = vec4(c, uFade);
}`;
const glassFragment = `
uniform float uFade, uTime; varying vec3 vColor, vNormalV, vView, vLocal;
void main(){
  vec3 n = normalize(vNormalV); float rim = pow(1. - max(0., dot(n, vView)), 3.2);
  vec3 c = vColor*(rim*.42 + .02); float a = clamp(max(c.r, max(c.g, c.b)), .001, 1.); // as see-through as it is dark
  gl_FragColor = vec4(c/a, a*uFade);
}`;
export function spheres(list, uniforms, glass, small) {
  const mesh = new THREE.InstancedMesh((small ? round.at(-1) : round.find(([most]) => list.length <= most))[1].clone(), new THREE.ShaderMaterial({
    uniforms, vertexShader: solidVertex, fragmentShader: glass ? glassFragment : solidFragment, transparent: true,
    depthWrite: !glass, blending: glass ? THREE.AdditiveBlending : THREE.NormalBlending,
  }), list.length);
  mesh.geometry.setAttribute('aColor', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((x) => raw(x.color).toArray())), 3));
  mesh.frustumCulled = false;
  mesh.renderOrder = glass ? 3 : 0;
  return mesh;
}

// ---------- noise ----------
// A small cube of smooth random values that repeats without a seam. Made once, read by every glowing field.
let noise = null;
export function noiseTexture() {
  if (noise) return noise;
  const N = 48, data = new Uint8Array(N * N * N * 2);
  const layer = (period) => {
    const grid = Float32Array.from({ length: period ** 3 * 3 }, () => Math.random() * 2 - 1);
    const at = (x, y, z, fx, fy, fz) => { const i = (((z % period) * period + (y % period)) * period + (x % period)) * 3; return grid[i] * fx + grid[i + 1] * fy + grid[i + 2] * fz; };
    const soft = (t) => t * t * t * (t * (t * 6 - 15) + 10), mix = (a, b, t) => a + (b - a) * t;
    return (x, y, z) => {
      const [X, Y, Z] = [x, y, z].map((v) => (v / N) * period), [i, j, k] = [X | 0, Y | 0, Z | 0], [f, g, h] = [X - i, Y - j, Z - k], [u, v, w] = [soft(f), soft(g), soft(h)];
      const edge = (dy, dz) => mix(at(i, j + dy, k + dz, f, g - dy, h - dz), at(i + 1, j + dy, k + dz, f - 1, g - dy, h - dz), u);
      return mix(mix(edge(0, 0), edge(1, 0), v), mix(edge(0, 1), edge(1, 1), v), w);
    };
  };
  const [a, b] = [layer(4), layer(8)];
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    data[i++] = THREE.MathUtils.clamp(128 + 150 * a(x, y, z), 0, 255);
    data[i++] = THREE.MathUtils.clamp(128 + 150 * b(x, y, z), 0, 255);
  }
  noise = new THREE.Data3DTexture(data, N, N, N);
  Object.assign(noise, { format: THREE.RGFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
  return noise;
}

// ---------- the glowing field ----------
// (textureLod instead of texture: otherwise Windows drivers run every step, even the skipped ones.)
// For every pixel, walk through the ball in small steps and add up the light.
// Without quarks (count 0) the pattern repeats at every size, so the zoom never runs out of detail.
const fogVertex = 'varying vec3 vAt; void main(){ vAt = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }';
const fogFragment = `
precision highp sampler3D;
uniform sampler3D uNoise; uniform vec3 uEye, uColor, uHot, uQuark[3]; uniform float uTime, uFade, uBall, uDepth; uniform int uCount, uSteps; varying vec3 vAt;
float ridge(float n){ return 1. - abs(2.*n - 1.)*1.5; }
float string(vec3 p, vec3 a){ float t = clamp(dot(p, a)/max(dot(a, a), 1e-5), 0., 1.); vec3 d = p - a*t; return exp(-dot(d, d)*110.); }
float glow(vec3 p){
  float r = length(p);
  if (uCount == 0) {
    // Three sizes of threads at once. Each fades in small and fades out large while you zoom.
    float f = fract(uDepth), sum = 0.;
    for (int i = 0; i < 3; i++) {
      float k = float(i) - f, w = sin(3.14159*(k + 1.)/3.); // 0 at both ends
      vec3 q = p*.13*exp2(k*1.3) + vec3(.37, .61, .13)*(floor(uDepth) + float(i));
      vec2 n = textureLod(uNoise, q + uTime*vec3(.006, .009, -.005), 0.).rg;
      sum += w*pow(max(0., ridge(n.r*.6 + n.g*.4)), 9.);
    }
    return sum*smoothstep(1., .25, r)*(.35 + .1/(r + .12));
  }
  vec2 wide = textureLod(uNoise, p*.21 + uTime*vec3(.011, -.014, .009), 0.).rg;
  vec2 fine = textureLod(uNoise, p*.47 + wide.g*.16 - uTime*vec3(.012, .01, -.016), 0.).rg;
  float threads = pow(max(0., ridge(fine.r)), 10.)*1.1 + pow(max(0., ridge(fine.g)), 12.)*.7;
  float strings = string(p, uQuark[0]) + string(p, uQuark[1]) + (uCount > 2 ? string(p, uQuark[2]) : 0.);
  return smoothstep(1., .35, r)*(.05 + threads*smoothstep(.35, .8, wide.r)*1.15) + strings*(.17 + threads*.4);
}
void main(){
  vec3 d = normalize(vAt - uEye);
  float b = dot(uEye, d), h = b*b - dot(uEye, uEye) + 1.;
  if (h <= 0.) discard;
  h = sqrt(h);
  float from = max(0., -b - h), to = -b + h;
  for (int i = 0; i < 3; i++) if (i < uCount) { // the quarks hide what is behind them
    vec3 o = uEye - uQuark[i]; float q = dot(o, d), w = q*q - dot(o, o) + uBall*uBall;
    if (w > 0. && -q - sqrt(w) > 0.) to = min(to, -q - sqrt(w));
  }
  float size = 2./float(uSteps), at = from + size*fract(52.9829*fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
  vec3 sum = vec3(0.); float clear = 1.;
  for (int i = 0; i < 48; i++) {
    if (i >= uSteps || at > to || clear < .03) break;
    float e = glow(uEye + d*at)*size;
    sum += clear*e*mix(uColor*uColor, uHot, clamp(e/size*.85 - .12, 0., .8))*2.3;
    clear *= exp(-e*1.5);
    at += size;
  }
  sum = 1. - exp(-sum*1.15); // soft limit, so bright spots keep their colour
  gl_FragColor = vec4(sum*uFade, (1. - clear)*uFade*.75);
}`;
const fogBall = new THREE.IcosahedronGeometry(1.02, 6);
export function fog({ color, hot = '#fff3dc', count = 0, steps = 28 }) {
  const uniforms = {
    uNoise: { value: noiseTexture() }, uEye: { value: V() }, uColor: { value: raw(color) }, uHot: { value: raw(hot) }, uQuark: { value: [V(), V(), V()] },
    uTime: { value: 0 }, uFade: { value: 0 }, uBall: { value: 0 }, uDepth: { value: 0 }, uCount: { value: count }, uSteps: { value: steps },
  };
  const mesh = new THREE.Mesh(fogBall, new THREE.ShaderMaterial({ uniforms, vertexShader: fogVertex, fragmentShader: fogFragment, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: false, side: THREE.BackSide }));
  mesh.renderOrder = 1;
  mesh.onBeforeRender = (renderer, scene, camera) => { mesh.worldToLocal(uniforms.uEye.value.setFromMatrixPosition(camera.matrixWorld)); mesh.material.uniformsNeedUpdate = true; };
  mesh.userData.u = uniforms;
  return mesh;
}

// ---------- strings and gluons ----------
// Both are tubes bent along a curve through three points. A string glows; a gluon is a coil that travels along it.
const tubeVertex = `
uniform vec3 uA, uMid, uB; uniform float uTime, uHead, uSize, uCoil; varying float vT, vShow; varying vec3 vN, vView;
vec3 path(float t){ return mix(mix(uA, uMid, t), mix(uMid, uB, t), t); }
vec3 bend(float t, vec3 u, vec3 v){
  vec3 p = path(t);
  if (uCoil > 0.) { float w = exp(-pow((t - uHead)*7., 2.)); return p + uSize*3.4*w*(u*cos(t*95. - uTime*3.) + v*sin(t*95. - uTime*3.)); }
  float w = t*(1. - t)*uSize*3.; return p + w*(u*sin(t*9. + uTime*2.1) + v*sin(t*7. - uTime*1.7));
}
void main(){
  float t = position.y + .5;
  vec3 dir = normalize(uB - uA + 1e-5), u = normalize(cross(dir, abs(dir.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), v = cross(dir, u);
  vec3 c = bend(t, u, v), along = normalize(bend(t + .002, u, v) - bend(t - .002, u, v) + 1e-6);
  vec3 s = normalize(cross(along, abs(dot(along, u)) < .9 ? u : v)), w = cross(along, s), n = s*position.x + w*position.z;
  vShow = uCoil > 0. ? exp(-pow((t - uHead)*7., 2.)) : 1.;
  float r = uCoil > 0. ? uSize*smoothstep(.02, .4, vShow) : uSize*(.8 + .25*sin(t*14. - uTime*5.) + 1.1*exp(-t*9.));
  vec4 mv = modelViewMatrix*vec4(c + n*r, 1.);
  vT = t; vN = normalize(mat3(modelViewMatrix)*n); vView = normalize(-mv.xyz); gl_Position = projectionMatrix*mv;
}`;
const tubeFragment = `
uniform vec3 uTint; uniform float uTime, uFade, uCoil; varying float vT, vShow; varying vec3 vN, vView;
void main(){
  float face = max(0., dot(normalize(vN), vView));
  if (uCoil > 0.) { float lit = .35 + .65*max(0., dot(normalize(vN), normalize(vec3(-.5, .75, .6)))); gl_FragColor = vec4(uTint*lit + pow(face, 12.)*.35, uFade*smoothstep(.02, .3, vShow)); return; }
  float flow = .6 + .4*sin(vT*42. - uTime*9.)*sin(vT*17. + uTime*4.);
  gl_FragColor = vec4(uTint, uFade*pow(face, 2.2)*flow*.62);
}`;
const stringShape = new THREE.CylinderGeometry(1, 1, 1, 14, 48, true), coilShape = new THREE.CylinderGeometry(1, 1, 1, 8, 420, true);
function tube(coil, a, mid, b, size, tint) {
  const uniforms = { uA: { value: a }, uMid: { value: mid }, uB: { value: b }, uTime: { value: 0 }, uHead: { value: -1 }, uSize: { value: size }, uCoil: { value: coil ? 1 : 0 }, uTint: { value: raw(tint) }, uFade: { value: 0 } };
  const mesh = new THREE.Mesh(coil ? coilShape : stringShape, new THREE.ShaderMaterial({ uniforms, vertexShader: tubeVertex, fragmentShader: tubeFragment, transparent: true, depthWrite: coil, blending: coil ? THREE.NormalBlending : THREE.AdditiveBlending }));
  mesh.frustumCulled = false;
  mesh.renderOrder = coil ? 0 : 2;
  mesh.userData.u = uniforms;
  return mesh;
}

// ---------- colour charge ----------
// A ring around each quark in one of three colours. When a gluon arrives, the two quarks swap.
const ringVertex = `
uniform vec3 uAt[3]; uniform float uSize; attribute float aWho; varying vec2 vP; flat varying int vWho;
void main(){ vP = position.xy; vWho = int(aWho); vec4 mv = modelViewMatrix*vec4(uAt[vWho], 1.); mv.xy += position.xy*uSize*length(modelViewMatrix[0].xyz); gl_Position = projectionMatrix*mv; }`;
const ringFragment = `
uniform vec3 uTint[3]; uniform float uFade; varying vec2 vP; flat varying int vWho;
void main(){ float d = abs(length(vP) - .82); gl_FragColor = vec4(uTint[vWho], uFade*(smoothstep(.06, .025, d) + .35*exp(-d*d*90.))); }`;
const CHARGE = ['#ff4d5e', '#4be37a', '#4d8dff'].map(raw);

const PAIRS = [['#ffb45e', '#38d3f5'], ['#5fb4ff', '#ffcf8f'], ['#ffb45e', '#38d3f5'], ['#5fb4ff', '#ffcf8f'], ['#8ff0b5', '#d6f58a']]; // up, down, up, down, strange, each with its antiquark

// slots[0] is the middle, slots[1...] are the quarks. They are moved from outside; call frame() after moving them.
export function hadron({ slots, count, radius, color, rings = false, pairs = 8 }) {
  const group = new THREE.Group();
  const cloud = fog({ color, count });
  cloud.scale.setScalar(radius);
  const strings = count > 2 ? [1, 2, 3].map((i) => [slots[i], slots[0]]) : [[slots[1], slots[2]]];
  const middles = strings.map(() => V());
  const tubes = strings.map(([a, b], i) => tube(false, a, middles[i], b, radius * 0.032, '#ffe9d2'));
  const coil = tube(true, slots[1], slots[0], slots[2], radius * 0.013, '#fff0c4');
  const balls = spheres(Array.from({ length: pairs * 2 }, (_, i) => ({ color: PAIRS[(i >> 1) % PAIRS.length][i % 2] })), { uFade: { value: 1 }, uTime: { value: 0 } }, false, true);
  const life = Array.from({ length: pairs }, (_, i) => ({ age: 9, span: 1, wait: i * 0.35, at: V(), way: V() }));
  group.add(cloud, ...tubes, coil, balls);
  let ring = null;
  if (rings) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2].flatMap(() => [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setAttribute('aWho', new THREE.Float32BufferAttribute([0, 1, 2].flatMap((i) => [i, i, i, i]), 1));
    g.setIndex([0, 1, 2].flatMap((i) => [0, 1, 2, 0, 2, 3].map((k) => k + i * 4)));
    ring = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uAt: { value: slots.slice(1, 4) }, uTint: { value: CHARGE.map((c) => c.clone()) }, uSize: { value: 1 }, uFade: { value: 0 } }, vertexShader: ringVertex, fragmentShader: ringFragment, transparent: true, depthWrite: false }));
    ring.frustumCulled = false;
    ring.renderOrder = 4;
    group.add(ring);
  }
  const charge = [0, 1, 2]; // which colour each quark has now
  const [m, spot, big, still] = [new THREE.Matrix4(), V(), V(), new THREE.Quaternion()];
  let jump = { from: 1, to: 2, t: -0.4 }, last = null;

  return {
    group, cloud, pairs: life,
    // amount: 0 hidden, 1 fully there. ball: radius of the quarks right now.
    frame(time, amount, ball) {
      const dt = last === null ? 0 : THREE.MathUtils.clamp(time - last, 0, 0.1);
      last = time;
      group.visible = amount > 0.004;
      if (!group.visible) return;
      const u = cloud.userData.u;
      u.uTime.value = time; u.uFade.value = amount; u.uBall.value = ball / radius;
      for (let i = 0; i < count; i++) u.uQuark.value[i].copy(slots[i + 1]).divideScalar(radius);
      tubes.forEach((t, i) => { const q = t.userData.u; middles[i].copy(strings[i][0]).add(strings[i][1]).multiplyScalar(0.5); q.uTime.value = time; q.uFade.value = amount; });
      // One gluon at a time travels from quark to quark.
      jump.t += dt / 1.5;
      if (jump.t > 1.25) {
        const from = jump.to, others = [1, 2, 3].slice(0, count).filter((x) => x !== from);
        jump = { from, to: others[Math.floor(Math.random() * others.length)], t: -0.25 };
      } else if (jump.t >= 0.95 && !jump.done) { jump.done = true; const [a, b] = [jump.from - 1, jump.to - 1]; [charge[a], charge[b]] = [charge[b], charge[a]]; }
      const c = coil.userData.u;
      c.uA.value = slots[jump.from]; c.uB.value = slots[jump.to]; c.uHead.value = jump.t; c.uTime.value = time;
      c.uFade.value = amount * smoothstep(jump.t, -0.05, 0.15) * (1 - smoothstep(jump.t, 0.85, 1.05));
      if (ring) {
        const r = ring.material.uniforms;
        r.uFade.value = amount; r.uSize.value = ball * 1.75;
        r.uTint.value.forEach((tint, i) => tint.lerp(CHARGE[charge[i]], 1 - Math.exp(-9 * dt)));
      }
      // Pairs: appear in one spot, move apart, come back together and vanish.
      balls.material.uniforms.uTime.value = time;
      balls.material.uniforms.uFade.value = amount;
      life.forEach((p, i) => {
        p.age += dt;
        if (p.age > p.span + p.wait) { p.age = 0; p.span = 1.3 + Math.random() * 1.4; p.wait = Math.random() * 0.9; p.at.randomDirection().multiplyScalar(radius * (0.25 + 0.5 * Math.random())); p.way.randomDirection(); }
        const s = p.age < p.span ? Math.sin((p.age / p.span) * Math.PI) : 0;
        for (const side of [0, 1]) {
          spot.copy(p.at).addScaledVector(p.way, (side ? -1 : 1) * radius * 0.1 * s);
          balls.setMatrixAt(i * 2 + side, m.compose(spot, still, big.setScalar(Math.max(1e-5, radius * 0.042 * Math.sqrt(s)))));
        }
      });
      balls.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      [cloud, ...tubes, coil].forEach((x) => x.material.dispose()); // their shapes and the noise are shared
      balls.geometry.dispose(); balls.material.dispose(); balls.dispose();
      ring?.geometry.dispose(); ring?.material.dispose();
    },
  };
}
