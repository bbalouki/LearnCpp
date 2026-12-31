// ================================================================ the inspector: what is this?
const dl = o => `<dl>${Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
function byteTip(a, extra = '') {
  const b = rd(a), v = varAt(a), kind = v && !v.idle ? v.kind : null;
  return [`Byte ${h2(b)}`, `${bitsRow(b, 8)}${dl({ 'part of': v ? esc(v.name) : 'nothing in use', 'byte': v && v.size > 1 ? `${a - v.base + 1} of ${v.size}` : '', 'whole value': kind ? esc(String(read(kind, rdN(v.base, v.size)))) : '', address: adr(a), decimal: b })}<p>${extra || (v?.name === 'padding' ? 'Padding: the compiler skips bytes so that an int starts at a multiple of 4. They cost memory and hold nothing useful.' : v?.idle ? 'Reserved but not used by your code. The compiler keeps the frame a multiple of 16 bytes.' : v?.name === 'return address' ? 'Where to go on after main: somewhere inside Windows (an example address).' : v && v.size > 1 ? 'The byte at the lowest address holds the smallest part of the number.' : 'One byte: eight bits, a number from 0 to 255.')}</p>`];
}
const TOKTIP = { identifier: 'A name that you or the library chose. After the build it is gone: the chip only knows addresses.', numeric_constant: 'A number, still written as text. The compiler will turn it into bits.', char_constant: 'One character in single quotes: really a small number.', string_literal: 'Text in double quotes. A 0 byte is added at the end.', l_brace: 'Opens a block or a list of start values.', r_brace: 'Closes what { opened.', semi: 'Ends a statement.', auto: 'Here it announces that the return type follows after ->.', int: 'The type for whole numbers: 4 bytes on this machine.', char: 'The type for one character: always 1 byte.', bool: 'true or false. Takes a whole byte although one bit would do.', float: 'A decimal number in 4 bytes, about 7 good digits.', short: 'A small whole number: 2 bytes on this machine.', return: 'Ends the function and hands back a value, in register eax.', struct: 'Starts a new type made of several fields.', constexpr: 'Worked out by the compiler. It needs no memory at run time.', amp: 'Address of: gives the place, not the value.', star: 'With a pointer: go to that address. In a type: pointer to.', plus: 'Add. Becomes one add instruction.', plusplus: 'Add one.', exclaim: 'Not: turns true into false.', equalequal: 'Compare: are both sides equal?', static_cast: 'Convert to another type, on purpose and in plain sight.', true: 'Stored as 1.', false: 'Stored as 0.', minus: 'Turns the number after it negative.' };
function tip(key) {
  const i = key.indexOf(':'), k = key.slice(0, i), v = key.slice(i + 1), n = +v;
  switch (k) {
    case 'tok': { const t = M.text.tokens[n]; if (!t) return null; return [`Token <span class="m">${esc(t.text)}</span>`, `${dl({ kind: t.kind, line: t.line })}<p>${TOKTIP[t.kind] ?? 'A piece of punctuation that gives the code its shape.'}</p>`]; }
    case 'chr': { const c = M.text.code[n] ?? ' ', by = [...new TextEncoder().encode(c)]; return [`Character <span class="m">${c === ' ' ? 'space' : esc(c)}</span>`, `${bitsRow(by[0], 8)}${dl({ bytes: by.map(h2).join(' '), decimal: by.join(', '), place: `character ${n + 1} of the file` })}<p>${/[0-9]/.test(c) ? `The digit ${c} is stored as ${by[0]}, not as ${c}. The compiler has to do the sum.` : by.length > 1 ? 'Characters outside plain English take 2 to 4 bytes in UTF-8.' : 'Text is a row of agreed numbers.'}</p>`]; }
    case 'pp': return v === 'inc' ? ['#include', '<p>It means: paste that whole file here. On this machine <span class="m">&lt;iostream&gt;</span> alone turns one line into 108,366. That is a big part of why C++ builds are slow.</p>'] : ['Comments', '<p>Each comment is replaced by one space. It never reaches the program.</p>'];
    case 'node': { const q = findNode({ id: -1e9, i: M.text.ast }, n); if (!q) return null; const w = { LValueToRValue: 'Goes to the variable and reads its value. This becomes a load from memory.', IntegralCast: 'A small integer is made as wide as an int before the sum.', ArrayToPointerDecay: 'An array used here turns into the address of its first element.', FloatingToIntegral: 'The fraction is cut off, not rounded.', IntegralToBoolean: 'Zero is false, anything else is true.' }[q.c]; return [esc(q.k), `${dl({ type: esc(q.t ?? ''), name: esc(q.n ?? ''), value: esc(q.v ?? ''), operator: esc(q.o ?? ''), conversion: q.c ?? '' })}<p>${w ?? (q.k === 'VarDecl' ? 'Announces a variable. Later it becomes some bytes on the stack or in .data.' : q.k === 'InitListExpr' ? 'Braces forbid conversions that would lose something.' : 'The name is the one Clang itself uses.')}</p>`]; }
    case 'ins': case 'jump': { const p = M.prog[n]; return [`<span class="m">${esc(p.text)}</span>`, `<p>${say(n)}</p>${dl({ bytes: [...p.bytes].map(h2).join(' '), address: adr(p.addr), 'from line': p.line })}`]; }
    case 'line': return [`Line ${n}`, `<p>${plural(M.prog.filter(p => p.line === n).length, 'instruction')} came out of this line.${M.prog.some(p => p.line === n) ? '' : ' It only informs the compiler.'}</p>`];
    case 'code': { const p = M.prog.find(q => n >= q.addr && n < q.addr + q.bytes.length); if (!p) return null; const j = n - p.addr, r = roles(p.bytes)[j], b = p.bytes[j]; let more = '';
      if (r === 'modrm') { const f = bin(b, 8); more = dl({ mode: f.slice(0, 2), register: f.slice(2, 5), 'reg or memory': f.slice(5) }); } if (r === 'disp') { const run = roles(p.bytes).map((q, z) => q === 'disp' ? z : -1).filter(z => z >= 0), val = Number(BigInt.asIntN(run.length * 8, le(run.map(z => p.bytes[z])))); more = dl({ distance: `${val} bytes` }); }
      return [`${isHero(n) ? 'Your value' : ROLE[r][0]}: ${h2(b)}`, `${bitsRow(b, 8)}${more}<p>${isHero(n) ? 'Your value, written inside the instruction.' : ROLE[r][2]}</p>${dl({ in: esc(p.text), address: adr(n) })}`]; }
    case 'hole': return ['A hole', '<p>The compiler left four zeros here and a note for the linker: "put the distance to the data here". The linker knows where everything ends up and fills it in.</p>'];
    case 'file': { const r = region(n), hero = r.va && isHero(r.va); if (r.sec === '.text') { const t = tip('code:' + r.va); if (t) return [t[0], t[1] + dl({ 'place in file': adr(n) })]; } return [hero ? 'Your value' : r.name, `${bitsRow(M.exe[n], 8)}${dl({ byte: h2(M.exe[n]), 'place in file': adr(n), 'address when loaded': r.va ? adr(r.va) : '', letter: M.exe[n] > 32 && M.exe[n] < 127 ? esc(String.fromCharCode(M.exe[n])) : '' })}<p>${r.what}</p>`]; }
    case 'byte': return byteTip(n);
    case 'bit': { const a = curByte(), b = rd(a) >> n & 1; return [`Bit ${n}`, `${dl({ holds: b, 'worth': 2 ** n, 'byte at': adr(a) })}<p>${b ? 'The capacitor is charged.' : 'The capacitor is empty.'} To read it, the word line opens the transistor and the charge trickles onto the blue bit line. Reading empties the cell, so it is written back at once.</p>`]; }
    case 'pt': return n === 4 ? ['Offset', '<p>12 bits: the place inside one page of 4,096 bytes. It is the same in both addresses.</p>'] : [`Page table ${4 - n}`, '<p>9 bits pick one of 512 entries, which says where the next table lies. The last one names the physical page. The chip remembers recent answers in the TLB, so it seldom has to walk.</p>'];
    case 'phys': return ['Physical address', '<p>The real place in the memory chips. Your program never sees it. Windows chooses the page, so this one is only an example.</p>'];
    case 'lvl': return [LEVEL[n][0], [`<p>The core's own desk: a handful of named places, ready at once.</p>`, '<p>Each core has its own, split into one for instructions and one for data.</p>', '<p>Bigger and a little slower. Also private to one core.</p>', '<p>Shared by all the cores of the chip.</p>', '<p>Outside the processor, on the memory sticks. Big, cheap and far away.</p>'][n] + dl({ size: LEVEL[n][2], wait: LEVEL[n][3] || 'none' })];
    case 'split': return { tag: ['Tag', '<p>Many addresses share a shelf. The tag, stored next to each line, tells which one is there.</p>'], set: ['Set', '<p>6 bits choose one of 64 shelves. Each shelf has room for 8 lines in a cache of 32 KB.</p>'], off: ['Offset', '<p>6 bits choose one of the 64 bytes in the line.</p>'] }[v];
    case 'reg': return [`<span class="m">${v}</span>`, { rip: '<p>The instruction pointer: address of the next instruction. A jump or a call simply changes it.</p>', rsp: '<p>The stack pointer. Subtracting from it makes room for variables: that is all a stack allocation is, and why it is so cheap.</p>', rax: '<p>64 bits for general use. <span class="m">eax</span> is its lower half, <span class="m">al</span> its lowest byte. On Windows a function leaves its result here.</p>', rcx: '<p>Another general register. Whatever it held before main started is shown as zero here.</p>', xmm0: '<p>A 128-bit register for decimal numbers. The lower part is shown.</p>', xmm1: '<p>A second register for decimal numbers.</p>', flags: '<p>Single bits set by the last calculation. Z: it was zero. S: it was negative. Every <span class="m">if</span> looks here.</p>' }[v]];
    case 'col': { const Q = adder(); if (Q.special) return null; const k = Math.min(n, Q.N - 1); return [`Column ${k}`, `<p class="m">${Q.a[k]} ${Q.kind === 'xor' ? 'xor' : '+'} ${Q.b[k]}${Q.kind === 'xor' ? '' : ' + carry ' + Q.c[k]} = ${Q.s[k]}${Q.c[k + 1] ? ', carry 1' : ''}</p><p>${Q.float ? k < 3 ? 'A spare column for rounding.' : `Place ${k - 3} of the fraction.` : `This column is worth 2<sup>${k}</sup> = ${(2n ** BigInt(k)).toLocaleString('en-US')}.`}</p>`]; }
    case 'fl': return { s: ['Sign', '<p>1 bit. 0 is plus, 1 is minus.</p>'], e: ['Exponent', `<p>${adder().P.e} bits. Says how far the point moves. ${adder().P.bias} is added, so that small and large need no sign.</p>`], m: ['Fraction', `<p>${adder().P.m} bits. A leading 1 is understood and not stored. More digits than this cannot be kept: that is where 0.1 loses its tail.</p>`] }[v];
    case 'gate': { const g = v.split(':')[1]; return [g.toUpperCase() + ' gate', `<p>${{ xor: 'Gives 1 when its two inputs differ. Two of them in a row give the sum.', and: 'Gives 1 only when both inputs are 1. It notices a carry.', or: 'Gives 1 when at least one input is 1. Either carry will do.' }[g]}</p>`]; }
    case 'area': return { head: ['Headers', '<p>Read by Windows first. They say what to load, and where.</p>'], '.text': ['.text', '<p>Your machine code. The pages are marked read and execute, never write, so that a bug cannot change the program.</p>'], '.rdata': ['.rdata', '<p>Read-only data. Writing here ends the program with an access violation.</p>'], '.data': ['.data', '<p>Global variables that start with a value. They live as long as the program.</p>'], '.pdata': ['.pdata', '<p>A table for exceptions: how to leave each function cleanly.</p>'], os: ['Windows itself', '<p>The upper half belongs to the system. A program that touches it is stopped.</p>'], gap: ['Not mapped', '<p>No memory stands behind these addresses. Follow a wild pointer here and you get an access violation. Address 0, nullptr, lies in such a hole on purpose.</p>'], heap: ['Heap', '<p>What <span class="m">new</span>, <span class="m">std::vector</span> and <span class="m">std::string</span> ask for comes from here. This program needs none.</p>'], stack: ['Stack', '<p>Variables inside functions. A call takes a piece, a return gives it back.</p>'] }[v];
    case 'as': return { int: ['As int', "<p>4 bytes, smallest part first. The top bit counts as minus 2,147,483,648.</p>"], uint: ['As unsigned', '<p>The same bits, but the top bit counts as plus 2,147,483,648.</p>'], float: ['As float', '<p>1 sign bit, 8 for the exponent, 23 for the fraction.</p>'], text: ['As letters', '<p>Each byte looked up in the ASCII table. Numbers in brackets have no letter.</p>'], rgb: ['As a colour', '<p>The first three bytes as brightness from 0 to 255.</p>'], pcm: ['As sound', '<p>Pairs of bytes as positions of the loudspeaker, from minus 32,768 to 32,767.</p>'] }[v];
  }
  return null;
}

