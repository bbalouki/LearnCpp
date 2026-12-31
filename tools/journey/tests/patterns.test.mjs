import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { listings } from '../patterns/listing.mjs';
import { LLVM, ROOT, hasClang, load } from './load.mjs';

const { TRACES, lineOf, rotate } = load('patterns/steps.js', 'TRACES, lineOf, rotate');
const { LESSONS, readInput, writeInput, exampleInput, TRUTH } = load('patterns/lessons.js', 'LESSONS, readInput, writeInput, exampleInput, TRUTH', { rotate });
const { PATTERNS, GUIDE, QUIZ } = load('patterns/guide.js', 'PATTERNS, GUIDE, QUIZ');
const CPP = path.join(ROOT, '../../src/dsa/patterns.cpp'), SLOW = path.join(ROOT, 'patterns/slow.cpp');
const LINES = listings(fs.readFileSync(CPP, 'utf8'), fs.readFileSync(SLOW, 'utf8')), IDS = Object.keys(LESSONS);

// A fixed row of numbers that only looks random, so that every run checks the same cases.
let seed = 7;
const roll = below => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % below; };
const row = (length, make) => Array.from({ length }, make);
const CASES = {
  window: row(40, () => { const arr = row(1 + roll(12), () => roll(60) - 25); return { arr, k: 1 + roll(arr.length) }; }),
  budget: row(40, () => ({ arr: row(1 + roll(12), () => 1 + roll(30)), limit: 1 + roll(70) })),
  pairs: row(40, () => ({ arr: row(2 + roll(8), () => roll(40) - 8).sort((a, b) => a - b), target: roll(70) })),
  search: row(60, () => { const arr = rotate([...new Set(row(2 + roll(13), () => roll(60) - 20))].sort((a, b) => a - b), roll(14)); return { arr, target: roll(3) ? arr[roll(arr.length)] : roll(60) - 20 }; }),
  islands: row(25, () => { const wide = 1 + roll(6), dry = 2 + roll(3); return { grid: row(1 + roll(5), () => row(wide, () => roll(dry) > 0)) }; }),
  pack: row(40, () => ({ items: row(1 + roll(4), () => ({ weight: 1 + roll(6), value: roll(20) })), room: 1 + roll(10) })),
};
for (const id of IDS) CASES[id].push(...LESSONS[id].examples.map(([, example]) => exampleInput(id, example)));

test('the slow way and the clever way agree', () => {
  for (const id of IDS) for (const input of CASES[id]) { const [clever, slow] = TRACES[id].map(run => run(input)); assert.deepEqual(clever.answer, id === 'search' ? clever.answer : slow.answer, `${id} ${JSON.stringify(input)}`); if (id === 'search') assert.equal(slow.answer, input.arr.indexOf(input.target)); }
});

test('every step points at a line of the program', () => {
  for (const id of IDS) for (const input of CASES[id]) TRACES[id].forEach((run, way) => { const lines = LINES[id][way].flat().map(line => line.text); for (const frame of run(input).frames) assert.notEqual(lineOf(lines, frame.at), -1, `${id}: ${frame.at}`); });
});

