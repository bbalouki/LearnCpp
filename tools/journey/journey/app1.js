// ================================================================ state
const $ = (q, el = document) => el.querySelector(q);
const S = { type: 'int', vals: {}, step: 0, pc: 0, key: null, tab: 'O0', linked: true, stm: null, line: null, ins: null, byte: null, col: null, bits: null, warm: false, trip: null, run: null, play: null, quiz: null, verdict: null, answered: false, good: 0, asked: 0 };
let M;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const Sn = () => M.snaps[Math.min(S.pc, M.last)];
const rd = (a, sn = Sn()) => sn.w.get(a) ?? (a >= IMAGE_BASE ? (M.toFile(a) >= 0 ? M.exe[M.toFile(a)] : 0) : 0);
const rdN = (a, n, sn) => Array.from({ length: n }, (_, i) => rd(a + i, sn));
const h2 = b => hex(b, 2), adr = a => '0x' + hex(a);
const bin = (v, n) => BigInt.asUintN(n, BigInt(v)).toString(2).padStart(n, '0');
const le = bytes => bytes.reduceRight((v, b) => v << 8n | BigInt(b), 0n);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// ================================================================ names for places in memory
const CONSTS = { float: [[R2, 4, 'the constant 0.25F', 'f32']], double: [[R2, 8, 'the constant 0.3', 'f64'], [R2 + 8, 8, 'the constant 0.2', 'f64']] };
const heroSize = () => M.main.kind === 'text' ? 1 : KIND[M.main.kind].size;
const heroSite = () => M.main.site + (M.type === 'string' ? M.v.index : 0);
const isHero = a => (a >= M.home && a < M.home + heroSize()) || (a >= heroSite() && a < heroSite() + heroSize());
function varAt(a) {
  if (a >= STACK_ENTRY && a < STACK_ENTRY + 8) return { name: 'return address', base: STACK_ENTRY, size: 8, kind: 'ptr', cls: 'A' };
  const o = a - M.base;
  const sl = M.T.slots.find(q => o >= q[0] && o < q[0] + q[1]);
  if (sl) {
    const [so, n, name, kind] = sl, es = kind && kind !== 'ptr' ? KIND[kind].size : n;
    if (!kind) return { name: name.replace(/[()]/g, ''), base: M.base + so, size: n, idle: true, cls: 'N' };
    const idx = Math.floor((o - so) / es), many = n > es;
    return { name: many ? `${name}[${idx}]` : name, base: M.base + so + idx * es, size: es, kind, cls: 'M' };
  }
  for (const f of M.all) if (f.site >= R2 && a >= f.site && a < f.site + KIND[f.kind].size) {
    if (f.kind === 'text') return { name: `first copy of word[${a - f.site}]`, base: a, size: 1, kind: 'char', cls: 'M' };
    return { name: M.T.global ? f.id : 'first copy of ' + f.id, base: f.site, size: KIND[f.kind].size, kind: f.kind, cls: 'M' };
  }
  const c = (CONSTS[M.type] ?? []).find(q => a >= q[0] && a < q[0] + q[1]);
  if (c) return { name: c[2], base: c[0], size: c[1], kind: c[3], cls: 'M' };
  return null;
}
const nameOf = a => { const v = varAt(a); return v ? v.idle ? 'a spare slot' : v.name : adr(a); };
function read(kind, bytes) {
  const d = new DataView(Uint8Array.from([...bytes, ...Array(8).fill(0)]).buffer);
  switch (kind) {
    case 'i32': return d.getInt32(0, true); case 'i16': return d.getInt16(0, true); case 'u8': return d.getUint8(0);
    case 'bool': return d.getUint8(0) ? 'true' : 'false'; case 'char': return glyph(d.getUint8(0));
    case 'f32': return +d.getFloat32(0, true).toPrecision(9); case 'f64': return d.getFloat64(0, true); case 'ptr': return adr(d.getBigUint64(0, true));
  }
}
const glyph = b => b >= 33 && b < 127 ? `'${String.fromCharCode(b)}'` : b === 32 ? 'space' : b === 0 ? 'end mark (0)' : `byte ${b}`;
const heroText = () => { const m = M.main; return m.kind === 'text' ? glyph(KIND.text.enc(m.val)[M.v.index]) : KIND[m.kind].lit(m.val); };
const heroName = () => M.type === 'string' ? `word[${M.v.index}]` : M.main.id;
const heroBytes = () => rdN(heroSite(), heroSize(), M.snaps[0]);
const cellCls = a => isHero(a) ? 'V' : varAt(a)?.cls ?? 'N';
const plain = v => typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 20 }) : v;

