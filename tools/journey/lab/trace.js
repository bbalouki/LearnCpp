// Turns a recording into something a person can follow. No drawing happens here.
const REG64 = (() => {
  const all = {};
  for (const [full, ...parts] of [['rax', 'eax', 'ax', 'al', 'ah'], ['rcx', 'ecx', 'cx', 'cl', 'ch'], ['rdx', 'edx', 'dx', 'dl', 'dh'], ['rbx', 'ebx', 'bx', 'bl', 'bh'], ['rsp', 'esp', 'sp', 'spl'], ['rbp', 'ebp', 'bp', 'bpl'], ['rsi', 'esi', 'si', 'sil'], ['rdi', 'edi', 'di', 'dil']]) {
    all[full] = [full, 8]; parts.forEach((p, i) => { all[p] = [full, [4, 2, 1, 1][i]]; });
  }
  for (let i = 8; i < 16; i++) { all[`r${i}`] = [`r${i}`, 8]; all[`r${i}d`] = [`r${i}`, 4]; all[`r${i}w`] = [`r${i}`, 2]; all[`r${i}b`] = [`r${i}`, 1]; }
  return all;
})();
const WORD_SIZE = { byte: 1, word: 2, dword: 4, qword: 8, xmmword: 16 };
const REG_RSP = 335, REG_RBP = 334;
const TAG = { udt: 11, enum: 12, pointer: 14, array: 15, base: 16 };
const KEY_EVERY = 64;

const shortName = name => { let out = '', deep = 0; const text = (name ?? '').replace(/operator(<=>|<<|>>|->|<|>)/g, (m, o) => 'operator' + [...o].map(c => c === '<' ? '\u0001' : c === '>' ? '\u0002' : c).join('')); for (const c of text) { if (c === '<') deep++; else if (c === '>') deep--; else if (!deep) out += c; } return out.replace(/\u0001/g, '<').replace(/\u0002/g, '>').replace(/\(anonymous namespace\)::/g, ''); };
const libraryName = name => { const s = shortName(name); if (/^operator new/.test(s)) return 'new'; if (/^operator delete/.test(s)) return 'delete'; const p = s.split('::').filter(q => !q.startsWith('_') || s.split('::').length === 1); return p.length > 1 && p.at(-1) === p.at(-2) ? `the ${p.at(-1)} constructor` : p.length > 1 && p.at(-1).startsWith('~') ? `the ${p.at(-1).slice(1)} destructor` : p.slice(-2).join('::') || s; };

class Trace {
  constructor(rec) {
    this.rec = rec; this.steps = rec.steps; this.fns = rec.functions; this.types = rec.types; this.lines = rec.code.replace(/\n$/, '').split('\n'); this.count = this.steps.length;
    this.letterType = Number(Object.keys(this.types).find(k => this.types[k].tag === TAG.base && this.types[k].base === 2 && this.types[k].size === 1) ?? 0);
    this.regs = []; let last = {};
    for (const s of this.steps) { if (s.r) { last = { ...last }; for (const [k, v] of Object.entries(s.r)) last[k] = BigInt('0x' + v); } this.regs.push(last); }
    this.keys = []; const mem = new Map();
    this.steps.forEach((s, i) => { this.apply(mem, s); if (i % KEY_EVERY === 0) this.keys.push(new Map(mem)); });
    this.where = this.steps.map(s => this.fnAt(s.a)); this.lineOf = this.steps.map((s, i) => this.where[i] ? this.lineAt(this.where[i], s.a) : 0);
    this.findFrames(); this.findBlocks(); this.findWrites(); this.findStops();
  }
  apply(mem, s) { for (const [at, hex] of s.m ?? []) for (let i = 0; i < hex.length; i += 2) mem.set(at + i / 2, parseInt(hex.slice(i, i + 2), 16)); }
  fnAt(a) { return this.fns.find(f => a >= f.lo && a < f.hi) ?? null; }
  lineAt(fn, a) { let n = 0; for (const [at, line] of fn.lines) if (at <= a) n = line; return n; }
  bodyAt(fn) { return fn.lines[1]?.[0] ?? fn.lo; }
  mem(i) { if (this.memAt === i) return this.memNow; const k = Math.floor(i / KEY_EVERY), m = new Map(this.keys[k]); for (let q = k * KEY_EVERY + 1; q <= i; q++) this.apply(m, this.steps[q]); this.memAt = i; this.memNow = m; return m; }
  bytes(mem, at, n) { const out = []; for (let i = 0; i < n; i++) out.push(mem.get(at + i)); return out; }
  number(mem, at, n) { let v = 0n; for (let i = n - 1; i >= 0; i--) { const b = mem.get(at + i); if (b === undefined) return null; v = v << 8n | BigInt(b); } return v; }
  reg(i, name) { const [full, size] = REG64[name] ?? [name, 8], v = this.regs[i][full] ?? 0n; return size === 8 ? v : v & (1n << BigInt(8 * size)) - 1n; }

