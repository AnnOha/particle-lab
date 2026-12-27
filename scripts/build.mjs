// Packs the lab into the folder "dist", so any plain web host can show it, for example GitHub Pages.
import { cp, mkdir, rm, writeFile, copyFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), DIST = join(ROOT, 'dist');
// Only the parts of each library that the lab really loads, together with their licences.
const LIBRARIES = {
  three: ['three', { 'build/three.module.js': 'three.module.js', 'build/three.core.js': 'three.core.js', LICENSE: 'LICENSE' }],
  vision: ['@mediapipe/tasks-vision', { 'vision_bundle.mjs': 'vision_bundle.mjs', 'wasm/vision_wasm_module_internal.js': 'wasm/vision_wasm_module_internal.js', 'wasm/vision_wasm_module_internal.wasm': 'wasm/vision_wasm_module_internal.wasm', LICENSE: 'LICENSE', NOTICE: 'NOTICE' }],
  font: ['@fontsource-variable/geologica', { 'files/geologica-latin-wght-normal.woff2': 'geologica-latin-wght-normal.woff2', LICENSE: 'LICENSE' }],
};

await rm(DIST, { recursive: true, force: true });
await cp(join(ROOT, 'public'), DIST, { recursive: true });
for (const [folder, [name, files]] of Object.entries(LIBRARIES)) for (const [from, to] of Object.entries(files)) {
  const target = join(DIST, 'lib', folder, to);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(join(ROOT, 'node_modules', name, from), target);
}
await writeFile(join(DIST, '.nojekyll'), ''); // GitHub Pages should serve the files exactly as they are
console.log('The website is ready in the folder "dist".');
