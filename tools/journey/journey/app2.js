// ================================================================ the stations
const X0 = 1400;
const ST = [];
const station = o => { o.n = ST.length + 1; ST.push(o); };

// ---------------------------------------------------------------- 1 source
station({ id: 'src', name: 'Source', title: 'What you type is only text', x: 0, y: 0, k: 1,
  story: () => `<p>A <span class="m">.cpp</span> file is a row of characters. Nothing runs yet. Even your value is not a number here, it is spelled out with characters.</p><p>Look at the strip under the code: each character is stored as one small number.</p>`,
  val: () => [esc(heroTokText()), `written as text, ${plural(new TextEncoder().encode(heroTokText()).length, 'byte')}: ${[...new TextEncoder().encode(heroTokText())].map(h2).join(' ')}`],
  draw() {
    const L = codeLines(), fs = Math.min(33, Math.floor(490 / L.length / 1.42)), t = M.text.tokens[heroTok()];
    const from = M.text.code.lastIndexOf('\n', t.off) + 1; let to = M.text.code.indexOf('\n', t.off); if (to < 0) to = M.text.code.length;
    let a = from; while (M.text.code[a] === ' ') a++; if (t.off - a > 20) a = t.off - 12; to = Math.min(to, a + 24);
    let strip = ''; for (let i = a; i < to; i++) { const c = M.text.code[i], hot = i >= t.off && i < t.off + t.text.length; strip += `<div class="k ${hot ? 'V' : 'N'}" data-k="chr:${i}" style="width:45px;text-align:center;border:1px solid #0002;font-family:var(--mono)"><div style="font-size:23px;line-height:38px;color:var(--ink)">${c === ' ' ? '&nbsp;' : esc(c)}</div><div style="font-size:17px;line-height:26px;border-top:1px solid #0002">${[...new TextEncoder().encode(c)].map(h2).join('')}</div></div>`; }
    return at(40, 26, 700, `<span class="ttl">${M.type}.cpp</span>`) + at(40, 66, 1120, `<pre style="font-size:${fs}px;line-height:1.42">${L.map(q => `<span class="codeL" style="border:0"><span style="color:#9a9aa5;font-size:.75em;display:inline-block;width:2.4em">${q.n}</span>${q.l}</span>`).join('')}</pre>`)
      + at(40, 588, 1120, `<div class="cap" style="margin-bottom:10px">The same line as the disk stores it: one number for each character</div><div class="row">${strip}</div>`);
  } });
const heroTokText = () => { const f = M.main; return f.kind === 'text' ? KIND.text.lit(f.val) : KIND[f.kind].lit(f.val); };

// ---------------------------------------------------------------- 2 words
station({ id: 'tok', name: 'Words', title: 'The compiler cuts it into words', x: X0, y: 0, k: 1,
  story: () => `<p>First the preprocessor obeys lines that start with <span class="m">#</span> and drops comments. Then the lexer cuts the rest into <b>tokens</b>, the words of C++.</p><p>Spaces and line breaks have done their job and are gone.</p>`,
  val: () => [esc(M.text.tokens[heroTok()].text), 'token kind: ' + M.text.tokens[heroTok()].kind],
  draw() {
    const inc = /#include/.test(M.text.code), n = M.text.tokens.length, fs = n < 30 ? 24 : n < 50 ? 21 : n < 100 ? 16 : n < 130 ? 15 : 14.5;
    const kind = t => LIT_KINDS.has(t.kind) ? t.f === M.main ? 'V' : 'M' : t.kind === 'identifier' ? 'A' : /^[a-z]+$/.test(t.text) ? 'C' : 'N';
    return at(40, 26, 1100, '<span class="ttl">Preprocessor</span>')
      + at(40, 62, 540, `<div class="box k" data-k="pp:inc" style="margin:0;padding:14px 18px;min-height:112px"><span class="m kw">#include</span> ${inc ? `<b>1 line became ${M.d.pp}.</b><br><span class="cap">The text of &lt;cstdint&gt; was pasted in place.</span>` : '<b>Nothing to paste.</b><br><span class="cap">This program includes no header.</span>'}</div>`)
      + at(620, 62, 540, `<div class="box k" data-k="pp:com" style="margin:0;padding:14px 18px;min-height:112px"><span class="cm m">${esc(M.text.code.match(/\/\/.*/)[0])}</span><br><b>Thrown away.</b> <span class="cap">Comments are for people.</span></div>`)
      + at(40, 206, 1100, `<span class="ttl">Lexer: ${n} tokens</span>`) + at(36, 246, 1130, M.text.tokens.map((t, i) => `<span class="tok k ${kind(t)}" data-k="tok:${i}" style="font-size:${fs}px;${fs < 14 ? 'padding:0 5px;margin:2px' : ''}">${esc(t.text)}</span>`).join(''))
      + at(40, 716, 1120, '<span class="cap row" style="gap:22px"><span><i class="sw C"></i>word of the language</span><span><i class="sw A"></i>name you chose</span><span><i class="sw M"></i>literal</span><span><i class="sw V"></i>your value</span><span><i class="sw N"></i>punctuation</span></span>');
  } });