  // ---- calls
  findFrames() {
    this.frames = []; let stack = [], serial = 0;
    this.steps.forEach((s, i) => {
      const rsp = Number(this.regs[i].rsp), fn = this.where[i];
      while (stack.length && rsp > stack.at(-1).entry) stack = stack.slice(0, -1);
      if (fn && s.a === fn.lo && (!stack.length || stack.at(-1).fn !== fn || stack.at(-1).entry !== rsp)) stack = [...stack, { id: serial++, fn, entry: rsp, born: i, from: i ? this.lineOf[i - 1] : 0, via: s.n ?? '', rsp: null, rbp: null }];
      const top = stack.at(-1);
      if (top && fn === top.fn && s.a >= this.bodyAt(fn) && top.rsp === null) { top.rsp = rsp; top.rbp = Number(this.regs[i].rbp); top.ready = i; }
      this.frames.push(stack);
    });
  }
  varsOf(frame, i) {
    if (frame.rsp === null || i < frame.ready) return [];
    const here = this.where[i] === frame.fn && this.frames[i].at(-1) === frame, a = here ? this.steps[i].a : this.pausedAt(frame, i); let seen = [];
    for (const [at, list] of frame.fn.scope) if (at <= a) seen = list;
    return seen.map(k => { const v = frame.fn.vars[k], base = v.reg === REG_RSP ? frame.rsp : v.reg === REG_RBP ? frame.rbp : null; return base === null || v.name.startsWith('__') ? null : { name: v.name, type: v.type, addr: base + v.off, param: v.param, frame }; }).filter(Boolean).filter((v, k, all) => all.findIndex(q => q.name === v.name) === k);
  }
  pausedAt(frame, i) { for (let q = i; q >= frame.born; q--) if (this.frames[q].at(-1) === frame) return this.steps[q].a; return frame.fn.lo; }
  allVars(i) { return [...this.rec.globals.map(g => ({ name: g.name, type: g.type, addr: g.addr, frame: null })), ...this.frames[i].flatMap(f => this.varsOf(f, i))]; }
  sizeOf(type) { return this.types[type]?.size ?? 0; }

  // ---- heap
  findBlocks() {
    this.blocks = [];
    this.steps.forEach((s, i) => { for (const [what, at, size] of s.e ?? []) { if (what === 'new') { const raw = Number(this.regs[i].rax) === at && /operator new/.test(s.n ?? ''); this.blocks.push({ id: this.blocks.length, addr: at, size, born: i, died: Infinity, raw }); } else { const b = this.blocks.findLast(q => q.addr === at && q.died === Infinity); if (b) b.died = i; } } });
  }
  blocksAt(i) { const now = this.blocks.filter(b => b.born <= i); return now.filter(b => !now.some(q => q.id > b.id && q.addr < b.addr + b.size && b.addr < q.addr + q.size)); }
  blockType(b) {
    if (b.type !== undefined) return b.type; b.type = null; const end = Math.min(b.died, this.count - 1);
    for (let i = b.born; i <= end; i++) for (const v of this.allVars(i)) { const t = this.pointee(this.view(v.type, v.addr, i), b.addr); if (t && this.sizeOf(t)) { b.type = t; return t; } }
    return null;
  }
  pointee(node, at) { if (node.k === 'pointer') return node.target === at && node.known ? node.of : null; for (const c of [...(node.kids ?? []), ...(node.hidden ?? [])]) { const t = this.pointee(c, at); if (t) return t; } return null; }

