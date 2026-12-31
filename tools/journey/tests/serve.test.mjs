import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { hasClang, ROOT } from './load.mjs';

const PORT = 18123, HOST = `127.0.0.1:${PORT}`; let child, key;
const ask = (where, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port: PORT, path: where, method, agent: false, headers: { host: HOST, ...headers } }, res => { let text = ''; res.on('data', part => { text += part; }); res.on('end', () => resolve({ status: res.statusCode, text })); });
  req.on('error', reject); req.end(body);
});

before(async () => {
  child = spawn(process.execPath, [path.join(ROOT, 'serve.mjs')], { env: { ...process.env, PORT: String(PORT) } });
  await new Promise((resolve, reject) => { child.stdout.once('data', resolve); child.stderr.once('data', text => reject(new Error(String(text)))); });
  key = JSON.parse((await ask('/api/hello')).text).key;
});
after(() => { child.kill(); });

test('it shows the pages', async () => assert.match((await ask('/program-lab.html')).text, /<title>Program lab/));
test('a foreign name for this computer is refused', async () => assert.equal((await ask('/api/hello', { headers: { host: 'evil.example' } })).status, 403));
test('a foreign website is refused', async () => {
  assert.equal((await ask('/api/hello', { headers: { origin: 'http://evil.example' } })).status, 403);
  assert.equal((await ask('/api/hello', { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
});
test('nothing runs without the key', async () => assert.equal((await ask('/api/record', { method: 'POST', body: '{"code":"int main() {}"}' })).status, 403));
test('files outside docs stay hidden', async () => { for (const where of ['/../Readme.md', '/..%2fReadme.md', '/..%5cReadme.md', '/..%2f..%2ftools%2fjourney%2fbuild.mjs']) assert.equal((await ask(where)).status, 404, where); });
test('too much code is refused', async () => assert.equal((await ask('/api/record', { method: 'POST', headers: { 'x-journey-key': key }, body: 'x'.repeat(200_000) }).catch(() => ({ status: 422 }))).status, 422));
test('it records a program', { skip: !hasClang && 'needs Clang on Windows' }, async () => {
  const { status, text } = await ask('/api/record', { method: 'POST', headers: { 'x-journey-key': key }, body: JSON.stringify({ code: 'int main() {\n    int num{20};\n    return num + 1;\n}\n' }) });
  assert.equal(status, 200, text); assert.equal(JSON.parse(text).end.code, 21);
});