// ================================================================ the board all of it stands on
function board() {
  const ink = 'stroke="#1a1a1a" stroke-width="8"', lab = (x, y, t, s = 150) => `<text class="lab" x="${x}" y="${y}" font-size="${s}" font-weight="700" fill="#1a1a1a">${t}</text>`;
  let g = `<rect x="-60" y="1130" width="6920" height="3060" rx="50" fill="#e9f3ec" ${ink}/>`;
  for (let i = 0; i < 9; i++) g += `<path d="M1660 ${2020 + i * 34}H1850" stroke="var(--mem)" stroke-width="9" opacity=".55"/><path d="M4810 ${2020 + i * 34}H5030" stroke="var(--mem)" stroke-width="9" opacity=".55"/><path d="M1660 ${3300 + i * 34}H${2100 + i * 40}V3010" stroke="var(--mem)" stroke-width="9" opacity=".55" fill="none"/>`;
  g += lab(1150, 1080, 'The computer: hardware') + lab(60, 1660, 'Drive') + lab(60, 2880, 'Graphics and sound') + lab(5060, 1560, 'Memory') + lab(1900, 1660, 'Processor');
  g += `<rect x="60" y="1700" width="1600" height="900" rx="16" fill="#e6ebf6" ${ink}/><circle cx="1575" cy="2150" r="38" fill="#fff" ${ink}/><rect x="0" y="1900" width="60" height="500" fill="#cfa640" ${ink}/>`;
  g += `<rect x="60" y="2920" width="1600" height="1100" rx="16" fill="#dcebe2" ${ink}/>`;
  g += `<rect x="5030" y="1600" width="1640" height="1840" rx="16" fill="#f8efd2" ${ink}/>` + Array.from({ length: 26 }, (_, i) => `<rect x="${5070 + i * 61}" y="3396" width="34" height="40" fill="#cfa640"/>`).join('');
  g += `<rect x="1850" y="1700" width="2960" height="1310" rx="24" fill="#f3f1f8" ${ink}/>`;
  for (let i = 0; i < 40; i++) g += `<rect x="${1890 + i * 73}" y="3010" width="30" height="34" fill="#cfa640"/><rect x="${1890 + i * 73}" y="1666" width="30" height="34" fill="#cfa640"/>`;
  g += `<rect x="2080" y="2590" width="1200" height="350" fill="var(--mem-w)" ${ink}/>` + lab(2380, 2800, 'L3 cache', 120);
  for (let i = 0; i < 3; i++) g += `<rect x="${3400 + i * 410}" y="2590" width="380" height="350" fill="var(--reg-w)" ${ink}/>` + lab(3470 + i * 410, 2800, 'Core ' + (i + 2), 84);
  for (let i = 0; i < 8; i++) g += `<circle cx="${2150 + i * 330}" cy="3700" r="86" fill="#d9d9e2" ${ink}/><path d="M${2094 + i * 330} 3700h112" ${ink}/>`;
  g += lab(0, -90, 'The build: software');
  // the thread through all stations
  const c = ST.slice(0, 5).map(s => [s.x + 600, s.y + 380]), pts = [`M${c[0]}L${c[4]}`, 'M6200 760V950H860V1760', 'M1460 2100H1755V1400H5850V1650', 'M5850 2410V2600', 'M5250 2980H4920V2574H2680V2520', 'M3280 2140H3400', 'M4000 2520V2546H1760V3360H1460'];
  g += `<g class="way" fill="none" stroke="var(--val)" stroke-width="16" stroke-dasharray="4 34" stroke-linecap="round">${pts.map(d => `<path d="${d}"/>`).join('')}</g>`;
  return `<svg width="6900" height="4300" viewBox="0 0 6900 4300" style="left:0;top:0" font-family="var(--gill)" aria-hidden="true">${g}</svg>`;
}
function icon(q) {
  const k = 'stroke="#1a1a1a" stroke-width="12" stroke-linejoin="round"', V = 'fill="#eaa9a2"', C = 'fill="var(--code-w)"', Y = 'fill="var(--mem-w)"', A = 'fill="var(--adr-w)"', R = 'fill="var(--reg-w)"', W = 'fill="#fff"', b = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${f} ${k}/>`, l = (d, c = '') => `<path d="${d}" fill="none" ${k} ${c}/>`, row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const art = {
    src: () => b(400, 60, 400, 440, W) + l('M460 150H640M500 230H560M500 390H700M460 450H480') + b(590, 200, 130, 60, V) + l('M500 310H740'),
    tok: () => b(150, 200, 230, 130, C) + b(420, 200, 330, 130, A) + b(790, 200, 260, 130, V),
    ast: () => l('M600 150V250M600 250H380V330M600 250H820V330') + b(490, 60, 220, 110, C) + b(270, 330, 220, 110, A) + b(710, 330, 220, 110, V),
    asm: () => row(4, i => b(280, 80 + i * 110, 160, 70, i === 1 ? V : C) + l(`M500 ${115 + i * 110}H${[820, 900, 760, 860][i]}`)),
    obj: () => row(12, i => b(240 + i % 6 * 120, 150 + (i / 6 | 0) * 140, 120, 140, i > 6 && i < 11 ? V : i < 2 ? C : i < 5 ? R : Y)),
    exe: () => `<path d="M400 50H700L820 170V510H400z" ${W} ${k}/>` + b(400, 190, 420, 70, 'fill="#fbe3cf"') + b(400, 260, 420, 90, C) + b(400, 350, 420, 70, V) + l('M700 50V170H820'),
    mem: () => b(430, 50, 340, 100, 'fill="#ededf1"') + b(430, 150, 340, 130, W) + b(430, 280, 340, 90, C) + b(430, 370, 340, 70, Y) + b(430, 440, 340, 80, V),
    ram: () => row(5, i => { const x = 230 + i * 160, on = [0, 1, 0, 1, 0][i]; return b(x, 180, 100, 280, W) + (on ? b(x, 240, 100, 220, V) : '') + l(`M${x + 50} 90V180`); }) + l('M200 90H1000'),
    l1: () => b(200, 390, 120, 110, R) + b(370, 320, 160, 180, Y) + b(580, 220, 190, 280, Y) + b(820, 80, 230, 420, Y) + b(860, 240, 150, 50, V) + b(405, 400, 90, 44, V),
    core: () => b(210, 70, 330, 180, C) + b(660, 70, 330, 180, Y) + b(660, 330, 330, 180, R) + b(210, 330, 330, 180, V) + l('M540 160H650M825 250V320M660 420H550M375 330V260'),
    alu: () => row(6, i => b(240 + i * 120, 60, 120, 110, [0, 2, 4].includes(i) ? R : W) + b(240 + i * 120, 190, 120, 110, i === 5 ? Y : W) + b(240 + i * 120, 380, 120, 110, [0, 2, 4, 5].includes(i) ? V : W)) + l('M220 340H980'),
    gate: () => `<path d="M430 90h180a190 190 0 0 1 0 380h-180z" fill="#ffe58a" ${k}/>` + l('M230 180H430M230 380H430') + l('M800 280H980', 'style="stroke:var(--val)"'),
    fet: () => b(250, 270, 700, 230, 'fill="#e7e2d6"') + b(300, 270, 190, 100, C) + b(710, 270, 190, 100, C) + b(470, 110, 260, 120, V) + row(5, i => `<circle cx="${510 + i * 46}" cy="296" r="15" fill="var(--code)"/>`),
    out: () => b(280, 60, 640, 380, 'fill="#1a1a1a"') + `<text x="600" y="315" text-anchor="middle" font-size="190" font-weight="700" fill="#ffb3aa" font-family="var(--mono)" class="ans"></text>` + l('M600 440V500M450 500H750'),
  }[q.id]();
  return `<svg viewBox="0 0 1200 760">${art}<text x="600" y="676" text-anchor="middle" font-size="132" font-weight="700" letter-spacing="-2" fill="#1a1a1a"><tspan fill="#76767c">${q.n}</tspan> ${q.name}</text></svg>`;
}
const MAP = { x: -140, y: -260, w: 7080, h: 4520 };

// ================================================================ camera
const stage = $('#stage'), world = $('#world'), cam = { x: 600, y: 380, w: 1300 };
let vw = 1, vh = 1, flight = 0;
const scale = () => vw / cam.w;
function paint() {
  const s = scale(); world.style.transform = `translate(${vw / 2 - cam.x * s}px,${vh / 2 - cam.y * s}px) scale(${s})`;
  boardEl.style.display = s > 14 ? 'none' : ''; world.classList.toggle('near', s > .3);
  for (const q of ST) {
    const px = 1200 * q.k * s, L = (q.x - cam.x) * s + vw / 2, Tp = (q.y - cam.y) * s + vh / 2;
    const seen = px > 26 && px < 40000 && L < vw && Tp < vh && L + px > 0 && Tp + 760 * q.k * s > 0, far = px < 290;
    if (q.seen !== seen) { q.seen = seen; q.el.classList.toggle('hide', !seen); }
    if (q.far !== far) { q.far = far; q.el.classList.toggle('far', far); }
    if (seen && !far && q.dirty) render(q);
  }
}
const target = q => { const pad = 1.05; return { x: q.x + 600 * q.k, y: q.y + 380 * q.k, w: Math.max(1200 * q.k * pad, 760 * q.k * pad * vw / Math.max(120, vh - 44)) }; };
const mapTarget = () => ({ x: MAP.x + MAP.w / 2, y: MAP.y + MAP.h / 2, w: Math.max(MAP.w, MAP.h * vw / (vh - 60)) });
function fly(to, quick) {
  cancelAnimationFrame(flight); const a = { ...cam }, dx = to.x - a.x, dy = to.y - a.y, d = Math.hypot(dx, dy), rho = 1.25, r2 = rho * rho;
  if (quick || calm.matches || document.hidden) { Object.assign(cam, to); paint(); return; }
  let St, at;
  if (d < 1e-6 * a.w) { St = Math.abs(Math.log(to.w / a.w)) / rho; const sg = to.w < a.w ? -1 : 1; at = t => ({ x: a.x + dx * t, y: a.y + dy * t, w: a.w * Math.exp(sg * rho * t * St) }); }
  else { const b0 = (to.w ** 2 - a.w ** 2 + r2 * r2 * d * d) / (2 * a.w * r2 * d), b1 = (to.w ** 2 - a.w ** 2 - r2 * r2 * d * d) / (2 * to.w * r2 * d), r0 = Math.log(Math.hypot(b0, 1) - b0), r1 = Math.log(Math.hypot(b1, 1) - b1); St = (r1 - r0) / rho;
    at = t => { const s = t * St, c = Math.cosh(r0), u = a.w / (r2 * d) * (c * Math.tanh(rho * s + r0) - Math.sinh(r0)); return { x: a.x + u * dx, y: a.y + u * dy, w: a.w * c / Math.cosh(rho * s + r0) }; }; }
  const ms = Math.min(2400, 420 + Math.abs(St) * 420), t0 = performance.now(), ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  const go = now => { const t = Math.min(1, (now - t0) / ms); if (t >= 1) { Object.assign(cam, to); paint(); return; } Object.assign(cam, at(ease(Math.max(0, t)))); paint(); flight = requestAnimationFrame(go); };
  flight = requestAnimationFrame(go);
}
function zoomAt(f, px = vw / 2, py = vh / 2) { cancelAnimationFrame(flight); const s = scale(), wx = cam.x + (px - vw / 2) / s, wy = cam.y + (py - vh / 2) / s, w = Math.min(MAP.w * 1.6, Math.max(6, cam.w / f)); const s2 = vw / w; cam.w = w; cam.x = wx - (px - vw / 2) / s2; cam.y = wy - (py - vh / 2) / s2; paint(); }

// ================================================================ rendering
function render(q) { q.dirty = false; q.el.querySelector('.in').innerHTML = q.draw(); mark(q.el); }
function mark(root = world) { if (!S.key) return; for (const e of root.querySelectorAll('.sel')) e.classList.remove('sel'); for (const e of root.querySelectorAll(`[data-k="${CSS.escape(S.key)}"]`)) e.classList.add('sel'); }
function answer() { const t = $('.ans', world); if (t) t.textContent = String(M.result).length > 5 ? '...' : M.result; }
function redraw(...ids) { for (const q of ST) if (!ids.length || ids.includes(q.id)) q.dirty = true; paint(); side(); }
function rebuild() { M = build(S.type, S.vals); if (S.quiz) S.quiz = makeQuiz(S.quiz.n); S.pc = Math.min(S.pc, M.last); S.bits = null; redraw(); answer(); inspect(S.key, true); save(); }

const cur = () => ST[S.step - 1];
function side() {
  const q = cur();
  if (S.quiz) { $('#where').textContent = `Before step ${S.quiz.n}`; $('#clock').hidden = true; $('#story').innerHTML = `<div class="ask"><h2>What do you think?</h2><p>${S.quiz.q}</p>${S.quiz.all.map((a, i) => `<button class="plain opt" data-guess="${i}">${esc(a)}</button>`).join('')}</div>`; return; }
  const said = S.verdict ? `<p class="verdict ${S.verdict.ok ? 'yes' : 'no'}"><b>${S.verdict.ok ? 'Right.' : `Not quite: ${esc(S.verdict.right)}.`}</b> ${S.verdict.why} <span class="note">${S.good} of ${S.asked} so far.</span></p>` : '';
  $('#where').textContent = q ? `${q.n} of ${ST.length}: ${q.hard ? 'inside the computer' : 'on the way to a program'}` : 'The whole journey';
  if (!q) { $('#story').innerHTML = `<h2>The whole journey</h2><p>The upper row is <b>software</b>: tools that turn your text into a program. The board below is <b>hardware</b>: the parts that store and run it. The dotted red line is the way your value takes.</p><p>Press play for a guided tour, or click any place on the map.</p><p><button class="plain" data-do="cut">See the real machine in 3D</button></p>`; $('#clock').hidden = true; }
  else {
    const [big, small] = q.val();
    $('#story').innerHTML = `${said}<h2>${q.n}. ${q.title}</h2>${q.story()}<h3>Your value right now</h3><div class="big">${big}</div><p class="note">${small}</p>${q.hard ? '<p><button class="link" data-do="cut">See the real machine in 3D</button></p>' : ''}`;
    const c = $('#clock'), show = ['mem', 'ram', 'l1', 'core'].includes(q.id); c.hidden = !show;
    if (show) { if (!c.firstChild) c.innerHTML = `<h3>Program clock</h3><div class="row"><button class="plain" data-do="back" aria-label="One instruction back">&minus;</button><input type="range" min="0" step="1" aria-label="Instructions done"><button class="plain" data-do="stepi" aria-label="One instruction on">+</button></div><p class="note" style="margin:6px 0 0"></p>`; const r = $('input', c); r.max = M.last; r.value = S.pc; $('p', c).innerHTML = `${S.pc} of ${M.last} instructions done${S.pc < M.last ? `. Next: <span class="m">${esc(M.prog[S.pc].text)}</span>` : ''}`; }
  }
  for (const b of document.querySelectorAll('#steps button')) { const on = +b.dataset.go === S.step; if (on) { b.setAttribute('aria-current', 'step'); } else b.removeAttribute('aria-current'); }
}
function inspect(key, quiet) {
  const t = key && tip(key); if (!t && !quiet) return; if (t) S.key = key; else if (quiet) { S.key = null; }
  $('#insp').innerHTML = t ? `<h3>What is this?</h3><p style="font-size:17px;margin-bottom:6px;overflow-wrap:anywhere"><b>${t[0]}</b></p>${t[1]}` : '<h3>What is this?</h3><p style="margin:0">Click any word, box, byte or bit and it is explained here.</p>';
  mark();
}
function go(n, quick) {
  S.quiz = null; if (!S.answered) S.verdict = null; S.answered = false;
  S.step = Math.max(0, Math.min(ST.length, n)); const q = cur(); stopRun();
  for (const p of ST) { p.el.classList.toggle('on', p === q); p.el.inert = p !== q && !!q && !p.far && p.k < q.k; }
  if (q) { const T0 = M.T; if (q.snap === 'snap' && S.pc < T0.snap) S.pc = T0.snap; if (q.snap === 'zero' && !S.beenCore) { S.pc = 0; S.beenCore = true; } if (q.snap === 'op') { if (S.pc !== T0.op) S.pc = T0.op; } if (q.snap === 'end') S.pc = M.last; S.key = null; }
  redraw(); inspect(null, true); fly(q ? target(q) : mapTarget(), quick); save();
  const b = $(`#steps [data-go="${S.step}"]`); b?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
}
function stopRun() { clearInterval(S.run); S.run = null; clearInterval(S.film); S.film = null; S.frame = undefined; if (S.audio) { S.audio.close(); S.audio = null; } }
function setPlay(on) { clearTimeout(S.play); S.play = null; if (on) { const next = () => { if (S.step >= ST.length) return setPlay(false); go(S.step + 1); if (cur().id === 'core') setTimeout(() => S.play && DO.run(), 2600); S.play = setTimeout(next, cur().id === 'core' ? 4200 + M.last * 800 : 9000); }; if (S.step >= ST.length) S.step = 0; S.play = -1; next(); } $('#play').innerHTML = on ? '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 2h4v14H3zM11 2h4v14h-4z"/></svg>' : '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M4 1.5v15L16 9z"/></svg>'; $('#play').setAttribute('aria-label', on ? 'Pause the tour' : 'Play the tour'); }