  // A vector may own more room than it uses. Boxes past its size hold nothing yet.
  usedBytes(b, i) { for (const v of this.allVars(i)) { const hit = this.vectorOver(this.view(v.type, v.addr, i), b.addr); if (hit !== null) return hit * (this.sizeOf(this.blockType(b)) || 1); } return b.size; }
  vectorOver(node, at) { if (node.title === 'std::vector' && node.kids[0].target === at) return node.facts[0][1]; if (node.title === 'std::string' && node.kids[0].target === at) return node.facts[0][1] + 1; for (const c of node.kids ?? []) { const r = this.vectorOver(c, at); if (r !== null) return r; } return null; }

  // ---- values
  view(type, addr, i, deep = 0) {
    const t = this.types[type] ?? { tag: 0, size: 0 }, mem = this.mem(i), node = { addr, size: t.size, type };
    if (deep > 9) return { ...node, k: 'other', text: '...' };
    if (t.tag === TAG.base || t.tag === TAG.enum) {
      const v = this.number(mem, addr, t.size); if (v === null) return { ...node, k: 'scalar', text: '?' };
      const base = t.tag === TAG.enum ? this.types[t.of]?.base ?? 6 : t.base, n = t.size * 8, d = new DataView(new ArrayBuffer(8)); d.setBigUint64(0, v, true);
      let text; if (base === 8) text = t.size === 4 ? String(+d.getFloat32(0, true).toPrecision(8)) : String(d.getFloat64(0, true)); else if (base === 10) text = v ? 'true' : 'false'; else if (base === 2) text = letter(Number(v)); else if (base === 6 || base === 13) text = String(BigInt.asIntN(n, v)); else text = String(v);
      return { ...node, k: 'scalar', text, num: base === 6 || base === 13 ? Number(BigInt.asIntN(n, v)) : base === 7 || base === 14 ? Number(v) : null };
    }
    if (t.tag === TAG.pointer) { const v = this.number(mem, addr, 8); return { ...node, k: 'pointer', of: t.of, known: !!t.of, target: v === null ? null : Number(v), text: v === null ? '?' : v === 0n ? 'null' : '0x' + v.toString(16).toUpperCase() }; }
    if (t.tag === TAG.array) { const each = this.sizeOf(t.of), n = Math.min(t.count, 64); return { ...node, k: 'array', of: t.of, count: t.count, kids: Array.from({ length: n }, (_, q) => ({ ...this.view(t.of, addr + q * each, i, deep + 1), name: `[${q}]` })) }; }
    if (t.tag === TAG.udt) return this.object(t, node, i, deep);
    return { ...node, k: 'other', text: '' };
  }
  members(type, addr) { const t = this.types[type], out = []; for (const m of t?.members ?? []) if (m.parent) out.push(...this.members(m.type, addr + m.off)); else out.push({ ...m, addr: addr + m.off }); return out; }
  object(t, node, i, deep) {
    const short = shortName(t.name), all = this.members(node.type, node.addr), dig = (list, name) => { for (const m of list) { if (m.name === name) return m; if (/^_My(pair|val2)$/.test(m.name)) { const f = dig(this.members(m.type, m.addr), name); if (f) return f; } } return null; };
    if (short === 'std::vector' && !t.name.includes('vector<bool')) {
      const [a, b, c] = ['_Myfirst', '_Mylast', '_Myend'].map(n => dig(all, n)); if (a && b && c) { const p = [a, b, c].map(m => this.view(m.type, m.addr, i, deep + 1)), each = this.sizeOf(p[0].of) || 1; return { ...node, k: 'object', title: 'std::vector', kids: [{ ...p[0], name: 'data' }], facts: [['size', (p[1].target - p[0].target) / each], ['room for', (p[2].target - p[0].target) / each]] }; }
    }
    if (short === 'std::unique_ptr' || short === 'std::shared_ptr') { const m = dig(all, '_Myval2') ?? dig(all, '_Ptr'); if (m && this.types[m.type]?.tag === TAG.pointer) return { ...node, k: 'object', title: short, kids: [{ ...this.view(m.type, m.addr, i, deep + 1), name: 'owns' }] }; }
    if (short === 'std::basic_string') {
      const [n, r, buf, ptr] = ['_Mysize', '_Myres', '_Bx', '_Bx'].map(q => dig(all, q)); if (n && r && buf) { const mem = this.mem(i), size = Number(this.number(mem, n.addr, 8) ?? 0n), room = Number(this.number(mem, r.addr, 8) ?? 0n), inside = room < 16, from = inside ? buf.addr : Number(this.number(mem, ptr.addr, 8) ?? 0n), text = this.bytes(mem, from, Math.min(size, 60)).map(b => b === undefined ? '?' : b >= 32 && b < 127 ? String.fromCharCode(b) : '.').join(''); return { ...node, k: 'object', title: 'std::string', kids: inside ? [{ k: 'scalar', name: 'text', text: `"${text}"`, addr: from, size: 16, type: null }] : [{ k: 'pointer', name: 'data', of: this.letterType, known: !!this.letterType, target: from, text: '0x' + from.toString(16).toUpperCase(), addr: ptr.addr, size: 8, type: null }], facts: [['size', size], ...(inside ? [['kept', 'inside the object']] : [])] }; }
    }
    const kids = all.map(m => m.table ? this.tableNode(node, m.addr, i) : { ...this.view(m.type, m.addr, i, deep + 1), name: m.name });
    return { ...node, k: 'object', title: short, kids: kids.filter(q => q.name || q.k === 'table') };
  }
  tableNode(node, addr, i) { const v = this.number(this.mem(i), addr, 8), t = this.rec.tables.find(q => BigInt(q.addr) === v); return { k: 'table', name: 'its methods', addr, size: 8, type: null, text: t ? `${shortName(t.name)}'s list` : v ? '0x' + v.toString(16).toUpperCase() : '?', table: t ?? null }; }
  leaves(node, path = '') { return node.kids ? node.kids.flatMap(c => this.leaves(c, path + (c.name?.startsWith('[') ? c.name : path ? '.' + (c.name ?? '') : c.name ?? ''))) : [{ ...node, path }]; }

