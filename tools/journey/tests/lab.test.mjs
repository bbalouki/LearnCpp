import assert from 'node:assert/strict';
import test from 'node:test';
import { hasClang, json, load } from './load.mjs';

const recordings = json('lab/recordings.json');
const { Trace } = load('lab/trace.js', 'Trace');
const { LESSONS } = load('lab/lessons.js', 'LESSONS');
const { isRecording } = load('lab/check.js', 'isRecording');
const open = name => new Trace(recordings[name]);
const lines = trace => trace.stops.map(s => s.line);
const story = trace => trace.stops.slice(1).flatMap((s, k) => trace.changes(trace.stops[k].i, s.i).map(c => `${c.name}: ${c.was} -> ${c.now}`));
const warnings = trace => trace.stops.slice(1).flatMap((s, k) => trace.warnings(trace.stops[k].i, s.i));

test('every lesson has a recording, and every recording a lesson', () => {
  assert.deepEqual(Object.keys(LESSONS).sort(), Object.keys(recordings).sort());
});

test('a loop visits its body five times', () => {
  const trace = open('loop');
  assert.equal(lines(trace).filter(line => line === 5).length, 5);
  assert.deepEqual(story(trace).filter(s => s.startsWith('sum')), ['sum: null -> 0', 'sum: 0 -> 1', 'sum: 1 -> 3', 'sum: 3 -> 6', 'sum: 6 -> 10', 'sum: 10 -> 15']);
});

test('recursion piles up frames and takes them off again', () => {
  const trace = open('recursion'), depth = trace.stops.map(s => trace.frames[s.i].length);
  assert.equal(Math.max(...depth), 5);
  assert.deepEqual(trace.stops.map((s, k) => trace.returned(k)?.text).filter(Boolean), ['1', '2', '6', '24']);
});

test('a growing vector gives every old block back', () => {
  const { blocks } = open('vector');
  assert.deepEqual(blocks.map(b => b.size), [4, 8, 12, 16, 24]);
  assert.ok(blocks.every(b => b.died < Infinity));
});

test('a moved unique_ptr is empty and its block stays', () => {
  const trace = open('unique');
  assert.ok(story(trace).some(s => /^first\.owns: 0x\w+ -> null$/.test(s)));
  assert.equal(trace.blocks.length, 1);
});

test('correct programs raise no warning', () => {
  for (const [name, [group]] of Object.entries(LESSONS)) if (group !== 3) assert.deepEqual(warnings(open(name)), [], name);
});

for (const [name, kind] of [['overflow', 'stray'], ['uninitialised', 'unset'], ['dangling', 'gone'], ['after_free', 'freed'], ['null', 'null']]) {
  test(`the mistake in "${name}" is noticed`, () => assert.ok(warnings(open(name)).some(w => w.kind === kind), JSON.stringify(warnings(open(name)))));
}

test('values deep in a full stack are known', () => {
  assert.deepEqual(story(open('runaway')).filter(s => s.startsWith('depth')).at(-1), 'depth: null -> 10');
});

test('every stored recording passes the check', () => { for (const [name, recording] of Object.entries(recordings)) assert.ok(isRecording(recording), name); });

test('a doctored recording is refused', () => {
  const evil = '<img src=x onerror=alert(1)>', change = edit => { const copy = structuredClone(recordings.loop); edit(copy); return copy; };
  for (const edit of [r => { r.functions[0].lines[1][1] = evil; }, r => { r.steps[2].h = evil; }, r => { r.steps[0].r.rax = evil; }, r => { Object.values(r.ins)[0][0] = evil; }, r => { r.end.code = evil; }, r => { r.functions[0].scope[1][1] = [99]; }, r => { r.steps = []; }, r => { delete r.types; }]) assert.equal(isRecording(change(edit)), false, edit.toString());
  for (const junk of [null, 5, [], {}]) assert.equal(isRecording(junk), false);
});

test('recordings hold no private folder names', () => {
  assert.doesNotMatch(JSON.stringify(recordings), /AppData|Documents|[A-Z]:\\\\Users\\\\(?!Public)/);
});

test('a new recording behaves like the stored one', { skip: !hasClang && 'needs Clang on Windows' }, async () => {
  const { record } = await import('../recorder/record.mjs'), fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'journey-test-'));
  try { const again = new Trace(record(recordings.vector.code, folder)); assert.deepEqual(lines(again), lines(open('vector'))); assert.equal(again.rec.end.code, 50); }
  finally { fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 }); }
});

test('a compile error names the line and not the folder', { skip: !hasClang && 'needs Clang on Windows' }, async () => {
  const { record, CompileError } = await import('../recorder/record.mjs'), fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'journey-test-'));
  try { assert.throws(() => record('int main() { return nothing; }\n', folder), error => error instanceof CompileError && /program\.cpp:1:/.test(error.message) && !error.message.includes(folder)); }
  finally { fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 }); }
});
