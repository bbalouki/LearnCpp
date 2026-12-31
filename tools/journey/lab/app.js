const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const mono = s => `<span class="m">${esc(s)}</span>`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const hexOf = n => '0x' + n.toString(16).toUpperCase();
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const S = { id: 'loop', k: 0, i: 0, deep: false, ask: false, asking: null, verdict: null, right: 0, asked: 0, play: 0, about: null, own: null };
let T = null;
const lesson = () => S.id === 'own' ? [0, S.own?.title ?? 'Your program', '', ''] : LESSONS[S.id];
const here = () => T.stops[S.k];
const now = () => S.deep ? S.i : here().i;
const before = () => S.deep ? Math.max(0, S.i - 1) : S.k ? T.stops[S.k - 1].i : 0;

// ================================================================ names of types
function typeName(t) {
  const q = T.types[t]; if (!q) return '';
  if (q.tag === TAG.base) return ({ 1: 'void', 2: 'char', 3: 'wchar_t', 10: 'bool', 32: 'char16_t', 33: 'char32_t', 34: 'char8_t' })[q.base] ?? (q.base === 8 ? (q.size === 4 ? 'float' : 'double') : ((q.base === 7 || q.base === 14 ? 'unsigned ' : '') + ({ 1: 'char', 2: 'short', 4: 'int', 8: 'long long' }[q.size] ?? 'number')));
  if (q.tag === TAG.pointer) return `${typeName(q.of) || 'function'}*`;
  if (q.tag === TAG.array) return `${typeName(q.of)}[${q.count}]`;
  return shortName(q.name);
}