// ================================================================ what an instruction does, in words
const REGNAME = s => `<span class="m">${s}</span>`;
function say(i) {
  const p = M.prog[i], ev = M.snaps[i].ev, a = p.args.split(/, (?![^[]*\])/), R = ev.reads[0], W = ev.writes[0];
  const span = q => { const v = varAt(q.a); return v && !v.idle && q.n > v.size ? `<b>${q.n} bytes</b>, starting at <b>${esc(v.name)}</b>,` : `<b>${esc(nameOf(q.a))}</b>`; };
  const src = R ? span(R) : a[1] && /^-?0x/.test(a[1]) ? `<b>${immText(p, a[1])}</b>` : REGNAME(a[1] ?? '');
  const dst = W ? span(W).replace(/,$/, '') : REGNAME(a[0]);
  switch (p.op) {
    case 'sub': return `Make room for ${parseInt(a[1])} bytes of variables by moving the stack pointer down.`;
    case 'push': return 'Make room for 8 bytes on the stack, the cheapest way there is.';
    case 'pop': return 'Give the 8 bytes of stack back. The value that lands in <span class="m">rcx</span> is not used.';
    case 'mov': case 'movss': case 'movsd':
      if (W && varAt(W.a)?.name === 'unused') return `Write 0 into a spare slot. With optimisation off, the compiler keeps one for <span class="m">main</span>'s result.`;
      return W ? `Write ${src} into ${dst}.` : `Read ${src} into ${dst}.`;
    case 'movsx': case 'movsxd': return `Read ${src} and stretch it to ${/^r/.test(a[0]) ? 64 : 32} bits in ${dst}, keeping its sign.`;
    case 'movzx': return `Take ${src} and fill the bits above it with zeros, in ${dst}.`;
    case 'lea': return `Work out the address of <b>${esc(varAt(ev.addr.a)?.kind === 'u8' && M.T.global ? M.T.global : M.T.global ?? nameOf(ev.addr.a))}</b> and keep it in ${dst}. Nothing is read from memory.`;
    case 'add': return a[0] === 'rsp' ? 'Give the stack room back.' : `Add ${src} to ${REGNAME(a[0])}.`;
    case 'xor': return `Flip every bit of ${REGNAME(a[0])}: XOR with all ones.`;
    case 'and': return a[1] === 'cl' ? 'Both must be true: AND the two answers.' : `Keep only the lowest bit of ${REGNAME(a[0])}, so that it is exactly 0 or 1.`;
    case 'shl': return `Shift ${REGNAME(a[0])} left by ${a[1] ? parseInt(a[1]) : 1}, which multiplies it by ${2 ** (a[1] ? parseInt(a[1]) : 1)}.`;
    case 'imul': return `Multiply by ${parseInt(a[2])}, because one pixel takes ${parseInt(a[2])} bytes.`;
    case 'addss': case 'addsd': return `Add ${src} to ${dst} in the floating point unit.`;
    case 'cvttss2si': return `Cut off the fraction of ${src} and keep a whole number in ${dst}.`;
    case 'ucomisd': return 'Compare the two doubles and note the answer in the flags.';
    case 'sete': return `Write 1 into ${REGNAME(a[0])} if the zero flag says "equal", else 0.`;
    case 'setnp': return `Write 1 into ${REGNAME(a[0])} if neither number was NaN.`;
    case 'ret': return 'Go back to the caller. The answer waits in <span class="m">eax</span>.';
  }
  return p.text;
}
function immText(p, s) { const f = p.f; if (f) return f.kind === 'text' ? s : esc(KIND[f.kind].lit(f.val)); const n = parseInt(s); return String(p.op === 'mov' && p.args.startsWith('byte') && n < 0 ? n + 256 : n); }

