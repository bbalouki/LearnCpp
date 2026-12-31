// Compiles the twelve journey programs and collects everything the page shows about them.
// Needs Clang for Windows. Writes to the path given as first argument, or to data.json.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '..', '.build', 'journey');
const target = path.resolve(process.argv[2] ?? path.join(HERE, 'data.json'));
const LLVM = process.env.LLVM_BIN ?? 'C:/Program Files/LLVM/bin';
fs.mkdirSync(OUT, { recursive: true });
process.chdir(HERE);
const run = (tool, args) => { const r = spawnSync(path.join(LLVM, tool), args, { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.error) throw r.error; return { out: r.stdout, err: r.stderr, code: r.status }; };
const types = 'int char bool float double pointer array struct string image sound video'.split(' ');
const data = {};
for (const t of types) {
  const src = `programs/${t}.cpp`, made = path.join(OUT, t), code = fs.readFileSync(src, 'utf8').replace(/\r/g, '');
  const F = ['-std=c++23'];
  run('clang++.exe', [...F, '-O0', '-fno-stack-protector', '-c', src, '-o', `${made}.obj`]);
  run('lld-link.exe', [`${made}.obj`, '-entry:main', '-subsystem:console', '-nodefaultlib', '-alternatename:_fltused=main', `-out:${made}.exe`]);
  // Only the words of the program itself, not those of the headers.
  const tk = run('clang++.exe', [...F, '-fsyntax-only', '-Xclang', '-dump-tokens', src]).err.split('\n').map(l => {
    const m = l.match(/^(\w+) '(.*)'\s.*Loc=<(.+?):(\d+):(\d+)>/); return m && m[3].endsWith(`${t}.cpp`) ? [m[1], m[2], +m[4], +m[5]] : null; }).filter(Boolean);
  const ast = JSON.parse(run('clang++.exe', [...F, '-fsyntax-only', '-Xclang', '-ast-dump=json', src]).out);
  const slim = n => { if (!n || !n.kind) return null;
    const o = { k: n.kind }; if (n.name) o.n = n.name; if (n.type) o.t = n.type.qualType; if (n.value !== undefined) o.v = String(n.value);
    if (n.opcode) o.o = n.opcode; if (n.castKind) o.c = n.castKind; if (n.referencedDecl) o.n = n.referencedDecl.name; if (n.member) o.n = n.name;
    if (n.name && n.kind === 'MemberExpr') o.n = n.name;
    const r = n.range; if (r?.begin && r?.end) { const b = r.begin.expansionLoc ?? r.begin, e = r.end.expansionLoc ?? r.end; if (b.offset !== undefined) o.r = [b.offset, e.offset + e.tokLen]; }
    const c = (n.inner ?? []).map(slim).filter(Boolean); if (c.length) o.i = c; return o; };
  const own = ast.inner.filter(n => !n.isImplicit && !n.loc?.includedFrom && ['FunctionDecl', 'VarDecl', 'CXXRecordDecl'].includes(n.kind) && ['main', 'picture', 'wave', 'film', 'Player', 'Pixel', 'WIDTH', 'PIXELS'].includes(n.name)).map(slim);
  const ir = run('clang++.exe', [...F, '-O0', '-S', '-emit-llvm', '-o', '-', src]).out.split('\n');
  const a = ir.findIndex(l => l.startsWith('define')), z = ir.indexOf('}', a);
  const irTxt = [...ir.filter(l => /^@(picture|wave|film|__const|"\?)/.test(l)).map(l => l.length > 200 ? l.slice(0, 197) + '...' : l), ...ir.slice(a, z + 1)].map(l => l.replace(/ #\d+/, ''));
  const s = run('clang++.exe', [...F, '-O0', '-S', '-gline-tables-only', '-masm=intel', '-o', '-', src]).out.split('\n');
  const lines = []; let cur = 0; let on = false;
  for (const l of s) { if (/^main:/.test(l)) on = true; if (/\.seh_endproc|\.Lfunc_end/.test(l)) on = false; const m = l.match(/\.cv_loc\s+0 1 (\d+)/); if (m) cur = +m[1]; else if (on && /^\t[a-z]/.test(l)) lines.push(cur); }
  const o2 = run('clang++.exe', [...F, '-O2', '-S', '-masm=intel', '-o', '-', src]).out.split('\n'); const os = o2.findIndex(l => /^main:/.test(l));
  const o2t = []; for (const l of o2.slice(os + 1)) { if (/\.seh_endproc|\.Lfunc_end/.test(l)) break; if (/^\t[a-z]/.test(l)) o2t.push(l.trim().replace(/\t/g, ' ').replace(/\s+#.*$/, '')); }
  const dis = run('llvm-objdump.exe', ['-d', '-M', 'intel', `${made}.exe`]).out.split('\n').map(l => { const m = l.match(/^\s*([0-9a-f]+): ((?:[0-9a-f]{2} )+)\s*\t(\S+)(?:\t(.*?))?(?:\s*# (0x[0-9a-f]+))?$/); return m && [parseInt(m[1], 16), m[2].trim().replace(/ /g, ''), m[3], (m[4] ?? '').trim(), m[5] ? parseInt(m[5]) : 0]; }).filter(Boolean);
  if (dis.length !== lines.length) console.log('LINE MISMATCH', t, dis.length, lines.length);
  const rel = run('llvm-objdump.exe', ['-r', `${made}.obj`]).out.split('[.text]:')[1]?.split('RELOCATION')[0].split('\n').map(l => { const m = l.match(/^([0-9a-f]{16})\s+(\S+)\s+(\S+)/); return m && [parseInt(m[1], 16), m[3]]; }).filter(Boolean) ?? [];
  const pp = run('clang++.exe', [...F, '-E', src]).out.split('\n').length;
  const exit = spawnSync(`${made}.exe`).status;
  data[t] = { code, tk, ast: own, ir: irTxt, asm: dis.map((d, i) => [...d, lines[i]]), o2: o2t, rel, pp, exe: fs.readFileSync(`${made}.exe`).toString('base64'), exit };
  console.log(t, tk.length, own.length, dis.length, o2t.join(' | '), rel.length, pp, 'exit', exit);
}
fs.writeFileSync(target, JSON.stringify(data));
