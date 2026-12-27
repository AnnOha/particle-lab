import test from 'node:test';
import assert from 'node:assert/strict';
import { HandTracker, pinchRatio, handSign } from '../public/gestures.js';

// A minimal hand: palm length 0.2, thumb and index `gap` apart, centred on x, y.
export function hand(x, y, gap) {
  const p = Array.from({ length: 21 }, () => ({ x, y }));
  p[0] = { x, y: y + 0.25 };
  p[9] = { x, y: y + 0.05 };
  p[4] = { x: x - gap / 2, y };
  p[8] = { x: x + gap / 2, y };
  return p;
}

// Feeds one picture and reads the hands at the same moment.
const see = (t, hands, ms, extra = {}) => { t.update({ landmarks: hands, ...extra }, ms, 1); return t.read(ms); };

test('pinch turns on and off without flickering in between', () => {
  const t = new HandTracker();
  let ms = 0;
  const hold = (gap, n) => { let h; for (let i = 0; i < n; i++) h = see(t, [hand(0.5, 0.5, gap)], ms += 33)[0]; return h.pinch; };
  assert.equal(hold(0.2, 5), false);
  assert.equal(hold(0.085, 10), false, 'between the limits it stays open');
  assert.equal(hold(0.03, 5), true);
  assert.equal(hold(0.085, 10), true, 'between the limits it stays closed');
  assert.equal(hold(0.2, 1), true, 'one bad picture does not drop a particle');
  assert.equal(hold(0.03, 3), true);
  assert.equal(hold(0.2, 5), false);
});

test('pinch closes within three pictures', () => {
  const t = new HandTracker();
  for (let i = 0; i < 5; i++) see(t, [hand(0.5, 0.5, 0.2)], i * 33);
  for (let i = 5; i < 8; i++) see(t, [hand(0.5, 0.5, 0.02)], i * 33);
  assert.equal(t.read(7 * 33)[0].pinch, true);
});

test('fingers that only overlap in the picture are not a pinch', () => {
  const flat = hand(0.5, 0.5, 0.01);
  const solid = flat.map((p) => ({ ...p, z: 0 }));
  solid[8] = { ...solid[8], z: 0.25 };
  assert.ok(pinchRatio(flat, solid) > 0.5);
  assert.ok(pinchRatio(flat, flat.map((p) => ({ ...p, z: 0 }))) < 0.2);
});

test('picture is mirrored', () => {
  assert.ok(see(new HandTracker(), [hand(0.2, 0.5, 0.2)], 0)[0].x > 0.5);
});

test('two hands keep their identity when the camera lists them in another order', () => {
  const t = new HandTracker();
  const [a, b] = see(t, [hand(0.3, 0.5, 0.2), hand(0.7, 0.5, 0.2)], 0);
  const after = see(t, [hand(0.69, 0.5, 0.2), hand(0.31, 0.5, 0.2)], 33);
  for (const h of [a, b]) assert.ok(Math.abs(after.find((x) => x.id === h.id).x - h.x) < 0.08);
});

test('one hand reported twice is shown once', () => {
  const same = { handedness: [[{ categoryName: 'Right', score: 0.9 }], [{ categoryName: 'Right', score: 0.5 }]] };
  assert.equal(see(new HandTracker(), [hand(0.5, 0.5, 0.2), hand(0.52, 0.5, 0.2)], 0, same).length, 1);
});

test('a hand survives a short dropout and then lets go', () => {
  const t = new HandTracker();
  see(t, [hand(0.5, 0.5, 0.03)], 0);
  assert.equal(t.read(300).length, 1);
  assert.equal(t.read(600).length, 0);
});

test('a still hand stays still and a moving hand is predicted forward', () => {
  const t = new HandTracker();
  for (let i = 0; i < 20; i++) see(t, [hand(0.5, 0.5, 0.2)], i * 33);
  assert.ok(Math.abs(t.read(19 * 33 + 60)[0].x - t.read(19 * 33)[0].x) < 0.001);
  for (let i = 20; i < 30; i++) see(t, [hand(0.5 - (i - 19) * 0.03, 0.5, 0.2)], i * 33);
  assert.ok(t.read(29 * 33 + 60)[0].x > t.read(29 * 33)[0].x + 0.01);
});

// A hand seen from the front with chosen fingers up. thumbUp points the thumb to the ceiling.
function signHand(up, { thumbUp = false, x = 0.5 } = {}) {
  const p = Array.from({ length: 21 }, () => ({ x, y: 0.8, z: 0 }));
  [0, 1, 2, 3].forEach((f) => {
    const bx = x - 0.06 + f * 0.04, b = 5 + f * 4;
    p[b] = { x: bx, y: 0.6, z: 0 };
    p[b + 1] = up[f] ? { x: bx, y: 0.52, z: 0 } : { x: bx, y: 0.58, z: -0.07 };
    p[b + 2] = up[f] ? { x: bx, y: 0.47, z: 0 } : { x: bx, y: 0.65, z: -0.07 };
    p[b + 3] = up[f] ? { x: bx, y: 0.42, z: 0 } : { x: bx, y: 0.67, z: -0.03 };
  });
  [0.76, 0.7, 0.66].forEach((y, i) => { p[i + 1] = { x: x - 0.06 - i * 0.02, y, z: 0 }; });
  p[4] = thumbUp ? { x: x - 0.1, y: 0.47, z: 0 } : { x: x - 0.03, y: 0.65, z: -0.08 };
  return p;
}
test('hand signs', () => {
  assert.equal(handSign(signHand([1, 1, 1, 1])), 'open');
  assert.equal(handSign(signHand([1, 1, 0, 0])), 'two');
  assert.equal(handSign(signHand([0, 0, 0, 0])), 'fist');
  assert.equal(handSign(signHand([0, 0, 0, 0], { thumbUp: true })), 'thumb');
  assert.equal(handSign(signHand([1, 0, 0, 0])), null);
});

test('a fist does not grab, although thumb and finger touch', () => {
  const fist = signHand([0, 0, 0, 0]);
  fist[4] = { ...fist[8], x: fist[8].x + 0.005 };
  assert.ok(pinchRatio(fist, fist) < 0.33);
  const t = new HandTracker();
  let h;
  for (let i = 0; i < 6; i++) h = see(t, [fist], i * 66)[0];
  assert.equal(h.pinch, false);
  assert.equal(h.sign, 'fist');
});

test('a quick open-handed move is one swipe, and moving back is not a second one', () => {
  const t = new HandTracker();
  const seen = new Set();
  const go = (from, to, start) => { for (let i = 0; i < 6; i++) { const h = see(t, [signHand([1, 1, 1, 1], { x: from + ((to - from) * i) / 5 })], start + i * 66)[0]; if (h.swipe) seen.add(`${h.swipe.dir}@${h.swipe.time}`); } };
  go(0.7, 0.3, 0); // to the person's right, because the picture is mirrored
  go(0.3, 0.7, 400);
  assert.equal(seen.size, 1);
  assert.ok([...seen][0].startsWith('1@'));
  const slow = new HandTracker();
  let h;
  for (let i = 0; i < 40; i++) h = see(slow, [signHand([1, 1, 1, 1], { x: 0.7 - i * 0.01 })], i * 66)[0];
  assert.equal(h.swipe, null, 'slow moves are not swipes');
});
