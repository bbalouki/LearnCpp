const $ = s => document.querySelector(s);
const ROWS = 16, COLUMNS = 32, LINE = 16;
const own = {}, open = { walk: null, far: null, branch: null };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const near = ns => ns < 10 ? ns.toFixed(1) : String(Math.round(ns));
const label = (x, y, s, more = '') => `<text x="${x}" y="${y}" ${more}>${s}</text>`;
const pickers = (box, list, chosen, pick) => { $(box).innerHTML = Object.entries(list).map(([id, name]) => `<button data-id="${id}" aria-pressed="${id === chosen()}">${name}</button>`).join(''); $(box).onclick = e => { const id = e.target.dataset.id; if (!id) return; pick(id); for (const b of $(box).children) b.setAttribute('aria-pressed', b.dataset.id === chosen()); }; };
// A player steps through something until it says that it is over.
function player(button, step, gap) { let timer = 0; const stop = () => { clearInterval(timer); timer = 0; $(button).textContent = 'Play'; }; $(button).onclick = () => { if (timer) return stop(); $(button).textContent = 'Pause'; timer = setInterval(() => { for (let q = 0; q < gap().many; q++) if (!step()) { stop(); break; } }, gap().ms); }; return stop; }

// ================================================================ 1. the grid
const KINDS = { rows: 'Row by row', columns: 'Column by column', random: 'Random' };
const CODE = { rows: 'for (int row{0}; row < 16; ++row) {\n    for (int col{0}; col < 32; ++col) {\n        sum += grid[row][col];\n    }\n}', columns: 'for (int col{0}; col < 32; ++col) {\n    for (int row{0}; row < 16; ++row) {\n        sum += grid[row][col];\n    }\n}', random: 'for (int spot : shuffled_spots) {\n    sum += grid[spot / 32][spot % 32];\n}\n\n' };
const W = { kind: 'rows', at: 0, order: walkOrder('rows', ROWS, COLUMNS), cache: new ToyCache(8), last: null, seen: new Set() };
$('#grid').innerHTML = Array.from({ length: ROWS * COLUMNS }, (_, i) => { const r = Math.floor(i / COLUMNS), c = i % COLUMNS; return `<rect data-i="${i}" x="${c * 22 + (c >= LINE ? 10 : 0) + 2}" y="${r * 22 + 20}" width="20" height="20" fill="#fff" stroke="#c4c4cd"/>`; }).join('') + label(2, 12, 'one line: 16 ints, 64 bytes', 'font-size="12" class="dim"') + label(364, 12, 'the next line', 'font-size="12" class="dim"') + '<rect id="cursor" width="24" height="24" fill="none" stroke="var(--val)" stroke-width="3" visibility="hidden"/>';
$('#grid').setAttribute('viewBox', `0 0 ${COLUMNS * 22 + 14} ${ROWS * 22 + 24}`); const boxes = [...document.querySelectorAll('#grid rect[data-i]')];
function drawWalk() {
  const inside = new Set(W.cache.lines); boxes.forEach((b, i) => b.setAttribute('fill', inside.has(Math.floor(i / LINE)) ? (W.seen.has(i) ? '#cfe3d5' : '#eaf4ed') : W.seen.has(i) ? '#ededf1' : '#fff'));
  const mark = $('#cursor'); if (W.last !== null) { mark.setAttribute('x', boxes[W.last.i].getAttribute('x') - 2); mark.setAttribute('y', boxes[W.last.i].getAttribute('y') - 2); mark.setAttribute('stroke', W.last.hit ? 'var(--adr)' : 'var(--val)'); } mark.setAttribute('visibility', W.last === null ? 'hidden' : 'visible');
  const per = W.cache.room > 8 ? 2 : 1, rows = Math.ceil(W.cache.room / per), w = 320 / per, h = 21; $('#shelf').setAttribute('viewBox', `0 0 320 ${rows * h}`);
  $('#shelf').innerHTML = Array.from({ length: W.cache.room }, (_, q) => { const l = W.cache.lines[q], x = q % per * w, y = Math.floor(q / per) * h, name = l === undefined ? 'empty' : per === 1 ? `row ${Math.floor(l / 2)}, ${l % 2 ? 'right' : 'left'} half` : `row ${Math.floor(l / 2)} ${l % 2 ? 'right' : 'left'}`; return `<rect x="${x + .5}" y="${y + .5}" width="${w - 4}" height="${h - 4}" fill="${l === undefined ? '#fff' : '#cfe3d5'}" stroke="${q === 0 && W.last ? (W.last.hit ? 'var(--adr)' : 'var(--val)') : '#b8b8c2'}"/>${label(x + 8, y + 13, name, `font-size="11.5" ${l === undefined ? 'class="dim"' : ''}`)}`; }).join('');
  $('#hits').textContent = W.cache.hits; $('#misses').textContent = W.cache.misses; $('#walkCode').textContent = CODE[W.kind];
  if (W.last) $('#walkSay').textContent = W.at >= W.order.length ? `Done: ${Math.round(100 * W.cache.hits / (W.cache.hits + W.cache.misses))}% of the numbers were already in the cache.${W.kind === 'columns' && W.cache.room < ROWS ? ' A column touches 16 lines, and they do not all fit. Try more room.' : ''}` : W.last.hit ? 'Found in the cache.' : `Not there. A whole line comes from memory${W.last.gone !== null ? ', and the line that waited longest makes room.' : '.'}`;
}
function touch(i) { const line = Math.floor(i / LINE); W.last = { i, ...W.cache.touch(line) }; W.seen.add(i); }
function walkStep() { if (W.at >= W.order.length) return false; touch(W.order[W.at++]); drawWalk(); return W.at < W.order.length; }
const stopWalk = player('#walkPlay', () => { if (W.at >= W.order.length) resetWalk(false); return walkStep(); }, () => calm.matches ? { ms: 400, many: 16 } : { ms: 45, many: 1 });
function resetWalk(halt = true) { if (halt) stopWalk(); W.at = 0; W.last = null; W.seen = new Set(); W.cache.clear(); if (halt) { $('#walkSay').textContent = 'Press play, or click any box to read it.'; drawWalk(); } }
pickers('#walkKinds', KINDS, () => W.kind, id => { W.kind = id; W.order = walkOrder(id, ROWS, COLUMNS); resetWalk(); });
$('#walkStep').onclick = () => { stopWalk(); walkStep(); }; $('#walkReset').onclick = () => resetWalk(); $('#room').onchange = e => { W.cache = new ToyCache(+e.target.value); resetWalk(); };
$('#grid').onclick = e => { const i = e.target.dataset.i; if (i === undefined) return; stopWalk(); touch(+i); drawWalk(); };

