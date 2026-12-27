// Turns raw hand landmarks into steady hands with a cursor and a pinch.
import { OneEuroFilter } from './vendor/one-euro-filter.js';

const WRIST = 0, THUMB_TIP = 4, INDEX_BASE = 5, INDEX_TIP = 8, MIDDLE_BASE = 9, LITTLE_BASE = 17;
export const PINCH_ON = 0.33;  // gap between the fingertips, compared with palm size
export const PINCH_OFF = 0.5;  // larger than PINCH_ON so the grip doesn't flicker
const RELEASE_PICTURES = 2;    // an open pinch must be seen this many times before letting go
const LOST_AFTER = 450;        // ms before a vanished hand lets go
const MARGIN = 0.14;           // edge of the camera picture you don't need to reach
const LOOK_AHEAD = 0.11;       // most seconds to predict, to hide camera delay

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const stretch = (v) => (v - MARGIN) / (1 - 2 * MARGIN);
const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));

// Steady when slow, quick when fast. Values are in picture widths, time in seconds.
const steady = (minCutoff, beta) => new OneEuroFilter(30, minCutoff, beta, 1);

const PALM = [[WRIST, MIDDLE_BASE, 1], [WRIST, INDEX_BASE, 1], [INDEX_BASE, LITTLE_BASE, 1.35]];
const flatDist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// How open the pinch is: 0 is touching, about 1 is wide open.
// The gap seen by the camera is the most reliable number. The 3D estimate is shakier, so it is only used
// to correct the palm size of a turned hand, and to spot fingers that overlap without touching.
export function pinchRatio(flat, solid) {
  const seen = Math.max(...PALM.map(([a, b, k]) => flatDist(flat[a], flat[b]) * k), 1e-6);
  if (!solid) return flatDist(flat[THUMB_TIP], flat[INDEX_TIP]) / seen;
  const real = Math.max(...PALM.map(([a, b, k]) => dist3(solid[a], solid[b]) * k), 1e-6);
  const facing = Math.max(...PALM.map(([a, b, k]) => flatDist(solid[a], solid[b]) * k), 1e-6);
  const palm = seen * Math.min(1.8, real / facing);
  return Math.max(flatDist(flat[THUMB_TIP], flat[INDEX_TIP]) / palm, (dist3(solid[THUMB_TIP], solid[INDEX_TIP]) / real) * 0.6);
}

// Hand signs, read from the joints in 3D so a turned hand works too.
// A finger is up when it is straight, and folded when its tip is back near the palm.
const FINGERS = [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]];
export function handSign(p) {
  const palm = Math.max(dist3(p[WRIST], p[MIDDLE_BASE]), 1e-6);
  const up = FINGERS.map(([base, joint, tip]) => {
    const a = [p[joint].x - p[base].x, p[joint].y - p[base].y, (p[joint].z ?? 0) - (p[base].z ?? 0)];
    const b = [p[tip].x - p[joint].x, p[tip].y - p[joint].y, (p[tip].z ?? 0) - (p[joint].z ?? 0)];
    const straight = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1);
    return straight > 0.65 && dist3(p[tip], p[WRIST]) > dist3(p[joint], p[WRIST]) * 1.1;
  });
  const folded = FINGERS.map(([base, , tip]) => dist3(p[tip], p[WRIST]) < dist3(p[base], p[WRIST]) * 1.12);
  if (folded.every(Boolean)) {
    // y grows downwards in pictures, so a smaller y is higher.
    const thumb = p[THUMB_TIP], high = Math.min(p[INDEX_BASE].y, p[LITTLE_BASE].y);
    return dist3(thumb, p[INDEX_BASE]) > palm * 0.45 && thumb.y < high - palm * 0.25 ? 'thumb' : 'fist';
  }
  if (up[0] && up[1] && folded[2] && folded[3]) return 'two';
  if (up.every(Boolean)) return 'open';
  return null;
}
const SWIPE = { travel: 0.24, within: 0.45, rest: 1 }; // picture widths, seconds, pause before the next one

class Hand {
  constructor(id, seen, time) {
    Object.assign(this, { id, sign: null, signSince: time, maybe: null, path: [], swipe: null, pinch: false, opening: 0, vx: 0, vy: 0, time });
    this.filters = Array.from({ length: 42 }, () => steady(0.5, 20));
    this.ratioFilter = steady(5, 4);
    this.side = seen.side;
    this.take(seen, time);
  }

  take(seen, time) {
    const dt = Math.max(0.001, time - this.time);
    const before = this.raw && this.anchor();
    this.raw = seen.points.map((p, i) => ({ x: this.filters[i * 2].filter(p.x, time), y: this.filters[i * 2 + 1].filter(p.y, time) }));
    this.palm = seen.palm;
    this.ratio = this.ratioFilter.filter(seen.ratio, time);
    // A sign counts once two pictures in a row agree.
    if (seen.sign === this.maybe && seen.sign !== this.sign) { this.sign = seen.sign; this.signSince = time; }
    this.maybe = seen.sign;
    this.watchSwipe(seen, time);
    if (before) {
      const now = this.anchor();
      const k = 1 - Math.exp(-dt * 35);
      this.vx += ((now.x - before.x) / dt - this.vx) * k;
      this.vy += ((now.y - before.y) / dt - this.vy) * k;
    }
    // Closing counts at once. Opening must be seen twice, so one bad picture can't drop a particle.
    // It uses the unsmoothed gap: smoothing would make letting go feel late at 15 pictures a second.
    // In a fist the thumb touches the finger too, but that is not a pinch.
    if (seen.sign === 'fist' || seen.sign === 'thumb') this.pinch = false;
    else if (!this.pinch) this.pinch = this.ratio < PINCH_ON && seen.ratio < PINCH_OFF;
    else if (seen.ratio > PINCH_OFF) { if (++this.opening >= RELEASE_PICTURES) this.pinch = false; } else this.opening = 0;
    if (!this.pinch) this.opening = 0;
    this.time = time;
  }