const DO = {
  stepi() { S.pc = Math.min(M.last, S.pc + 1); redraw(); }, back() { S.pc = Math.max(0, S.pc - 1); redraw(); },
  run() { if (S.run) { stopRun(); redraw('core'); return; } if (S.pc >= M.last) S.pc = 0; S.run = setInterval(() => { S.pc++; if (S.pc >= M.last) { S.pc = M.last; clearInterval(S.run); S.run = null; } redraw(); }, 800); redraw('core'); },
  ask, cold() { S.warm = false; S.last = null; redraw('l1'); }, unflip() { S.bits = null; redraw('gate', 'fet'); },
  flip(i) { const b = [...colBits()]; b[i] ^= 1; S.bits = b; redraw('gate', 'fet'); },
  cut() { const d = $('#d3'); if (!$('iframe', d)) { const f = document.createElement('iframe'); f.src = 'computer-cutaway.html'; f.title = 'Cutaway of a desktop computer in 3D'; d.append(f); } setPlay(false); d.showModal(); },
  film() { if (S.film) { clearInterval(S.film); S.film = null; S.frame = undefined; } else { S.frame = 0; S.film = setInterval(() => { S.frame = (S.frame + 1) % 3; redraw('out'); }, 420); } redraw('out'); },
  sound() { if (S.audio) { S.audio.close(); S.audio = null; redraw('out'); return; } const c = S.audio = new AudioContext(), slow = 14, b = c.createBuffer(2, 8 * slow, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const o = b.getChannelData(ch); for (let i = 0; i < o.length; i++) { const p = i / slow, k = Math.floor(p), v = q => M.v[`wave[${q % 8 * 2 + ch}]`] / 32768; o[i] = (v(k) * (1 - p + k) + v(k + 1) * (p - k)) * .35; } } const n = c.createBufferSource(); n.buffer = b; n.loop = true; n.connect(c.destination); n.start(); redraw('out'); },
};

