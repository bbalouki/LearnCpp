// Page

const byId = id => document.getElementById(id);
const clues = text => safeText(text).replace(/\{([^}]+)\}/g, '<mark>$1</mark>');
const bare = text => safeText(text).replace(/[{}]/g, '');
const buttons = (list, chosen) => list.map(([key, html]) => `<button type="button" data-k="${key}" aria-pressed="${key === chosen}">${html}</button>`).join('');
function fill(box, html) {
  const active = document.activeElement, key = box.contains(active) ? active.dataset.k : undefined;
  box.innerHTML = html;
  if (key !== undefined) box.querySelector(`[data-k="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}
const onPick = (id, act) => byId(id).addEventListener('click', event => { const item = event.target.closest('[data-k]'); if (item) act(item.dataset.k); });
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Changes an old picture into a new one piece by piece, so that things move and do not jump.
function morph(old, fresh) {
  for (const { name } of [...old.attributes]) if (!fresh.hasAttribute(name)) old.removeAttribute(name);
  for (const { name, value } of fresh.attributes) if (old.getAttribute(name) !== value && name !== 'tabindex') old.setAttribute(name, value);
  if (!fresh.children.length) { if (old.textContent !== fresh.textContent) old.textContent = fresh.textContent; return; }
  const known = new Map([...old.children].filter(child => child.dataset.id).map(child => [child.dataset.id, child]));
  [...fresh.children].forEach((child, i) => {
    const now = old.children[i], twin = known.get(child.dataset.id), same = child.dataset.id ? (twin?.tagName === child.tagName ? twin : undefined) : now && !now.dataset.id && now.tagName === child.tagName ? now : undefined;
    if (!same) { old.insertBefore(child.cloneNode(true), now ?? null); return; }
    if (same !== now) old.insertBefore(same, now ?? null);
    morph(same, child);
  });
  while (old.children.length > fresh.children.length) old.lastElementChild.remove();
}

// From a problem to a pattern

let have = 0, want = 0;
function drawGuide() {
  const wishes = GUIDE[have][2], [, key, how, example] = wishes[want], pattern = PATTERNS[key];
  fill(byId('have'), buttons(GUIDE.map(([name, some], i) => [String(i), `${name}<small>${some}</small>`]), String(have)));
  fill(byId('want'), buttons(wishes.map(([name], i) => [String(i), name]), String(want)));
  byId('found').innerHTML = `<span class="note">The pattern</span><h3>${pattern.name}</h3><p>${how}</p><p class="eg">For example: ${example.replace(/([^?])$/, '$1.')}</p><button type="button" class="plain main" data-see="${key}">Watch it work</button><p class="note">In patterns.cpp: <span class="m">${pattern.fn}</span></p>`;
}
onPick('have', key => { have = Number(key); want = 0; drawGuide(); });
onPick('want', key => { want = Number(key); drawGuide(); });
document.addEventListener('click', event => { const button = event.target.closest('[data-see]'); if (button) { openLesson(button.dataset.see); byId('problem').scrollIntoView({ block: 'start' }); } });

// The lesson. The order and the groups are those of the guide.

const GROUPS = GUIDE.map(([name, , wishes]) => ({ name, ids: wishes.map(([, key]) => key) })), IDS = GROUPS.flatMap(group => group.ids);
let group = 0;
function drawCards() {
  fill(byId('groups'), buttons(GROUPS.map(({ name, ids }, i) => [String(i), `${name} <small>${ids.length}</small>`]), String(group)));
  fill(byId('cards'), GROUPS[group].ids.map(key => `<button type="button" data-k="${key}" aria-pressed="${key === S.id}"><b>${LESSONS[key].problem}</b><span>${LESSONS[key].pattern}</span></button>`).join(''));
}
onPick('groups', key => { group = Number(key); drawCards(); });
const S = { id: 'window', input: null, example: 0, way: 'clever', broken: false, at: 0, timer: 0, runs: null, question: null, verdict: null };
const lesson = () => LESSONS[S.id];

function openLesson(id) {
  stop(); S.id = id; S.way = 'clever';
  const { pattern, problem, story, first, clues: hints, idea, roles, others, history, sources, breaks, broken, link, examples } = lesson(), words = story.match(/\{[^}]+\}/g).map(bare);
  group = GROUPS.findIndex(({ ids }) => ids.includes(id)); drawCards();
  const next = IDS[(IDS.indexOf(id) + 1) % IDS.length];
  byId('onward').innerHTML = `<button type="button" class="plain" data-see="${next}">Next problem: ${LESSONS[next].problem}</button>`;
  byId('kind').textContent = `The pattern: ${pattern}`; byId('problem').textContent = problem; byId('story').innerHTML = clues(story); byId('first').textContent = first; byId('idea').textContent = idea;
  byId('clues').innerHTML = hints.map((hint, i) => `<dt><mark>${words[i]}</mark></dt><dd>${safeText(hint)}</dd>`).join('');
  byId('others').innerHTML = `<thead><tr><th scope="col">The problem</th>${roles.map(role => `<th scope="col">${role}</th>`).join('')}</tr></thead><tbody>${others.map(([name, ...cells]) => `<tr><th scope="row">${safeText(name)}</th>${cells.map(cell => `<td>${safeText(cell)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  byId('history').textContent = history; byId('sources').innerHTML = `Read more: ${sources.map(([name, url]) => `<a href="${url}">${name}</a>`).join(', ')}`;
  byId('breaks').textContent = breaks; byId('tryBreak').innerHTML = broken ? '<button type="button" class="plain" id="breakIt">Watch it fail</button>' : link ? `<a href="${link[1]}">${link[0]}</a>` : '';
  byId('own').innerHTML = id === 'islands' ? '<span class="note">Click a cell to turn it into land or water.</span>' : lesson().fields.map(([name, text]) => `<label>${text} <input name="${name}" autocomplete="off" spellcheck="false"${['arr', 'weights', 'values', 'edges', 'tree', 'lists', 'spans', 'words'].includes(name) ? ' class="long"' : ' inputmode="numeric"'}></label>`).join('');
  setInput(exampleInput(id, examples[0][1]), { example: 0 });
  drawGrow();
  if (location.hash !== `#p=${id}`) history_(`#p=${id}`);
}
const history_ = hash => { try { history.replaceState(null, '', hash); } catch { /* Some file viewers do not allow it. */ } };

function setInput(input, { example = -1, broken = false, typed = false } = {}) {
  stop(); S.input = input; S.example = example; S.broken = broken; S.at = 0; S.question = S.verdict = null;
  S.runs = TRACES[S.id].map(run => run(input));
  if (!typed) { say(''); for (const [name, value] of Object.entries(writeInput(S.id, input))) byId('own').elements[name].value = value; }
  for (const box of ['shotA', 'shotB']) byId(box).querySelector('svg').innerHTML = '';
  draw();
}
function say(text, bad = false) { byId('warn').textContent = text; byId('warn').classList.toggle('bad', bad); }

const last = () => S.way === 'race' ? Math.max(...S.runs.map(run => run.work)) : track().frames.length - 1;
const track = () => S.runs[S.way === 'slow' ? 1 : 0];
// In the race, both programs have done the same amount of work at any moment.
const raceFrame = run => S.at >= run.work ? run.frames.at(-1) : run.frames.findLast(frame => frame.work <= S.at) ?? run.frames[0];

function paint(box, frame, name, over) {
  const shot = byId(box), svg = shot.querySelector('svg'), { wide, high, body } = PICTURES[S.id](frame, lesson(), { editable: S.way !== 'race' }), holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  holder.innerHTML = body;
  for (const { name: key, value } of [...svg.attributes]) if (!['viewBox', 'style', 'role', 'aria-label'].includes(key)) holder.setAttribute(key, value);
  for (const [key, value] of [['viewBox', `0 0 ${wide} ${high}`], ['style', `width:100%;max-width:${Math.round(wide * 1.3)}px;min-width:${Math.round(Math.min(wide * 0.74, 560))}px`], ['role', 'group'], ['aria-label', `Picture: ${frame.say}`]]) holder.setAttribute(key, value);
  morph(svg, holder);
  shot.querySelector('.tally b').textContent = frame.work.toLocaleString('en-US'); shot.querySelector('.tally span').textContent = `${lesson().work}${name && over ? ', done' : ''}`; shot.querySelector('h3').textContent = name; shot.classList.toggle('over', over);
}

function draw() {
  const race = S.way === 'race', end = last(); S.at = Math.min(S.at, end);
  fill(byId('ways'), buttons([['clever', 'With the pattern'], ['slow', 'The first idea'], ['race', 'Race']], S.way));
  fill(byId('examples'), buttons(lesson().examples.map(([name], i) => [String(i), name]), String(S.example)));
  byId('view').classList.toggle('race', race); byId('stage').classList.toggle('racing', race); byId('shotB').hidden = !race; byId('ask').disabled = S.way !== 'clever';
  if (race) S.runs.forEach((run, i) => { const frame = raceFrame(run), over = S.at >= run.work; paint(i ? 'shotB' : 'shotA', frame, i ? 'The first idea' : 'With the pattern', over); });
  else { const frame = track().frames[S.at]; paint('shotA', frame, '', Boolean(frame.done)); drawSide(frame, track().frames[S.at - 1]); }
  const [quick, plain] = S.runs.map(run => run.work);
  byId('result').hidden = !race || S.at < end;
  byId('result').textContent = quick >= plain ? `${plain} steps against ${quick}. With so little data, the first idea is just as good. Try more below.` : `${quick} steps against ${plain}. ${plain / quick < 3 ? 'With so little data, that hardly matters. With more data, it does: see below.' : 'With more data, the gap gets much larger: see below.'}`;
  byId('time').max = end; byId('time').value = S.at; byId('time').setAttribute('aria-valuetext', `Step ${S.at} of ${end}`); byId('when').textContent = `Step ${S.at} of ${end}`;
  byId('back').disabled = S.at === 0; byId('next').disabled = S.at >= end;
  byId('play').innerHTML = S.timer ? '<svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h4v12H3zM9 2h4v12H9z"/></svg>' : '<svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2v12l10-6z"/></svg>';
  byId('play').setAttribute('aria-label', S.timer ? 'Pause' : 'Play');
  const alarm = byId('alarm'); alarm.hidden = !S.broken;
  if (S.broken) { const show = answer => lesson().show ? lesson().show(answer) : typeof answer === 'boolean' ? (answer ? 'yes' : 'no') : S.id === 'search' && answer < 0 ? 'not there' : String(answer); alarm.innerHTML = `<span>The pattern says <b>${show(S.runs[0].answer)}</b>. The truth is <b>${show(TRUTH[S.id](S.input))}</b>. Step through it and watch where it goes wrong.</span><button type="button" class="plain" id="mend">Back to good input</button>`; }
}

function drawSide(frame, before) {
  const { question, verdict } = S, old = new Map(before?.vars ?? []);
  fill(byId('say'), question ? `<div class="quest"><p>${safeText(question.q)}</p>${mixed(question).map((text, i) => `<button type="button" class="plain" data-k="a${i}">${safeText(text)}</button>`).join('')}</div>`
    : `${verdict ? `<p class="verdict ${verdict.right ? 'yes' : 'no'}">${verdict.right ? 'Right.' : `Not quite. The answer is: ${safeText(verdict.ask.right)}.`}</p><p>${safeText(verdict.ask.why)}</p>` : `<p>${safeText(frame.say)}</p>`}`);
  byId('vars').innerHTML = frame.vars.map(([name, value]) => `<div${before && old.get(name) !== value ? ' class="new"' : ''}><dt>${name}</dt><dd>${value}</dd></div>`).join('');
  const parts = CODE[S.id][S.way === 'slow' ? 1 : 0], lines = parts.flat(), on = lineOf(lines.map(line => line.text), frame.at), box = byId('code');
  box.innerHTML = lines.map(({ number, text }, i) => `<div${i === on ? ' class="on"' : ''}><i>${number}</i><span>${safeText(text) || ' '}</span></div>`).join('');
  const line = box.children[on]; if (line) box.scrollTop = line.offsetTop - box.offsetTop - box.clientHeight / 2 + 20;
}
// The order of the choices must not give the answer away, but must stay the same while the question is open.
const mixed = ({ q, all }) => [...all].sort((a, b) => { const weight = text => [...(text + q)].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7); return weight(a) - weight(b); });

function step(playing = false) {
  if (S.question || S.at >= last()) { if (S.at >= last()) stop(); return draw(); }
  const ask = S.way === 'clever' && !S.broken && byId('ask').checked && !playing ? track().frames[S.at].ask : undefined;
  if (ask) { S.question = ask; S.verdict = null; return draw(); }
  S.verdict = null; S.at++; if (S.at >= last()) stop(); draw();
}
function goTo(at) { S.question = S.verdict = null; S.at = Math.max(0, Math.min(last(), at)); draw(); }
function stop() { clearInterval(S.timer); S.timer = 0; }
function start() {
  if (S.at >= last()) S.at = 0;
  S.question = S.verdict = null;
  const slow = Number(byId('speed').value), pace = S.way === 'race' ? Math.max(40, Math.min(slow, slow * 25 / last())) : slow;
  S.timer = setInterval(() => step(true), pace); draw();
}
byId('next').addEventListener('click', () => { stop(); step(); });
byId('back').addEventListener('click', () => { stop(); goTo(S.question || S.verdict ? S.at - (S.verdict ? 1 : 0) : S.at - 1); });
byId('play').addEventListener('click', () => { if (S.timer) { stop(); draw(); } else start(); });
byId('time').addEventListener('input', event => { stop(); goTo(Number(event.target.value)); });
byId('speed').addEventListener('change', () => { if (S.timer) { stop(); start(); } });
byId('ask').addEventListener('change', () => { if (S.question) goTo(S.at); });
onPick('say', key => { const ask = S.question, right = mixed(ask)[Number(key.slice(1))] === ask.right; S.question = null; S.at++; S.verdict = { ask, right }; draw(); byId('next').focus({ preventScroll: true }); });
onPick('ways', key => { stop(); S.way = key; S.at = 0; S.question = S.verdict = null; draw(); if (key === 'race') start(); });
onPick('examples', key => setInput(exampleInput(S.id, lesson().examples[Number(key)][1]), { example: Number(key) }));
onPick('cards', openLesson);
byId('own').addEventListener('submit', event => event.preventDefault());
byId('own').addEventListener('input', () => {
  const typed = Object.fromEntries(lesson().fields.map(([name]) => [name, byId('own').elements[name].value])), { input, error, hint } = readInput(S.id, typed);
  if (error) return say(error, true);
  say(hint ?? ''); setInput(input, { typed: true });
});
function flip(cell) { const [row, col] = cell.dataset.cell.split(',').map(Number); setInput({ grid: S.input.grid.map((line, r) => line.map((land, c) => r === row && c === col ? !land : land)) }); byId('shotA').querySelector(`[data-cell="${row},${col}"]`)?.focus({ preventScroll: true }); }
byId('shotA').addEventListener('click', event => { const cell = event.target.closest('[data-cell]'); if (cell) flip(cell); });
byId('shotA').addEventListener('keydown', event => {
  const cell = event.target.closest('[data-cell]'); if (!cell) return;
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); flip(cell); return; }
  const [dr, dc] = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] }[event.key] ?? [], [row, col] = cell.dataset.cell.split(',').map(Number);
  if (dr === undefined) return;
  event.preventDefault(); event.stopPropagation();
  const to = byId('shotA').querySelector(`[data-cell="${row + dr},${col + dc}"]`); if (to) { cell.setAttribute('tabindex', '-1'); to.setAttribute('tabindex', '0'); to.focus(); }
});
document.addEventListener('click', event => {
  if (event.target.id === 'breakIt') { S.way = 'clever'; setInput(lesson().broken, { broken: true }); say(''); byId('stage').scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); }
  if (event.target.id === 'mend') setInput(exampleInput(S.id, lesson().examples[0][1]), { example: 0 });
});
byId('stage').addEventListener('keydown', event => { if (event.target.closest('input, select, pre, [data-cell]')) return; if (event.key === 'ArrowRight') { event.preventDefault(); stop(); step(); } if (event.key === 'ArrowLeft') { event.preventDefault(); byId('back').click(); } });

