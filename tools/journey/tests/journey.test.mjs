import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { hasClang, json, LLVM, load, ROOT } from './load.mjs';

const DATA = json('journey/data.json');
const { build, TYPES, STACK_ENTRY } = load('journey/model.js', 'build, TYPES, STACK_ENTRY', { DATA });
const TIME_STAMP = 8, noClang = !hasClang && 'needs Clang on Windows';

test('the small processor returns what the real programs returned', () => {
  for (const type of Object.keys(TYPES)) { const model = build(type, {}); assert.equal(model.result, DATA[type].exit, type); assert.equal(model.text.code, DATA[type].code, type); }
});

test('the small processor agrees with the real one after every instruction', { skip: noClang }, () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'journey-test-')), stepper = path.join(folder, 'stepper.exe');
  try {
    const made = spawnSync(path.join(LLVM, 'clang++.exe'), ['-std=c++23', '-O1', path.join(ROOT, 'tests', 'stepper.cpp'), '-o', stepper], { encoding: 'utf8' }); assert.equal(made.status, 0, made.stderr);
    for (const type of Object.keys(TYPES)) {
      // Windows can hold on to a program for a moment after it ended, so each one gets its own file.
      const exe = path.join(folder, type + '.exe'); fs.writeFileSync(exe, Buffer.from(DATA[type].exe, 'base64')); const model = build(type, {}), rows = spawnSync(stepper, [exe], { encoding: 'utf8' }).stdout.trim().split('\n').map(line => JSON.parse(line)); assert.equal(rows.length, model.prog.length, type);
      const big = text => BigInt(`0x${text}`), shift = big(rows[0].rsp) - BigInt(STACK_ENTRY), wrote = new Set(), known = new Map();
      rows.forEach((row, i) => {
        const { r, x, w } = model.snaps[i], place = v => v - shift, at = `${type}, before ${model.prog[i].text}`;
        // Stack and program lie somewhere else on every run, so addresses in them are moved first.
        const same = (real, ours) => real === ours || place(real) === ours || real - big(row.base) + 0x140000000n === ours;
        assert.equal(Number(big(row.rip)), model.prog[i].addr, at); assert.equal(place(big(row.rsp)), r.rsp, at); assert.equal(big(row.xmm0), x.xmm0, at); assert.equal(big(row.xmm1), x.xmm1, at);
        for (const [name, mask] of known) assert.ok((big(row[name]) & mask) === (r[name] & mask) || same(big(row[name]), r[name]), `${name}, ${at}`);
        for (const a of wrote) { const real = row.mem[a - Number(place(big(row.rsp))) + 48]; if (real !== undefined && type !== 'pointer') assert.equal(real, w.get(a), `byte ${a.toString(16)}, ${at}`); }
        const { ev } = model.snaps[i], { op, args } = model.prog[i];
        // Writing `al` or `cl` leaves the rest of the register as it was, and nobody knows what that is.
        for (const name of ['rax', 'rcx']) if (ev.regsOut.has(name)) known.set(name, /^[ac]l\b/.test(args) ? known.get(name) ?? 0xFFn : 0xFFFFFFFFFFFFFFFFn);
        // `push` and `pop` only make room here, so they carry whatever was there before.
        if (op === 'pop') known.delete(args);
        if (op !== 'push') for (const { a, n } of ev.writes) for (let q = 0; q < n; q++) wrote.add(a + q);
      });
    }
  } finally { fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 }); }
});

const EDITS = [['int', { apples: -5 }], ['int', { apples: 2147483646 }], ['char', { letter: "'" }], ['bool', { is_open: false }], ['float', { price: -19.99 }], ['double', { first: 1e-300 }], ['double', { first: -7.5 }], ['pointer', { score: -100 }], ['array', { 'marks[0]': -1, 'marks[3]': 99999, index: 0 }], ['struct', { 'hero.grade': 'Z', 'hero.score': -3, 'hero.level': 32000 }], ['string', { word: 'Caf\u00e9!', index: 3 }], ['string', { word: 'a"b\\c' }], ['image', { row: 0, column: 3, 'picture[3].red': 1 }], ['sound', { moment: 7, 'wave[14]': 32767, 'wave[15]': -32768 }], ['video', { frame: 0, pixel: 0, 'film[0][0]': 99 }]];
test('edited values give the same .exe as a real compiler', { skip: noClang }, () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'journey-test-'));
  try {
    for (const [nth, [type, values]] of EDITS.entries()) {
      const model = build(type, values), name = `${type} ${JSON.stringify(values)}`; fs.writeFileSync(path.join(folder, 'edit.cpp'), model.text.code);
      const made = spawnSync(path.join(LLVM, 'clang++.exe'), ['-std=c++23', '-O0', '-fno-stack-protector', '-c', 'edit.cpp', '-o', 'edit.obj'], { cwd: folder, encoding: 'utf8' }); assert.equal(made.status, 0, made.stderr);
      spawnSync(path.join(LLVM, 'lld-link.exe'), ['edit.obj', '-entry:main', '-subsystem:console', '-nodefaultlib', '-alternatename:_fltused=main', `-out:edit${nth}.exe`], { cwd: folder });
      const real = new Uint8Array(fs.readFileSync(path.join(folder, `edit${nth}.exe`))), ours = Uint8Array.from(model.exe), from = model.pe.pe + TIME_STAMP; real.fill(0, from, from + 4); ours.fill(0, from, from + 4);
      assert.equal(spawnSync(path.join(folder, `edit${nth}.exe`)).status | 0, model.result, name); assert.equal(Buffer.compare(Buffer.from(real), Buffer.from(ours)), 0, name);
    }
  } finally { fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 }); }
});