// ---------------------------------------------------------------- 3 tree
const NODE = { VarDecl: n => ['new variable', n.n], DeclStmt: () => ['statement', ''], InitListExpr: () => ['start value', '{ }'], IntegerLiteral: n => ['whole number', n.v], FloatingLiteral: n => ['decimal number', n.v], CharacterLiteral: n => ['character', n.f ? KIND.char.lit(n.f.val) : glyph(+n.v)], CXXBoolLiteralExpr: n => ['truth value', n.v], StringLiteral: n => ['text', n.v],
  BinaryOperator: n => [{ '=': 'store', '==': 'compare', '*': 'multiply', '+': 'add' }[n.o] ?? 'operation', n.o], UnaryOperator: n => [{ '&': 'address of', '*': 'follow pointer', '-': 'minus', '!': 'not', '++': 'add one' }[n.o] ?? 'operation', n.o], DeclRefExpr: n => ['use of', n.n], MemberExpr: n => ['field', '.' + (n.n ?? '')], ArraySubscriptExpr: () => ['pick element', '[ ]'],
  ReturnStmt: () => ['return', ''], CXXStaticCastExpr: n => ['convert to', n.t], ImplicitCastExpr: n => [{ LValueToRValue: 'read from memory', IntegralCast: 'change size', IntegralToBoolean: 'make true or false', ArrayToPointerDecay: 'address of first', FloatingToIntegral: 'cut to whole', NoOp: 'no change' }[n.c] ?? 'convert', n.c === 'IntegralCast' ? n.t : ''], CXXRecordDecl: n => ['new type', n.n], FieldDecl: n => ['field', n.n], ArrayInitLoopExpr: () => ['fill', ''], FunctionDecl: n => ['function', n.n] };
