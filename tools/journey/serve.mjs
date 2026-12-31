// Shows the pages on this computer and records the programs that people type in.
// It runs whatever code it is given, so only this computer and only these pages may ask.
import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.join(HERE, '..', '..', 'docs');
const PORT = Number(process.env.PORT ?? 8123);
const MAX_CODE_BYTES = 100_000;
const MAX_WAIT_MS = 150_000;
const KEY = randomBytes(24).toString('hex');
const KIND_BY_ENDING = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff': 'font/woff' };
let busy = false;

const send = (res, status, kind, body) => { res.writeHead(status, { 'Content-Type': kind, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Cross-Origin-Resource-Policy': 'same-origin' }); res.end(body); };
const json = (res, status, value) => send(res, status, KIND_BY_ENDING['.json'], JSON.stringify(value));

// A foreign website can point its own name at this computer. The Host header gives it away.
const isLocal = req => [`127.0.0.1:${PORT}`, `localhost:${PORT}`].includes(req.headers.host);
const isOwnPage = req => (!req.headers.origin || req.headers.origin === `http://${req.headers.host}`) && [undefined, 'same-origin'].includes(req.headers['sec-fetch-site']);
const hasKey = req => { const given = Buffer.from(String(req.headers['x-journey-key'] ?? '')), real = Buffer.from(KEY); return given.length === real.length && timingSafeEqual(given, real); };

function readBody(req) {
  return new Promise((resolve, reject) => {
    const parts = []; let size = 0;
    req.on('data', part => { size += part.length; if (size > MAX_CODE_BYTES) { reject(new Error('That is too much code for the lab.')); req.pause(); } else parts.push(part); });
    req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
    req.on('error', reject);
  });
}

// The recording runs in a process of its own, so the pages stay quick meanwhile.
function recordApart(code) {
  return new Promise((resolve, reject) => {
    const folder = fs.mkdtempSync(path.join(process.env.JOURNEY_WORK ?? os.tmpdir(), 'journey-'));
    const child = spawn(process.execPath, [path.join(HERE, 'recorder', 'record-one.mjs'), folder], { windowsHide: true, timeout: MAX_WAIT_MS });
    let out = '', bad = '';
    child.stdout.setEncoding('utf8').on('data', t => { out += t; });
    child.stderr.setEncoding('utf8').on('data', t => { bad += t; });
    child.on('error', reject);
    child.on('close', status => { fs.rm(folder, { recursive: true, force: true, maxRetries: 5 }, () => { if (status === 0) resolve(out); else reject(new Error(bad.trim() || 'The recording took too long.')); }); });
    child.stdin.end(code);
  });
}

async function answer(req, res) {
  if (!isLocal(req)) return json(res, 403, { error: 'Only this computer may use the helper.' });
  const where = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname);
  if (where === '/api/hello') return isOwnPage(req) ? json(res, 200, { key: KEY }) : json(res, 403, { error: 'Not from this page.' });
  if (where === '/api/record') {
    if (req.method !== 'POST' || !isOwnPage(req) || !hasKey(req)) return json(res, 403, { error: 'Reload the page and try again.' });
    if (busy) return json(res, 409, { error: 'Another recording is still running.' });
    busy = true;
    res.setHeader('Connection', 'close');
    try { const { code } = JSON.parse(await readBody(req)); if (typeof code !== 'string' || !code.trim()) throw new Error('There is no code to run.'); send(res, 200, KIND_BY_ENDING['.json'], await recordApart(code)); }
    catch (error) { json(res, 422, { error: error.message }); }
    finally { busy = false; }
    return undefined;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Not possible here.' });
  const file = path.join(DOCS, where.endsWith('/') ? `${where}index.html` : where), kind = KIND_BY_ENDING[path.extname(file)];
  if (!path.resolve(file).startsWith(path.resolve(DOCS) + path.sep) || !kind || !fs.existsSync(file)) return send(res, 404, 'text/plain; charset=utf-8', 'There is no such page.');
  return send(res, 200, kind, fs.readFileSync(file));
}

const server = http.createServer((req, res) => { answer(req, res).catch(() => { if (!res.headersSent) json(res, 400, { error: 'The helper did not understand that.' }); }); });
server.on('error', error => { console.error(error.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Set PORT to another number.` : error.message); process.exit(1); });
server.listen(PORT, '127.0.0.1', () => console.log(`Open http://127.0.0.1:${PORT}/program-lab.html\nStop it with Ctrl+C.`));