// With more data

const SPEED = 1e9;
function readable(count) {
  if (count < 1e6) return Math.round(count).toLocaleString('en-US');
  for (const [size, word] of [[1e18, 'billion billion'], [1e15, 'million billion'], [1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']]) if (count >= size) { const part = count / size; return `${part < 10 ? part.toFixed(1).replace(/\.0$/, '') : Math.round(part)} ${word}`; }
}
function lasting(seconds) {
  if (seconds < 1e-3) return 'no time at all';
  if (seconds < 1) return `${Number(seconds.toPrecision(1))} seconds`;
  for (const [size, word] of [[31557600, 'year'], [86400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second']]) if (seconds >= size) { const part = seconds / size, shown = part < 10 ? Number(part.toFixed(1)) : Math.round(part); return `${shown.toLocaleString('en-US')} ${word}${shown === 1 ? '' : 's'}`; }
}
function drawGrow() {
  const { grow } = lesson(), part = Number(byId('grow').value) / 100, raw = grow.steps ? grow.from + (grow.to - grow.from) * part : grow.from * (grow.to / grow.from) ** part, digits = 10 ** Math.max(0, Math.floor(Math.log10(raw)) - 1), n = grow.steps ? Math.round(raw) : Math.round(raw / digits) * digits;
  const fast = grow.fast(n), slow = grow.slow(n), most = Math.max(fast, slow), bar = (name, count, tone) => `<div><span>${name}</span><b>${readable(count)} steps, ${lasting(count / SPEED)}</b></div><i style="width:${count / most * 100}%;background:var(--${tone})"></i>`;
  byId('growSay').innerHTML = `<b>${n.toLocaleString('en-US')}</b> ${grow.say}`;
  byId('bars').innerHTML = bar('With the pattern', fast, 'adr') + bar('The first idea', slow, 'val');
}
byId('grow').addEventListener('input', drawGrow);

// Practice

const Q = { order: [], at: 0, right: 0, done: 0, answer: null };
const shuffle = list => { const mixedUp = [...list]; for (let i = mixedUp.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [mixedUp[i], mixedUp[j]] = [mixedUp[j], mixedUp[i]]; } return mixedUp; };
function newQuiz() { Object.assign(Q, { order: shuffle(QUIZ).map(([text, right, wrong, why]) => ({ text, right, why, all: shuffle([right, ...wrong]) })), at: 0, right: 0, done: 0, answer: null }); }
function drawQuiz() {
  const one = Q.order[Q.at];
  if (!one) { byId('card').innerHTML = `<p class="score">All done</p><p class="task">You found ${Q.right} of ${Q.order.length} patterns.</p><p>${Q.right > QUIZ.length - 4 ? 'You see the pattern behind the problem. Now look for them in your own code.' : 'Read the clues in the stories once more, then try again. The order will be different.'}</p><button type="button" class="plain main" data-k="again">Try again</button>`; return; }
  const over = Q.answer !== null, { name } = PATTERNS[one.right];
  fill(byId('card'), `<p class="score">Problem ${Q.at + 1} of ${Q.order.length}${Q.done ? `, ${Q.right} of ${Q.done} right so far` : ''}</p><p class="task">${over ? clues(one.text) : bare(one.text)}</p><div class="row">${one.all.map(key => `<button type="button" class="plain${over && key === one.right ? ' right' : over && key === Q.answer ? ' wrong' : ''}" data-k="${key}"${over ? ' disabled' : ''}>${PATTERNS[key].name}</button>`).join('')}</div>`
    + (over ? `<p><span class="verdict ${Q.answer === one.right ? 'yes' : 'no'}">${Q.answer === one.right ? 'Right.' : `It is ${name}.`}</span> ${safeText(one.why)}</p><div class="row"><button type="button" class="plain main" data-k="next">${Q.at + 1 < Q.order.length ? 'Next problem' : 'See the result'}</button><button type="button" class="link" data-see="${one.right}">Watch this pattern</button></div>` : ''));
  if (over) byId('card').querySelector('[data-k=next]').focus({ preventScroll: true });
}
onPick('card', key => {
  if (key === 'again') newQuiz(); else if (key === 'next') { Q.at++; Q.answer = null; } else if (Q.answer === null) { Q.answer = key; Q.done++; if (key === Q.order[Q.at].right) Q.right++; }
  drawQuiz();
});

function fromAddress() { const id = new URLSearchParams(location.hash.slice(1)).get('p'); return IDS.includes(id) ? id : null; }
addEventListener('hashchange', () => { const id = fromAddress(); if (id && id !== S.id) openLesson(id); });
const asked = fromAddress(), jump = location.hash;
drawGuide(); newQuiz(); drawQuiz(); openLesson(asked ?? 'window');
if (asked) byId('problem').scrollIntoView({ block: 'start' }); else if (['#find', '#quiz'].includes(jump)) { history_(jump); byId(jump.slice(1)).scrollIntoView(); } else history_(location.pathname + location.search);
