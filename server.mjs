// Small local file server. Browsers only allow the webcam on https or localhost.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT) || 4173;
const FOLDERS = [
  ['/lib/three/', join(ROOT, 'node_modules/three/build/')],
  ['/lib/vision/', join(ROOT, 'node_modules/@mediapipe/tasks-vision/')],
  ['/lib/font/', join(ROOT, 'node_modules/@fontsource-variable/geologica/files/')],
  ['/', join(ROOT, 'public/')],
];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

async function answer(req, res) {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const [prefix, folder] = FOLDERS.find(([p]) => path.startsWith(p));
    const file = normalize(join(folder, path.slice(prefix.length)));
    if (!file.startsWith(normalize(folder)) || file.includes('\0')) throw new Error('outside folder');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
}

const ADDRESS = `http://localhost:${PORT}`;
// With --open, the browser is opened only once the lab is really ready.
const openBrowser = () => { if (process.argv.includes('--open')) spawn('cmd', ['/c', 'start', '', ADDRESS], { stdio: 'ignore', windowsHide: true }); };

const server = createServer(answer);
server.on('error', async (e) => {
  if (e.code !== 'EADDRINUSE') { console.error(e.message); process.exit(1); }
  const page = await fetch(ADDRESS).then((r) => r.text(), () => '');
  if (page.includes('<title>Particle Lab</title>')) {
    console.log(`The lab is already running at ${ADDRESS}`);
    openBrowser();
  } else {
    console.error(`Another program is using port ${PORT}. Close it, then start the lab again.`);
    process.exitCode = 1;
  }
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Particle lab: ${ADDRESS}  (keep this window open while you use it)`);
  openBrowser();
  // Some browsers look for "localhost" on the newer IPv6 address first.
  createServer(answer).on('error', () => {}).listen(PORT, '::1');
});