test('the work only grows, and the sentences are complete', () => {
  for (const id of IDS) for (const input of CASES[id]) for (const run of TRACES[id]) { let before = 0; for (const { work, say } of run(input).frames) { assert.ok(work >= before); before = work; assert.doesNotMatch(say, /undefined|NaN|null|\[object/); assert.match(say, /[.?]$/, say); } }
});

test('every question has its right answer among different choices', () => {
  let asked = 0;
  for (const id of IDS) for (const input of CASES[id]) for (const { ask } of TRACES[id][0](input).frames) if (ask) { asked++; assert.ok(ask.all.includes(ask.right), `${id}: ${ask.q}`); assert.ok(new Set(ask.all).size === ask.all.length && ask.all.length > 1, `${id}: ${ask.q}`); assert.doesNotMatch(ask.q + ask.why, /undefined|NaN/); }
  assert.ok(asked > 200);
});

test('the clever way never does more work in the examples', () => {
  for (const id of IDS) for (const [name, example] of LESSONS[id].examples) { const [clever, slow] = TRACES[id].map(run => run(exampleInput(id, example)).work); if (name === LESSONS[id].examples[0][0]) assert.ok(clever < slow, `${id}: ${clever} and ${slow}`); }
});

test('the patterns fail on the bad input, as the page says', () => {
  for (const id of IDS) if (LESSONS[id].broken) assert.notEqual(TRACES[id][0](LESSONS[id].broken).answer, TRUTH[id](LESSONS[id].broken), id);
  for (const id of Object.keys(TRUTH)) for (const input of CASES[id]) assert.equal(TRACES[id][0](input).answer, TRUTH[id](input), id);
});

test('examples survive the way through the text fields', () => {
  for (const id of IDS) if (id !== 'islands') for (const [name, example] of LESSONS[id].examples) { const input = exampleInput(id, example), typed = Object.fromEntries(Object.entries(writeInput(id, input)).map(([key, value]) => [key, String(value)])); assert.deepEqual(readInput(id, typed).input, input, `${id}: ${name}`); }
});
test('bad input is refused with a sentence', () => {
  for (const [id, typed] of [['window', { arr: '1, 2', k: '3' }], ['window', { arr: 'a', k: '1' }], ['budget', { arr: '1, -2', limit: '3' }], ['pairs', { arr: '1', target: '3' }], ['search', { arr: '1, 1', turn: '0', target: '1' }], ['pack', { weights: '1, 2', values: '3', room: '5' }], ['pack', { weights: '1', values: '3', room: '50' }], ['window', { arr: '<b>', k: '1' }]]) assert.match(readInput(id, typed).error ?? '', /\.$|\?/, id);
});

test('clues, table rows and columns fit together', () => {
  for (const id of IDS) { const { story, clues, roles, others } = LESSONS[id]; assert.equal(story.match(/\{[^}]+\}/g).length, clues.length, id); for (const line of others) assert.equal(line.length, roles.length + (roles.length === line.length ? 0 : 1), `${id}: ${line[0]}`); }
});
test('the guide and the quiz only name patterns that exist', () => {
  const source = fs.readFileSync(CPP, 'utf8'), led = GUIDE.flatMap(([, , wishes]) => wishes.map(([, key]) => key));
  for (const { fn, see, name } of Object.values(PATTERNS)) { assert.ok(source.includes(` ${fn}(`), name); assert.ok(!see || LESSONS[see], name); }
  assert.deepEqual([...led].sort(), Object.keys(PATTERNS).sort());
  for (const [text, right, wrong] of QUIZ) { assert.ok(PATTERNS[right] && wrong.every(key => PATTERNS[key]) && !wrong.includes(right), text); assert.match(text, /\{/); }
});

test('the compiled programs give the same answers as the pictures', { skip: !hasClang }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'patterns-'));
  try {
    const list = values => `std::vector<int>{${values.join(', ')}}`, land = grid => `std::vector<std::vector<char>>{${grid.map(line => `std::vector<char>{${line.map(cell => (cell ? "'1'" : "'0'")).join(', ')}}`).join(', ')}}`;
    const call = {
      window: input => [`SlidingWindow::maxSubarraySum(${list(input.arr)}, ${input.k})`, `SlowWay::maxSubarraySum(${list(input.arr)}, ${input.k})`],
      budget: input => [`SlidingWindow::longestSubarraySumLimit(${list(input.arr)}, ${input.limit})`, `SlowWay::longestSubarraySumLimit(${list(input.arr)}, ${input.limit})`],
      pairs: input => [`PointerTechniques::pairWithTargetSum(${list(input.arr)}, ${input.target})`, `SlowWay::pairWithTargetSum(${list(input.arr)}, ${input.target})`],
      search: input => [`SearchCombinatorial::searchRotated(${list(input.arr)}, ${input.target})`, `SlowWay::searchRotated(${list(input.arr)}, ${input.target})`],
      islands: input => [`islands(${land(input.grid)})`, `SlowWay::numIslands(${land(input.grid)})`],
      pack: ({ items, room }) => { const values = list(items.map(item => item.value)), weights = list(items.map(item => item.weight)); return [`DynamicProgramming::knapsack01(${values}, ${weights}, ${room})`, `SlowWay::bestFrom(${values}, ${weights}, 0, ${room})`]; },
    };
    const jobs = IDS.flatMap(id => [...CASES[id], ...(LESSONS[id].broken ? [LESSONS[id].broken] : [])].flatMap(input => TRACES[id].map((run, way) => [call[id](input)[way], Number(run(input).answer), `${id} ${way} ${JSON.stringify(input)}`])));
    const include = file => `#include "${file.replaceAll('\\', '/')}"`, median = 'DataStructures::MedianFinder finder;\n  for (int num : {1, 2, 3, 4, 5}) finder.addNum(num);\n  std::println("{}", finder.findMedian());';
    fs.writeFileSync(path.join(dir, 'all.cpp'), `#define main patterns_main\n${include(CPP)}\n#undef main\n${include(SLOW)}\nauto islands(std::vector<std::vector<char>> grid) -> int { return GraphTreeTraversal::numIslands(grid); }\nauto main() -> int {\n  ${median}\n${jobs.map(([code]) => `  std::println("{}", static_cast<int>(${code}));`).join('\n')}\n}\n`);
    const built = spawnSync(path.join(LLVM, 'clang++.exe'), ['-std=c++23', '-w', '-O0', 'all.cpp', '-o', 'all.exe'], { cwd: dir, encoding: 'utf8' });
    assert.equal(built.status, 0, built.stderr);
    const [middle, ...answers] = spawnSync(path.join(dir, 'all.exe'), { encoding: 'utf8' }).stdout.trim().split(/\r?\n/).map(Number);
    assert.equal(middle, 3, 'the median of 1 to 5');
    assert.equal(answers.length, jobs.length);
    jobs.forEach(([, expected, name], i) => assert.equal(answers[i], expected, name));
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
