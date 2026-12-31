// The page scripts are plain scripts without exports, so each test wraps them in a function of its own.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const LLVM = process.env.LLVM_BIN ?? 'C:/Program Files/LLVM/bin';
export const hasClang = process.platform === 'win32' && fs.existsSync(path.join(LLVM, 'clang++.exe'));
export const json = name => JSON.parse(fs.readFileSync(path.join(ROOT, name), 'utf8'));
export function load(files, names, globals = {}) {
  const source = [files].flat().map(file => fs.readFileSync(path.join(ROOT, file), 'utf8')).join('\n');
  return new Function(...Object.keys(globals), `${source};return { ${names} };`)(...Object.values(globals));
}
