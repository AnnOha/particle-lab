// Finds hands in camera pictures on a background thread, so the animation never waits for it.
import { FilesetResolver, HandLandmarker } from './lib/vision/vision_bundle.mjs';

const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
let marker = null;
let count = 0;
let light = 1;
const tiny = new OffscreenCanvas(16, 12);
const pen = tiny.getContext('2d', { willReadFrequently: true });

async function load() {
  const files = await FilesetResolver.forVisionTasks(new URL('lib/vision/wasm', import.meta.url).href, true);
  // A lower limit than the default keeps hold of blurred, turned and dimly lit hands.
  const sure = 0.3;
  // The processor, not the graphics chip: on a laptop the chip is busy drawing the lab, which made
  // hand finding jump between 20 and 280 ms and halved the frame rate.
  marker = await HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 2,
    minHandDetectionConfidence: sure, minHandPresenceConfidence: sure, minTrackingConfidence: sure,
  });
}

// Average brightness, 0 to 1, so the page can ask for more light.
function measureLight(frame) {
  pen.drawImage(frame, 0, 0, 16, 12);
  const d = pen.getImageData(0, 0, 16, 12).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
  return sum / (d.length / 4) / 255;
}

onmessage = async ({ data }) => {
  if (data.type === 'load') {
    try { await load(); postMessage({ type: 'ready' }); } catch (e) { postMessage({ type: 'failed', message: String(e?.message ?? e) }); }
    return;
  }
  let took = 0;
  let result = { landmarks: [], worldLandmarks: [], handedness: [] };
  try {
    if (count++ % 20 === 0) light = measureLight(data.frame);
    const start = performance.now();
    const { landmarks, worldLandmarks, handedness } = marker.detectForVideo(data.frame, data.time);
    result = { landmarks, worldLandmarks, handedness };
    took = performance.now() - start;
  } catch (e) { console.error(e); }
  data.frame.close();
  postMessage({ type: 'hands', result, light, took, time: data.time });
};