// roles of the bytes inside one instruction
function roles(b) {
  const r = []; let i = 0;
  while ([0x66, 0xF2, 0xF3].includes(b[i])) r[i++] = 'prefix';
  if ((b[i] & 0xF0) === 0x40) r[i++] = 'rex';
  const two = b[i] === 0x0F; if (two) r[i++] = 'opcode';
  const op = b[i]; r[i++] = 'opcode';
  if (two || !(op === 0xC3 || (op & 0xF0) === 0x50 || [0x04, 0x24, 0x34].includes(op))) {
    const mod = b[i] >> 6, rm = b[i] & 7; r[i++] = 'modrm';
    if (mod !== 3 && rm === 4) r[i++] = 'sib';
    for (let d = mod === 1 ? 1 : mod === 2 || (mod === 0 && rm === 5) ? 4 : 0; d; d--) r[i++] = 'disp';
  }
  while (i < b.length) r[i++] = 'imm';
  return r;
}
const ROLE = {
  prefix: ['Prefix', 'O', 'Changes how the opcode is read. F3 and F2 pick single or double precision here, 66 a different data size.'],
  rex: ['REX prefix', 'O', 'Says that the instruction works on all 64 bits.'],
  opcode: ['Opcode', 'C', 'The verb: which operation to do. The decoder looks here first.'],
  modrm: ['ModRM', 'R', 'Which registers and what kind of memory address take part.'],
  sib: ['SIB', 'R', 'A longer address recipe: base register + index register x scale.'],
  disp: ['Displacement', 'A', 'How far from the base register, or from the next instruction, the data lies.'],
  imm: ['Immediate', 'M', 'A number written right inside the instruction.'],
};

// ================================================================ the sum the chip is shown doing
function adder() {
  const i = M.T.op, ev = M.snaps[i].ev, p = M.prog[i];
  if (ev.fpu) return { i, p, ...fpu(ev.fpu.a, ev.fpu.b, ev.fpu.n), res: ev.fpu.res };
  let A, B, N, cin = 0, kind = 'add', la, lb;
  if (ev.alu) { ({ a: A, b: B, kind, cin = 0 } = ev.alu); N = ev.alu.n * 8; if (N === 64) N = 40; la = p.args.split(', ')[0]; lb = p.f ? p.args.split(', ')[1] : ev.reads[0] ? nameOf(ev.reads[0].a) : p.args.split(', ')[1]; }
  else { const idx = ev.addr.parts.find(q => /rax/.test(q[0])); B = BigInt(idx[1]); A = BigInt(ev.addr.a) - B; N = 24; la = 'start of ' + M.T.slots.find(s => s[1] > 8)[2]; lb = M.type === 'array' ? 'index x 4' : 'index'; }
  return { i, p, A, B, N, cin, kind, la, lb, ...columns(A, B, N, cin, kind) };
}
function columns(A, B, N, cin, kind) {
  const a = [], b = [], c = [cin], s = [];
  for (let k = 0; k < N; k++) { a[k] = Number(A >> BigInt(k) & 1n); b[k] = Number(B >> BigInt(k) & 1n); const x = a[k] + b[k] + (kind === 'xor' ? 0 : c[k]); s[k] = kind === 'xor' ? a[k] ^ b[k] : x & 1; c[k + 1] = kind === 'xor' ? 0 : x >> 1; }
  return { a, b, c, s };
}
function fpu(x, y, n) {
  const P = n === 4 ? { e: 8, m: 23, bias: 127 } : { e: 11, m: 52, bias: 1023 }, bm = BigInt(P.m);
  const cut = v => { const s = Number(v >> BigInt(P.e + P.m)), e = Number(v >> bm & (1n << BigInt(P.e)) - 1n), f = v & (1n << bm) - 1n; return { v, s, e, f, E: e || 1, sig: e ? f | 1n << bm : f, special: e === 2 ** P.e - 1 }; };
  let X = cut(x), Y = cut(y); const first = X, second = Y; let swap = false;
  if ((Y.v & ~(1n << BigInt(P.e + P.m))) > (X.v & ~(1n << BigInt(P.e + P.m)))) { [X, Y] = [Y, X]; swap = true; }
  const out = { P, n, first, second, X, Y, swap, float: true, special: X.special };
  if (X.special) return out;
  const W = P.m + 5, d = X.E - Y.E, sub = X.s !== Y.s;
  const a = X.sig << 3n, y3 = Y.sig << 3n, D = BigInt(Math.min(d, W + 2));
  let b = y3 >> D; if (b << D !== y3) b |= 1n;
  const mask = (1n << BigInt(W)) - 1n, bb = sub ? ~b & mask : b;
  let sum = a + bb + (sub ? 1n : 0n) & mask, E = X.E, q = sum, moved = 0;
  if (q >> BigInt(P.m + 4)) { q = q >> 1n | q & 1n; E++; moved = -1; }
  while (q && !(q >> BigInt(P.m + 3)) && E > 1) { q <<= 1n; E--; moved++; }
  const low = q & 7n; q >>= 3n; const up = low > 4n || (low === 4n && q & 1n); if (up) q++;
  if (q >> BigInt(P.m + 1)) { q >>= 1n; E++; }
  const e = q >> bm ? E : 0, over = E >= 2 ** P.e - 1;
  const bits = BigInt(q === 0n ? (sub ? 0 : X.s) : X.s) << BigInt(P.e + P.m) | (over ? BigInt(2 ** P.e - 1) << bm : BigInt(e) << bm | q & (1n << bm) - 1n);
  return { ...out, d, sub, A: a, B: bb, N: W, cin: sub ? 1 : 0, kind: 'add', moved, up: !!up, exact: low === 0n, bits, la: 'bigger number', lb: d ? `smaller number|moved ${plural(d, 'place')}` : 'smaller number', ...columns(a, bb, W, sub ? 1 : 0, 'add') };
}

