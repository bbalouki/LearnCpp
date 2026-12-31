// Runs the measurements again on this computer. Needs Windows and Clang, and takes about a minute.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), CACHE = path.join(HERE, '..', '.build'), exe = path.join(CACHE, 'measure.exe');
const clang = path.join(process.env.LLVM_BIN ?? 'C:/Program Files/LLVM/bin', 'clang++.exe');
fs.mkdirSync(CACHE, { recursive: true });
// Vector instructions are off, so that every version of a loop does the same amount of work.
const made = spawnSync(clang, ['-std=c++23', '-O2', '-fno-vectorize', '-fno-slp-vectorize', path.join(HERE, 'measure.cpp'), '-o', exe], { stdio: 'inherit' });
if (made.status !== 0) process.exit(1);
const ran = spawnSync(exe, [], { encoding: 'utf8' });
if (ran.status !== 0) throw new Error('The measurement did not finish.');
fs.writeFileSync(path.join(HERE, 'measured.json'), `${JSON.stringify(JSON.parse(ran.stdout))}\n`);
console.log(ran.stdout);