const nodeWords = n => n.sum ? ['start value', n.sum] : NODE[n.k]?.(n) ?? [n.k.replace(/Expr|Decl|Stmt/, '').toLowerCase(), n.n ?? n.v ?? ''];
const hasHero = n => n.f === M.main || (n.i ?? []).some(hasHero);
function statements() { const out = []; for (const d of M.text.ast) { if (d.k === 'FunctionDecl') out.push(...(d.i.find(q => q.k === 'CompoundStmt').i)); else out.push(d); } return out; }
const findNode = (n, id) => n.id === id ? n : (n.i ?? []).reduce((r, c) => r ?? findNode(c, id), null);
function trim(n) { let i = n.i ?? []; const src = c => { const t = M.text.code.slice(...c.r); return t.length > 18 ? t.slice(0, 13) + '...}' : t; }, fold = c => hasHero(c) || c.k !== 'InitListExpr' ? c : { ...c, i: [], sum: src(c) }; if (i.some(hasHero)) i = i.map(fold); if (i.length > 5) { const h = Math.max(0, i.findIndex(hasHero)), from = Math.max(0, Math.min(h - 1, i.length - 3)), cut = i.slice(from, from + 3); i = [...cut, { k: 'More', id: -n.id - 1, more: i.length - 3 }]; } return { ...n, i: i.map(trim) }; }
station({ id: 'ast', name: 'Meaning tree', title: 'The words become a tree', x: 2 * X0, y: 0, k: 1,
  story: () => `<p>The parser fits the tokens together by the rules of C++ and checks the types. The result is a tree: each box is one idea, and its children are what it needs.</p><p>Pick another statement on the left to see its tree. Click a box to light up the text it came from.</p>`,
  val: () => { const n = heroNode(); return [esc(`${n.k} ${n.v}`), `type: ${n.t}`]; },
  draw() {
    const sts = statements(), cur = sts.find(s => s.id === S.stm) ?? sts.find(hasHero) ?? sts[0], root = trim(cur);
    const hl = S.key?.startsWith('node:') ? findNode({ id: -1e9, i: M.text.ast }, +S.key.slice(5))?.r : null;
    const list = sts.map(s => { const txt = M.text.code.slice(...s.r); let html; if (hl && hl[0] >= s.r[0] && hl[1] <= s.r[1]) { const a = hl[0] - s.r[0], b = hl[1] - s.r[0]; html = esc(txt.slice(0, a)) + `<mark style="background:#ffe58a">${esc(txt.slice(a, b))}</mark>` + esc(txt.slice(b)); } else html = esc(txt); const short = txt.length > 150 && !hl; return `<div class="k" data-k="stm:${s.id}" style="padding:9px 12px;border:1.4px solid ${s === cur ? 'var(--ink)' : 'var(--rule)'};margin-bottom:9px;font-family:var(--mono);font-size:${txt.length > 150 ? 11 : 16}px;line-height:1.35;white-space:pre-wrap;overflow:hidden;${s === cur ? 'background:#fafafc' : ''};max-height:150px">${short ? esc(txt.slice(0, 150)) + ' ...' : html}</div>`; }).join('');
    let leaf = 0; const all = []; const place = (n, d) => { n.d = d; if (n.i.length) { n.i.forEach(c => place(c, d + 1)); n.x = (n.i[0].x + n.i.at(-1).x) / 2; } else n.x = leaf++; all.push(n); }; place(root, 0);
    const deep = Math.max(...all.map(n => n.d)) + 1, bw = 172, bh = 62, gx = 186, gy = 88, w = leaf * gx, h = deep * gy, sc = Math.min(1.12, 760 / w, 640 / h);
    let g = ''; for (const n of all) for (const c of n.i) g += `<path d="M${n.x * gx + bw / 2} ${n.d * gy + bh} V${n.d * gy + bh + 13} H${c.x * gx + bw / 2} V${c.d * gy}" fill="none" stroke="${hasHero(c) ? 'var(--val)' : '#9a9aa5'}" stroke-width="${hasHero(c) ? 3 : 1.6}"/>`;
    for (const n of all) { const x = n.x * gx, y = n.d * gy; if (n.k === 'More') { g += T(x + bw / 2, y + 36, `... ${n.more} more`, 'text-anchor="middle" font-size="19" fill="#555"'); continue; }
      const [what, val] = nodeWords(n), hero = n.f === M.main, soft = n.k === 'ImplicitCastExpr' || n.k === 'DeclStmt';
      g += `<g class="k ${S.key === 'node:' + n.id ? 'sel' : ''}" data-k="node:${n.id}"><rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="4" fill="${hero ? 'var(--val-w)' : soft ? '#fff' : n.k.includes('Literal') ? 'var(--mem-w)' : 'var(--code-w)'}" stroke="${hero ? 'var(--val)' : '#5b5b66'}" stroke-width="1.6" ${soft ? 'stroke-dasharray="5 4"' : ''}/>${T(x + bw / 2, y + (val ? 24 : 38), esc(what), 'text-anchor="middle" font-size="18" fill="#333"')}${val ? T(x + bw / 2, y + 49, esc(String(val).slice(0, 18)), `text-anchor="middle" font-size="${String(val).length > 12 ? 15 : 21}" font-weight="700" font-family="var(--mono)"`) : ''}</g>`; }
    return at(30, 24, 330, `<span class="ttl">Statements</span><div style="margin-top:12px">${list}</div>`, 'height:720px;overflow:hidden') + svg(`<g transform="translate(${Math.max(0, (780 - w * sc) / 2)} ${Math.max(0, (690 - h * sc) / 2)}) scale(${sc})">${g}</g>`, 800, 720, 385, 24);
  } });