// ================================================================ guesses and measured bars
const ASK = {
  walk: ['Now for real: 25 million ints, added up in three orders. How much slower is column by column?', ['About the same', '2 times', 'More than 10 times'], () => DATA.grid.columns / DATA.grid.rows, r => r < 1.5 ? 0 : r <= 10 ? 1 : 2],
  far: [`The nearest cache answers in ${near(DATA.ladder[0][1])} ns. How long does main memory take?`, ['About 5 ns', 'About 20 ns', 'About 100 ns'], () => DATA.ladder.at(-1)[1], t => t < 12 ? 0 : t < 50 ? 1 : 2],
  branch: ['Now for real: a million numbers, the same ones, sorted or shuffled. How much slower is the shuffled list?', ['About the same', 'About 5 times', 'More than 50 times'], () => DATA.branch.shuffled / DATA.branch.sorted, r => r < 1.5 ? 0 : r <= 50 ? 1 : 2],
};
function bars(list) {
  const top = Math.max(...list.flatMap(([, a, b]) => [a, b ?? 0])), bar = (v, mine) => `<div${mine ? ' class="own"' : ''}><i style="width:${(100 * v / top * .78).toFixed(1)}%"></i><b>${v.toFixed(2)} ns</b></div>`;
  return `${list[0][2] ? '<div class="key"><span><i></i>C++ on our PC</span><span class="own"><i></i>your browser</span></div>' : ''}<div class="bars">${list.map(([n, a, b]) => `<span>${n}</span><div style="display:grid;gap:3px">${bar(a)}${b ? bar(b, true) : ''}</div>`).join('')}</div>`;
}
function result(id) {
  const box = $(`#${id}Result`); if (open[id] === null) { const [q, all] = ASK[id]; box.innerHTML = `<div class="guess"><h3>What do you think?</h3><p>${q}</p><div class="row">${all.map((a, n) => `<button class="plain" data-guess="${id}" data-n="${n}">${a}</button>`).join('')}</div></div>`; return; }
  const [, all, value, which] = ASK[id], right = which(value()), said = open[id] < 0 ? '' : `<p class="verdict ${open[id] === right ? 'yes' : 'no'}">${open[id] === right ? 'Right.' : `Not quite. The answer is: ${all[right].toLowerCase()}.`}</p>`;
  if (id === 'walk') { const g = DATA.grid, o = own.grid ?? {}; box.innerHTML = `${said}<h3>Time for each number, measured</h3>${bars([['Row by row', g.rows, o.rows], ['Column by column', g.columns, o.columns], ['Random', g.random, o.random]])}<p class="intro">Column by column took ${near(g.columns / g.rows)} times as long as row by row, for the same sum. Row by row has one more advantage: the processor notices the pattern and fetches the next line before you ask for it.</p>`; }
  if (id === 'branch') { const g = DATA.branch, o = own.branch ?? {}; box.innerHTML = `${said}<h3>Time for each number, measured</h3>${bars([['Sorted', g.sorted, o.sorted], ['Shuffled', g.shuffled, o.shuffled]])}<p class="intro">Same numbers, same sum, same instructions. Only the order is different, and shuffled took ${near(g.shuffled / g.sorted)} times as long. Compilers know this trap: often they replace such an if by arithmetic, without any jump. For this test we told the compiler to keep the jump.</p>`; }
  if (id === 'far') { box.innerHTML = `${said}<div class="wide"><svg id="chart" role="img" aria-label="Time for one jump, by amount of data"></svg></div><label class="note" for="size">Amount of data</label><input type="range" id="size" min="0" max="${DATA.ladder.length - 1}" value="${far}"><p id="farSay" aria-live="polite"></p>`; $('#size').oninput = e => { far = +e.target.value; drawFar(); }; const slide = e => { const r = $('#chart').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 1000; far = DATA.ladder.reduce((b, [s], q) => Math.abs(fx(s) - x) < Math.abs(fx(DATA.ladder[b][0]) - x) ? q : b, 0); $('#size').value = far; drawFar(); }; $('#chart').onpointerdown = slide; $('#chart').onpointermove = e => { if (e.buttons || e.pointerType === 'mouse') slide(e); }; drawFar(); }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-guess]'); if (!b) return; open[b.dataset.guess] = +b.dataset.n; result(b.dataset.guess); });

