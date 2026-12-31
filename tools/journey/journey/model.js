'use strict';
// ---------------------------------------------------------------- helpers
const hex = (n, w = 0) => { n = BigInt(n); return n.toString(16).toUpperCase().padStart(w, '0'); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const IMAGE_BASE = 0x140000000, ENTRY = 0x140001000, STACK_ENTRY = 0x14FEF8, RETURN_TO = 0x7FFD2C95DDA7n;
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

const KIND = {
  i32: { size: 4, enc: v => { const b = new Uint8Array(4); new DataView(b.buffer).setInt32(0, v, true); return b; }, lit: v => String(v), cpp: 'int' },
  i16: { size: 2, enc: v => { const b = new Uint8Array(2); new DataView(b.buffer).setInt16(0, v, true); return b; }, lit: v => String(v), cpp: 'std::int16_t' },
  u8: { size: 1, enc: v => Uint8Array.of(v), lit: v => String(v), cpp: 'std::uint8_t' },
  char: { size: 1, enc: v => Uint8Array.of(v.charCodeAt(0)), lit: v => "'" + (v === "'" || v === '\\' ? '\\' + v : v) + "'", cpp: 'char' },
  bool: { size: 1, enc: v => Uint8Array.of(v ? 1 : 0), lit: v => String(!!v), cpp: 'bool' },
  f32: { size: 4, enc: v => { const b = new Uint8Array(4); new DataView(b.buffer).setFloat32(0, v, true); return b; }, lit: v => dot(v) + 'F', cpp: 'float' },
  f64: { size: 8, enc: v => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v, true); return b; }, lit: v => dot(v), cpp: 'double' },
  text: { size: 12, enc: v => { const b = new Uint8Array(12); b.set(new TextEncoder().encode(v)); return b; }, lit: v => '"' + v.replace(/["\\]/g, '\\$&') + '"', cpp: 'char[12]' },
};
const dot = v => { const s = Object.is(v, -0) ? '-0' : String(v); return /[.e]/.test(s) ? s : s + '.0'; };

// ---------------------------------------------------------------- the twelve programs
// site: where the compiler put the literal. lit: which literal of the source it is.
const D3 = 0x140003000, R2 = 0x140002000;
const list = (n, kind, base, lit0, name, vals) => vals.map((val, i) => ({ id: name(i), kind, val, site: base + i * KIND[kind].size, lit: lit0 + i }));
const TYPES = {
  int: { label: 'int', group: 'Numbers', slots: [[12, 4, '(unused)'], [8, 4, 'apples', 'i32'], [4, 4, 'total', 'i32'], [0, 4, '(gap)']], frame: 16, op: 4, snap: 3,
    fields: [{ id: 'apples', kind: 'i32', val: 42, site: 0x140001010, lit: 0 }], home: { slot: 8 } },
  char: { label: 'char', group: 'Text', slots: [[4, 4, '(unused)'], [3, 1, 'letter', 'char'], [0, 3, '(gap)']], frame: 8, op: 4, snap: 3,
    fields: [{ id: 'letter', kind: 'char', val: 'A', site: 0x14000100D, lit: 0 }], home: { slot: 3 } },
  bool: { label: 'bool', group: 'Numbers', slots: [[4, 4, '(unused)'], [3, 1, 'is_open', 'bool'], [2, 1, 'is_shut', 'bool'], [0, 2, '(gap)']], frame: 8, op: 4, snap: 3,
    fields: [{ id: 'is_open', kind: 'bool', val: true, site: 0x14000100D, lit: 0 }], home: { slot: 3 } },
  float: { label: 'float', group: 'Numbers', slots: [[12, 4, '(unused)'], [8, 4, 'price', 'f32'], [4, 4, 'total', 'f32'], [0, 4, '(gap)']], frame: 16, op: 5, snap: 4,
    fields: [{ id: 'price', kind: 'f32', val: 6.5, site: 0x140002004, lit: 0 }], home: { slot: 8 } },
  double: { label: 'double', group: 'Numbers', slots: [[20, 4, '(unused)'], [16, 4, '(gap)'], [8, 8, 'first', 'f64'], [0, 8, 'total', 'f64']], frame: 24, op: 5, snap: 4,
    fields: [{ id: 'first', kind: 'f64', val: 0.1, site: 0x140002010, lit: 0 }], home: { slot: 8 } },
  pointer: { label: 'pointer', group: 'Structure', slots: [[12, 4, '(unused)'], [8, 4, 'score', 'i32'], [0, 8, 'where', 'ptr']], frame: 16, op: 7, snap: 5,
    fields: [{ id: 'score', kind: 'i32', val: 7, site: 0x140001010, lit: 0 }], home: { slot: 8 } },
  array: { label: 'array', group: 'Structure', slots: [[36, 4, '(unused)'], [32, 4, '(gap)'], [16, 16, 'marks', 'i32'], [12, 4, 'index', 'i32'], [0, 12, '(gap)']], frame: 40, op: 8, snap: 7,
    fields: list(4, 'i32', R2, 1, i => `marks[${i}]`, [10, 20, 30, 40]), index: [{ id: 'index', kind: 'i32', val: 2, site: 0x140001028, lit: 5, max: 3 }], home: { slot: 16 }, pick: v => v.index },
  struct: { label: 'struct', group: 'Structure', slots: [[12, 4, '(unused)'], [10, 2, '(padding)'], [8, 2, 'hero.level', 'i16'], [4, 4, 'hero.score', 'i32'], [1, 3, '(padding)'], [0, 1, 'hero.grade', 'char']], frame: 16, op: 8, snap: 6,
    fields: [{ id: 'hero.grade', kind: 'char', val: 'A', site: R2, lit: 0 }, { id: 'hero.score', kind: 'i32', val: 1200, site: R2 + 4, lit: 1 }, { id: 'hero.level', kind: 'i16', val: 7, site: R2 + 8, lit: 2 }], home: { slot: 4 }, pick: () => 1 },
  string: { label: 'text', group: 'Text', slots: [[20, 4, '(unused)'], [8, 12, 'word', 'char'], [4, 4, 'index', 'i32'], [0, 4, '(gap)']], frame: 24, op: 8, snap: 7,
    fields: [{ id: 'word', kind: 'text', val: 'Hello', site: R2, lit: 1 }], index: [{ id: 'index', kind: 'i32', val: 1, site: 0x140001026, lit: 2, max: 11 }], home: { slot: 8, stride: 1 }, pick: () => 0 },
  image: { label: 'image', group: 'Media', slots: [[12, 4, '(unused)'], [8, 4, 'row', 'i32'], [4, 4, 'column', 'i32'], [0, 4, '(gap)']], frame: 16, op: 10, snap: 4,
    fields: list(48, 'u8', D3, 2, i => `picture[${i / 3 | 0}].${['red', 'green', 'blue'][i % 3]}`,
      [244, 196, 48, 244, 196, 48, 120, 170, 220, 120, 170, 220, 244, 196, 48, 120, 170, 220, 120, 170, 220, 250, 250, 250, 120, 170, 220, 70, 130, 80, 120, 170, 220, 70, 130, 80, 70, 130, 80, 70, 130, 80, 70, 130, 80, 70, 130, 80]),
    index: [{ id: 'row', kind: 'i32', val: 2, site: 0x140001010, lit: 50, max: 3 }, { id: 'column', kind: 'i32', val: 2, site: 0x140001018, lit: 51, max: 3 }], home: { data: D3 }, pick: v => (v.row * 4 + v.column) * 3, global: 'picture' },
  sound: { label: 'sound', group: 'Media', slots: [[12, 4, '(unused)'], [8, 4, 'moment', 'i32'], [4, 4, 'left', 'i32'], [0, 4, 'right', 'i32']], frame: 16, op: 17, snap: 3,
    fields: list(16, 'i16', D3, 1, i => `wave[${i}]`, [0, 0, 12000, 6000, 17000, 12000, 12000, 6000, 0, 0, -12000, -6000, -17000, -12000, -12000, -6000]),
    index: [{ id: 'moment', kind: 'i32', val: 2, site: 0x140001010, lit: 17, max: 7 }], home: { data: D3 }, pick: v => v.moment * 2, global: 'wave' },
  video: { label: 'video', group: 'Media', slots: [[12, 4, '(unused)'], [8, 4, 'frame', 'i32'], [4, 4, 'pixel', 'i32'], [0, 4, '(gap)']], frame: 16, op: 7, snap: 4,
    fields: list(48, 'u8', D3, 2, i => `film[${i / 16 | 0}][${i % 16}]`, Array.from({ length: 48 }, (_, i) => [0, 21, 42].includes(i) ? 240 : 30)),
    index: [{ id: 'frame', kind: 'i32', val: 2, site: 0x140001010, lit: 50, max: 2 }, { id: 'pixel', kind: 'i32', val: 10, site: 0x140001018, lit: 51, max: 15 }], home: { data: D3 }, pick: v => v.frame * 16 + v.pixel, global: 'film' },
};
const LIT_KINDS = new Set(['numeric_constant', 'char_constant', 'string_literal', 'true', 'false']);

// ---------------------------------------------------------------- rewrite source, words and tree for edited values
function rewrite(d, fields) {
  const starts = [0]; for (let i = 0; i < d.code.length; i++) if (d.code[i] === '\n') starts.push(i + 1);
  const toks = d.tk.filter(t => t[0] !== 'eof').map(([kind, text, line, col]) => ({ kind, text, line, col, off: starts[line - 1] + col - 1 }));
  const spans = [], lits = toks.map((t, i) => LIT_KINDS.has(t.kind) ? i : -1).filter(i => i >= 0);
  for (const f of fields) {
    const at = lits[f.lit]; let from = at;
    if (toks[at - 1]?.kind === 'minus' && ['comma', 'l_brace'].includes(toks[at - 2]?.kind)) from--;
    spans[from] = { from, to: at, f, text: KIND[f.kind].lit(f.val) };
  }
  let code = '', last = 0; const out = [], begin = new Map(), end = new Map(), bySpan = new Map();
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], sp = spans[i];
    code += d.code.slice(last, t.off);
    if (sp) {
      const endTok = toks[sp.to], oldEnd = endTok.off + endTok.text.length;
      begin.set(t.off, code.length); begin.set(endTok.off, code.length);
      const neg = sp.text.startsWith('-');
      if (neg) { out.push({ kind: 'minus', text: '-', off: code.length, f: sp.f }); code += '-'; }
      const body = neg ? sp.text.slice(1) : sp.text;
      out.push({ kind: sp.f.kind === 'bool' ? body : endTok.kind, text: body, off: code.length, f: sp.f, lit: true }); code += body;
      end.set(oldEnd, code.length); bySpan.set(t.off + ':' + oldEnd, sp); last = oldEnd; i = sp.to;
    } else {
      begin.set(t.off, code.length); out.push({ kind: t.kind, text: t.text, off: code.length });
      code += t.text; last = t.off + t.text.length; end.set(last, code.length);
    }
  }
  code += d.code.slice(last);
  let line = 1, p = 0; for (const t of out) { while (p < t.off) if (code[p++] === '\n') line++; t.line = line; }
  let id = 0;
  const walk = n => {
    const o = { ...n, id: id++ };
    if (n.r) {
      const sp = bySpan.get(n.r[0] + ':' + n.r[1]);
      o.r = [begin.get(n.r[0]) ?? n.r[0], end.get(n.r[1]) ?? n.r[1]];
      if (sp && /Literal|UnaryOperator/.test(n.k)) {
        const neg = sp.text.startsWith('-');
        const litNode = { k: n.k === 'UnaryOperator' ? n.i[0].k : n.k, t: n.t, v: neg ? sp.text.slice(1) : sp.text.replace(/F$/, ''), r: o.r, f: sp.f, id: id++ };
        return neg ? { k: 'UnaryOperator', o: '-', t: n.t, r: o.r, id: o.id, i: [litNode], f: sp.f } : litNode;
      }
    }
    if (n.i) o.i = n.i.map(walk);
    return o;
  };
  return { code, tokens: out, ast: d.ast.map(walk) };
}