  // ---- what an address means
  about(at, i) {
    for (const v of this.allVars(i).reverse()) { const size = this.sizeOf(v.type); if (at >= v.addr && at < v.addr + size) { const leaf = this.leaves(this.view(v.type, v.addr, i), v.name).find(q => at >= q.addr && at < q.addr + q.size); return { kind: 'var', name: leaf?.path ?? v.name, root: v.name, v, leaf, start: leaf?.addr ?? v.addr }; } }
    const b = this.blocksAt(i).findLast(q => at >= q.addr && at < q.addr + Math.max(1, q.size)); if (b) { const t = this.blockType(b), each = this.sizeOf(t) || 1, nth = Math.floor((at - b.addr) / each), many = b.size > each; return { kind: 'block', b, dead: b.died <= i, name: `${b.died <= i ? 'the freed block' : 'the heap block'}${many && t ? `, box ${nth}` : ''}`, start: b.addr + nth * each }; }
    const rsp = Number(this.regs[i].rsp), fn = this.fnAt(at); if (fn) return { kind: 'code', name: shortName(fn.name) }; if (at === 0) return { kind: 'null', name: 'address 0' };
    if (at < rsp && at > rsp - 65536) return { kind: 'gone', name: 'the stack space of a call that is over' };
    for (const f of this.frames[i]) if (at >= f.entry && at < f.entry + 8) return { kind: 'back', name: `the way back out of ${shortName(f.fn.name)}` };
    return { kind: 'unknown', name: `0x${at.toString(16).toUpperCase()}` };
  }