  // A quick sideways move with an open hand.
  watchSwipe(seen, time) {
    if (seen.sign !== 'open' || this.pinch) { this.path = []; return; }
    this.path.push({ x: seen.cx, y: seen.cy, time });
    while (time - this.path[0].time > SWIPE.within) this.path.shift();
    const [first] = this.path;
    const dx = seen.cx - first.x;
    if (this.path.length < 3 || Math.abs(dx) < SWIPE.travel || Math.abs(seen.cy - first.y) > Math.abs(dx) * 0.6) return;
    if (this.swipe && time - this.swipe.time < SWIPE.rest) return; // the way back is not a swipe
    this.swipe = { dir: Math.sign(dx), time };
    this.path = [];
  }

  // The spot between thumb and index finger.
  anchor() { return { x: (this.raw[THUMB_TIP].x + this.raw[INDEX_TIP].x) / 2, y: (this.raw[THUMB_TIP].y + this.raw[INDEX_TIP].y) / 2 }; }

  // Where the hand is by `time`: the last picture is always a little old, so move it along its path.
  at(time) {
    const age = time - this.time;
    const speed = Math.hypot(this.vx, this.vy);
    const ahead = Math.min(LOOK_AHEAD, Math.max(0, age)) * clamp01((speed - 0.08) / 0.3); // a still hand is never predicted
    const [dx, dy] = [this.vx * ahead, this.vy * ahead];
    const a = this.anchor();
    return {
      id: this.id, pinch: this.pinch,
      x: clamp01(stretch(a.x + dx)), y: clamp01(stretch(a.y + dy)),
      close: clamp01((1.15 - this.ratio) / (1.15 - PINCH_ON)), // 0 open, 1 pinched
      visible: clamp01(1 - (age * 1000 - 120) / (LOST_AFTER - 120)),
      palm: this.palm,
      sign: this.pinch ? null : this.sign, signFor: time - this.signSince, swipe: this.swipe,
      height: (this.raw[WRIST].y + this.raw[MIDDLE_BASE].y) / 2,
      marks: this.raw, // joints in the mirrored picture, 0 to 1
      // Finger joints measured from the cursor, in palm lengths, so the hand keeps its real shape on any screen.
      shape: this.raw.map((p) => ({ x: ((p.x - a.x) * this.aspect) / this.palm, y: (p.y - a.y) / this.palm })),
    };
  }
}

export class HandTracker {
  constructor() { this.list = []; this.nextId = 1; }

  // result: { landmarks, worldLandmarks, handedness } from MediaPipe. time in ms. aspect: video width / height.
  update(result, timeMs, aspect) {
    const time = timeMs / 1000;
    const seen = result.landmarks.map((marks, i) => {
      // Mirrored, so moving your right hand right moves the cursor right.
      const points = marks.map((p) => ({ x: 1 - p.x, y: p.y }));
      const flat = marks.map((p) => ({ x: p.x * aspect, y: p.y, z: (p.z ?? 0) * aspect }));
      const label = result.handedness?.[i]?.[0];
      return {
        points,
        sign: handSign(result.worldLandmarks?.[i] ?? flat),
        ratio: pinchRatio(flat, result.worldLandmarks?.[i]),
        palm: Math.max(0.02, dist3(flat[WRIST], flat[MIDDLE_BASE]), dist3(flat[INDEX_BASE], flat[LITTLE_BASE]) * 1.35),
        side: label?.categoryName, score: label?.score ?? 1,
        cx: (points[WRIST].x + points[MIDDLE_BASE].x) / 2, cy: (points[WRIST].y + points[MIDDLE_BASE].y) / 2,
      };
    }).sort((a, b) => b.score - a.score);
    // Sometimes one hand is reported twice. Keep the surer one.
    const hands = seen.filter((s, i) => !seen.slice(0, i).some((o) => Math.hypot((o.cx - s.cx) * aspect, o.cy - s.cy) < o.palm * (o.side === s.side ? 1 : 0.45)));

    // Match by palm position, which stays calm while fingers move. Closest first, so hands don't swap.
    const pairs = [];
    hands.forEach((s) => this.list.forEach((h) => {
      const gone = Math.min(0.2, time - h.time);
      const c = { x: (h.raw[WRIST].x + h.raw[MIDDLE_BASE].x) / 2 + h.vx * gone, y: (h.raw[WRIST].y + h.raw[MIDDLE_BASE].y) / 2 + h.vy * gone };
      pairs.push({ s, h, d: Math.hypot((s.cx - c.x) * aspect, s.cy - c.y) + (s.side && h.side && s.side !== h.side ? 0.12 : 0) });
    }));
    pairs.sort((p, q) => p.d - q.d);
    const used = new Set();
    for (const { s, h, d } of pairs) {
      if (d > 0.5 || used.has(s) || used.has(h)) continue;
      used.add(s).add(h);
      h.aspect = aspect;
      h.take(s, time);
    }
    for (const s of hands) if (!used.has(s)) { const h = new Hand(`hand${this.nextId++}`, s, time); h.aspect = aspect; this.list.push(h); }
  }

  // The hands as they should be drawn at this moment.
  read(timeMs) {
    this.list = this.list.filter((h) => timeMs - h.time * 1000 <= LOST_AFTER);
    return this.list.map((h) => h.at(timeMs / 1000));
  }
}
