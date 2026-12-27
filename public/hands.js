// Webcam + Google MediaPipe hand tracking. Video is processed in this browser and never sent anywhere.
import { HandTracker } from './gestures.js';

// Finding hands takes about 85 ms per picture on a laptop, so two finders take turns.
const FINDERS = 2;
let ready = null; // kept for the next time the camera is turned on

function loadFinder() {
  return new Promise((resolve, reject) => {
    const worker = new Worker('./hand-worker.js', { type: 'module' });
    const fail = (message) => { worker.terminate(); reject(new Error(message)); };
    worker.onerror = (e) => fail(e.message || 'Hand tracking worker failed');
    worker.onmessage = ({ data }) => (data.type === 'ready' ? resolve(worker) : fail(data.message));
    worker.postMessage({ type: 'load' });
  });
}

async function loadFinders() {
  ready ??= Promise.allSettled(Array.from({ length: FINDERS }, loadFinder)).then((all) => {
    const workers = all.filter((a) => a.status === 'fulfilled').map((a) => a.value);
    if (workers.length) return workers; // one is enough to play
    ready = null;
    throw all[0].reason;
  });
  return ready;
}

// What the person can do when tracking struggles, or '' when all is well.
function adviceFor(hands, light, lostFor) {
  if (!hands.length) return lostFor < 2500 ? '' : light < 0.16 ? 'It is too dark to see your hand. Turn on a light.' : 'Show your whole hand to the camera.';
  if (hands.some((h) => h.marks.some((p) => p.x < -0.02 || p.x > 1.02 || p.y < -0.02 || p.y > 1.02))) return 'Move your hand toward the middle.';
  if (hands.every((h) => h.palm < 0.09)) return 'Move your hand a little closer.';
  return '';
}

export async function startHands(video) {
  // Hand finding shrinks pictures to about 200 pixels anyway, so a bigger picture only costs time.
  // Wide, like the screen, so your hand can reach every corner.
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 30 }, facingMode: 'user' }, audio: false })
    .catch((e) => { if (e.name !== 'OverconstrainedError') throw e; return navigator.mediaDevices.getUserMedia({ video: true, audio: false }); });
  try {
    const workers = await loadFinders();
    video.srcObject = stream;
    await video.play();
    const tracker = new HandTracker();
    const free = [...workers];
    let [waiting, running] = [null, true];
    let light = 1;
    let sentAt = 0;
    let seenAt = performance.now();
    let shown = 0;

    const send = (taken) => {
      if (!free.length) { waiting = taken; return; } // the newest picture goes out as soon as a finder is free
      waiting = null;
      const worker = free.shift();
      const time = sentAt = Math.max(sentAt + 1, taken);
      createImageBitmap(video).then((frame) => worker.postMessage({ type: 'frame', frame, time }, [frame]), () => { free.push(worker); });
    };
    // Called once for every new camera picture. captureTime is when the camera really took it.
    const onPicture = (now, info) => {
      if (!running) return;
      const taken = info.captureTime ?? now;
      send(now - taken < 200 && taken <= now ? taken : now);
      video.requestVideoFrameCallback(onPicture);
    };
    video.requestVideoFrameCallback(onPicture);
    for (const worker of workers) {
      worker.onmessage = ({ data }) => {
        if (!free.includes(worker)) free.push(worker); // it may still finish a picture from before a restart
        if (!running) return;
        if (waiting !== null) send(waiting);
        if (data.time <= shown) return; // the other finder already delivered a newer picture
        light = data.light;
        shown = data.time;
        if (data.result.landmarks.length) seenAt = performance.now();
        tracker.update(data.result, data.time, video.videoWidth / video.videoHeight);
      };
    }
    return {
      aspect: video.videoWidth / video.videoHeight,
      read: (now) => tracker.read(now),
      picture: () => shown, // changes with every picture that has been searched for hands
      advice: (now) => adviceFor(tracker.read(now), light, now - seenAt),
      stop() { running = false; stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; },
      onEnded(fn) { stream.getVideoTracks()[0].addEventListener('ended', fn); },
    };
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    throw e;
  }
}