// ================================================================ the editor on the left
const ICON = { int: '42', char: "'A'", bool: '0/1', float: '6.5', double: '0.1', pointer: '&amp;x', array: '[ ]', struct: '{ }', string: '"Hi"' };
function typeButtons() {
  $('#types').innerHTML = Object.keys(TYPES).map(t => `<button role="radio" data-type="${t}" aria-checked="${t === S.type}" tabindex="${t === S.type ? 0 : -1}">${ICON[t] ? `<svg width="40" height="22" viewBox="0 0 40 22" aria-hidden="true"><text x="20" y="17" text-anchor="middle" font-size="16" font-weight="700" font-family="var(--mono)">${ICON[t]}</text></svg>` : t === 'image' ? `<svg width="40" height="22" viewBox="0 0 40 22" aria-hidden="true">${['#f4c430', '#78aadc', '#fafafa', '#f4c430', '#468250', '#78aadc', '#468250', '#468250', '#468250'].map((c, i) => `<rect x="${10 + i % 3 * 7}" y="${1 + (i / 3 | 0) * 7}" width="7" height="7" fill="${c}" stroke="#0004" stroke-width=".6"/>`).join('')}</svg>` : t === 'sound' ? '<svg width="40" height="22" viewBox="0 0 40 22" aria-hidden="true"><path d="M3 11q4-18 8.5 0t8.5 0 8.5 0 8.5 0" fill="none" stroke="currentColor" stroke-width="2"/></svg>' : '<svg width="40" height="22" viewBox="0 0 40 22" aria-hidden="true"><path d="M6 2h28v18H6zM6 6h28M6 16h28M15 6v10M25 6v10" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>'}${TYPES[t].label}</button>`).join('');
}
const LIM = { i32: [-2147483647, 2147483647], i16: [-32767, 32767], u8: [0, 255] };
const fieldRow = (f, label = f.id) => { const id = 'f-' + f.id.replace(/\W/g, '_');
  const inp = f.kind === 'bool' ? `<button class="plain m" data-flip="${f.id}" id="${id}" style="width:108px">${f.val}</button>` : f.kind === 'char' ? `<input id="${id}" type="text" maxlength="1" data-f="${f.id}" value="${esc(f.val)}">` : f.kind === 'text' ? `<input id="${id}" type="text" data-f="${f.id}" value="${esc(f.val)}">` : `<input id="${id}" type="number" data-f="${f.id}" value="${f.val}" ${LIM[f.kind] ? `min="${LIM[f.kind][0]}" max="${LIM[f.kind][1]}" step="1"` : 'step="any"'}>`;
  return `<div class="field"><label for="${id}">${esc(label)}</label>${inp}</div>`; };
