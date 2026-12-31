// Pictures. Each function turns one frame into SVG. Parts with a `data-id` keep their identity, so they can glide.

const INK = { val: ['#b5443c', '#f8dfdb'], code: ['#3d5fa8', '#dfe7f7'], mem: ['#8a6410', '#f8ecc6'], adr: ['#33704f', '#d9ecdf'], reg: ['#65509f', '#e8e2f5'], none: ['#8d8d98', '#f1f1f4'] };
const safeText = text => String(text).replace(/[&<>"]/g, sign => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[sign]);
const label = (id, x, y, text, more = '') => `<text data-id="${id}" x="${x}" y="${y}" ${more}>${safeText(text)}</text>`;
const middle = 'text-anchor="middle"';
const sheet = (wide, high, body) => ({ wide, high, body });
const BOX = 56, EDGE = 14;
const boxX = i => EDGE + i * BOX;

function boxes(arr, top, look, names) {
  return arr.map((value, i) => { const [line, wash, faint] = look(i); return `<g data-id="box${i}" class="box${faint ? ' faint' : ''}"><text x="${boxX(i) + BOX / 2}" y="${top - 8}" ${middle} class="dim">${safeText(names(i))}</text><rect x="${boxX(i)}" y="${top}" width="${BOX}" height="46" fill="${wash}" stroke="${line}"/><text x="${boxX(i) + BOX / 2}" y="${top + 30}" ${middle} class="mono big">${value}</text><text x="${boxX(i) + BOX / 2}" y="${top + 63}" ${middle} class="dim small">${i}</text></g>`; }).join('');
}
const arrow = (id, at, top, name, tone) => `<g data-id="${id}" class="glide" style="transform:translate(${boxX(at) + BOX / 2}px,${top}px)"><path d="M0 0L8 13H3V26H-3V13H-8Z" fill="${INK[tone][0]}"/><text y="42" ${middle} fill="${INK[tone][0]}" class="strong">${name}</text></g>`;

// A box that keeps its place in the drawing by moving, so it can glide to a new one.
const tile = (id, x, y, wide, high, text, [line, wash], more = '', bold = 1) => `<g data-id="${id}" class="glide" style="transform:translate(${x}px,${y}px)"><rect width="${wide}" height="${high}" fill="${wash}" stroke="${line}" stroke-width="${bold}"/><text x="${wide / 2}" y="${high / 2 + 5.5}" ${middle} class="${more}">${safeText(text)}</text></g>`;
// An arrow from one point to another. `from` and `to` keep it away from what stands at its ends.
function pointer(id, [x1, y1], [x2, y2], color, { width = 1.5, from = 0, to = 0, dash = false } = {}) {
  const long = Math.hypot(x2 - x1, y2 - y1) || 1, dx = (x2 - x1) / long, dy = (y2 - y1) / long, tip = [x2 - dx * to, y2 - dy * to], back = [tip[0] - dx * 10, tip[1] - dy * 10], at = numbers => numbers.map(value => value.toFixed(1)).join(' ');
  return `<g data-id="${id}"><path d="M${at([x1 + dx * from, y1 + dy * from])}L${at(back)}" stroke="${color}" stroke-width="${width}"${dash ? ' stroke-dasharray="6 5"' : ''}/><path d="M${at(tip)}L${at([back[0] - dy * 5, back[1] + dx * 5])}L${at([back[0] + dy * 5, back[1] - dx * 5])}Z" fill="${color}"/></g>`;
}
// A row of small boxes with a title in front, for waiting lines and results.
function chips(id, title, x, y, list, tone, wide = 40) {
  const start = x + title.length * 7.6 + 14;
  return label(`${id}Title`, x, y + 19, title, 'class="dim"') + list.map((text, i) => tile(`${id}${i}`, start + i * (wide + 4), y, wide, 28, text, tone, 'mono small')).join('');
}
const PLAIN = ['#8d8d98', '#fff'], FAINT = ['#d5d5dc', '#f4f4f6'];

// One row with a window on it. The bar below shows how full the limit is.
function drawWindow(frame, lesson) {
  const { arr, from, to, sum, best, limit } = frame, wide = Math.max(EDGE * 2 + arr.length * BOX, 300), open = to >= from, bars = limit === undefined && Math.min(...arr) >= 0, top = bars ? 158 : 62, tallest = Math.max(...arr, 1);
  const inBest = i => best && best.to >= best.from && i >= best.from && i <= best.to;
  const look = i => i === frame.enter ? [INK.val[0], INK.val[1]] : open && i >= from && i <= to ? [INK.mem[0], INK.mem[1]] : frame.done && inBest(i) ? [INK.adr[0], INK.adr[1]] : ['#b9b9c2', '#fff'];
  let body = boxes(arr, top, look, lesson.names);
  if (bars) body += arr.map((value, i) => { const [line, wash] = look(i), tall = value / tallest * 88; return `<g data-id="bar${i}"><rect x="${boxX(i) + 9}" y="${top - 26 - tall}" width="${BOX - 18}" height="${tall}" fill="${wash}" stroke="${line}"/></g>`; }).join('');
  const x = boxX(from), long = Math.max(0, to - from + 1) * BOX, center = Math.min(Math.max(x + long / 2, 40), wide - 40);
  body += `<rect data-id="frame" class="glide${open ? '' : ' gone'}" x="${x - 3}" y="${bars ? top - 122 : top - 3}" width="${long + 6}" height="${bars ? 171 : 52}" fill="none" stroke="${INK.val[0]}" stroke-width="4"/>`;
  body += `<g data-id="sum" class="glide${sum === undefined ? ' gone' : ''}" style="transform:translate(${center}px,0px)"><text y="26" ${middle} class="value" fill="${limit !== undefined && sum > limit ? INK.val[0] : '#1a1a1a'}">${sum ?? ''}</text></g>`;
  if (frame.leave !== undefined) body += `<g data-id="leave"><path d="M${boxX(frame.leave) + 14} ${top + 6}L${boxX(frame.leave) + BOX - 14} ${top + 40}" stroke="${INK.val[0]}" stroke-width="3"/></g>`;
  const has = best && best.to >= best.from, bx = has ? boxX(best.from) : EDGE, bw = has ? (best.to - best.from + 1) * BOX : 0, word = has ? `best so far: ${best.sum ?? `${best.len} in a row`}` : '';
  body += `<g data-id="best" class="${has ? '' : 'gone'}"><rect data-id="bestLine" x="${bx}" y="${top + 72}" width="${bw}" height="5" fill="${INK.adr[0]}"/>${label('bestWord', Math.min(Math.max(bx + bw / 2, 92), wide - 92), top + 96, frame.done ? word.replace(' so far', '') : word, `${middle} fill="${INK.adr[0]}" class="strong"`)}</g>`;
  if (limit === undefined) return sheet(wide, top + 106, body);
  const room = wide - 2 * EDGE, full = room * 0.7, y = top + 126, high = 34;
  let at = EDGE;
  const parts = open && !frame.done ? arr.slice(from, to + 1).map((value, i) => { const start = at, size = Math.max(0, Math.min(value / limit * full, wide - 4 - start)), over = start + size > EDGE + full + 0.5; at += size; const [line, wash] = over ? INK.val : INK.mem; return `<g data-id="part${from + i}"><rect x="${start}" y="${y}" width="${size}" height="${high}" fill="${wash}" stroke="${line}"/>${size > 26 ? `<text x="${start + size / 2}" y="${y + 22}" ${middle} class="small">${safeText(lesson.names(from + i))}</text>` : ''}</g>`; }).join('') : '';
  body += `<rect x="${EDGE}" y="${y}" width="${full}" height="${high}" fill="#fff" stroke="#8d8d98"/>${parts}<path d="M${EDGE + full} ${y - 9}v${high + 18}" stroke="#1a1a1a" stroke-width="2.5"/>${label('limit', EDGE + full + 7, y - 4, `limit ${limit}`, 'class="small"')}`;
  return sheet(wide, y + high + 16, body);
}

// The row on top, and below it one field for each pair. Columns of the field line up with the row.
function drawPairs(frame, lesson) {
  const { arr, target, left, right, sum, tried, found, slow } = frame, n = arr.length, wide = Math.max(EDGE * 2 + n * BOX, 300), top = 62;
  const one = slow ? frame.first : left, two = slow ? frame.second : right;
  const out = i => !slow && (i < left || i > right);
  let body = boxes(arr, top, i => found?.includes(i) ? [INK.adr[0], INK.adr[1]] : i === one || i === two ? (i === one ? INK.code : INK.reg) : out(i) ? ['#d5d5dc', '#f4f4f6', true] : ['#8d8d98', '#fff'], lesson.names);
  if (one !== undefined) body += arrow('one', one, top + 70, slow ? 'first' : 'left', 'code') + arrow('two', two, top + 70, slow ? 'second' : 'right', 'reg');
  body += label('sum', wide / 2, 26, sum === undefined ? `wanted: ${target}` : `${signed(arr[one])} + ${signed(arr[two])} = ${sum}, wanted: ${target}`, `${middle} class="value"`);
  const start = top + 134, step = 24, key = tried.map(pair => pair.join());
  body += label('pairsTitle', EDGE, start + 14, 'All pairs', 'class="strong"');
  for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) {
    const nth = key.indexOf(`${i},${j}`), hit = found && found[0] === i && found[1] === j, now = nth === tried.length - 1 && nth >= 0, gone = nth < 0 && (out(i) || out(j)), lost = gone && !found && arr[i] + arr[j] === target;
    if (lost) body += label('lost', Math.min(wide, 300) / 2 + 40, start + 14, 'The right pair was thrown away', `${middle} fill="${INK.val[0]}" class="strong small"`);
    const [line, wash] = hit ? INK.adr : now || lost ? INK.val : nth >= 0 ? ['#a9a9b3', '#dcdce2'] : gone ? ['#ececf0', '#f7f7f9'] : ['#c9c9d1', '#fff'];
    body += `<g data-id="p${i}-${j}"><rect x="${boxX(j) + 2}" y="${start + 22 + i * step}" width="${BOX - 4}" height="${step - 3}" fill="${wash}" stroke="${line}"${now || hit || lost ? ' stroke-width="2.5"' : ''}${lost ? ' stroke-dasharray="5 4"' : ''}/><text x="${boxX(j) + BOX / 2}" y="${start + 38 + i * step}" ${middle} class="mono small${gone && !lost ? ' ghost' : ''}">${arr[i] + arr[j]}</text></g>`;
  }
  return sheet(wide, start + 26 + (n - 1) * step, body);
}

function drawSearch(frame) {
  const { arr, left, right, mid, sorted, found, target } = frame, order = [...arr].sort((a, b) => a - b), n = arr.length, wide = Math.max(EDGE * 2 + n * BOX, 300), top = 150;
  const tone = i => found === i ? INK.adr : i === mid ? INK.val : i < left || i > right ? ['#d5d5dc', '#f1f1f4', true] : sorted && i >= sorted[0] && i <= sorted[1] ? INK.adr : INK.code;
  let body = label('goal', wide / 2, 24, found === undefined ? `looking for ${target}` : `${target} is at place ${found}`, `${middle} class="value"`);
  body += arr.map((value, i) => { const high = 12 + order.indexOf(value) / Math.max(1, n - 1) * 84, [line, wash, faint] = tone(i); return `<g data-id="bar${i}"${faint ? ' class="faint"' : ''}><rect x="${boxX(i) + 7}" y="${top - 6 - high}" width="${BOX - 14}" height="${high}" fill="${wash}" stroke="${line}"/></g>`; }).join('');
  body += boxes(arr, top, tone, () => '');
  if (left <= right && left < n) {
    const same = left === right;
    if (frame.slow) body += arrow('mid', mid, top + 70, 'i', 'val');
    else { body += arrow('left', left, top + 70, same ? 'left, right' : 'left', 'code'); if (!same) body += arrow('right', right, top + 70, 'right', 'reg'); if (mid !== undefined && mid !== left && mid !== right) body += arrow('mid', mid, top + 70, 'mid', 'val'); }
  }
  return sheet(wide, top + 122, body);
}

const ISLAND_TONES = ['adr', 'code', 'val', 'reg', 'mem'];
function drawIslands(frame, lesson, { editable } = {}) {
  const { grid, at2: [row, col], marks, stack, home } = frame, side = 50, edge = 52, high = grid.length, wide = grid[0].length, x = c => edge + c * side, y = r => edge + r * side;
  const pile = x(wide) + 44, most = Math.max(4, Math.floor((high * side + 6) / 26) - 1);
  let body = '';
  grid.forEach((cells, r) => cells.forEach((land, c) => {
    const mark = marks[r][c], tone = mark ? INK[home ? 'mem' : ISLAND_TONES[(mark - 1) % 5]] : null, waits = stack.some(([a, b]) => a === r && b === c);
    body += `<g data-id="cell${r}-${c}"${editable ? ` data-cell="${r},${c}" role="button" tabindex="${r + c ? -1 : 0}" aria-label="Row ${r}, column ${c}: ${land ? 'land' : 'water'}"` : ''}><rect x="${x(c)}" y="${y(r)}" width="${side}" height="${side}" fill="${land ? tone?.[1] ?? '#e6cf9a' : '#eef4fb'}" stroke="${land ? tone?.[0] ?? '#8a6410' : '#cbd8e6'}"/>${mark && !home ? `<text x="${x(c) + side / 2}" y="${y(r) + 32}" ${middle} class="mono big" fill="${tone[0]}">${mark}</text>` : ''}${waits ? `<circle cx="${x(c) + 9}" cy="${y(r) + 9}" r="4" fill="${tone[0]}"/>` : ''}</g>`;
  }));
  if (home) body += `<rect data-id="home" x="${x(home[1]) + 5}" y="${y(home[0]) + 5}" width="${side - 10}" height="${side - 10}" fill="none" stroke="${INK.code[0]}" stroke-width="2.5" stroke-dasharray="4 3"/>`;
  body += `<rect data-id="here" class="glide${row < -1 || (row === -1 && col === -1 && !frame.peek) ? ' gone' : ''}" x="${x(col) + 1}" y="${y(row) + 1}" width="${side - 2}" height="${side - 2}" fill="none" stroke="${frame.peek ? '#6b6b6b' : '#1a1a1a'}" stroke-width="4"${frame.peek ? ' stroke-dasharray="7 5"' : ''}/>`;
  body += label('count', pile, 22, home ? `counted: ${frame.count}` : `islands: ${frame.count}`, 'class="value"') + label('pile', pile, 50, stack.length ? 'Waiting calls' : 'No call is waiting', 'class="dim"');
  const shown = stack.slice(-most), hidden = stack.length - shown.length;
  [...shown].reverse().forEach(([r, c], i) => { const top = 60 + i * 26, name = shown.length - 1 - i + hidden; body += `<g data-id="call${name}"><rect x="${pile}" y="${top}" width="132" height="23" fill="${i ? '#fff' : INK.code[1]}" stroke="${INK.code[0]}"/><text x="${pile + 9}" y="${top + 16}" class="mono small">(${r}, ${c})</text></g>`; });
  if (hidden) body += label('more', pile, 60 + shown.length * 26 + 14, `and ${hidden} more`, 'class="dim small"');
  return sheet(pile + 146, Math.max(y(high) + 34, 60 + (most + 1) * 26), body);
}

function drawPack(frame) {
  if (frame.nodes) return drawTree(frame);
  const { items, room, rows, item, cell, ready, chosen } = frame, side = 50, head = 158, high = 38, x = c => head + c * side, y = r => 52 + r * high, wide = x(room + 1) + 12;
  let body = label('head', 10, 40, 'Size of the bag in kg', 'class="dim"');
  for (let c = 0; c <= room; c++) body += `<text data-id="kg${c}" x="${x(c) + side / 2}" y="40" ${middle} class="${c === cell ? 'strong' : 'dim'}">${c}</text>`;
  const path = [];
  if (chosen) for (let i = items.length, c = room; i >= 0; i--) { path.push(`${i},${c}`); if (chosen.includes(i - 1)) c -= items[i - 1].weight; }
  for (let r = 0; r <= items.length; r++) {
    const thing = items[r - 1], current = r - 1 === item, picked = chosen?.includes(r - 1);
    body += `<g data-id="thing${r}">${current || picked ? `<rect x="4" y="${y(r) + 2}" width="${head - 12}" height="${high - 5}" fill="${picked ? INK.adr[1] : INK.val[1]}"/>` : ''}<text x="10" y="${y(r) + 24}" ${current || picked ? 'class="strong"' : ''}>${thing ? `${r}: ${thing.weight} kg, worth ${thing.value}` : 'no things yet'}</text></g>`;
    for (let c = 0; c <= room; c++) {
      const value = rows[r]?.[c], old = current && c < (ready ?? 0), target = current && c === cell, leave = r - 1 === item - 1 && c === frame.leave, take = r - 1 === item - 1 && c === frame.take, onPath = path.includes(`${r},${c}`);
      const [line, wash] = target ? INK.val : leave ? INK.code : take || onPath ? INK.adr : ['#c4c4cc', '#fff'];
      body += `<g data-id="v${r}-${c}"><rect x="${x(c)}" y="${y(r)}" width="${side}" height="${high}" fill="${wash}" stroke="${line}" stroke-width="${target || leave || take || onPath ? 2.5 : 1}"/><text x="${x(c) + side / 2}" y="${y(r) + 25}" ${middle} class="mono${old ? ' ghost' : ''}${target ? ' strong' : ''}">${value ?? ''}</text></g>`;
    }
  }
  if (cell !== undefined) {
    const to = `${x(cell) + side / 2} ${y(item + 1) + 5}`;
    body += `<path data-id="fromLeave" d="M${x(frame.leave) + side / 2} ${y(item) + high - 7}L${to}" stroke="${INK.code[0]}" stroke-width="3"${frame.better ? ' opacity=".35"' : ''}/><path data-id="fromTake" d="M${x(frame.take) + side / 2} ${y(item) + high - 7}L${to}" stroke="${INK.adr[0]}" stroke-width="3"${frame.better ? '' : ' opacity=".35"'}/>`;
  }
  const y2 = y(items.length + 1) + 24;
  body += `<g data-id="key"${cell === undefined ? ' class="gone"' : ''}><path d="M12 ${y2 - 5}h22" stroke="${INK.code[0]}" stroke-width="4"/><text x="42" y="${y2}">leave it: the value above</text><path d="M232 ${y2 - 5}h22" stroke="${INK.adr[0]}" stroke-width="4"/><text x="262" y="${y2}">take it: its price plus the best smaller bag</text></g>`;
  return sheet(Math.max(wide, 560), y2 + 14, body);
}

// Every bag as a path through a tree: to the left without the thing, to the right with it.
function drawTree({ items, nodes, now, best }) {
  const deep = items.length, wide = Math.max(560, 2 ** deep * 40), x = node => (node.slot + 0.5) / 2 ** node.depth * wide, y = node => 56 + node.depth * 58;
  let body = label('how', 6, 22, best === undefined ? 'Left: without the thing. Right: with it.' : `The best bag is worth ${best}`, 'class="value"');
  body += nodes.map((node, i) => node.parent < 0 ? '' : `<path data-id="e${i}" d="M${x(nodes[node.parent])} ${y(nodes[node.parent])}L${x(node)} ${y(node)}" stroke="${node.took ? INK.adr[0] : '#b9b9c2'}" stroke-width="${node.took ? 2.5 : 1.5}"/>`).join('');
  body += nodes.map((node, i) => { const leaf = node.depth === deep, top = leaf && node.value === best, [line, wash] = i === now ? INK.val : top ? INK.adr : ['#8d8d98', '#fff']; return `<g data-id="n${i}"><rect x="${x(node) - 17}" y="${y(node) - 12}" width="34" height="24" fill="${wash}" stroke="${line}" stroke-width="${i === now || top ? 2.5 : 1}"/><text x="${x(node)}" y="${y(node) + 5}" ${middle} class="mono small">${node.value}</text></g>`; }).join('');
  return sheet(wide, 56 + deep * 58 + 24, body);
}

const PICTURES = { window: drawWindow, budget: drawWindow, pairs: drawPairs, search: drawSearch, islands: drawIslands, pack: drawPack };
