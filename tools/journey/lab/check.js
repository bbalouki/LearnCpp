// A recording can come from anybody. Every field is checked, because names and numbers end up in the page.
const isRecording = (() => {
  const num = v => typeof v === 'number' && Number.isFinite(v), str = v => typeof v === 'string' && v.length < 20000, yes = v => v === undefined || typeof v === 'boolean', maybe = (test, v) => v === undefined || test(v);
  const list = (v, test) => Array.isArray(v) && v.every(test), hex = v => typeof v === 'string' && /^[0-9a-f]{1,16}$/.test(v), bytes = v => typeof v === 'string' && /^(?:[0-9a-f]{2})*$/.test(v), plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const map = (v, test) => plain(v) && Object.entries(v).every(([k, x]) => /^\d+$/.test(k) && test(x));
  const variable = v => plain(v) && str(v.name) && num(v.type) && num(v.reg) && num(v.off) && yes(v.param);
  const fn = f => plain(f) && str(f.name) && num(f.lo) && num(f.hi) && num(f.ret) && list(f.lines, p => list(p, num) && p.length === 2) && f.lines.length > 0 && list(f.vars, variable) && list(f.scope, s => Array.isArray(s) && num(s[0]) && list(s[1], k => Number.isInteger(k) && k >= 0 && k < f.vars.length));
  const step = s => plain(s) && num(s.a) && maybe(r => plain(r) && Object.values(r).every(hex), s.r) && maybe(m => list(m, p => Array.isArray(p) && num(p[0]) && bytes(p[1])), s.m) && maybe(e => list(e, p => Array.isArray(p) && ['new', 'free'].includes(p[0]) && num(p[1]) && maybe(num, p[2])), s.e) && maybe(num, s.h) && maybe(str, s.n) && maybe(num, s.o);
  const type = t => plain(t) && num(t.tag) && num(t.size) && maybe(num, t.base) && maybe(num, t.of) && maybe(num, t.count) && maybe(str, t.name) && maybe(m => list(m, q => plain(q) && maybe(str, q.name) && num(q.off) && maybe(num, q.type) && yes(q.parent) && yes(q.table)), t.members);
  const ins = q => Array.isArray(q) && bytes(q[0]) && q[0].length > 0 && str(q[1]) && str(q[2]) && num(q[3]) && maybe(str, q[4]);
  return d => plain(d) && d.version === 1 && typeof d.code === 'string' && d.code.length < 200000 && typeof d.out === 'string' && num(d.top) && list(d.functions, fn) && d.functions.some(f => f.name === 'main')
    && list(d.globals, g => plain(g) && str(g.name) && num(g.type) && num(g.addr)) && list(d.tables, t => plain(t) && str(t.name) && num(t.addr) && list(t.methods, num)) && list(d.steps, step) && d.steps.length > 0 && d.steps.length <= 20000 && ['rsp', 'rbp', 'rax'].every(r => hex(d.steps[0].r?.[r]))
    && plain(d.end) && str(d.end.kind) && num(d.end.code) && hex(d.end.target) && map(d.types, type) && map(d.ins, ins);
})();