function heroNode() { let r = null; const go = n => { if (n.f === M.main && /Literal/.test(n.k)) r = n; (n.i ?? []).forEach(go); }; M.text.ast.forEach(go); return r; }

// ---------------------------------------------------------------- 4 assembly
const heroIns = () => { const s = heroSite(); let i = M.prog.findIndex(p => s >= p.addr && s < p.addr + p.bytes.length); if (i < 0) i = M.prog.findIndex(p => p.target && s >= p.target && s < p.target + (/qword/.test(p.args) ? 8 : /dword/.test(p.args) ? 4 : 64)); return i < 0 ? M.T.op : i; };
station({ id: 'asm', name: 'Assembly', title: 'The tree becomes simple orders', x: 3 * X0, y: 0, k: 1,
  story: () => `<p>A processor knows no variables and no types, only small orders: copy this, add that. The compiler writes each statement as a few of them.</p><p>Click a line of C++ to see its orders. Then open <b>Optimized</b>: the compiler did the sum itself, and your variables are gone.</p>`,
  val: () => { const p = M.prog[heroIns()]; return [esc(p.text), p.target ? 'the value waits in a data section; this order fetches it' : 'the value is written right inside this order']; },
  draw() {
    const tabs = `<span class="seg">${[['O0', 'Assembly'], ['IR', "Compiler's own language"], ['O2', 'Optimized']].map(([k, n]) => `<button data-tab="${k}" aria-pressed="${S.tab === k}">${n}</button>`).join('')}</span>`;
    const edited = M.all.some((f, i) => f.val !== [...M.T.fields, ...(M.T.index ?? [])][i].val);
    const L = codeLines(), wide = Math.max(...M.text.code.split('\n').map(l => l.length)), O0 = S.tab === 'O0', fs = Math.min(21, Math.floor(600 / L.length / 1.5), O0 ? 680 / wide / .6 : 21), LW = O0 ? Math.max(480, Math.min(700, wide * fs * .605 + 16)) : 480, lh = fs * 1.5, hot = S.line ?? M.text.tokens[heroTok()].line;
    const left = at(24, 88, LW, `<pre style="font-size:${fs}px;line-height:${lh}px">${L.map(q => `<span class="codeL k ${q.n === hot ? 'hot' : ''}" data-k="line:${q.n}" style="height:${lh}px;padding:0 6px;overflow:hidden">${q.l}</span>`).join('')}</pre>`, 'overflow:hidden');
    if (S.tab !== 'O0') {
      const ir = S.tab === 'IR', txt = ir ? M.d.ir : M.d.o2;
      return at(24, 26, 1150, `<div class="row" style="justify-content:space-between"><span class="ttl">${M.type}.cpp</span>${tabs}</div>`) + left
        + at(530, 88, 640, `<pre style="font-size:${ir ? Math.min(17, 600 / txt.length / 1.5) : 21}px;line-height:1.5;border:1px solid var(--rule);padding:16px;white-space:pre-wrap;overflow-wrap:anywhere">${esc(txt.join('\n'))}</pre><p class="cap" style="margin-top:14px">${ir ? 'LLVM IR, a language between C++ and any one chip. Made-up registers %1, %2 ... are free, so there are as many as needed.' : `With <span class="m">-O2</span> only ${plural(M.d.o2.length, 'order')} remain${M.d.o2.length === 1 ? 's' : ''}, instead of ${M.prog.length}. The result is the same, the steps are not.`}${edited ? ' <b>This view was compiled with the original values.</b>' : ''}</p>`);
    }
    const n = M.prog.length, rh = Math.min(42, 610 / n), y0 = 92, groups = []; M.prog.forEach((p, i) => { const g = groups.at(-1); if (g && g.line === p.line) g.to = i; else groups.push({ line: p.line, from: i, to: i }); });
    const rib = groups.map(g => { const y1 = 88 + (g.line - 1) * lh, y2 = y0 + g.from * rh, y3 = y0 + (g.to + 1) * rh, on = g.line === hot; return `<path d="M${LW + 24} ${y1} C ${LW + 65} ${y1} ${LW + 45} ${y2} ${LW + 86} ${y2} V${y3} C ${LW + 45} ${y3} ${LW + 65} ${y1 + lh} ${LW + 24} ${y1 + lh}z" fill="${on ? '#c9d6f1' : '#f1f3f8'}" stroke="${on ? 'var(--code)' : '#d9dde8'}"/>`; });
    const hi = heroIns();
    return at(24, 26, 1150, `<div class="row" style="justify-content:space-between"><span class="ttl">${M.type}.cpp</span>${tabs}</div>`) + left + svg(rib.join(''))
      + at(LW + 86, y0, 1090 - LW, M.prog.map((p, i) => `<div class="insRow k ${p.line === hot ? 'C' : ''}" data-k="ins:${i}" style="height:${rh}px;font-size:${Math.min(20, rh * .66, (1090 - LW) / 28)}px"><b style="width:${LW > 560 ? 76 : 104}px">${p.op}</b><span>${i === hi && !p.target ? esc(p.args).replace(/(0x[0-9a-f]+)$/, '<span class="litv">$1</span>') : esc(p.args)}</span></div>`).join(''));
  } });

