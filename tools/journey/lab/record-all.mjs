// Records every lesson program again. Needs Windows and Clang.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { record } from '../recorder/record.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), FOLDER = process.env.JOURNEY_WORK ?? 'C:/Users/Public/journey-lab';
const wanted = process.argv.slice(2), file = path.join(HERE, 'recordings.json');
const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
for (const name of fs.readdirSync(path.join(HERE, 'programs')).map(n => n.replace(/\.cpp$/, ''))) {
  if (wanted.length && !wanted.includes(name)) continue;
  all[name] = record(fs.readFileSync(path.join(HERE, 'programs', `${name}.cpp`), 'utf8').replace(/\r/g, ''), FOLDER);
  const r = all[name];
  console.log(name.padEnd(14), String(r.steps.length).padStart(5), 'steps', r.end.kind, r.end.kind === 'crash' ? '0x' + r.end.code.toString(16) : r.end.code | 0, JSON.stringify(r.out).slice(0, 40));
}
fs.writeFileSync(file, `{${Object.entries(all).map(([k, v]) => `\n${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',')}\n}\n`);
fs.rmSync(FOLDER, { recursive: true, force: true });
console.log(fs.statSync(file).size, 'bytes');