function editor() {
  const by = id => M.all.find(f => f.id === id), v = M.v; let h = '';
  if (S.type === 'image') { const at = v.row * 4 + v.column, hx = '#' + ['red', 'green', 'blue'].map(c => v[`picture[${at}].${c}`].toString(16).padStart(2, '0')).join(''); h = `<div class="pix" style="grid-template-columns:repeat(4,1fr)">${Array.from({ length: 16 }, (_, i) => `<button data-px="${i}" aria-label="Pixel row ${i >> 2} column ${i & 3}" aria-pressed="${i === at}" style="background:rgb(${['red', 'green', 'blue'].map(c => v[`picture[${i}].${c}`])})"></button>`).join('')}</div><div class="field"><label for="pcol">picture[${at}]</label><input type="color" id="pcol" value="${hx}"></div><p class="note">Click a pixel to follow it, then choose its colour. The program will turn its red up to 255.</p>`; }
  else if (S.type === 'video') { const at = v.frame * 16 + v.pixel; h = `<div class="reels">${[0, 1, 2].map(f => `<div><div class="pix" style="grid-template-columns:repeat(4,1fr);gap:1px;margin-bottom:2px">${Array.from({ length: 16 }, (_, i) => { const g = v[`film[${f}][${i}]`]; return `<button data-vx="${f * 16 + i}" aria-label="Frame ${f} pixel ${i}" aria-pressed="${f * 16 + i === at}" style="background:rgb(${g},${g},${g})"></button>`; }).join('')}</div><div class="note">frame ${f}</div></div>`).join('')}</div><div class="field" style="margin-top:8px"><label for="vcol">brightness</label><input type="range" id="vcol" min="0" max="255" data-f="film[${v.frame}][${v.pixel}]" value="${v[`film[${v.frame}][${v.pixel}]`]}"></div>`; }
  else if (S.type === 'sound') { const bar = (i, c) => { const q = v[`wave[${i * 2 + c}]`] / 32768; return `<i style="${c ? 'right:8%' : 'left:8%'};background:${c ? 'var(--code)' : 'var(--val)'};${q >= 0 ? `bottom:50%;height:${q * 50 + 1}%` : `top:50%;height:${-q * 50}%`}"></i>`; }; h = `<div class="waveEd">${Array.from({ length: 8 }, (_, i) => `<button data-mx="${i}" aria-label="Moment ${i}" aria-pressed="${i === v.moment}">${bar(i, 0)}${bar(i, 1)}</button>`).join('')}</div>${['left', 'right'].map((n, c) => `<div class="field"><label for="w${c}">${n}</label><input type="range" id="w${c}" min="-32000" max="32000" step="100" data-f="wave[${v.moment * 2 + c}]" value="${v[`wave[${v.moment * 2 + c}]`]}"></div>`).join('')}<p class="note">Click a moment, then move its two samples. Red is left, blue is right.</p>`; }
  else { h = M.T.fields.map(f => fieldRow(by(f.id))).join(''); for (const f of M.T.index ?? []) h += `<div class="field"><label for="ix">${f.id}</label><input type="range" id="ix" min="0" max="${S.type === 'string' ? Math.max(0, new TextEncoder().encode(v.word).length) : f.max}" data-f="${f.id}" value="${v[f.id]}"></div>`; }
  const zero = (S.type === 'float' && [0, .25].includes(v.price)) || (S.type === 'double' && [0, .2, .3].includes(v.first)) || (S.type === 'array' && [0, 1, 2, 3].every(i => !v[`marks[${i}]`])) || (S.type === 'string' && !v.word);
  $('#edit').innerHTML = h + '<div class="err" id="err" hidden></div>' + (zero ? '<p class="note">For this special value a real compiler would pick other instructions than the ones shown. The result is the same.</p>' : '') + `<button class="link" id="reset">Back to the first values</button>`;
}
function change(id, raw, el) {
  const f = M.all.find(q => q.id === id); let val = raw, bad = '';
  if (LIM[f.kind]) { val = Number(raw); const max = f.max ?? LIM[f.kind][1], min = f.max !== undefined ? 0 : LIM[f.kind][0]; if (raw === '' || !Number.isInteger(val) || val < min || val > max) bad = `Needs a whole number from ${min.toLocaleString('en-US')} to ${max.toLocaleString('en-US')}.`; }
  else if (f.kind === 'f32' || f.kind === 'f64') { val = Number(raw); if (raw === '' || !Number.isFinite(f.kind === 'f32' ? Math.fround(val) : val)) bad = 'Needs a decimal number that fits this type.'; }
  else if (f.kind === 'char') { if (!/^[ -~]$/.test(raw)) bad = 'One plain character: a letter, a digit or a sign.'; }
  else if (f.kind === 'text') { if (new TextEncoder().encode(raw).length > 11) bad = 'Too long: 12 bytes hold 11 and the end mark. Accents and emoji take more than one byte.'; }
  const e = $('#err'); if (e) { e.hidden = !bad; e.textContent = bad; } el?.setAttribute('aria-invalid', !!bad); if (bad) return false;
  S.vals[id] = val; if (id === 'word') { const n = new TextEncoder().encode(raw).length, ix = $('#ix'); if (ix) ix.max = n; if (M.v.index > n) { S.vals.index = n; if (ix) ix.value = n; } }
  S.byte = null; rebuild(); return true;
}
const load = t => { stopRun(); S.quiz = S.verdict = null; S.type = t; S.vals = {}; S.stm = S.line = S.ins = S.byte = S.bits = S.key = null; S.col = null; S.warm = false; S.last = null; S.beenCore = false; S.pc = 0; S.tab = 'O0'; S.linked = true; M = build(t, {}); const q = cur(); if (q) S.pc = { snap: M.T.snap, op: M.T.op, end: M.last }[q.snap] ?? 0; typeButtons(); editor(); redraw(); answer(); inspect(null, true); save(); };
function save() { try { const e = Object.keys(S.vals).length ? '&v=' + encodeURIComponent(JSON.stringify(S.vals)) : ''; history.replaceState(null, '', `#type=${S.type}&step=${S.step}${e}`); } catch { /* some browsers refuse this for local files */ } }