  // ---- what an instruction touches
  ins(i) { const s = this.steps[i], q = this.rec.ins[s.a]; return q ? { bytes: q[0], op: q[1], args: q[2], target: q[3], a: s.a } : null; }
  operands(args) { return args ? args.split(/, (?![^[]*\])/) : []; }
  place(i, text) {
    const m = text.match(/^(?:(\w+) ptr )?\[(.*)\]$/); if (!m) return null; const x = this.ins(i); let at = 0, indexed = false, direct = false;
    if (m[2].startsWith('rip')) return { at: x.target, size: WORD_SIZE[m[1]] ?? 8, indexed: false, direct: true };
    for (const part of m[2].replace(/ - /g, ' + -').split(' + ')) { const num = part.match(/^(-)?0x([0-9a-f]+)$/), idx = part.match(/^(\d)\*(\w+)$/); if (num) at += (num[1] ? -1 : 1) * parseInt(num[2], 16); else { const r = idx ? idx[2] : part; if (idx) indexed = true; if (/^r[sb]p$/.test(r)) direct = true; at += Number(BigInt.asIntN(64, this.reg(i, r))) * (idx ? +idx[1] : 1); if (!idx && !/^r[sb]p$/.test(r) && direct) indexed = true; } }
    return { at, size: WORD_SIZE[m[1]] ?? 8, indexed, direct };
  }
  access(i) {
    const x = this.ins(i); if (!x) return { reads: [], writes: [] }; const o = this.operands(x.args), places = o.map(q => this.place(i, q)), reads = [], writes = [];
    if (/^(lea|nop|call|jmp|ret|push|pop)$/.test(x.op) || x.op.startsWith('j')) return { reads, writes };
    places.forEach((p, k) => { if (!p) return; if (k === 0 && !/^(cmp|test|ucomis.|comis.)$/.test(x.op)) { writes.push(p); if (/^(add|sub|and|or|xor|inc|dec|neg|not|shl|shr|sar)$/.test(x.op)) reads.push(p); } else reads.push(p); });
    return { reads, writes };
  }
  value(i, text, size) { const p = this.place(i, text); if (p) { const v = this.number(this.mem(i), p.at, p.size); return v === null ? null : { v: BigInt.asIntN(p.size * 8, v), p }; } const h = text.match(/^(-)?0x([0-9a-f]+)$/); if (h) return { v: BigInt('0x' + h[2]) * (h[1] ? -1n : 1n) }; if (REG64[text]) return { v: BigInt.asIntN(REG64[text][1] * 8, this.reg(i, text)), r: text }; return null; }

  // ---- which bytes were ever given a value
  findWrites() {
    this.wrote = new Map(); const note = (at, n, i) => { for (let q = 0; q < n; q++) { const l = this.wrote.get(at + q); if (l) { if (l.at(-1) !== i) l.push(i); } else this.wrote.set(at + q, [i]); } };
    const seen = new Map(), top = this.rec.top, onStack = at => at < top && at > top - 1.1e6, look = s => { for (const [at, hex] of s.m ?? []) if (onStack(at)) for (let q = 0; q < hex.length / 2; q++) seen.set(at + q, hex.slice(2 * q, 2 * q + 2)); }; look(this.steps[0]);
    for (let i = 0; i + 1 < this.count; i++) {
      if (this.where[i]) for (const p of this.access(i).writes) note(p.at, p.size, i + 1);
      const s = this.steps[i + 1], rsp = Number(this.regs[i].rsp); for (const [at, hex] of s.m ?? []) if (at >= rsp || at < rsp - 1e7) for (let q = 0; q < hex.length / 2; q++) if (!onStack(at + q) || (seen.has(at + q) && seen.get(at + q) !== hex.slice(2 * q, 2 * q + 2))) note(at + q, 1, i + 1); look(s);
      if (s.h) for (const r of ['rcx', 'rdx', 'r8', 'r9']) { const at = Number(this.regs[i][r] ?? 0n); for (const v of this.allVars(i)) if (v.addr === at) note(at, this.sizeOf(v.type), i + 1); }
    }
  }
  filled(at, size, since, i) { for (let q = 0; q < size; q++) if (!(this.wrote.get(at + q) ?? []).some(w => w > since && w <= i)) return false; return true; }
  isFilled(leaf, i, frame, block) { if (!frame && !block) return true; if (block) return !block.raw || this.filled(leaf.addr, leaf.size, block.born, i); return this.filled(leaf.addr, leaf.size, frame.born, i); }