// ================================================================ the source code
const WORDS = new Set('auto int char bool float double void short long unsigned signed const constexpr return if else for while do break continue struct class public private protected new delete nullptr true false static_cast override virtual explicit noexcept default using namespace template typename enum switch case this static inline throw try catch operator sizeof final mutable'.split(' '));
function paintLine(text) {
  return text.replace(/(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|<[a-z_]+>(?=\s*$))|(#\w+|[A-Za-z_]\w*)|(\b\d[\w.']*)|([^A-Za-z_\d"'#/]+|.)/g, (m, c, s, w, n) => c ? `<span class="cm">${esc(c)}</span>` : s ? `<span class="str">${esc(s)}</span>` : w ? (WORDS.has(w) || w[0] === '#' ? `<span class="kw">${esc(w)}</span>` : esc(w)) : n ? `<span class="num">${esc(n)}</span>` : esc(m));
}
function drawCode() {
  const stop = here(), i = now(), line = T.lineOf[i] || stop.line, ran = S.k && !S.deep ? T.stops[S.k - 1].line : 0, over = stop.end && !S.deep, waits = new Set(T.frames[i].slice(0, -1).map((f, q) => T.frames[i][q + 1].from));
  const known = new Set(T.stops.map(s => s.line));
  $('#src').innerHTML = T.lines.map((t, q) => { const n = q + 1, is = n === line && !over; return `<div class="${is ? 'next' : waits.has(n) ? 'wait' : n === ran ? 'ran' : ''} ${known.has(n) ? 'has' : ''}" data-line="${n}"><i>${n}</i><u>${is ? '&#9656;' : ''}</u><span>${paintLine(t) || ' '}</span></div>`; }).join('');
  const wide = Math.max(...T.lines.map(l => l.length)), room = $('#src').clientWidth - 62; $('#src').style.fontSize = `${Math.max(10.5, Math.min(13.5, room / wide / .605)).toFixed(2)}px`;
  const mark = $('#src .next'); if (mark) keep(mark, $('#src'));
  $('#asm').hidden = !S.deep; if (!S.deep) return;
  const fn = T.where[i]; if (!fn) { $('#asm').innerHTML = '<li class="head">Back in the system</li>'; return; }
  const all = Object.keys(T.rec.ins).map(Number).filter(a => a >= fn.lo && a < fn.hi).sort((a, b) => a - b), at = T.steps[i].a;
  $('#asm').innerHTML = `<li class="head">${esc(shortName(fn.name))}</li>` + all.map(a => { const [bytes, op, args, target] = T.rec.ins[a], to = target && /^(call|j)/.test(op) ? T.fnAt(target) : null; return `<li class="${a === at ? 'next' : T.lineAt(fn, a) === line ? 'on' : ''}"><span>${bytes.match(/../g).slice(0, 6).join(' ')}${bytes.length > 12 ? ' ..' : ''}</span><b>${esc(op)}</b><span style="font-size:12px;color:inherit">${op === 'call' && to ? esc(shortName(to.name)) : op.startsWith('j') && to ? `line ${T.lineAt(to, target)}` : esc(args)}</span></li>`; }).join('');
  const on = $('#asm .next'); if (on) keep(on, $('#asm'));
}
function keep(el, box) { const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); if (a.top < b.top + 24) box.scrollTop -= b.top + 60 - a.top; else if (a.bottom > b.bottom - 24) box.scrollTop += a.bottom - b.bottom + 60; }

// ================================================================ the picture of memory
const STACK = { x: 0, w: 350 }, HEAP = { x: 460, w: 300 };
const text = (x, y, s, o = '') => `<text x="${x}" y="${y}" ${o}>${s}</text>`;
const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '\u2026' : s;
// On a narrow screen the heap goes under the stack, so that both stay readable.
const narrow = () => size()[0] < 560;
let spots = [], wires = [], changed = new Set(), P = {};
function byteRow(addr, size, x, y, w, i) {
  const mem = T.mem(i), n = Math.min(size, 8), each = w / n; let g = '';
  for (let q = 0; q < n; q++) { const b = mem.get(addr + q), cx = x + each * (q + .5); g += text(cx, y, b === undefined ? '??' : b.toString(16).toUpperCase().padStart(2, '0'), `text-anchor="middle" font-size="${each < 13 ? 7 : 9.5}" class="mono dim"`) + (b === undefined ? '' : `<g class="bits">${text(cx, y + 7, b.toString(2).padStart(8, '0'), `text-anchor="middle" font-size="${Math.min(4, each / 5)}" class="mono dim"`)}</g>`); }
  return g;
}
function box(leaf, x, y, w, h, i, opt = {}) {
  const hot = changed.has(leaf.addr), empty = opt.empty, dead = opt.dead, key = `${leaf.addr}|${leaf.type ?? ''}|${opt.name ?? leaf.name ?? ''}`;
  spots.push({ addr: leaf.addr, size: Math.max(1, leaf.size), x, y, w, h, in: opt.zone });
  if (leaf.k === 'pointer' && leaf.target && !empty && !dead) wires.push({ from: { x, y, w, h }, to: leaf.target, zone: opt.zone, of: leaf.of });
  const fill = dead ? 'url(#dead)' : empty ? 'url(#unset)' : hot ? 'var(--val-w)' : leaf.k === 'pointer' || leaf.k === 'table' ? 'var(--adr-w)' : 'var(--mem-w)', edge = hot && !dead ? 'var(--val)' : '#8b8b95', size = Math.min(17, (w - 8) / Math.max(1, leaf.text.length) / .6);
  return `<g class="k ${hot ? 'new' : ''}" tabindex="0" role="button" aria-label="${esc((opt.name ?? leaf.name ?? 'value') + ' ' + leaf.text)}" data-k="${esc(key)}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${edge}" stroke-width="${hot ? 1.8 : 1}"/>${text(x + w / 2, y + h / 2 + size * .35, esc(leaf.text), `text-anchor="middle" font-size="${size.toFixed(1)}" font-weight="700" class="mono" ${dead || empty ? 'style="fill:#62626c"' : ''}`)}${leaf.size <= 8 && w > 30 ? byteRow(leaf.addr, leaf.size, x, y + h + 10, w, i) : ''}</g>`;
}
// Draws one variable and returns its height.
function item(node, name, x, y, w, i, opt) {
  if (node.k === 'array') {
    const n = node.kids.length, flat = node.kids.every(c => !c.kids); if (!flat) { let g = text(x, y + 14, esc(cut(name, 30)), 'font-size="14" class="mono"'), h = 22; for (const c of node.kids.slice(0, 8)) { const r = item(c, c.name, x + 10, y + h, w - 10, i, opt); g += r.g; h += r.h; } return { g, h }; }
    const per = Math.min(n, 8, Math.max(4, Math.floor(w / 46))), cw = Math.min(64, w / per); let g = text(x, y + 14, `${esc(cut(name, 24))} <tspan class="dim" font-size="12" font-family="var(--gill)">${esc(typeName(node.type))}</tspan>`, 'font-size="14.5" class="mono"');
    const shown = node.kids.slice(0, node.count > 64 ? 16 : 64), rest = node.count - shown.length; shown.forEach((c, q) => { const cx = x + (q % per) * cw, cy = y + 32 + Math.floor(q / per) * 56; g += text(cx + cw / 2, cy - 3, c.name, 'text-anchor="middle" font-size="10" class="dim"') + box(c, cx, cy, cw, 28, i, { ...opt, name: name + c.name, empty: opt.empty(c), dead: opt.dead }); });
    const h = 32 + Math.ceil(shown.length / per) * 56; if (rest > 0) g += text(x, y + h - 2, `and ${rest.toLocaleString('en-US')} more`, 'font-size="12.5" class="dim"'); return { g, h: h + (rest > 0 ? 16 : 0) };
  }
  if (node.k === 'object') {
    let g = '', h = 24; for (const c of node.kids) { const r = item(c, c.name, x + 10, y + h, w - 20, i, opt); g += r.g; h += r.h; } if (node.facts) { g += text(x + 10, y + h + 8, node.facts.map(([a, b]) => `${a} ${b}`).join(', '), 'font-size="12.5" class="dim"'); h += 16; } if (!node.kids.length) { g += text(x + 10, y + h + 6, 'no fields', 'font-size="12.5" class="dim"'); h += 14; }
    spots.push({ addr: node.addr, size: node.size, x, y, w, h: h + 2, in: opt.zone, whole: true });
    return { g: `<rect x="${x}" y="${y}" width="${w}" height="${h + 2}" fill="#fff" stroke="#a9a9b3"/>` + text(x + 10, y + 16, `${esc(cut(name, 18))} <tspan class="dim" font-size="12" font-family="var(--gill)">${esc(cut(node.title, 22))}</tspan>`, 'font-size="14.5" class="mono"') + g, h: h + 12 };
  }
  const vw = Math.min(170, w * .52), empty = opt.empty(node);
  return { g: text(x, y + 15, esc(cut(name, 15)), 'font-size="14.5" class="mono"') + text(x, y + 29, empty ? 'not set yet' : esc(cut(node.k === 'table' ? 'hidden pointer' : typeName(node.type), 22)), 'font-size="11.5" class="dim"') + box(node, x + w - vw, y, vw, 30, i, { ...opt, name, empty }), h: 50 };
}
function drawFrames(i) {
  const list = T.frames[i], many = list.length > 7, show = many ? [...list.slice(0, 1), null, ...list.slice(-5)] : list; let g = '', y = 30;
  if (T.rec.globals.length) { let h = 34, r = ''; for (const v of T.rec.globals) { const q = item(T.view(v.type, v.addr, i), v.name, STACK.x + 12, y + h, STACK.w - 24, i, { zone: 'g', empty: () => false }); r += q.g; h += q.h; } g += card(STACK.x, y, STACK.w, h + 4, 'Global variables', 'live as long as the program', false) + r; y += h + 18; }
  g += text(STACK.x, y - 8 + (T.rec.globals.length ? 14 : 0), 'The stack', 'font-size="17" font-weight="700"') + text(STACK.x + STACK.w, y - 8 + (T.rec.globals.length ? 14 : 0), 'grows downward', 'font-size="12" class="dim" text-anchor="end"'); if (T.rec.globals.length) y += 14;
  const back = list.length ? null : text(STACK.x + 10, y + 24, 'Empty: main is over.', 'font-size="14" class="dim"'); if (back) return { g: g + back, h: y + 40 };
  for (const f of show) {
    if (!f) { g += text(STACK.x + STACK.w / 2, y + 16, `${list.length - 6} more frames`, 'text-anchor="middle" font-size="14" class="dim"'); y += 30; continue; }
    const top = f === list.at(-1), next = list[list.indexOf(f) + 1], vars = T.varsOf(f, i).sort((a, b) => b.addr - a.addr); let h = 34, r = '';
    for (const v of vars) { const q = item(T.view(v.type, v.addr, i), v.name, STACK.x + 12, y + h, STACK.w - 24, i, { zone: 's', empty: leaf => !T.isFilled(leaf, i, f, null) }); r += q.g; h += q.h; }
    if (!vars.length) { r += text(STACK.x + 12, y + h + 6, top ? 'nothing in it yet' : 'no variables', 'font-size="12.5" class="dim"'); h += 16; }
    g += card(STACK.x, y, STACK.w, h + 2, shortName(f.fn.name), top ? 'running' : `waits at line ${next?.from ?? '?'}`, top) + r; y += h + 10;
  }
  return { g, h: y };
}
const card = (x, y, w, h, title, right, on) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="${on ? 'var(--code)' : '#8b8b95'}" stroke-width="${on ? 2.4 : 1.2}"/><rect x="${x}" y="${y}" width="${w}" height="24" fill="${on ? 'var(--code-w)' : '#f1f1f4'}"/>${text(x + 10, y + 17, esc(cut(title, 26)), 'font-size="14.5" font-weight="700"')}${text(x + w - 10, y + 17, esc(right), 'font-size="12" text-anchor="end" class="dim"')}`;
function drawHeap(i, y) {
  const list = T.blocksAt(i); if (!T.blocks.length) return { g: '', h: 0 };
  let g = text(HEAP.x, y - 8, 'The heap', 'font-size="17" font-weight="700"') + text(HEAP.x + HEAP.w, y - 8, 'lives until it is freed', 'font-size="12" class="dim" text-anchor="end"'); if (!list.length) g += text(HEAP.x, y + 20, 'Nothing here yet.', 'font-size="14" class="dim"');
  const gone = list.filter(b => b.died <= i), hidden = gone.length > 5 ? gone.slice(0, gone.length - 5) : []; if (hidden.length) { g += text(HEAP.x, y + 14, `${hidden.length} older blocks, all given back`, 'font-size="12.5" class="dim"'); y += 26; }
  for (const b of list) {
    if (hidden.includes(b)) continue; const dead = b.died <= i, t = T.blockType(b), each = T.sizeOf(t), n = each ? Math.floor(b.size / each) : 0, used = dead ? b.size : T.usedBytes(b, i); let h = 30, r = '';
    if (n) { const kids = Array.from({ length: Math.min(n, 64) }, (_, q) => ({ ...T.view(t, b.addr + q * each, i), name: `[${q}]` })), o = { zone: 'h', dead, empty: leaf => !dead && (leaf.addr >= b.addr + used || !T.isFilled(leaf, i, null, b)) }; if (n === 1) { const q = item(kids[0], kids[0].k === 'object' ? '' : 'value', HEAP.x + 12, y + h, HEAP.w - 24, i, o); r = q.g; h += q.h; } else { const q = item({ k: 'array', kids, count: n, type: null, addr: b.addr }, '', HEAP.x + 12, y + h - 18, HEAP.w - 24, i, o); r = q.g; h += q.h - 18; } }
    else { r = text(HEAP.x + 12, y + h + 10, `${b.size} bytes, no named type`, 'font-size="13" class="dim"'); h += 22; }
    spots.push({ addr: b.addr, size: Math.max(1, b.size), x: HEAP.x, y, w: HEAP.w, h, in: 'h', whole: true });
    g += `<g ${b.born === i || (b.born > before() && b.born <= i) ? 'class="new"' : ''}>` + card(HEAP.x, y, HEAP.w, h + 2, plural(b.size, 'byte'), dead ? 'given back' : hexOf(b.addr), false) + r + '</g>'; y += h + 14;
  }
  return { g, h: y };
}
// Where a call that is over once had its variables. A dangling pointer still points there.
function drawGone(i, y) {
  const lost = wires.filter(w => T.about(w.to, i).kind === 'gone'); if (!lost.length) return { g: '', h: 0 }; const seen = new Map(lost.map(w => [w.to, w]));
  let g = text(STACK.x, y + 24, 'Below the stack: free for the next call', 'font-size="13.5" font-weight="700" style="fill:var(--val)"'), h = 34; for (const [at, w] of seen) { const v = w.of ? T.view(w.of, at, i) : { k: 'scalar', text: '?', addr: at, size: 1 }; g += box({ ...v, name: 'nobody' }, STACK.x + 12, y + h, 150, 30, i, { zone: 's', dead: true, name: 'nobody' }); h += 50; } return { g, h };
}
function drawWires(i) {
  let g = ''; const lanes = { s: 0, h: 0 };
  for (const w of wires) {
    const a = w.from, m = T.about(w.to, i); let hit = spots.filter(s => w.to >= s.addr && w.to < s.addr + s.size).sort((p, q) => (p.addr === w.to ? 0 : 1) - (q.addr === w.to ? 0 : 1) || !!p.whole - !!q.whole)[0]; if (!hit || (hit.x === a.x && hit.y === a.y)) continue;
    const bad = m.kind === 'gone' || (m.kind === 'block' && m.dead), col = bad ? 'var(--val)' : 'var(--adr)', dash = bad ? 'stroke-dasharray="6 5"' : '', y1 = a.y + a.h / 2, y2 = hit.y + Math.min(hit.h / 2, 14); let d;
    if (hit.in === 'h' && w.zone !== 'h' && !hit.whole && hit.x > HEAP.x + 90 && m.b && T.sizeOf(T.blockType(m.b)) === m.b.size) hit = { ...hit, x: HEAP.x };
    if (hit.in === 'h' && w.zone !== 'h' && !narrow()) { const x1 = a.x + a.w; d = `M${x1} ${y1} C${x1 + 70} ${y1} ${hit.x - 70} ${y2} ${hit.x - 3} ${y2}`; }
    else if (hit.in === 'h') { const x1 = a.x + a.w, x2 = narrow() ? HEAP.x + HEAP.w : hit.x + hit.w, r = Math.max(x1, x2) + 34 + 12 * lanes.h++; d = `M${x1} ${y1} C${r} ${y1} ${r} ${y2} ${x2 + 3} ${y2}`; }
    else if (w.zone === 'h') { const x2 = hit.x + hit.w; d = `M${a.x} ${y1} C${a.x - 70} ${y1} ${x2 + 70} ${y2} ${x2 + 3} ${y2}`; }
    else { const r = STACK.x + STACK.w + 26 + 13 * lanes.s++, x1 = a.x + a.w, x2 = hit.x + hit.w; d = `M${x1} ${y1} C${r} ${y1} ${r} ${y2} ${x2 + 3} ${y2}`; }
    g += `<path d="${d}" fill="none" stroke="${col}" stroke-width="2" ${dash} marker-end="url(#tip${bad ? 'B' : ''})"/>`;
  }
  return g;
}
const DEFS = `<defs>${['', 'B'].map(b => `<marker id="tip${b}" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--${b ? 'val' : 'adr'})"/></marker>`).join('')}<pattern id="unset" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#fff"/><path d="M0 0V7" stroke="#d6d6de" stroke-width="2.4"/></pattern><pattern id="dead" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="7" height="7" fill="#fdf3f1"/><path d="M0 0V7" stroke="#ecc9c4" stroke-width="2.4"/></pattern></defs>`;
function drawMap() {
  const i = now(); spots = []; wires = []; changed = new Set(moves().map(c => c.leaf.addr));
  const slim = narrow(); HEAP.x = slim ? 0 : 460; HEAP.w = slim ? STACK.w : 300;
  const a = drawFrames(i), b = drawHeap(i, slim ? a.h + 40 : 30), c = drawGone(i, slim ? Math.max(a.h, b.h) : a.h); $('#map').innerHTML = DEFS + a.g + b.g + c.g + drawWires(i);
  P = { x: -14, y: -4, w: (T.blocks.length ? HEAP.x + HEAP.w : STACK.x + STACK.w) + (slim ? 78 : 62), h: Math.max(a.h, b.h, slim ? b.h + c.h : a.h + c.h) + 14 }; if (!cam.held) fit();
}

// ---- camera
const cam = { x: 0, y: 0, w: 800, held: false }; let raf = 0;
const size = () => { const r = $('#stage').getBoundingClientRect(); return [r.width || 1, r.height || 1]; };
function aim() { const [w, h] = size(); $('#map').setAttribute('viewBox', `${cam.x} ${cam.y} ${cam.w} ${cam.w * h / w}`); $('#map').classList.toggle('deep', w / cam.w > 2.1); }
function glide(to) { cancelAnimationFrame(raf); if (calm.matches || document.hidden) { Object.assign(cam, to); aim(); return; } const from = { ...cam }, t0 = performance.now(); const go = t => { const p = Math.max(0, Math.min(1, (t - t0) / 260)), e = 1 - (1 - p) ** 3; for (const q of ['x', 'y', 'w']) cam[q] = from[q] + (to[q] - from[q]) * e; aim(); if (p < 1) raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go); }
function fit() { const [w, h] = size(), top = 46, tall = P.h * w / Math.max(80, h - top - 26), cw = Math.max(P.w, narrow() ? Math.min(tall, P.w * 1.5) : tall, w / 1.35); glide({ x: P.x - (cw - P.w) / 2, y: P.y - top * cw / w, w: cw }); }
function zoomAt(f, px, py) { cancelAnimationFrame(raf); const [w, h] = size(); px ??= w / 2; py ??= h / 2; const s = cam.w / w, nw = Math.min(6000, Math.max(40, cam.w / f)); cam.x += px * (s - nw / w); cam.y += py * (s - nw / w); cam.w = nw; cam.held = true; aim(); }

// ================================================================ what happened, in words
let movesAt = '', movesNow = [];
function moves() { const key = `${S.id}|${before()}|${now()}|${S.deep}`; if (movesAt !== key) { movesAt = key; movesNow = now() > before() ? T.changes(before(), now()) : []; } return movesNow; }
const nameIn = (c, many) => many && c.frame ? `${c.name} in ${shortName(c.frame.fn.name)}` : c.name;
function testWords(t) {
  if (t.a === null || t.b === null || t.op !== 'cmp') return null; const show = (v, n) => n ? `${mono(n)} (${v})` : `${v}`, how = t.a === t.b ? 'the same as' : t.a > t.b ? 'more than' : 'less than';
  return `${show(t.a, t.an)} is ${how} ${show(t.b, t.bn)}, so ${t.jumped ? `the processor jumps to line ${t.line}` : 'it goes straight on'}.`;
}
function story(k) {
  const s = T.stops[k], p = T.stops[k - 1], out = []; if (!p) return out; const list = T.changes(p.i, s.i), src = T.lines[p.line - 1] ?? '';
  if (s.enter) { const vars = T.varsOf(s.frame, s.i).filter(v => v.param).map(v => `${mono(v.name)} is ${mono(T.leaves(T.view(v.type, v.addr, s.i), v.name)[0]?.text ?? '?')}`); out.push(`Line ${p.line} calls ${mono(shortName(s.frame.fn.name))}. It gets a frame of its own${vars.length ? `, where ${vars.join(' and ')}` : ''}.`); }
  if (s.back) { const r = T.returned(k); out.push(`${mono(shortName(r.fn.name))} is finished${r.text !== null ? ` and hands back ${mono(r.text)}` : ''}. Its frame is gone.`); }
  if (!/\bdelete\b/.test(src)) for (let i = p.i; i < s.i; i++) { const t = T.where[i] && T.test(i), w = t && testWords(t); if (w) out.push(w); }
  for (let i = p.i + 1; i <= s.i; i++) for (const [what, at, n] of T.steps[i].e ?? []) out.push(what === 'new' ? `The heap hands out ${plural(n, 'byte')} at ${mono(hexOf(at))}.` : `The block at ${mono(hexOf(at))} is given back.`);
  const many = T.frames[s.i].length > 1, runs = new Map(), alone = []; let shown = 0;
  for (const c of list) { const m = c.was === null && c.name.match(/^(.*?)(?:\[|box )(\d+)\]?$/); if (!m) { alone.push(c); continue; } const key = c.block ? 'b' + c.block.id : c.frame?.id + m[1]; if (!runs.has(key)) { runs.set(key, []); alone.push(runs.get(key)); } runs.get(key).push(c); }
  for (const c of alone) { if (Array.isArray(c)) { if (++shown > 6) continue; const base = c[0].block ? c[0].name : nameIn(c[0], many); out.push(c.length === 1 ? `${mono(base)} starts as ${mono(c[0].now)}.` : `${c[0].block ? 'The boxes of the new block' : 'The boxes of ' + mono(base.replace(/\[\d+\]$/, ''))} start as ${mono(c.slice(0, 12).map(q => q.now).join(', ') + (c.length > 12 ? ' ...' : ''))}.`); continue; } if (s.enter && c.param && c.frame === s.frame) continue; if (++shown > 6) continue; const pointer = c.leaf.k === 'pointer', name = nameIn(c, many); out.push(c.was === null ? `${mono(name)} starts as ${mono(c.now)}.` : pointer && c.now !== 'null' ? `${mono(name)} now points to ${mono(c.now)}.` : `${mono(name)} changes from ${mono(c.was)} to ${mono(c.now)}.`); }
  if (shown > 6) out.push(`${shown - 6} more values change.`);
  for (let i = p.i + 1; i <= s.i; i++) { const q = T.steps[i]; if (q.h > 25 && q.n && !/^mem(set|cpy|move)$/.test(q.n)) out.push(`Inside ${mono(libraryName(q.n))} the processor did ${q.h.toLocaleString('en-US')} more instructions. The lab steps over library code.`); }
  if (!s.enter && !s.back && s.frame === p.frame && s.line < p.line && !s.end) out.push(`Back up to line ${s.line}.`);
  const wrote = T.outputAt(s.i).slice(T.outputAt(p.i).length); if (wrote) out.push(`It prints ${mono(wrote === '\n' ? 'a new line' : wrote.trimEnd().slice(0, 60))}.`);
  if (!out.length && !s.end) out.push(`Line ${p.line} is done.`);
  return out;
}
function ending() {
  const e = T.rec.end, code = e.code >>> 0, ret = e.code | 0;
  if (e.kind === 'exit') return ['The end', `main is over. The program hands ${mono(ret)} back to Windows.`];
  if (e.kind === 'throw') return ['An exception', 'The program threw an exception. The lab cannot follow the search for a catch, so the recording stops here.'];
  if (e.kind === 'limit') return ['Still running', `The recording stops here, after ${plural(T.count, 'step')}. The program itself would go on.`];
  if (e.kind === 'time') return ['Too slow', 'The program took too long, or waited for input that never came. The recording stops here.'];
  const why = { 0xC0000005: `It touched the address ${mono('0x' + e.target.toUpperCase())}, and nothing is there.`, 0xC00000FD: 'The stack is full: there is no room for another frame.', 0xC0000094: 'It divided a whole number by zero.', 0xC0000374: 'The heap found its own notes damaged.', 0xC0000409: 'A check inside the library failed, and it gave up at once.', 0x80000003: 'It hit a stop instruction: a check failed.' }[code] ?? 'Something went wrong.';
  return ['Windows stops the program', `${why} The error code is ${mono('0x' + code.toString(16).toUpperCase())}.`];
}
function sayIns(i) {
  const x = T.ins(i); if (!x) return 'Back in the system: main is over.'; const o = T.operands(x.args), nm = q => { const p = T.place(i, q); if (p) { const m = T.about(p.at, i); return `<b>${esc(m.name)}</b>`; } return mono(q); }, op = x.op, rsp = o[0] === 'rsp';
  if (op === 'sub' && rsp) return `Make room for ${T.value(i, o[1])?.v.toLocaleString('en-US') ?? 'some'} bytes on the stack.`; if (op === 'add' && rsp) return 'Give the stack room back.';
  if (op === 'push') return `Put ${mono(o[0])} on top of the stack.`; if (op === 'pop') return `Take the top of the stack into ${mono(o[0])}.`;
  if (op === 'ret') return 'Go back to where the call came from.'; if (op === 'call') { const f = T.fnAt(x.target) ?? T.where[i + 1]; return f && T.steps[i + 1]?.a === f.lo ? `Call ${mono(shortName(f.name))}. The way back is written on the stack.` : `Call ${mono(libraryName(T.steps[i + 1]?.n || 'library code'))}, which is library code.`; }
  if (op === 'jmp') return `Jump to line ${T.lineAt(T.where[i], x.target)}, always.`; if (op.startsWith('j')) { const t = T.test(i); return (t && testWords(t)) || `Jump to line ${T.lineAt(T.where[i], x.target)} if the last test says so.`; }
  if (op === 'lea') { const p = T.place(i, o[1]), m = p && T.about(p.at, i); return `Work out the address of <b>${esc(m?.name ?? 'something')}</b> and keep it in ${mono(o[0])}.`; }
  if (/^mov/.test(op)) return `Copy ${nm(o[1] ?? '')} into ${nm(o[0])}.`; if (op === 'cmp' || op === 'test' || /comis/.test(op)) return `Compare ${nm(o[0])} with ${nm(o[1])}. The answer goes into the flags.`; if (op === 'xor' && o[0] === o[1]) return `Set ${mono(o[0])} to 0.`;
  if (/^(add|sub|and|or|xor)/.test(op)) return `${{ add: 'Add', sub: 'Subtract', and: 'AND', or: 'OR', xor: 'XOR' }[op.match(/^[a-z]{2,3}/)[0]] ?? 'Work with'} ${nm(o[1])} ${op.startsWith('sub') ? 'from' : 'to'} ${nm(o[0])}.`; if (/mul/.test(op)) return `Multiply ${o.map(nm).join(' and ')}.`; if (/div/.test(op)) return `Divide by ${nm(o[0])}.`; if (op === 'nop') return 'Do nothing.'; return `Do ${mono(`${op} ${x.args}`)}.`;
}

// ================================================================ questions
const mixed = (list, seed) => list.map((v, i) => [(i * 7919 + seed * 104729) % 101, v]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
function question(k) {
  const p = T.stops[k], s = T.stops[k + 1]; if (!s || p.end) return null; const src = T.lines[p.line - 1]?.trim();
  if (s.enter) { const n = T.frames[p.i].length; return { q: `Line ${p.line} calls a function. How many frames will be on the stack?`, right: String(n + 1), all: mixed([n + 1, n, n + 2].filter(v => v > 0).map(String), k) }; }
  const list = T.changes(p.i, s.i).filter(c => c.leaf.k === 'scalar' && c.leaf.num !== null && c.leaf.num !== undefined && !c.name.startsWith('box '));
  let test = null; for (let i = p.i; i < s.i; i++) test = (T.where[i] && T.test(i)) || test;
  if (test && s.line !== p.line && !s.end && s.frame === p.frame && !/\bdelete\b/.test(src)) { const x = [...T.where[p.i].lines.map(l => l[1])].filter(n => n !== p.line && n !== s.line), near = [...new Set(x)].sort((a, b) => Math.abs(a - s.line) - Math.abs(b - s.line)).slice(0, 2); if (near.length) return { q: `Line ${p.line} runs now: a test. Which line comes next?`, right: `line ${s.line}`, all: mixed([s.line, ...near].map(n => `line ${n}`), k) }; }
  if (list.length) { const c = list[0], n = Number(c.now), was = c.was === null ? null : Number(c.was); const wrong = [...new Set([was, n + 1, n - 1, was === null ? 0 : was * 2, n + 2].filter(v => v !== null && v !== n))].slice(0, 3); return { q: `Line ${p.line} runs now. What will ${mono(c.name)} be?`, right: String(n), all: mixed([n, ...wrong].map(String), k + 1) }; }
  const e = []; for (let i = p.i + 1; i <= s.i; i++) e.push(...(T.steps[i].e ?? []).map(q => q[0])); if (e.length) { const right = e.includes('new') && e.includes('free') ? 'a new block, and an old one given back' : e.includes('new') ? 'a new block appears' : 'a block is given back'; return { q: `Line ${p.line} runs now. What happens on the heap?`, right, all: mixed(['a new block appears', 'a block is given back', 'nothing', 'a new block, and an old one given back'], k) }; }
  return null;
}

// ================================================================ the right side
function drawStory() {
  const s = here(), l = lesson(); let h = '';
  if (S.verdict) h += `<p class="verdict ${S.verdict.ok ? 'yes' : 'no'}"><b>${S.verdict.ok ? 'Right.' : `Not quite: it is ${esc(S.verdict.right)}.`}</b> ${S.right} of ${S.asked} so far.</p>`;
  if (S.asking) { $('#story').innerHTML = `<div class="ask"><h2>What do you think?</h2><p>${S.asking.q}</p>${S.asking.all.map(a => `<button class="plain opt" data-a="${esc(a)}">${esc(a)}</button>`).join('')}</div>`; return; }
  if (S.deep) { const i = S.i; h += `<h2>Instruction ${i + 1} of ${T.count}</h2>`; if (i) { h += `<h3>Just done</h3><ul class="said"><li>${sayIns(i - 1)}</li>${moves().slice(0, 6).map(c => `<li>${mono(c.name)} is now ${mono(c.now)}.</li>`).join('')}${T.steps[i].h ? `<li>${T.steps[i].h.toLocaleString('en-US')} library instructions were stepped over.</li>` : ''}</ul>`; h += bad(T.warnings(i - 1, i)); } if (i < T.count - 1 || T.rec.end.kind === 'crash') h += `<h3>Next</h3><p class="next-up">${sayIns(i)}</p>`; if (i === T.count - 1) h += closing(); }
  else {
    if (!S.k) h += `<h2>${esc(l[1])}</h2>${l[3] ? `<p>${esc(l[3])}</p>` : '<p>This is a real recording of your program. Press next to walk through it.</p>'}`; else { h += `<h3>What line ${T.stops[S.k - 1].line} did</h3><ul class="said">${story(S.k).map(t => `<li>${t}</li>`).join('')}</ul>` + bad(T.warnings(T.stops[S.k - 1].i, s.i)); }
    if (s.end) h += closing(); else h += `<h3>Next, line ${s.line}</h3><p class="next-up m">${esc(T.lines[s.line - 1]?.trim() ?? '')}</p>`;
  }
  $('#story').innerHTML = h;
}
const bad = list => list.map(w => `<div class="box bad"><h3>Look out</h3>${esc(w.text)}</div>`).join('');
function closing() { const [t, x] = ending(), l = lesson(), keys = Object.keys(LESSONS), n = keys[keys.indexOf(S.id) + 1]; return `<div class="box ${T.rec.end.kind === 'crash' ? 'bad' : ''}"><h3>${t}</h3>${x}</div>${l[3] ? `<p>${esc(l[3])}</p>` : ''}${S.id !== 'own' && n ? `<p><button class="plain" data-open="${n}">Next program: ${esc(LESSONS[n][1])}</button></p>` : ''}`; }
function drawExtra() {
  const i = now(); let h = ''; if (T.rec.out) { const o = T.outputAt(i); h += `<h3>Output</h3><div class="term">${esc(o) || ' '}</div>`; }
  if (S.deep) { const r = T.regs[i], p = T.regs[before()]; h += `<h3>Registers</h3><dl class="regs">${['rax', 'rcx', 'rdx', 'r8', 'r9', 'rsp', 'rbp', 'xmm0', 'xmm1'].map(n => `<dt>${n}</dt><dd class="${r[n] !== p[n] ? 'ch' : ''}">${(r[n] ?? 0n).toString(16).toUpperCase()}</dd>`).join('')}</dl>`; }
  h += `<div class="box warm"><h3>What is this?</h3>${S.about ?? 'Click a value in the picture to see its bytes, its address and what it points to.'}</div>`; $('#extra').innerHTML = h;
}
function ask(key) {
  const [at, type, name] = key.split('|'), i = now(), addr = +at, t = type ? +type : 0, v = t ? T.view(t, addr, i) : null, n = v?.size || 8, m = T.about(addr, i), bytes = T.bytes(T.mem(i), addr, Math.min(n, 8)), show = b => b === undefined ? '??' : b.toString(16).toUpperCase().padStart(2, '0'); let more = '';
  if (v?.k === 'pointer') { const q = v.target ? T.about(v.target, i) : null; more = !v.target ? 'It holds 0, which means: points to nothing.' : q.kind === 'gone' ? 'It points to a place that a finished call has left. Reading it is a mistake.' : q.kind === 'block' && q.dead ? 'It points to a block that was given back. Using it is a mistake.' : `It holds an address: the place of ${esc(q.name)}.`; }
  else if (!t && /methods/.test(name)) { const q = T.rec.tables.find(w => BigInt(w.addr) === T.number(T.mem(i), addr, 8)); more = q ? `The compiler put this pointer here. It leads to the list of ${esc(shortName(q.name))}: ${q.methods.map(a => mono(shortName(T.fnAt(a)?.name))).join(', ')}.` : 'The compiler put this pointer here. The constructor has not filled it in yet.'; }
  else if (bytes.length > 1 && v?.k === 'scalar') more = 'The byte at the lowest address holds the smallest part.';
  const f = m.v?.frame, leaf = v && f && m.leaf ? T.isFilled(m.leaf, i, f, null) : true; if (!leaf) more = 'Nobody gave it a value yet. These bytes are left over.';
  S.about = `<p><b class="m">${esc(name || m.name)}</b></p><dl class="facts">${v ? `<dt>type</dt><dd>${esc(typeName(t))}</dd><dt>value</dt><dd>${esc(v.text ?? '')}</dd>` : ''}<dt>address</dt><dd>${hexOf(addr)}</dd><dt>bytes</dt><dd>${bytes.map(show).join(' ')}</dd><dt>bits</dt><dd>${bytes.slice(0, 4).map(b => b === undefined ? '?' : b.toString(2).padStart(8, '0')).join(' ')}${bytes.length > 4 ? ' ...' : ''}</dd></dl>${more ? `<p>${more}</p>` : ''}`; drawExtra();
}

// ================================================================ the path through the program
function drawPath() {
  const svg = $('#path'), w = svg.clientWidth || 600, h = svg.clientHeight || 78, n = T.stops.length, lines = [...new Set(T.stops.map(s => s.line))].sort((a, b) => a - b), X = k => 34 + k * (w - 44) / Math.max(1, n - 1), Y = l => 12 + lines.indexOf(l) * (h - 24) / Math.max(1, lines.length - 1), k = S.k;
  const label = lines.filter((_, q) => q % Math.ceil(lines.length / Math.max(2, Math.floor((h - 12) / 11))) === 0); let g = label.map(l => `<path d="M34 ${Y(l)}H${w - 10}" stroke="#ececf1"/>${text(26, Y(l) + 4, l, 'text-anchor="end"')}`).join('');
  for (let q = 1; q < n; q++) { const a = T.stops[q - 1], b = T.stops[q], call = a.frame !== b.frame; g += `<path d="M${X(q - 1)} ${Y(a.line)}L${X(q)} ${Y(b.line)}" stroke="${q <= k ? 'var(--val)' : '#b9b9c4'}" stroke-width="${q <= k ? 2 : 1.4}" ${call ? 'stroke-dasharray="3 3"' : ''}/>`; }
  if (n < 160) g += T.stops.map((s, q) => `<circle cx="${X(q)}" cy="${Y(s.line)}" r="${n > 80 ? 1.8 : 2.8}" fill="${q <= k ? 'var(--val)' : '#8e8e9a'}"/>`).join(''); g += `<circle cx="${X(k)}" cy="${Y(T.stops[k].line)}" r="6" fill="#fff" stroke="var(--val)" stroke-width="3"/>`;
  svg.innerHTML = g; svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('aria-valuemax', n - 1); svg.setAttribute('aria-valuenow', k); svg.setAttribute('aria-valuetext', `Line ${T.stops[k].line}`); svg.pick = x => Math.round((x - 34) / (w - 44) * (n - 1));
}

// ================================================================ moving through time
function draw() { drawCode(); drawMap(); drawStory(); drawExtra(); drawPath(); const end = S.deep ? S.i >= T.count - 1 : S.k >= T.stops.length - 1; $('#prev').disabled = S.deep ? !S.i : !S.k; $('#next').disabled = end; $('#when').textContent = S.deep ? `Order ${S.i + 1} of ${T.count}` : `Step ${S.k + 1} of ${T.stops.length}`; $('#pick b').textContent = lesson()[1]; $('#play').innerHTML = S.play ? '<svg width="18" height="18" viewBox="0 0 16 16"><path d="M3 2h4v12H3zM9 2h4v12H9z"/></svg>' : '<svg width="18" height="18" viewBox="0 0 16 16"><path d="M4 2v12l10-6z"/></svg>'; $('#play').setAttribute('aria-label', S.play ? 'Pause' : 'Play'); save(); }
function toStop(k) { S.k = Math.max(0, Math.min(T.stops.length - 1, k)); S.i = here().i; S.about = null; S.asking = null; draw(); }
function toStep(i) { S.i = Math.max(0, Math.min(T.count - 1, i)); S.k = T.stopFor(S.i); S.about = null; S.asking = null; draw(); }
function next(by) { S.verdict = null; if (S.deep) return toStep(S.i + by); if (by > 0 && S.ask && !S.play && !S.asking) { const q = question(S.k); if (q) { S.asking = q; drawStory(); $('.opt')?.focus(); return; } } toStop(S.k + by); }
function pause() { clearInterval(S.play); S.play = 0; }
function play() { if (S.play) { pause(); draw(); return; } S.verdict = S.asking = null; if (S.deep ? S.i >= T.count - 1 : S.k >= T.stops.length - 1) S.deep ? toStep(0) : toStop(0); S.play = setInterval(() => { next(1); if (S.deep ? S.i >= T.count - 1 : S.k >= T.stops.length - 1) { pause(); draw(); } }, S.deep ? 650 : 1500); draw(); }
function save() { try { history.replaceState(null, '', S.id === 'own' ? '#' : `#p=${S.id}&k=${S.k}${S.deep ? `&i=${S.i}` : ''}`); } catch { /* some browsers refuse this for local files */ } }
function open(id, rec) { pause(); S.id = id; T = new Trace(rec ?? DATA[id]); S.k = S.i = 0; S.verdict = S.asking = S.about = null; S.right = S.asked = 0; movesAt = ''; cam.held = false; draw(); }

// ================================================================ your own code
const START = '// Any small program with a main will do.\n#include <vector>\n\nauto main() -> int {\n    std::vector<int> numbers{3, 1, 2};\n    int best{0};\n    for (int spot{0}; spot < 3; ++spot) {\n        if (numbers[spot] > best) {\n            best = numbers[spot];\n        }\n    }\n    return best;\n}\n';
let helper = null, written = null;
async function findHelper() { if (helper !== null) return helper; helper = false; if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) try { const r = await fetch('api/hello'); helper = r.ok ? (await r.json()).key ?? false : false; } catch { helper = false; } return helper; }
async function showMine() {
  const ready = await findHelper(); written ??= START;
  $('#mineIn').innerHTML = `${ready ? `<p>The helper is running on this computer. Your code is compiled and run here, and goes nowhere else.</p><label for="ownCode" class="note">C++ source</label><textarea id="ownCode" spellcheck="false"></textarea><div class="row" style="margin-top:10px"><button class="plain main" id="recIt">Record it</button><span class="note" id="recSay">Up to 6,000 steps. It cannot type anything in.</span></div><div id="recBad"></div>` : `<p>To record your own programs, this page needs a small helper on your computer. It compiles your code with Clang and writes down what the processor does. It needs Windows, LLVM and Node.js.</p><ol><li>Get the <a href="https://github.com/bbalouki/LearnCpp">LearnCpp repository</a>.</li><li>In its folder, run <span class="m">node tools/journey/serve.mjs</span></li><li>Open the address that it prints.</li></ol>`}<h3 style="margin-top:20px">Recordings as files</h3><p>A recording is one file. Save it, send it to somebody, and they can walk through your program without any tools. It holds your source code and the memory of the program.</p><div class="row"><button class="plain" id="fileIn">Open a recording</button><button class="plain" id="fileOut">Save this recording</button><input type="file" id="fileBox" accept=".json" hidden></div><div id="fileBad"></div>`;
  if (ready) $('#ownCode').value = written; if (!$('#mine').open) $('#mine').showModal();
}
async function recordIt() {
  const code = $('#ownCode').value, b = $('#recIt'); written = code; b.disabled = true; $('#recBad').innerHTML = ''; $('#recSay').textContent = 'Compiling and running ...';
  try { const r = await fetch('api/record', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Journey-Key': helper }, body: JSON.stringify({ code }) }), d = await r.json(); if (!r.ok) throw new Error(d.error ?? 'It did not work.'); check(d); S.own = { title: 'Your program', rec: d }; $('#mine').close(); open('own', d); }
  catch (e) { $('#recBad').innerHTML = `<pre>${esc(e.message)}</pre>`; $('#recSay').textContent = 'That did not work. Here is what the tools said:'; } finally { b.disabled = false; }
}
function check(d) { if (!isRecording(d)) throw new Error('This file is not a recording from the program lab.'); }

// ================================================================ start
function shelf() { $('#shelfIn').innerHTML = GROUPS.map((g, n) => `<h2>${g}</h2><div class="shelf">${Object.entries(LESSONS).filter(([, l]) => l[0] === n).map(([id, l]) => `<button data-open="${id}" ${id === S.id ? 'aria-current="true"' : ''}><b>${esc(l[1])}</b><span>${esc(l[2])}</span></button>`).join('')}</div>`).join('') + '<h2>Your own</h2><div class="shelf"><button data-own><b>Your own code</b><span>Record a program that you wrote.</span></button></div>'; $('#shelf').showModal(); }
document.addEventListener('click', e => {
  const t = e.target, b = t.closest('[data-open],[data-own],[data-close],[data-a],[data-line]'); if (dragged && $('#stage').contains(t)) return;
  if (b?.dataset.open) { $('#shelf').close(); open(b.dataset.open); return; } if (b?.dataset.own !== undefined) { $('#shelf').close(); showMine(); return; } if (b?.dataset.close !== undefined) { b.closest('dialog').close(); return; }
  if (b?.dataset.a !== undefined) { const ok = b.dataset.a === S.asking.right; S.asked++; if (ok) S.right++; const v = { ok, right: S.asking.right }; S.asking = null; toStop(S.k + 1); S.verdict = v; drawStory(); $('#next').focus(); return; }
  if (b?.dataset.line) { const n = +b.dataset.line, list = T.stops.map((s, k) => [s, k]).filter(([s]) => s.line === n); if (list.length) { pause(); S.verdict = null; toStop((list.find(([, k]) => k > S.k) ?? list[0])[1]); } return; }
  const k = t.closest('[data-k]'); if (k) { ask(k.dataset.k); return; }
  if (t.id === 'recIt') recordIt(); else if (t.id === 'fileIn') $('#fileBox').click(); else if (t.id === 'fileOut') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(T.rec)], { type: 'application/json' })); a.download = `${S.id === 'own' ? 'my-program' : S.id}.recording.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
});
document.addEventListener('change', async e => { if (e.target.id === 'fileBox') { try { const f = e.target.files[0]; if (!f) return; if (f.size > 4e7) throw new Error('This file is too large.'); const d = JSON.parse(await f.text()); check(d); const old = [S.id, T]; try { S.own = { title: f.name.replace(/\.recording\.json$|\.json$/, ''), rec: d }; open('own', d); if (T.stops.length < 2) throw new Error('it has no steps'); } catch (x) { [S.id, T] = old; S.k = S.i = 0; draw(); throw new Error(`This recording is damaged (${x.message}).`); } $('#mine').close(); } catch (x) { $('#fileBad').innerHTML = `<pre>${esc(x instanceof SyntaxError ? 'This file is not a recording from the program lab.' : x.message)}</pre>`; } finally { e.target.value = ''; } } });
$('#pick').onclick = shelf; $('#prev').onclick = () => { pause(); next(-1); }; $('#next').onclick = () => { pause(); next(1); }; $('#play').onclick = play;
$('#ask').onchange = e => { S.ask = e.target.checked; S.asking = null; S.verdict = null; S.right = S.asked = 0; if (S.ask && S.deep) { S.deep = $('#deep').checked = false; toStop(S.k); } drawStory(); };
$('#deep').onchange = e => { S.deep = e.target.checked; if (S.deep) S.ask = $('#ask').checked = false; S.asking = S.verdict = null; pause(); S.deep ? toStep(here().i) : toStop(T.stopFor(S.i)); };
$('#zin').onclick = () => zoomAt(1.5); $('#zout').onclick = () => zoomAt(1 / 1.5); $('#zfit').onclick = () => { cam.held = false; fit(); };
document.addEventListener('keydown', e => { const k = e.target.closest?.('[data-k]'); if (k && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ask(k.dataset.k); return; } if (e.target.closest('textarea,dialog,input:not([type=checkbox])') || e.ctrlKey || e.metaKey || e.altKey) return; const f = { ArrowRight: () => $('#next').click(), ArrowLeft: () => $('#prev').click(), Home: () => { pause(); S.deep ? toStep(0) : toStop(0); }, End: () => { pause(); S.deep ? toStep(1e9) : toStop(1e9); }, '+': () => zoomAt(1.5), '=': () => zoomAt(1.5), '-': () => zoomAt(1 / 1.5), 0: () => $('#zfit').click() }[e.key]; if (f) { e.preventDefault(); f(); } });
const jump = e => { const r = $('#path').getBoundingClientRect(); pause(); S.verdict = null; toStop($('#path').pick(e.clientX - r.left)); };
$('#path').addEventListener('pointerdown', e => { $('#path').setPointerCapture(e.pointerId); jump(e); }); $('#path').addEventListener('pointermove', e => { if (e.buttons) jump(e); });
const ptr = new Map(); let dragged = false, first = null, pinch = 0; const stage = $('#stage');
stage.addEventListener('wheel', e => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016) * (e.ctrlKey ? 4 : 1)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
stage.addEventListener('pointerdown', e => { if (e.target.closest('#zoom') || e.button) return; ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) { dragged = false; first = [e.clientX, e.clientY]; } pinch = 0; });
addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const q = [e.clientX, e.clientY], s = cam.w / size()[0]; if (ptr.size === 1) { if (!dragged && Math.hypot(q[0] - first[0], q[1] - first[1]) < 6) return; dragged = true; cancelAnimationFrame(raf); stage.classList.add('drag'); cam.held = true; cam.x -= (q[0] - p[0]) * s; cam.y -= (q[1] - p[1]) * s; ptr.set(e.pointerId, q); aim(); } else { ptr.set(e.pointerId, q); const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = stage.getBoundingClientRect(); dragged = true; if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = d; } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { ptr.delete(e.pointerId); pinch = 0; stage.classList.remove('drag'); if (!ptr.size) setTimeout(() => { dragged = false; }); });
new ResizeObserver(() => { if (!T) return; if (narrow() !== (HEAP.x === 0)) drawMap(); cam.held ? aim() : fit(); drawPath(); }).observe(stage);
{ const h = new URLSearchParams(location.hash.slice(1)), p = h.get('p'); open(Object.hasOwn(LESSONS, p ?? '') ? p : 'loop'); if (h.get('i')) { S.deep = $('#deep').checked = true; toStep(parseInt(h.get('i')) || 0); } else if (h.get('k')) toStop(parseInt(h.get('k')) || 0); }