// ================================================================ start
world.innerHTML = board() + ST.map(q => `<section class="st far" data-n="${q.n}" aria-label="${q.title}" style="transform:translate(${q.x}px,${q.y}px) scale(${q.k})"><div class="in"></div><div class="cover">${icon(q)}</div></section>`).join('');
const boardEl = world.firstElementChild; ST.forEach(q => { q.el = $(`.st[data-n="${q.n}"]`); q.dirty = true; q.far = true; });
$('#steps').innerHTML = `<li><button data-go="0"><b>Map</b>All of it</button></li>` + ST.map(q => `<li class="${q.hard ? 'hard' : 'soft'}"><button data-go="${q.n}"><b>${q.n}</b>${q.name}</button></li>`).join('');

document.addEventListener('click', e => {
  const t = e.target, b = t.closest('[data-go],[data-type],[data-do],[data-tab],[data-link],[data-flip],[data-px],[data-vx],[data-mx]'); if (moved && stage.contains(t)) return;
  if (b && !(stage.contains(b) && b.closest('.far'))) { const d = b.dataset;
    if (d.go !== undefined) { setPlay(false); go(+d.go); } else if (d.type) load(d.type); else if (d.tab) { S.tab = d.tab; redraw('asm'); } else if (d.link) { S.linked = d.link === '1'; redraw('obj'); }
    else if (d.flip) { const f = d.flip; S.vals[f] = !M.v[f]; rebuild(); editor(); $(`[data-flip]`)?.focus(); }
    else if (d.px) { S.vals.row = d.px >> 2; S.vals.column = d.px & 3; S.byte = null; rebuild(); editor(); $(`[data-px="${d.px}"]`).focus(); } else if (d.vx) { S.vals.frame = d.vx >> 4; S.vals.pixel = d.vx & 15; S.byte = null; rebuild(); editor(); $(`[data-vx="${d.vx}"]`).focus(); } else if (d.mx) { S.vals.moment = +d.mx; S.byte = null; rebuild(); editor(); $(`[data-mx="${d.mx}"]`).focus(); }
    else { const [k, a] = d.do.split(':'); DO[k](a === undefined ? undefined : +a); } return; }
  if (t.closest('#zoom,#rail,aside,dialog')) return;
  const st = t.closest('.st'); if (st?.classList.contains('far')) { setPlay(false); go(+st.dataset.n); return; }
  const k = t.closest('[data-k]'); if (!k) return; const key = k.dataset.k, [kind, v] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (kind === 'stm') { S.stm = +v; S.key = null; redraw('ast'); return; } if (kind === 'line') { S.line = +v; redraw('asm'); } if (kind === 'ins') { S.line = M.prog[v].line; redraw('asm'); } if (kind === 'pick') { S.ins = +v; redraw('obj'); inspect('ins:' + v); return; }
  if (kind === 'code' && cur()?.id === 'obj') { S.ins = M.prog.findIndex(p => +v >= p.addr && +v < p.addr + p.bytes.length); redraw('obj'); }
  if (kind === 'jump') { S.pc = +v; redraw(); } if (kind === 'col') { S.col = +v; S.bits = null; redraw('alu', 'gate', 'fet'); } if (kind === 'byte') { S.byte = +v; redraw('ram', 'l1'); }
  inspect(key); if (kind === 'node') redraw('ast');
});
document.addEventListener('input', e => { const t = e.target; if (t.dataset.f) { if (!change(t.dataset.f, t.type === 'range' ? +t.value : t.value, t)) return; if (t.type === 'range' && t.id !== 'ix') { const f = t.dataset.f; if (/^film/.test(f)) $(`[data-vx][aria-pressed=true]`).style.background = `rgb(${t.value},${t.value},${t.value})`; } }
  else if (t.id === 'pcol') { const n = M.v.row * 4 + M.v.column;['red', 'green', 'blue'].forEach((c, i) => S.vals[`picture[${n}].${c}`] = parseInt(t.value.slice(1 + i * 2, 3 + i * 2), 16)); $(`[data-px="${n}"]`).style.background = t.value; rebuild(); }
  else if (t.closest('#clock')) { S.pc = +t.value; redraw(); } });