// ================================================================ 2. the distance
let far = 2; const LOW = Math.log2(DATA.ladder[0][0]), HIGH = Math.log2(DATA.ladder.at(-1)[0]);
const fx = bytes => 60 + (Math.log2(bytes) - LOW) / (HIGH - LOW) * 900, fy = ns => 330 - Math.log10(Math.max(ns, .5) / .5) / Math.log10(600) * 290;
function drawFar() {
  const edges = [DATA.ladder[0][0], ...DATA.caches, DATA.ladder.at(-1)[0]], names = ['First cache', 'Second cache', 'Third cache', 'Main memory'], tint = ['#e6f1e9', '#f0f5ea', '#fbf4df', '#fae6e2']; let g = '';
  names.forEach((n, q) => { const a = fx(edges[q]), b = fx(edges[q + 1]); g += `<rect x="${a}" y="24" width="${b - a}" height="306" fill="${tint[q]}"/>${label((a + b) / 2, 18, `${n}${q < 3 ? `, ${sizeName(DATA.caches[q])}` : ''}`, 'text-anchor="middle" font-size="14" font-weight="700"')}`; });
  for (const t of [1, 3, 10, 30, 100]) g += `<path d="M60 ${fy(t)}H960" stroke="#fff" stroke-width="1.5"/>${label(52, fy(t) + 5, `${t} ns`, 'text-anchor="end" font-size="13" class="dim"')}`;
  for (const s of [4096, 32768, 262144, 2097152, 16777216, 134217728]) g += label(fx(s), 350, sizeName(s), 'text-anchor="middle" font-size="13" class="dim"');
  const line = (list, colour) => `<path d="M${list.map(([s, t]) => `${fx(s).toFixed(1)} ${fy(t).toFixed(1)}`).join('L')}" fill="none" stroke="${colour}" stroke-width="3" stroke-linejoin="round"/>`; g += line(DATA.ladder, 'var(--mem)'); if (own.ladder?.length > 1) g += line(own.ladder, 'var(--code)');
  const [s, t] = DATA.ladder[far]; g += `<path d="M${fx(s)} ${fy(t)}V330" stroke="var(--ink)" stroke-dasharray="3 4"/><circle cx="${fx(s)}" cy="${fy(t)}" r="8" fill="#fff" stroke="var(--val)" stroke-width="4"/>`;
  $('#chart').setAttribute('viewBox', '0 0 1000 360'); $('#chart').innerHTML = g; $('#size').setAttribute('aria-valuetext', `${sizeName(s)}, ${near(t)} nanoseconds`);
  $('#farSay').innerHTML = `Jumping around in <b>${sizeName(s)}</b>: <b>${near(t)} ns</b> for each jump. If the nearest data took 1 second, this would take <b>${humanTime(t / DATA.ladder[0][1])}</b>.${own.ladder ? ' The blue line is your browser.' : ''}`;
}