// ---------------------------------------------------------------- the file format
function parsePE(b) {
  const v = new DataView(b.buffer), pe = v.getUint32(0x3C, true), n = v.getUint16(pe + 6, true), opt = v.getUint16(pe + 20, true), tbl = pe + 24 + opt;
  const secs = []; for (let i = 0; i < n; i++) { const o = tbl + i * 40; secs.push({ name: String.fromCharCode(...b.subarray(o, o + 8)).replace(/\0+$/, ''), vsize: v.getUint32(o + 8, true), va: IMAGE_BASE + v.getUint32(o + 12, true), raw: v.getUint32(o + 20, true), rawSize: v.getUint32(o + 16, true) }); }
  return { pe, opt: pe + 24, tbl, secs };
}

// ---------------------------------------------------------------- a very small x86-64
const MASK = { 1: 0xFFn, 2: 0xFFFFn, 4: 0xFFFFFFFFn, 8: 0xFFFFFFFFFFFFFFFFn };
const REG = { rax: ['rax', 8], eax: ['rax', 4], al: ['rax', 1], rcx: ['rcx', 8], ecx: ['rcx', 4], cl: ['rcx', 1], rsp: ['rsp', 8] };
const PTR = { byte: 1, word: 2, dword: 4, qword: 8 };
const F = new DataView(new ArrayBuffer(8));
const toF = (bits, sz) => { if (sz === 4) { F.setUint32(0, Number(bits & MASK[4])); return F.getFloat32(0); } F.setBigUint64(0, bits & MASK[8]); return F.getFloat64(0); };
const fromF = (x, sz) => { if (sz === 4) { F.setFloat32(0, x); return BigInt(F.getUint32(0)); } F.setFloat64(0, x); return F.getBigUint64(0); };