document.addEventListener('change', e => { if (e.target.dataset.f?.startsWith('wave')) editor(); });
$('#edit').addEventListener('click', e => { if (e.target.id === 'reset') { S.vals = {}; rebuild(); editor(); } });
$('#types').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 3, ArrowLeft: -1, ArrowUp: -3 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const k = Object.keys(TYPES), n = k[(k.indexOf(S.type) + d + k.length) % k.length]; load(n); $(`[data-type="${n}"]`).focus(); });
$('#prev').onclick = () => { setPlay(false); go(S.step - 1); }; $('#next').onclick = () => { setPlay(false); if ($('#askme').checked && !S.quiz && S.step < ST.length) { S.quiz = makeQuiz(S.step + 1); side(); $('.opt').focus(); return; } go(S.step + 1); };
$('#askme').onchange = () => { S.quiz = S.verdict = null; S.good = S.asked = 0; side(); };
$('#story').addEventListener('click', e => { const b = e.target.closest('[data-guess]'); if (!b) return; const { n, right, all, why } = S.quiz, ok = all[b.dataset.guess] === right; S.asked++; if (ok) S.good++; S.verdict = { ok, right, why }; S.answered = true; go(n); $('#next').focus(); }); $('#play').onclick = () => setPlay(!S.play);
$('#zin').onclick = () => fly({ x: cam.x, y: cam.y, w: Math.max(6, cam.w / 1.7) }); $('#zout').onclick = () => fly({ x: cam.x, y: cam.y, w: Math.min(MAP.w * 1.6, cam.w * 1.7) }); $('#zfit').onclick = () => fly(cur() ? target(cur()) : mapTarget()); $('#zmap').onclick = () => { setPlay(false); go(0); };
$('#d3x').onclick = () => $('#d3').close();
document.addEventListener('keydown', e => { if (e.target.closest('input,dialog') || e.ctrlKey || e.metaKey || e.altKey) return; const k = { ArrowRight: () => $('#next').click(), ArrowLeft: () => $('#prev').click(), '+': () => $('#zin').click(), '=': () => $('#zin').click(), '-': () => $('#zout').click(), 0: () => $('#zfit').click(), m: () => $('#zmap').click() }[e.key]; if (k) { e.preventDefault(); k(); } });