// ---------------------------------------------------------------- 5 machine code
station({ id: 'obj', name: 'Bytes', title: 'Each order becomes a few bytes', x: 4 * X0, y: 0, k: 1,
  story: () => `<p>The assembler turns every order into numbers, and from here on there is no text at all. Colour shows the job of each byte: verb, registers, address, value.</p><p>x86 stores the smallest part of a number first (<b>little-endian</b>), so <span class="m">0x0000002A</span> is written <span class="m">2A 00 00 00</span>.</p>${M.d.rel.length ? '<p>Try the <b>before linking</b> switch: the compiler does not yet know where the data will lie, and leaves holes.</p>' : ''}`,
  val: () => [heroBytes().map(h2).join(' '), heroSize() > 1 ? `${heroSize()} bytes, smallest part first` : 'the whole value fits in 1 byte'],
  draw() {
    const cur = S.ins ?? heroIns(), n = M.prog.length, rh = Math.min(40, 440 / n), hole = (p, k) => !S.linked && M.d.rel.some(r => r[0] + ENTRY === p.addr + k - (k - (r[0] + ENTRY - p.addr)) && k >= r[0] + ENTRY - p.addr && k < r[0] + ENTRY - p.addr + 4 && r[0] + ENTRY >= p.addr && r[0] + ENTRY < p.addr + p.bytes.length);
    const by = (p, w, h, fs) => { const rr = roles(p.bytes); return [...p.bytes].map((b, k) => { const ho = hole(p, k), a = p.addr + k; return `<span class="cell k ${ho ? '' : isHero(a) ? 'V' : ROLE[rr[k]][1]}" data-k="${ho ? 'hole:' + a : 'code:' + a}" style="width:${w}px;height:${h}px;line-height:${h - 2}px;font-size:${fs}px;${ho ? 'background:repeating-linear-gradient(45deg,#fff 0 4px,#d9d9e0 4px 7px)' : ''}">${ho ? '00' : h2(b)}</span>`; }).join(''); };
    const rows = M.prog.map((p, i) => `<div class="insRow ${i === cur ? 'now' : ''}" style="height:${rh}px;font-size:${Math.min(18, rh * .6)}px"><span class="k" data-k="pick:${i}" style="color:#666;width:104px">${hex(p.addr)}</span><span style="width:352px">${by(p, 38, rh - 3, Math.min(18, rh * .62))}</span><span class="k" data-k="pick:${i}">${esc(p.text)}</span></div>`).join('');
    const p = M.prog[cur], rr = roles(p.bytes), runs = []; rr.forEach((r, k) => { const h = isHero(p.addr + k); if (runs.at(-1)?.r === r && runs.at(-1).h === h) runs.at(-1).n++; else runs.push({ r, k, n: 1, h }); });
    const big = runs.map(q => `<div style="text-align:center;margin-right:10px"><div>${[...p.bytes].slice(q.k, q.k + q.n).map((b, j) => `<span class="cell k ${q.h ? 'V' : ROLE[q.r][1]}" data-k="code:${p.addr + q.k + j}" style="width:52px;height:48px;line-height:46px;font-size:24px">${h2(b)}</span>`).join('')}</div><div style="font-size:16px;margin-top:4px">${q.h ? '<b>your value</b>' : ROLE[q.r][0]}</div></div>`).join('');
    const sec = M.main.site >= R2 ? `<div class="cap" style="margin:4px 0 4px">${M.T.global ? `<b>.data</b>, the start values of ${M.T.global}` : '<b>.rdata</b>, constants kept beside the code'}</div>` + grid(M.main.site >= D3 ? D3 : R2, M.main.site >= D3 ? 48 : 24, 24, 30, 26, 14) : '';
    return at(24, 24, 1150, `<div class="row" style="justify-content:space-between"><span class="ttl">Machine code of main, ${M.prog.reduce((s, q) => s + q.bytes.length, 0)} bytes</span>${M.d.rel.length ? `<span class="seg"><button data-link="0" aria-pressed="${!S.linked}">Before linking</button><button data-link="1" aria-pressed="${S.linked}">After linking</button></span>` : ''}</div>`)
      + at(24, 74, 1150, rows) + at(24, 74 + n * rh + 14, 1150, `<div class="row" style="align-items:flex-start;border-top:1.6px solid var(--ink);padding-top:14px">${big}</div><div style="margin:4px 0 8px">${say(cur)}</div>${sec}`);
  } });