function execute(prog, readImage) {
  const st = { r: { rax: BigInt(ENTRY), rcx: 0n, rsp: BigInt(STACK_ENTRY) }, x: { xmm0: 0n, xmm1: 0n }, fl: { zf: 0, pf: 0, sf: 0, cf: 0 }, w: new Map() };
  for (let i = 0; i < 8; i++) st.w.set(STACK_ENTRY + i, Number((RETURN_TO >> BigInt(8 * i)) & 255n));
  const snaps = [], copy = () => ({ r: { ...st.r }, x: { ...st.x }, fl: { ...st.fl }, w: new Map(st.w) });
  for (let pc = 0; pc < prog.length; pc++) {
    const ins = prog[pc], ev = { reads: [], writes: [], regsIn: new Set(), regsOut: new Set(), unit: null, addr: null };
    const before = copy();
    const rb = a => st.w.get(a) ?? readImage(a) ?? 0;
    const load = (a, n) => { let v = 0n; for (let i = n - 1; i >= 0; i--) v = v << 8n | BigInt(rb(a + i)); ev.reads.push({ a, n, v }); return v; };
    const store = (a, n, v) => { for (let i = 0; i < n; i++) st.w.set(a + i, Number((v >> BigInt(8 * i)) & 255n)); ev.writes.push({ a, n, v: v & MASK[n] }); };
    const ops = ins.args ? ins.args.split(/, (?![^[]*\])/) : [];
    const parse = s => {
      if (REG[s]) return { t: 'r', n: REG[s][0], s: REG[s][1], name: s };
      if (/^xmm/.test(s)) return { t: 'x', n: s, name: s };
      const m = s.match(/^(?:(byte|word|dword|qword) ptr )?\[(.+)\]$/);
      if (m) {
        if (m[2].startsWith('rip')) { ev.addr = { a: ins.target, parts: [['rip', ins.target - 0]] }; return { t: 'm', s: PTR[m[1]], a: ins.target }; }
        let a = 0; const parts = [];
        for (const p of m[2].split(' + ')) { const q = p.match(/^(?:(\d)\*)?(r[a-z]+)$/); if (q) { const v = Number(st.r[q[2]]) * +(q[1] ?? 1); ev.regsIn.add(q[2]); parts.push([p, v]); a += v; } else { parts.push([p, Number(p)]); a += Number(p); } }
        ev.addr = { a, parts }; return { t: 'm', s: PTR[m[1]], a };
      }
      return { t: 'i', v: BigInt(s.replace(/^-/, '')) * (s[0] === '-' ? -1n : 1n) };
    };
    const o = ops.map(parse), size = o[0]?.s ?? o[1]?.s;
    const get = (p, n) => { if (p.t === 'r') { ev.regsIn.add(p.n); return st.r[p.n] & MASK[p.s]; } if (p.t === 'x') { ev.regsIn.add(p.n); return st.x[p.n] & MASK[n]; } if (p.t === 'm') return load(p.a, p.s ?? n); return p.v & MASK[n]; };
    const put = (p, v) => { if (p.t === 'm') return store(p.a, p.s, v); ev.regsOut.add(p.n); if (p.t === 'x') { st.x[p.n] = v; return; } v &= MASK[p.s]; st.r[p.n] = p.s >= 4 ? v : (st.r[p.n] & ~MASK[p.s] & MASK[8]) | v; };
    const sx = (v, n) => BigInt.asIntN(n * 8, v);
    const flags = (v, n) => { v &= MASK[n]; st.fl.zf = +(v === 0n); st.fl.sf = Number(v >> BigInt(8 * n - 1) & 1n); };
    const alu = (kind, a, b, n, res, cin = 0) => { ev.unit = 'alu'; ev.alu = { kind, a: a & MASK[n], b: b & MASK[n], n, res: res & MASK[n], cin }; };
    let done = false;
    switch (ins.op) {
      case 'mov': put(o[0], get(o[1], size)); ev.unit = o[0].t === 'm' ? 'store' : 'load'; if (o[1].t !== 'm' && o[0].t !== 'm') ev.unit = 'move'; break;
      case 'movss': case 'movsd': { const n = ins.op === 'movss' ? 4 : 8; put(o[0], get(o[1], n)); ev.unit = o[0].t === 'm' ? 'store' : 'load'; break; }
      case 'movsx': case 'movsxd': { const n = o[1].s; put(o[0], sx(get(o[1], n), n)); ev.unit = o[1].t === 'm' ? 'load' : 'move'; break; }
      case 'movzx': put(o[0], get(o[1], o[1].s)); ev.unit = o[1].t === 'm' ? 'load' : 'move'; break;
      case 'lea': put(o[0], BigInt(o[1].a)); ev.unit = 'agu'; break;
      case 'add': case 'sub': case 'and': case 'xor': {
        const a = get(o[0], size), b = get(o[1], size);
        const v = ins.op === 'add' ? a + b : ins.op === 'sub' ? a - b : ins.op === 'and' ? a & b : a ^ b;
        if (ins.op === 'sub') alu('add', a, ~b, size, v, 1); else alu(ins.op, a, b, size, v);
        flags(v, size); put(o[0], v); break; }
      case 'shl': { const a = get(o[0], size), k = o[1] ? o[1].v : 1n; ev.unit = 'alu'; ev.alu = { kind: 'shl', a, b: k, n: size, res: (a << k) & MASK[size] }; flags(a << k, size); put(o[0], a << k); break; }
      case 'imul': { const a = get(o[1], 8), v = BigInt.asIntN(64, a) * o[2].v; ev.unit = 'alu'; ev.alu = { kind: 'imul', a, b: o[2].v, n: 8, res: v & MASK[8] }; put(o[0], v); break; }
      case 'push': st.r.rsp -= 8n; ev.regsOut.add('rsp'); store(Number(st.r.rsp), 8, st.r[o[0].n]); ev.unit = 'store'; break;
      case 'pop': { const v = load(Number(st.r.rsp), 8); st.r.rsp += 8n; ev.regsOut.add('rsp'); put(o[0], v); ev.unit = 'load'; break; }
      case 'ret': load(Number(st.r.rsp), 8); st.r.rsp += 8n; ev.regsOut.add('rsp'); ev.unit = 'jump'; done = true; break;
      case 'addss': case 'addsd': { const n = ins.op === 'addss' ? 4 : 8, a = get(o[0], n), b = get(o[1], n), s = toF(a, n) + toF(b, n), v = fromF(s, n); ev.unit = 'fpu'; ev.fpu = { a, b, n, res: v }; put(o[0], v); break; }
      case 'cvttss2si': { const x = toF(get(o[1], 4), 4), t = Math.trunc(x); ev.unit = 'fpu'; put(o[0], Number.isFinite(x) && t >= -2147483648 && t <= 2147483647 ? BigInt(t) : 0x80000000n); break; }
      case 'ucomisd': { const a = toF(get(o[0], 8), 8), b = toF(get(o[1], 8), 8), nan = a !== a || b !== b; st.fl.zf = +(nan || a === b); st.fl.pf = +nan; st.fl.cf = +(nan || a < b); ev.unit = 'fpu'; ev.regsOut.add('flags'); break; }
      case 'sete': put(o[0], BigInt(st.fl.zf)); ev.regsIn.add('flags'); ev.unit = 'move'; break;
      case 'setnp': put(o[0], BigInt(1 - st.fl.pf)); ev.regsIn.add('flags'); ev.unit = 'move'; break;
      default: throw new Error('unknown instruction ' + ins.op);
    }
    snaps.push({ ...before, ev }); if (done) break;
  }
  snaps.push({ ...copy(), ev: null });
  return snaps;
}