// drag, wheel and pinch
const ptr = new Map(); let moved = false, start = null, pinch = 0;
stage.addEventListener('wheel', e => { e.preventDefault(); setPlay(false); $('#hint').style.opacity = 0; const r = stage.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016) * (e.ctrlKey ? 4 : 1)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
stage.addEventListener('pointerdown', e => { if (e.target.closest('#zoom') || e.button) return; ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) { moved = false; start = [e.clientX, e.clientY]; } pinch = 0; });
addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const q = [e.clientX, e.clientY];
  if (ptr.size === 1) { if (!moved && Math.hypot(q[0] - start[0], q[1] - start[1]) < 6) return; if (!moved) { moved = true; stage.classList.add('drag'); cancelAnimationFrame(flight); $('#hint').style.opacity = 0; setPlay(false); } cam.x -= (q[0] - p[0]) / scale(); cam.y -= (q[1] - p[1]) / scale(); ptr.set(e.pointerId, q); paint(); }
  else { ptr.set(e.pointerId, q); const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = stage.getBoundingClientRect(); moved = true; if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = d; } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { ptr.delete(e.pointerId); pinch = 0; stage.classList.remove('drag'); });
new ResizeObserver(() => { const r = stage.getBoundingClientRect(), first = vw === 1; vw = r.width; vh = r.height; if (first) go(S.step, true); else fly(cur() ? target(cur()) : mapTarget(), true); }).observe(stage);

{ const h = new URLSearchParams(location.hash.slice(1)), t = h.get('type'); if (t in TYPES) S.type = t; S.step = Math.min(ST.length, Math.max(0, parseInt(h.get('step')) || 0)); M = build(S.type, {}); try { const v = JSON.parse(h.get('v') ?? '{}'); for (const [k, x] of Object.entries(v)) { const f = M.all.find(q => q.id === k); if (f && typeof x === typeof f.val && !(f.kind === 'char' && !/^[ -~]$/.test(x)) && !(f.max !== undefined && (x < 0 || x > f.max))) S.vals[k] = x; } M = build(S.type, S.vals); } catch { S.vals = {}; } }
typeButtons(); editor(); answer(); setPlay(false); inspect(null, true);
