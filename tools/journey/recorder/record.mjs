// Compiles a C++ file with Clang, runs it in the recorder and returns one tidy recording.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, '..', '.build');
const LLVM = process.env.LLVM_BIN ?? 'C:/Program Files/LLVM/bin';
const tool = name => { const full = path.join(LLVM, `${name}.exe`); return fs.existsSync(full) ? full : name; };
const run = (name, args, more = {}) => spawnSync(name, args, { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true, ...more });

export const FLAGS = ['-std=c++23', '-O0', '-g', '-fno-stack-protector', '-fms-runtime-lib=dll'];
export class CompileError extends Error {}

export function recorderPath() {
  const exe = path.join(CACHE, 'recorder.exe'), source = path.join(HERE, 'recorder.cpp');
  if (fs.existsSync(exe) && fs.statSync(exe).mtimeMs > fs.statSync(source).mtimeMs) return exe;
  fs.mkdirSync(CACHE, { recursive: true });
  const made = run(tool('clang++'), ['-std=c++23', '-O2', source, '-o', exe, '-ldbghelp']);
  if (made.error) throw new Error('Clang was not found. Install LLVM, or set LLVM_BIN to its bin folder.');
  if (made.status !== 0) throw new Error(`The recorder did not build:\n${made.stderr}`);
  return exe;
}

function disassemble(exe, functions) {
  const instructions = {};
  for (const fn of functions) {
    const text = run(tool('llvm-objdump'), ['-d', '-C', '-M', 'intel', '--x86-asm-syntax=intel', `--start-address=${fn.lo}`, `--stop-address=${fn.hi}`, exe]).stdout ?? '';
    for (const line of text.split('\n')) {
      const m = line.match(/^\s*([0-9a-f]+): ((?:[0-9a-f]{2} )+)\s*\t(.*)$/);
      if (!m) continue;
      const [op, ...rest] = m[3].replace(/\s*#.*$/, '').trim().split(/\s+/);
      let args = rest.join(' '), target = 0, name = '';
      const jump = args.match(/^0x([0-9a-f]+) <(.*)>$/);
      if (jump) { target = parseInt(jump[1], 16); name = jump[2].replace(/\+0x[0-9a-f]+$/, ''); args = `0x${jump[1]}`; }
      const at = parseInt(m[1], 16), bytes = m[2].replace(/ /g, '');
      const rip = args.match(/\[rip ([+-]) 0x([0-9a-f]+)\]/);
      if (rip) target = at + bytes.length / 2 + (rip[1] === '-' ? -1 : 1) * parseInt(rip[2], 16);
      instructions[at] = [bytes, op, args, target, name];
    }
  }
  return instructions;
}

export function record(code, folder) {
  const recorder = recorderPath();
  fs.mkdirSync(folder, { recursive: true });
  // A fixed name keeps folder names of this computer out of the recording.
  const at = name => path.join(folder, name), exe = at('program.exe');
  for (const name of ['program.exe', 'program.pdb', 'raw.json', 'out.txt']) fs.rmSync(at(name), { force: true });
  fs.writeFileSync(at('program.cpp'), code);
  const made = run(tool('clang++'), [...FLAGS, '-fno-color-diagnostics', '-Wno-everything', '-include', path.join(HERE, 'unbuffered.hpp'), 'program.cpp', '-o', 'program.exe', '-Xlinker', '-dynamicbase:no', '-Xlinker', '-incremental:no'], { cwd: folder, timeout: 60000 });
  if (made.error) throw new Error('Clang was not found, or took too long.');
  if (/subsystem must be defined|undefined symbol: main\b/.test(made.stderr)) throw new CompileError('The program needs a function called main.');
  if (made.status !== 0) throw new CompileError(made.stderr.slice(0, 4000));
  const ran = run(recorder, [exe, 'program.cpp', at('raw.json'), at('out.txt')], { cwd: folder, timeout: 90000 });
  if (ran.status !== 0) throw new Error(ran.stderr || 'The recorder stopped without a recording.');
  const raw = JSON.parse(fs.readFileSync(at('raw.json'), 'utf8'));
  const { types, ...rest } = raw;
  return { version: 1, code, ...rest, types, ins: disassemble(exe, raw.functions), out: fs.readFileSync(at('out.txt'), 'latin1').replace(/\r\n/g, '\n').slice(0, 20000) };
}