// ================================================================ pieces used by several stations
const cell = (a, w, h, fs, more = '') => `<span class="k ${cellCls(a)} ${more}" data-k="byte:${a}" style="width:${w}px;height:${h}px;font-size:${fs}px;line-height:${h - 1}px">${h2(rd(a))}</span>`;
const grid = (from, n, cols, w, h, fs) => `<div class="grid" style="grid-template-columns:repeat(${cols},${w}px)">${Array.from({ length: n }, (_, i) => cell(from + i, w, h, fs)).join('')}</div>`;
const at = (x, y, w, html, extra = '') => `<div class="abs" style="left:${x}px;top:${y}px;width:${w}px;${extra}">${html}</div>`;
const svg = (body, w = 1200, h = 760, x = 0, y = 0) => `<svg class="abs" style="left:${x}px;top:${y}px" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="var(--gill)">${body}</svg>`;
const T = (x, y, s, o = '') => `<text x="${x}" y="${y}" ${o}>${s}</text>`;
const arrow = (d, col = 'var(--ink)', w = 2.2) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" marker-end="url(#ah)"/>`;
const HEAD = '';
const bitsRow = (v, n) => `<span class="bits">${[...bin(v, n)].map(b => `<i class="b${b}">${b}</i>`).join('')}</span>`;

function codeLines(size) {
  const { code, tokens } = M.text; let html = '', p = 0;
  const gap = s => esc(s).replace(/(\/\/[^\n]*)/g, '<span class="cm">$1</span>').replace(/(#include)( &lt;.*?&gt;)?/g, '<span class="kw">$1</span><span class="st1">$2</span>');
  tokens.forEach((t, i) => {
    html += gap(code.slice(p, t.off));
    const c = t.f === M.main ? 'litv' : t.f ? 'st1' : /^(auto|int|char|bool|float|short|return|struct|constexpr|static_cast)$/.test(t.kind) ? 'kw' : '';
    html += `<span class="k ${c}" data-k="tok:${i}">${esc(t.text)}</span>`; p = t.off + t.text.length;
  });
  return (html + gap(code.slice(p))).replace(/\n$/, '').split('\n').map((l, i) => ({ n: i + 1, l: l || ' ' }));
}
const colNow = () => { const Q = adder(); if (S.col !== null || Q.special) return Math.min(S.col ?? 0, (Q.N ?? 1) - 1); for (const f of [k => Q.a[k] && Q.b[k], k => Q.a[k] || Q.b[k]]) for (let k = 0; k < Q.N; k++) if (f(k)) return k; return 0; };
const heroTok = () => M.text.tokens.findIndex(t => t.f === M.main && t.lit);