// ================================================================ 3. the guesser
const ITEM_KINDS = { shuffled: 'Shuffled', sorted: 'Sorted' }, roll = dice(11), RAW = Array.from({ length: 48 }, (_, i) => Math.floor(i * 256 / 48) + roll(5));
const B = { kind: 'shuffled', items: mixUp(RAW, dice(5)), at: 0, guesses: [], mind: new ToyGuesser() };
function drawItems() {
  const w = 720, each = w / 48, H = 150; let g = `<path d="M0 ${H / 2 + 10}H${w}" stroke="var(--ink)" stroke-dasharray="5 4"/>${label(w + 5, H / 2 + 14, '128', 'font-size="12" class="mono"')}`;
  B.items.forEach((v, q) => { const h = v / 256 * H, done = q < B.at, wrong = done && B.guesses[q] !== (v >= 128), x = q * each; g += `<rect x="${x + 1.5}" y="${H + 10 - h}" width="${each - 3}" height="${h}" fill="${q === B.at ? '#fff3b8' : v >= 128 ? 'var(--mem-w)' : '#ededf1'}" stroke="${q === B.at ? 'var(--ink)' : '#a9a9b3'}"/>`; if (done) g += wrong ? `<path d="M${x + 4} ${H + 18}l7 7m0 -7l-7 7" stroke="var(--val)" stroke-width="2.4"/>` : `<circle cx="${x + each / 2}" cy="${H + 21.5}" r="2.4" fill="var(--adr)"/>`; });
  $('#items').setAttribute('viewBox', `0 0 ${w + 30} ${H + 46}`); $('#items').innerHTML = g + label(0, H + 42, 'green dot: guessed right, red cross: guessed wrong', 'font-size="12" class="dim"');
  $('#mind').innerHTML = ['surely no', 'maybe no', 'maybe yes', 'surely yes'].map((t, q) => `<span class="${q === B.mind.state ? 'on' : ''}">${t}</span>`).join(''); $('#right').textContent = B.mind.right; $('#wrong').textContent = B.mind.wrong;
}
function itemStep() { if (B.at >= B.items.length) return false; const v = B.items[B.at], truth = v >= 128, guess = B.mind.see(truth); B.guesses.push(guess); B.at++; $('#itemSay').textContent = B.at === B.items.length ? `Done: ${B.mind.wrong} wrong guesses in ${B.items.length}.${B.kind === 'shuffled' ? ' Try the sorted list.' : ' It only stumbles where the answer changes.'}` : `${v} is ${truth ? '128 or more' : 'less than 128'}. It expected ${guess ? 'yes' : 'no'}, so the guess was ${guess === truth ? 'right' : 'wrong'}.`; drawItems(); return B.at < B.items.length; }
const stopItems = player('#itemPlay', () => { if (B.at >= B.items.length) resetItems(false); return itemStep(); }, () => ({ ms: calm.matches ? 500 : 170, many: calm.matches ? 4 : 1 }));
function resetItems(halt = true) { if (halt) stopItems(); B.at = 0; B.guesses = []; B.mind.clear(); if (halt) { $('#itemSay').textContent = 'Press play. A simple guesser with two bits of memory is at work. Real ones are smarter.'; drawItems(); } }
pickers('#itemKinds', ITEM_KINDS, () => B.kind, id => { B.kind = id; B.items = id === 'sorted' ? [...RAW].sort((a, b) => a - b) : mixUp(RAW, dice(5)); resetItems(); });
$('#itemStep').onclick = () => { stopItems(); itemStep(); }; $('#itemReset').onclick = () => resetItems();

// ================================================================ 4. this computer
$('#run').onclick = () => {
  const say = t => { $('#runSay').textContent = t; }, done = () => { $('#run').disabled = false; worker.terminate(); URL.revokeObjectURL(url); }; $('#run').disabled = true; say('Measuring: how far away is the data ...');
  const url = URL.createObjectURL(new Blob([`(${measureHere})()`], { type: 'text/javascript' })), worker = new Worker(url);
  worker.onmessage = ({ data: { part, value } }) => {
    if (part === 'done') { say('Done. Your results are the blue bars and the blue line above.'); done(); return; }
    own[part] = value; const id = { grid: 'walk', branch: 'branch', ladder: 'far' }[part]; if (open[id] === null) open[id] = -1; result(id); if (part === 'grid') say('Measuring: wrong guesses ...'); if (part === 'ladder' && value.length > 14) say('Measuring: the three walks ...');
  };
  worker.onerror = () => { say('This browser could not finish the measurement.'); done(); };
};
drawWalk(); drawItems(); for (const id of Object.keys(open)) result(id);