// ---------------------------------------------------------------- 6 executable
const REGION = [];
function region(o) {
  const { pe, opt, tbl, secs } = M.pe;
  if (o < 0x40) return { id: 'dos', name: 'DOS header', cls: 'H', what: o < 2 ? 'The letters MZ. Every Windows program begins with them.' : o >= 0x3C ? 'Where the real header starts.' : 'Left over from 1981, so that old systems do not crash on the file.' };
  if (o < pe) return { id: 'stub', name: 'DOS stub', cls: 'H', what: 'A tiny DOS program that says this file cannot run in DOS mode.' };
  if (o < tbl) return { id: 'pe', name: 'PE header', cls: 'H', what: o < pe + 4 ? 'The letters PE: from here Windows reads the file.' : o < pe + 6 ? '0x8664 says: made for x86-64 processors.' : o >= opt + 16 && o < opt + 20 ? 'The entry point: where the first instruction lies.' : o >= opt + 24 && o < opt + 32 ? 'The address at which the program would like to be loaded.' : 'Facts about the program: sizes, versions, limits.' };
  if (o < tbl + secs.length * 40) return { id: 'tbl', name: 'Section table', cls: 'H', what: `Describes the section ${secs[(o - tbl) / 40 | 0].name}: how long it is and where in memory it goes.` };
  const s = secs.find(q => o >= q.raw && o < q.raw + q.rawSize);
  if (!s) return { id: 'pad0', name: 'Padding', cls: 'N', what: 'Zeros, so that the next part starts on a round number (512).' };
  const a = s.va + o - s.raw, used = o - s.raw < s.vsize, desc = { '.text': ['Code', 'C'], '.rdata': ['Constants', 'M'], '.data': ['Global variables', 'M'], '.pdata': ['Unwind table', 'O'] }[s.name];
  if (!used) return { id: 'pad' + s.name, name: 'Padding', cls: 'N', va: a, what: 'Zeros, so that the next section starts on a round number (512).' };
  if (s.name === '.rdata' && !varAt(a)) return { id: '.xdata', name: 'Unwind data', cls: 'O', va: a, sec: s.name, what: 'How to tidy up the stack if an exception passes through this function.' };
  return { id: s.name, name: `${s.name}, ${desc[0].toLowerCase()}`, cls: desc[1], va: a, sec: s.name, what: { '.text': 'Machine code.', '.rdata': 'Constant data, never changed while running.', '.data': 'A global variable with its start value.', '.pdata': 'Where each function starts and ends.' }[s.name] };
}
station({ id: 'exe', name: 'The .exe', title: 'The linker packs one file', x: 260, y: 1760, k: 1, hard: true,
  story: () => `<p>The linker joins the pieces, fills in the missing addresses and writes headers. This is the <b>whole</b> program, all ${M.exe.length.toLocaleString('en-US')} bytes of it, exactly as it lies on the drive.</p><p>Zoom in to read any byte. A normal build also pulls in the C++ runtime library and gets far bigger; this one was linked without it so that everything fits.</p>`,
  val: () => { const o = M.toFile(heroSite()); return [heroBytes().map(h2).join(' '), `byte ${o} of the file (${adr(o)}), in section ${region(o).sec}`]; },
  draw() {
    const N = M.exe.length, cols = 64, w = 14.6, rows = N / cols, h = Math.min(15.4, 640 / rows); let g = '', labels = '', seen = new Set(), lastY = -99;
    for (let o = 0; o < N; o++) { const r = region(o), a = r.va, hero = a && isHero(a); g += `<span class="k ${hero ? 'V' : r.cls}" data-k="file:${o}" style="${hero ? 'outline:2px solid var(--val);z-index:3;position:relative;overflow:visible' : ''}">${h2(M.exe[o])}</span>`;
      if (!seen.has(r.id) && !r.id.startsWith('pad')) { seen.add(r.id); const y = Math.max(lastY + 29, 74 + (o / cols | 0) * h - 2); lastY = y; labels += `<div class="abs k" data-k="file:${o}" style="left:990px;top:${y}px;width:200px;font-size:17px;border-left:9px solid;padding-left:8px;line-height:25px;white-space:nowrap" ><span class="${r.cls}" style="padding:0 5px">${r.name}</span></div>`; } }
    return at(30, 24, 1100, `<span class="ttl">${M.type}.exe, ${N.toLocaleString('en-US')} bytes</span>`) + at(30, 72, cols * w, `<div class="grid" style="grid-template-columns:repeat(${cols},${w}px);grid-auto-rows:${h}px;font-size:9.6px;line-height:${h - 1}px">${g}</div>`) + labels + at(30, 724, 1100, '<span class="cap">64 bytes in each row. The red box is your value.</span>');
  } });