  // ---- the places where a person would like to pause
  findStops() {
    this.stops = []; let prev = null;
    for (let i = 0; i < this.count; i++) {
      const fn = this.where[i], frame = this.frames[i].at(-1); if (!fn || !frame) continue;
      if (this.steps[i].a < this.bodyAt(fn) && fn.lines.length > 1) continue;
      const line = this.lineOf[i], start = fn.lines.some(([at]) => at === this.steps[i].a), fresh = !prev || prev.frame !== frame, again = prev && !fresh && prev.line === line && start && this.steps[i].a <= this.steps[prev.i].a;
      if (fresh || line !== prev.line || again) {
        const back = prev && fresh && !(frame.born > prev.i); prev = { i, line, frame, enter: fresh && frame.born > (prev?.i ?? -1), back: back ? prev.frame : null }; this.stops.push(prev);
      }
    }
    const end = this.count - 1; this.stops.push({ i: end, line: this.lineOf[end] || prev?.line || 0, frame: this.frames[end].at(-1) ?? null, end: true, enter: false, back: null });
  }
  stopFor(i) { let k = 0; for (let q = 0; q < this.stops.length; q++) if (this.stops[q].i <= i) k = q; return k; }

  // ---- comparing two moments
  changes(from, to) {
    const read = (i, only) => { const m = new Map(); for (const v of this.allVars(i)) { const key = `${v.frame?.id ?? 'g'}:${v.name}@${v.addr}`; for (const l of this.leaves(this.view(v.type, v.addr, i), v.name)) m.set(`${key}:${l.path}`, { ...l, v }); } for (const b of this.blocksAt(i)) if (b.died > i) { const t = this.blockType(b), each = this.sizeOf(t); if (each) for (let q = 0; q < Math.min(64, Math.floor(this.usedBytes(b, i) / each)); q++) for (const l of this.leaves(this.view(t, b.addr + q * each, i), b.size > each ? `box ${q}` : 'the block')) m.set(`b${b.id}:${l.path}`, { ...l, b }); } return m; };
    const a = read(from), z = read(to), out = [];
    for (const [key, now] of z) { const was = a.get(key), fill = this.isFilled(now, to, now.v?.frame, now.b), filled = was && this.isFilled(was, from, was.v?.frame, was.b); if (!fill || (was && was.text === now.text && filled)) continue; if (!was && now.b && !fill) continue; out.push({ name: now.path, now: now.text, was: was && filled ? was.text : null, leaf: now, frame: now.v?.frame ?? null, block: now.b ?? null, param: !!now.v?.param }); }
    return out;
  }
  test(i) {
    const x = this.ins(i); if (!x || !/^j(?!mp)/.test(x.op) || i + 1 >= this.count) return null; let q = i - 1; while (q >= 0 && !/^(cmp|test|sub|and|add|ucomis.|comis.)$/.test(this.ins(q)?.op ?? '')) q--; const c = this.ins(q); if (!c || i - q > 3) return null;
    const jumped = this.steps[i + 1].a === x.target, o = this.operands(c.args), a = this.value(q, o[0]), b = this.value(q, o[1]), named = v => { if (!v) return null; if (v.p) { const m = this.about(v.p.at, q); return m.kind === 'var' || m.kind === 'block' ? m.name : null; } return this.cameFrom(q, v.r); };
    return { jumped, line: this.lineOf[i + 1], a: a?.v ?? null, b: b?.v ?? null, an: named(a), bn: named(b), op: c.op };
  }
  cameFrom(i, r) { const m = this.source(i, r); return m?.kind === 'var' || m?.kind === 'block' ? m.name : null; }
  source(i, r) { const full = REG64[r]?.[0]; for (let q = i - 1; q >= Math.max(0, i - 6); q--) { const x = this.ins(q); if (!x) return null; const o = this.operands(x.args); if (REG64[o[0]]?.[0] !== full) continue; if (!x.op.startsWith('mov')) return null; const p = this.place(q, o[1]); return p ? { ...this.about(p.at, q), at: p.at } : null; } return null; }
  // A pointer that is older than the block it leads to was meant for an earlier block at the same place.
  stale(i, m) {
    if (m.kind !== 'block' || m.dead || !this.blocks.some(b => b.id < m.b.id && b.addr < m.b.addr + m.b.size && m.b.addr < b.addr + b.size)) return null;
    const base = this.ins(i).args.match(/\[(\w+)/), from = base && this.source(i, base[1]); if (from?.kind !== 'var') return null;
    const set = (this.wrote.get(from.at) ?? []).filter(w => w <= i).at(-1); return set !== undefined && set < m.b.born ? from.name : null;
  }

  // ---- mistakes that can be seen in the recording
  warnings(from, to) {
    const out = [], add = (kind, text, at) => { if (!out.some(w => w.kind === kind && w.text === text)) out.push({ kind, text, at }); };
    const last = to === this.count - 1 && this.rec.end.kind === 'crash' ? to + 1 : to;
    for (let i = from; i < last; i++) {
      if (!this.where[i]) continue; const { reads, writes } = this.access(i), src = this.lines[this.lineOf[i] - 1] ?? '';
      for (const [list, verb] of [[writes, 'wrote'], [reads, 'read']]) for (const p of list) {
        const m = this.about(p.at, i), old = this.stale(i, m);
        if (old) add('freed', `${old} still holds the address of a block that was given back. That place now belongs to a new block, so this line ${verb} somebody else's memory.`, p.at);
        if (m.kind === 'block' && m.dead) add('freed', `This line ${verb} memory that was already given back.`, p.at);
        else if (m.kind === 'gone') add('gone', `This line ${verb} ${m.name}. Whatever is there now belongs to nobody.`, p.at);
        else if (m.kind === 'null' || (m.kind === 'unknown' && p.at < 65536)) add('null', `This line tried to use address ${p.at}. Nothing lives there.`, p.at);
        else if (p.indexed && m.kind === 'var' && !new RegExp(`\\b${m.root}\\b`).test(src)) add('stray', `This line never mentions ${m.root}, yet it ${verb === 'wrote' ? 'changed' : 'read'} ${m.root}. It went past the end of its array.`, p.at);
        else if (p.indexed && p.direct && (m.kind === 'unknown' || m.kind === 'back')) add('stray', `This line ${verb} past the end of its array, into ${m.kind === 'back' ? m.name : 'memory that no variable owns'}.`, p.at);
        if (verb === 'read' && m.kind === 'var' && m.v.frame && m.leaf && !this.isFilled(m.leaf, i, m.v.frame, null)) add('unset', `${m.name} was read before anyone gave it a value. The ${m.leaf.text} in it is left over from something else.`, p.at);
      }
    }
    return out;
  }
  returned(k) { const s = this.stops[k]; if (!s.back) return null; const fn = s.back.fn, t = this.types[fn.ret]; let q = s.i; while (q > 0 && this.frames[q - 1].at(-1) !== s.back) q--; if (!t || !t.size || t.tag === TAG.udt) return { fn, text: null }; const raw = this.regs[q].rax ?? 0n; if (t.tag === TAG.base && t.base === 8) { const d = new DataView(new ArrayBuffer(8)); d.setBigUint64(0, this.regs[q].xmm0 ?? 0n, true); return { fn, text: String(t.size === 4 ? +d.getFloat32(0, true).toPrecision(8) : d.getFloat64(0, true)) }; } const v = raw & (1n << BigInt(8 * t.size)) - 1n; return { fn, text: t.tag === TAG.pointer ? (v ? '0x' + v.toString(16).toUpperCase() : 'null') : t.base === 10 ? (v ? 'true' : 'false') : t.base === 2 ? letter(Number(v)) : t.base === 6 || t.base === 13 ? String(BigInt.asIntN(8 * t.size, v)) : String(v) }; }
  outputAt(i) { let n = 0; for (let q = 0; q <= i; q++) if (this.steps[q].o !== undefined) n = this.steps[q].o; return this.rec.out.slice(0, n); }
}
const letter = b => b >= 33 && b < 127 ? `'${String.fromCharCode(b)}'` : b === 32 ? "' '" : b === 0 ? "'\\0'" : b === 10 ? "'\\n'" : `char ${b}`;