// ---------------------------------------------------------------- everything about one program with its present values
function build(type, vals) {
  const T = TYPES[type], d = DATA[type];
  const all = [...T.fields, ...(T.index ?? [])].map(f => ({ ...f, val: vals?.[f.id] ?? f.val }));
  const v = Object.fromEntries(all.map(f => [f.id, f.val]));
  const exe = fromB64(d.exe), pe = parsePE(exe);
  const toFile = a => { const s = pe.secs.find(q => a >= q.va && a < q.va + q.rawSize); return s ? s.raw + a - s.va : -1; };
  for (const f of all) exe.set(KIND[f.kind].enc(f.val), toFile(f.site));
  const prog = d.asm.map(([addr, bytes, op, args, target, line], i) => {
    const n = bytes.length / 2, o = toFile(addr), now = exe.subarray(o, o + n);
    const f = all.find(q => q.site >= addr && q.site < addr + n);
    if (f) { const raw = [...KIND[f.kind].enc(f.val)].reverse().reduce((a, b) => a * 256 + b, 0); args = args.replace(/-?0x[0-9a-f]+$/, '0x' + raw.toString(16)); }
    return { i, addr, bytes: now, op, args, target, line, f, text: (op + ' ' + args).trim() };
  });
  const snaps = execute(prog, a => { const o = toFile(a); return o < 0 ? undefined : exe[o]; });
  const pickIdx = T.pick ? T.pick(v) : 0, main = all[pickIdx];
  const base = STACK_ENTRY - T.frame;
  let home = T.home.data ? main.site : base + T.home.slot;
  if (type === 'array') home += v.index * 4;
  if (type === 'string') home += v.index;
  return { type, T, d, all, v, exe, pe, toFile, prog, snaps, main, home, base, last: prog.length, text: rewrite(d, all), result: Number(BigInt.asIntN(32, snaps.at(-1).r.rax)) };
}