// ---------------------------------------------------------------- 7 process
station({ id: 'mem', name: 'Process', title: 'Windows gives it a private world', x: 5250, y: 1650, k: 1, hard: true, snap: 'snap',
  story: () => `<p>When you start the program, Windows builds it an <b>address space</b> of its own. Sections of the file are mapped into it, and a stack is added for the variables inside functions.</p><p>Every address you see here is virtual: the program believes that it has all this memory for itself. Real runs also shift the addresses by a random amount, for safety.</p>`,
  val: () => [adr(M.home), `${heroName()} lives at this virtual address, ${M.T.home.data ? 'in .data' : 'on the stack'}`],
  draw() {
    const secs = M.pe.secs, box = (x, y, w, h, cls, t, k, sub = '') => `<div class="abs k ${cls}" data-k="${k}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;border:1.5px solid #5b5b66;padding:4px 10px;font-size:18px;overflow:hidden">${t}${sub ? `<div style="font-size:14px;font-family:var(--mono);line-height:1.2">${sub}</div>` : ''}</div>`;
    let left = box(36, 96, 170, 74, 'H', 'Headers', 'area:head'), rib = ''; const va = [...secs].reverse(), y0 = 340, hh = 46; let right = '';
    const cls = { '.text': 'C', '.rdata': 'M', '.data': 'M', '.pdata': 'O' };
    secs.forEach((s, i) => { const y = 176 + i * 62; left += box(36, y, 170, 56, cls[s.name], s.name, 'area:' + s.name, '512 bytes'); const y2 = y0 + va.indexOf(s) * (hh + 4); rib += `<path d="M206 ${y} C290 ${y} 270 ${y2} 340 ${y2} V${y2 + hh} C270 ${y2 + hh} 290 ${y + 56} 206 ${y + 56}z" fill="${cls[s.name] === 'C' ? '#dfe7f7' : cls[s.name] === 'O' ? '#d8edf0' : '#f8ecc6'}" opacity=".6"/>`; right += box(340, y2, 250, hh, s.name === '.data' && M.T.home.data ? 'V' : cls[s.name], s.name, 'area:' + s.name, adr(s.va)); });
    const yh = y0 + secs.length * (hh + 4); right += box(340, yh, 250, 34, 'H', 'Headers', 'area:head');
    rib += `<path d="M206 96 C290 96 270 ${yh} 340 ${yh} V${yh + 34} C270 ${yh + 34} 290 170 206 170z" fill="#fbe3cf" opacity=".6"/>`;
    right += box(340, 74, 250, 62, 'N', 'Windows itself', 'area:os', 'off limits') + box(340, 140, 250, 190, '', '<span style="color:#666">empty, not mapped</span>', 'area:gap')
      + box(340, yh + 42, 250, 48, 'M', 'Heap', 'area:heap') + box(340, yh + 94, 250, 62, M.T.home.data ? 'M' : 'V', 'Stack', 'area:stack', adr(M.base)) ;
    const from = M.T.home.data ? D3 : M.base, len = M.T.home.data ? KIND[M.main.kind].size * M.T.fields.length : M.T.frame + 8;
    const frame = (b, n, y, title) => { let g = '', y2 = y; const vars = []; for (let a = b + n - 1; a >= b;) { const v = varAt(a); vars.push(v ?? { name: '', base: a, size: 1, cls: 'N' }); a = (v?.base ?? a) - 1; }
      const rh = Math.min(54, 520 / vars.length);
      for (const v of vars) { g += `<div class="row" style="height:${rh}px;border-bottom:1px solid var(--hair);gap:10px"><span class="m" style="width:92px;font-size:15px;color:var(--adr)">${hex(v.base)}</span><span style="width:auto">${Array.from({ length: v.size }, (_, i) => v.size > 8 ? (i < 6 ? cell(v.base + i, 24, 26, 14, 'cell') : i === 6 ? ' ...' : '') : cell(v.base + i, 28, Math.min(32, rh - 6), 15, 'cell')).join('')}</span><span style="${v.idle ? 'color:#666' : ''};font-size:17px;line-height:1.1"><b>${esc(v.name)}</b>${v.kind && rh > 38 ? `<br><span class="m" style="font-size:15px">${esc(String(read(v.kind, rdN(v.base, v.size))))}</span>` : ''}</span></div>`; }
      return at(650, y, 530, `<div class="ttl" style="margin-bottom:6px">${title}</div>${g}`); };
    const data = () => { const n = len, cols = M.type === 'video' ? 16 : 12, w = M.type === 'video' ? 31 : 40; return at(650, 470, 530, `<div class="ttl" style="margin-bottom:6px">.data: ${M.T.global}, ${n} bytes</div>${grid(D3, n, cols, w, 34, 16)}<div class="cap" style="margin-top:8px">${{ image: '4 pixels in a row, 3 bytes each: red, green, blue.', sound: '2 bytes a sample. Left and right take turns.', video: 'One row for each frame, 16 pixels long.' }[M.type]}</div>`); };
    return at(36, 28, 240, '<span class="ttl">File on the drive</span>') + at(340, 28, 280, '<span class="ttl">Address space</span>') + svg(rib) + left + right
      + at(340, 722, 300, '<span class="cap">Top: high addresses. Not to scale.</span>') + svg(`<path d="M590 ${yh + 94} L640 60 M590 ${yh + 156} L640 700" stroke="var(--val)" stroke-dasharray="5 5" fill="none"/>`)
      + frame(M.base, M.T.frame + 8, 28, `Stack of main, close up`) + (M.T.home.data ? data() : '');
  } });
