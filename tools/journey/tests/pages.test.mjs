import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ROOT } from './load.mjs';

const DOCS = path.join(ROOT, '..', '..', 'docs'), PAGES = ['index.html', 'code-to-cpu.html', 'program-lab.html', 'pattern-lab.html', 'speed-lab.html', 'memory-layout.html'];

test('the pages in docs match their sources', () => {
  const ran = spawnSync(process.execPath, [path.join(ROOT, 'build.mjs'), '--check'], { encoding: 'utf8' });
  assert.equal(ran.status, 0, ran.stderr);
});

test('every link between the pages leads somewhere', () => {
  for (const page of PAGES) for (const [, to] of fs.readFileSync(path.join(DOCS, page), 'utf8').matchAll(/<a[^>]* href="([\w-]+\.html)[^"]*"/g)) assert.ok(fs.existsSync(path.join(DOCS, to)), `${page} links to ${to}`);
});

test('the pages load nothing from other servers', () => {
  for (const page of PAGES) assert.doesNotMatch(fs.readFileSync(path.join(DOCS, page), 'utf8'), /(src|url\()=?["'(]?https?:|<link[^>]+href="http|@import/);
});
