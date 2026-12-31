// Patterns for things that are connected: fast and slow pointers, topological sort, and the two ways through a tree.

{
  // Fast and slow pointers. Pages are numbered from 1, and 0 stands for the end.
  const after = ({ count, back }, page) => page === 0 ? 0 : page < count ? page + 1 : back;

  const steps = input => {
    const rec = recorder(input), { count, back } = input, next = page => after(input, page), round = count - back + 1;
    let slow = 1, fast = 1, rounds = 0;
    const vars = () => [['slow', slow || 'nullptr'], ['fast', fast || 'nullptr']];
    rec.note('ListNode* fast = head;', 'Does the chain of pages end, or does it run in a circle? Two walkers start on page 1.', vars(), { slow, fast });
    while (fast && next(fast)) {
      const inside = back && slow >= back && fast >= back && slow !== fast, gap = inside ? (slow - fast + round) % round : 0;
      const ask = inside ? { q: `Both walk in the circle. The fast one is ${many(gap, 'page')} behind the slow one. How many after the next round?`, right: String(gap - 1), all: choose(gap - 1, [gap, gap + 1, gap - 2].filter(value => value >= 0)), why: `The slow one moves away by 1, the fast one comes closer by 2. So the gap gets smaller by exactly 1 in each round.${gap === 1 ? ' At 0 they meet.' : ' It cannot jump over the slow one.'}` } : undefined;
      slow = next(slow); rec.count(); rounds++;
      rec.note('slow = slow->next;', `Round ${rounds}: the slow one goes one page on, to page ${slow}.`, vars(), { slow, fast, moved: 'slow' }, ask);
      fast = next(next(fast)); rec.count(2);
      rec.note('fast = fast->next->next;', `The fast one goes two pages on, ${fast ? `to page ${fast}` : 'and falls off the end'}.${fast === slow ? ' They are on the same page!' : ''}`, vars(), { slow, fast, moved: 'fast' });
      if (slow === fast) { rec.note('return true;', `They met on page ${slow}. On a road with an end, the fast one would never see the slow one again. So this is a circle.`, vars(), { slow, fast, done: true }); return rec.end(true); }
    }
    rec.note('return false;', 'The fast one has reached the end. So there is one, and no circle.', vars(), { slow, fast, done: true });
    return rec.end(false);
  };

  const slow = input => {
    const rec = recorder(input), seen = [];
    for (let page = 1; page; page = after(input, page)) {
      for (const [i, known] of seen.entries()) {
        const hit = known === page;
        rec.count();
        rec.note(hit ? 'return true;' : 'if (known == page)', hit ? `Page ${page} is in the notebook. We were here before, so it is a circle.` : `We are on page ${page}. Is it in the notebook? Line ${i + 1} says ${known}. No.`, [['page', page], ['known', known]], { page, seen: [...seen], look: i, done: hit });
        if (hit) return rec.end(true);
      }
      seen.push(page);
      rec.note('seen.push_back(page);', `Page ${page} is new. Write it into the notebook and go on.`, [['page', page], ['seen.size()', seen.length]], { page, seen: [...seen] });
    }
    rec.note('return false;', 'The last page leads nowhere. There is no circle.', [], { page: 0, seen: [...seen], done: true });
    return rec.end(false);
  };

  const picture = frame => {
    const { count, back, slow: tortoise, fast, page, seen, look, done } = frame, gap = 66, tail = back ? back - 1 : count, round = count - tail, radius = round > 1 ? Math.max(44, round * gap / 2 / Math.PI) : 0, mid = Math.max(radius + 50, 74), left = 34, spot = {};
    for (let i = 1; i <= tail; i++) spot[i] = [left + (i - 1) * gap, mid];
    const center = left + tail * gap + radius;
    for (let i = 0; i < round; i++) { const angle = Math.PI + i * 2 * Math.PI / round; spot[tail + 1 + i] = [center + radius * Math.cos(angle), mid + radius * Math.sin(angle)]; }
    if (!back) spot[0] = [left + count * gap, mid];
    const high = 2 * mid, wide = Math.max((back ? center + radius : left + count * gap) + 60, 400);
    let body = '';
    for (let i = 1; i <= count; i++) { const to = after(frame, i); if (to === i) { const [x, y] = spot[i]; body += `<g data-id="next${i}"><path d="M${x + 8} ${y - 16}C${x + 34} ${y - 52} ${x + 58} ${y - 6} ${x + 22} ${y}" stroke="#6b6b76" stroke-width="1.5" fill="none"/><path d="M${x + 18} ${y}l10 -5v10z" fill="#6b6b76"/></g>`; } else body += pointer(`next${i}`, spot[i], spot[to], '#6b6b76', { from: 18, to: 19 }); }
    for (const [name, [x, y]] of Object.entries(spot)) { const at = Number(name), both = at === tortoise && at === fast, tone = both || (done && at === page) ? INK.adr : at === fast || at === page ? INK.val : at === tortoise ? INK.code : seen?.includes(at) ? INK.mem : PLAIN; body += `<g data-id="page${at}">${at ? `<circle cx="${x}" cy="${y}" r="17" fill="${tone[1]}" stroke="${tone[0]}" stroke-width="${tone === PLAIN ? 1.3 : 2.5}"/>` : `<rect x="${x - 17}" y="${y - 15}" width="44" height="30" fill="${tone[1]}" stroke="${tone[0]}"/>`}<text x="${at ? x : x + 5}" y="${y + 5}" ${middle} class="mono strong">${at || 'end'}</text></g>`; }
    const walker = (id, at, dy, tone) => { const [x, y] = spot[at] ?? spot[0]; return `<g data-id="${id}" class="glide" style="transform:translate(${x.toFixed(1)}px,${(y + dy).toFixed(1)}px)"><rect x="-21" y="-10" width="42" height="20" rx="10" fill="${INK[tone][0]}"/><text y="4.5" ${middle} fill="#fff" class="small strong">${id}</text></g>`; };
    if (tortoise !== undefined) return sheet(wide, high, body + walker('slow', tortoise, -31, 'code') + walker('fast', fast, 31, 'val'));
    body += label('book', 14, high + 16, 'The notebook', 'class="dim"') + seen.map((known, i) => tile(`seen${i}`, 14 + i * 40, high + 26, 36, 28, known, i === look ? (known === page ? INK.adr : INK.val) : INK.mem, 'mono small')).join('');
    return sheet(Math.max(wide, 30 + count * 40), high + 66, body);
  };

  addLesson('cycle', {
    steps, slow, picture,
    pattern: 'Fast and slow pointers', problem: 'Does this chain of web pages ever end?',
    story: 'An old website sends you on from page to page. {Each page names exactly one next page}. Does this {end} somewhere, or do visitors run {in a circle} forever? There may be millions of pages, and you do {not want to write them all down}.',
    first: 'Write down each page in a notebook. On every new page, read the whole notebook to see whether you were here before.',
    clues: ['It is a chain: from each place there is only one way on.', 'The fast one finds the end first, if there is one.', 'In a circle nobody can escape. Two walkers with different speeds must meet.', 'Two walkers, two numbers to remember. The length of the chain does not matter.'],
    idea: 'Send two walkers, one twice as fast. If the road ends, the fast one gets there. If it is a circle, the fast one meets the slow one again.',
    work: 'links followed or pages compared', roles: ['The chain', 'The next one', 'A circle means'],
    others: [['The website: forwarded forever?', 'Pages', 'The page it forwards to', 'The visitor never arrives'], ['A damaged list in memory', 'Nodes', 'node->next', 'The program never stops'], ['A generator of random numbers', 'Its numbers', 'Calculated from the last number', 'From here on, everything repeats'], ['Which number from 1 to n is there twice?', 'Places in the list', 'The number there is the next place', 'Two places lead to the same one'], ['Happy numbers', '19, 82, 68, 100, 1', 'Square the digits and add them', 'Not happy, unless it stays at 1']],
    history: 'Donald Knuth named Robert Floyd as the inventor, but nobody has found the idea in Floyd\'s own papers. In 1975 John Pollard used it to take large numbers apart. He followed a chain of numbers until it ran in a circle. Drawn on paper, it looks like the Greek letter rho, \u03C1. In 1980 he and Richard Brent split a number with 78 digits this way, in two hours of computer time.',
    sources: [['Cycle detection', 'https://en.wikipedia.org/wiki/Cycle_detection'], ['Pollard\'s rho algorithm', 'https://en.wikipedia.org/wiki/Pollard%27s_rho_algorithm']],
    breaks: 'There must be exactly one way on, and always the same one. A page with many links is not a chain: there you need marks, as with the islands. Also, the place where the two meet is not where the circle begins. To find that, let a new walker start on page 1. Walking at the same speed as the slow one, it meets it at the entrance.',
    examples: [['A long tail', { count: 9, back: 4 }], ['As in patterns.cpp', { count: 3, back: 2 }], ['It ends', { count: 8, back: 0 }]],
    fields: [['count', 'Pages'], ['back', 'The last one leads to (0: nowhere)']],
    read: typed => { const count = wholeIn(typed.count, 1, 12); if (count === null) return refuse('Type 1 to 12 pages.'); const back = wholeIn(typed.back, 0, count); return back === null ? refuse(`The last page can lead to page 1 to ${count}, or to 0 for nowhere.`) : { input: { count, back } }; },
    write: ({ count, back }) => ({ count, back }),
    grow: { say: 'pages in one large circle', from: 10, to: 1e6, fast: n => 3 * n, slow: n => n * (n - 1) / 2 + 1 },
  });
}

{
  // Topological sort
  const letter = task => String.fromCharCode(65 + task);

  const steps = ({ count, edges, names }) => {
    const rec = recorder({ count, edges, names }), needs = Array(count).fill(0), line = [], order = [], name = task => names?.[task] ?? letter(task);
    const scene = more => ({ needs: [...needs], line: [...line], order: [...order], ...more }), vars = (...more) => [...more, ['q.size()', line.length], ['order.size()', order.length]];
    rec.note('in_degree(vertices, 0)', 'An arrow from one task to another means: this one first. For each task, count the arrows that arrive.', vars(), scene());
    for (const [, to] of edges) needs[to]++;
    rec.count(edges.length);
    rec.note('in_degree[edge.second]++;', 'The number at each task says how many others it still has to wait for.', vars(), scene());
    for (let task = 0; task < count; task++) if (!needs[task]) line.push(task);
    rec.note('q.push(i);', line.length ? `${line.map(name).join(' and ')} ${line.length === 1 ? 'waits' : 'wait'} for nothing. ${line.length === 1 ? 'It is' : 'They are'} the first in the line.` : 'Every task waits for another one. Nobody can begin!', vars(), scene());
    while (line.length) {
      const task = line.shift();
      order.push(task);
      rec.note('order.push_back(u);', `Do it: ${name(task)}. That is number ${order.length} in the order.`, vars(['u', task]), scene({ task }));
      for (const [from, to] of edges) if (from === task) {
        needs[to]--; rec.count();
        rec.note('in_degree[v]--;', `${name(to)} was waiting for ${name(task)}. Now it waits for ${needs[to] || 'nothing'}${needs[to] ? ' more' : ' else'}.`, vars(['u', task], ['v', to], ['in_degree[v]', needs[to]]), scene({ task, to }));
        if (needs[to]) continue;
        const ask = { q: `${name(to)} waits for nothing else now. What happens to it?`, right: 'It goes to the end of the waiting line', all: ['It goes to the end of the waiting line', 'It is done at once, before all others', 'Nothing, it has to wait for the next round'], why: 'It is free, so it may be done at any time from now on. The line only remembers who is free.' };
        line.push(to);
        rec.note('q.push(v);', `${name(to)} is free. It joins the line.`, vars(['u', task], ['v', to]), scene({ task, to }), ask);
      }
    }
    const whole = order.length === count;
    rec.note(whole ? 'return order;' : 'return {};', whole ? 'Every task has its place, and nothing comes too early.' : `The line is empty, but ${many(count - order.length, 'task')} never became free. They wait for each other in a circle, so no order can work. The answer is an empty list.`, vars(), scene({ done: true, stuck: !whole }));
    return rec.end(whole ? order.join(' ') : 'none');
  };

  const slow = ({ count, edges, names }) => {
    const rec = recorder({ count, edges, names }), order = [], name = task => names?.[task] ?? letter(task);
    for (let moved = true; moved;) {
      moved = false;
      for (let task = 0; task < count; task++) {
        if (order.includes(task)) continue;
        let missing;
        for (const [from, to] of edges) { rec.count(); if (to === task && !order.includes(from)) { missing = from; break; } }
        if (missing === undefined) { order.push(task); moved = true; rec.note('order.push_back(task);', `${name(task)}: nothing is missing. Do it.`, [['task', task], ['order.size()', order.length]], { order: [...order], task }); }
        else rec.note('ready = false;', `${name(task)}: ${name(missing)} is not done yet. Try the next task.`, [['task', task], ['order.size()', order.length]], { order: [...order], task, blocked: missing });
      }
    }
    const whole = order.length === count;
    rec.note(whole ? 'return order;' : 'return {};', whole ? 'All tasks are done.' : 'A whole round without any progress. The rest can never be done.', [['order.size()', order.length]], { order: [...order], done: true, stuck: !whole });
    return rec.end(whole ? order.join(' ') : 'none');
  };

  // Each task stands one column behind the last thing it needs. Tasks in a circle follow at the end.
  const columns = (count, edges) => {
    const column = Array(count).fill(-1);
    for (let at = 0, open = true; open; at++) {
      const free = column.flatMap((value, task) => value < 0 && edges.every(([from, to]) => to !== task || (column[from] >= 0 && column[from] < at)) ? [task] : []);
      const next = free.length ? free : column.flatMap((value, task) => value < 0 ? [task] : []).slice(0, 1);
      for (const task of next) column[task] = at;
      open = column.includes(-1);
    }
    return column;
  };

  const picture = frame => {
    const { count, edges, names, needs, line, order, task, to, blocked, stuck } = frame, column = columns(count, edges), step = 134, broad = 100, name = one => names?.[one] ?? letter(one);
    const groups = [...Array(Math.max(...column) + 1).keys()].map(at => column.flatMap((value, one) => value === at ? [one] : [])), tallest = Math.max(...groups.map(group => group.length)), high = tallest * 62 + 24;
    const spot = one => { const group = groups[column[one]]; return [14 + column[one] * step, high / 2 + (group.indexOf(one) - (group.length - 1) / 2) * 62]; };
    let body = edges.map(([from, goal], i) => {
      const [x1, y1] = spot(from), [x2, y2] = spot(goal), done = order.includes(from), hot = from === task && goal === to || goal === task && from === blocked, color = hot ? INK.val[0] : done ? '#c9c9d1' : '#5d5d68';
      if (x2 > x1) return pointer(`e${i}`, [x1 + broad, y1], [x2, y2], color, { width: hot ? 3 : 1.5, from: 2, to: 3 });
      return `<g data-id="e${i}"><path d="M${x1 + broad / 2} ${y1 + 18}Q${(x1 + x2 + broad) / 2} ${Math.max(y1, y2) + 64} ${x2 + broad / 2} ${y2 + 30}" stroke="${color}" stroke-width="${hot ? 3 : 1.5}" fill="none"/><path d="M${x2 + broad / 2} ${y2 + 19}l-5 11h10z" fill="${color}"/></g>`;
    }).join('');
    for (let one = 0; one < count; one++) {
      const [x, y] = spot(one), done = order.includes(one), tone = one === task ? INK.val : done ? INK.adr : line?.includes(one) ? INK.mem : PLAIN;
      body += `<g data-id="task${one}"><rect x="${x}" y="${y - 17}" width="${broad}" height="34" fill="${tone[1]}" stroke="${tone[0]}" stroke-width="${one === task || one === to ? 2.5 : 1.3}"/><text x="${x + broad / 2}" y="${y + 5}" ${middle} class="${names ? 'small strong' : 'strong'}">${safeText(name(one))}</text>${needs && !done ? `<circle cx="${x + 2}" cy="${y - 17}" r="11" fill="${needs[one] ? '#fff' : INK.mem[1]}" stroke="${needs[one] ? '#5d5d68' : INK.mem[0]}" stroke-width="1.5"/><text x="${x + 2}" y="${y - 12}" ${middle} class="mono small strong">${needs[one]}</text>` : ''}</g>`;
    }
    const top = high + (edges.some(([from, goal]) => column[goal] <= column[from]) ? 40 : 8), size = names ? 84 : 34;
    if (line) body += chips('line', 'Free now:', 14, top, line.map(name), INK.mem, size);
    body += chips('order', stuck ? 'Done, then stuck:' : 'The order:', 14, top + (line ? 38 : 0), order.map(name), stuck ? INK.val : INK.adr, size);
    return sheet(Math.max(groups.length * step + 8, 160 + count * (size + 4), 420), top + (line ? 76 : 38), body);
  };

  addLesson('topo', {
    steps, slow, picture,
    agrees: ({ edges, count }, quick, plain) => { if (quick === 'none' || plain === 'none') return quick === plain; return [quick, plain].every(text => { const order = text.split(' ').map(Number); return new Set(order).size === count && edges.every(([from, to]) => order.indexOf(from) < order.indexOf(to)); }); },
    pattern: 'Topological sort', problem: 'In which order do we renovate the kitchen?',
    story: 'You want a new kitchen, and you have a list of everything that must be done. But {some tasks need others first}: no paint without plaster, no plaster without pipes. {In which order} can you do it all, so that {nothing comes too early}?',
    first: 'Go through the list and do whatever is possible. Then go through the whole list again, and again, until everything is done. For each task, you check all the rules once more.',
    clues: ['"This before that" is an arrow. All the rules together are a network of arrows.', 'You want to put things in a row. Often there is more than one right answer.', 'A task is free when no arrow from an open task points at it. So counting the arrows is enough.'],
    idea: 'Begin with everything that needs nothing. When a task is done, cross off its arrows. Whoever has no arrows left is free.',
    work: 'arrows looked at', roles: ['The things', 'An arrow means', 'Who can begin'],
    others: [['The kitchen: what comes first?', 'Tasks', 'This one first', 'Tearing out the old floor'], ['A spreadsheet: which cell is calculated first?', 'Cells', 'Its value is used there', 'Cells with plain numbers'], ['Building a program', 'Files', 'This file is needed there', 'Files that need no others'], ['A plan for your studies', 'Courses', 'You must pass this one before', 'Courses for beginners'], ['Installing an app', 'Packages', 'It cannot run without this', 'Packages that need nothing']],
    history: 'Around 1960, engineers began to draw large projects as networks of tasks and arrows. But a computer needs a list, not a drawing. In 1962 Arthur Kahn published the method that you see here. An IBM 7090 could put a network of 30,000 tasks in order in less than an hour.',
    sources: [['Topological sorting of large networks, 1962', 'https://scilit.com/publications/1bc5bd2b4676f7e4e83f2fd8d23f7aaf'], ['Topological sorting', 'https://en.wikipedia.org/wiki/Topological_sorting']],
    breaks: 'If the tiles wait for the cupboards, and the cupboards wait for the tiles, nobody can begin. The program then returns an empty list. That is useful too: it proves that the plan is impossible. Try the example "A circle". And note that the order says nothing about time. For the shortest plan, you also need to know how long each task takes.',
    examples: [['The kitchen', { count: 7, edges: [[6, 3], [6, 4], [3, 2], [4, 2], [2, 1], [2, 5], [1, 0], [5, 0]], names: ['Cupboards', 'Paint', 'Plaster', 'Pipes', 'Cables', 'Tiles', 'Old floor'] }], ['As in patterns.cpp', { count: 4, edges: [[1, 0], [2, 0], [3, 1], [3, 2]] }], ['A circle', { count: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4]] }]],
    fields: [['edges', 'Rules, first > then']],
    read: typed => {
      const parts = typed.edges.toUpperCase().split(/[,;]/).map(part => part.trim()).filter(Boolean), edges = [];
      if (!parts.length) return refuse('Type rules like A > B, with commas between them.');
      if (parts.length > 14) return refuse('At most 14 rules, so that the picture stays readable.');
      for (const part of parts) {
        const found = /^([A-H])\s*>\s*([A-H])$/.exec(part);
        if (!found) return refuse('Type rules like A > B, with the letters A to H and commas between them.');
        const [from, to] = found.slice(1).map(one => one.charCodeAt(0) - 65);
        if (from === to) return refuse(`${found[1]} cannot wait for itself.`);
        if (!edges.some(([one, two]) => one === from && two === to)) edges.push([from, to]);
      }
      return { input: { count: Math.max(...edges.flat()) + 1, edges } };
    },
    write: ({ edges }) => ({ edges: edges.map(pair => pair.map(letter).join('>')).join(', ') }),
    grow: { say: 'tasks in one long chain, listed from last to first', from: 10, to: 1e5, fast: n => 2 * (n - 1), slow: n => n ** 3 / 3 },
  });
}

{
  // Trees are lists of { val, left, right }, where `left` and `right` are places in the list or -1. The root is at place 0.
  const treeOf = values => {
    const nodes = [], waiting = [];
    let at = 0;
    const add = () => { const val = values[at++]; if (val === null || val === undefined) return -1; nodes.push({ val, left: -1, right: -1 }); waiting.push(nodes.length - 1); return nodes.length - 1; };
    add();
    while (waiting.length) { const node = nodes[waiting.shift()]; node.left = add(); node.right = add(); }
    return nodes;
  };
  const levels = nodes => {
    const out = [], line = nodes.length ? [0] : [];
    while (line.length) { const at = line.shift(); if (at < 0) { out.push(null); continue; } out.push(nodes[at].val); line.push(nodes[at].left, nodes[at].right); }
    while (out.at(-1) === null) out.pop();
    return out;
  };
  const sorted = arr => {
    const nodes = [];
    for (const val of arr) {
      nodes.push({ val, left: -1, right: -1 });
      for (let at = 0; nodes.length > 1;) { const side = val < nodes[at].val ? 'left' : 'right'; if (nodes[at][side] < 0) { nodes[at][side] = nodes.length - 1; break; } at = nodes[at][side]; }
    }
    return treeOf(levels(nodes));
  };
  const depthOf = (nodes, at = 0) => at < 0 ? 0 : 1 + Math.max(depthOf(nodes, nodes[at].left), depthOf(nodes, nodes[at].right));

  // Every node gets a column of its own, from the far left branch to the far right one.
  const spots = nodes => {
    const spot = [];
    let column = 0;
    const visit = (at, depth) => { if (at < 0) return; visit(nodes[at].left, depth + 1); spot[at] = [column++, depth]; visit(nodes[at].right, depth + 1); };
    visit(0, 0);
    return spot;
  };
  const drawBranches = (nodes, at, tone, name, big) => nodes.map((node, i) => ['left', 'right'].map(side => node[side] < 0 ? '' : `<path data-id="${side}${i}" d="M${at(i).join(' ')}L${at(node[side]).join(' ')}" stroke="#a9a9b3" stroke-width="1.5"/>`).join('')).join('')
    + nodes.map((node, i) => { const [x, y] = at(i), [line, wash, bold] = tone(i); return `<g data-id="node${i}"><rect x="${x - big / 2}" y="${y - 15}" width="${big}" height="30" rx="3" fill="${wash}" stroke="${line}" stroke-width="${bold ? 2.8 : 1.4}"/><text x="${x}" y="${y + 5}" ${middle} class="${big > 48 ? 'small strong' : 'mono strong'}">${safeText(name(node.val))}</text></g>`; }).join('');

  {
    // Level by level
    const steps = ({ tree, names }) => {
      const nodes = treeOf(tree), rec = recorder({ tree, names }), line = [0], told = [], rows = [], name = at => names?.[nodes[at].val - 1] ?? String(nodes[at].val);
      const scene = more => ({ line: [...line], told: [...told], minute: rows.length - 1, ...more });
      rec.note('q.push(root);', `${name(0)} knows it first, and is the only one in the waiting line.`, [['q.size()', 1]], { ...scene(), minute: 0 });
      while (line.length) {
        const size = line.length;
        rows.push([]);
        rec.note('size_t size = q.size();', `Minute ${rows.length - 1}: ${size === 1 ? 'one person is' : `${size} people are`} in the line. That is the whole level. Now they call the next one.`, [['size', size]], scene());
        for (let i = 0; i < size; i++) {
          const at = line.shift();
          rec.count(); told.push(at); rows.at(-1).push(nodes[at].val);
          rec.note('std::print("{} ", curr->val);', `${name(at)} is at the front of the line and makes the calls.${nodes[at].left < 0 && nodes[at].right < 0 ? ' There is nobody to call.' : ''}`, [['size', size], ['i', i], ['curr->val', nodes[at].val]], scene({ here: at }));
          for (const side of ['left', 'right']) if (nodes[at][side] >= 0) {
            const next = nodes[at][side], ask = line.length ? { q: `${name(next)} hears it now. Where in the waiting line do they go?`, right: 'To the end of the line', all: ['To the end of the line', 'To the front of the line'], why: `Everybody who knew it earlier calls first. From the front, ${name(next)} would call before the others of this minute. That would be branch by branch.` } : undefined;
            line.push(next);
            rec.note(`q.push(curr->${side});`, `${name(at)} calls ${name(next)}, who goes to the end of the line.`, [['size', size], ['i', i], ['curr->val', nodes[at].val]], scene({ here: at, next }), ask);
          }
        }
      }
      rec.note('while (!q.empty()) {', `The line is empty. Everybody knows it after ${many(rows.length - 1, 'minute')}.`, [['q.size()', 0]], scene({ done: true }));
      return rec.end(rows.map(row => row.join(' ')).join(' | '));
    };

    const slow = ({ tree, names }) => {
      const nodes = treeOf(tree), rec = recorder({ tree, names }), told = [], rows = [], name = at => names?.[nodes[at].val - 1] ?? String(nodes[at].val);
      for (let depth = 0, found = true; found; depth++) {
        const row = [], visit = (at, left) => {
          if (at < 0) return false;
          rec.count();
          if (left === 0) { row.push(nodes[at].val); told.push(at); }
          rec.note(left === 0 ? 'std::print("{} ", node->val);' : 'const bool left  = printLevel(node->left, depth - 1);', left === 0 ? `${name(at)} is in level ${depth}. Print it.` : `Who is in level ${depth}? Start from the top again, and walk past ${name(at)}.`, [['depth', left], ['node->val', nodes[at].val]], { told: [...told], here: at, minute: depth });
          if (left === 0) return true;
          const one = visit(nodes[at].left, left - 1), two = visit(nodes[at].right, left - 1);
          return one || two;
        };
        found = visit(0, depth);
        if (found) rows.push(row);
      }
      rec.note('for (int depth = 0; printLevel(root, depth); ++depth) {', 'The last level is empty. Everybody was found.', [], { told: [...told], minute: rows.length - 1, done: true });
      return rec.end(rows.map(row => row.join(' ')).join(' | '));
    };

    const picture = frame => {
      const { tree, names, line, told, here: at, next, minute } = frame, nodes = treeOf(tree), spot = spots(nodes), big = names ? 56 : 44, left = 92, wide = Math.max(left + nodes.length * (big + 4) + 12, 440), where = i => [left + spot[i][0] * (big + 4) + big / 2, 30 + spot[i][1] * 62], deep = depthOf(nodes), name = val => names?.[val - 1] ?? val;
      let body = Array.from({ length: deep }, (_, depth) => `<g data-id="level${depth}"><rect x="4" y="${4 + depth * 62}" width="${wide - 8}" height="52" fill="${depth === minute ? '#fff7dc' : '#f7f7f9'}"/><text x="14" y="${35 + depth * 62}" class="${depth === minute ? 'strong small' : 'dim small'}">minute ${depth}</text></g>`).join('');
      body += drawBranches(nodes, where, i => i === at ? [...INK.val, true] : i === next ? [...INK.mem, true] : told.includes(i) ? INK.adr : line?.includes(i) ? INK.mem : PLAIN, name, big);
      const top = deep * 62 + 10;
      if (line) body += chips('line', 'The waiting line:', 14, top, line.map(i => name(nodes[i].val)), INK.mem, big - 6);
      return sheet(wide, top + (line ? 36 : 0), body);
    };

    addLesson('bfs', {
      steps, slow, picture,
      pattern: 'Level by level (BFS)', problem: 'When does everybody know that school is closed?',
      story: 'It has snowed all night, and the school stays closed. The head of the school calls {two people}. {Each of them calls two others}, and so on. Every round takes one minute. Who knows it {after how many minutes}?',
      first: 'For each minute, start again at the top and walk down to the people of that level. The upper levels are walked again for every minute.',
      clues: ['Each one leads to a few others. That is a tree, or in other problems a network.', 'The news spreads from the near ones to the far ones. Nobody in level 3 hears it before level 2 is done.', 'You count steps. The first time you reach somebody is also the shortest way to them.'],
      idea: 'Keep a waiting line. Take the first one out, and put everybody they reach at the end. So a whole level is finished before the next one starts.',
      work: 'people visited', roles: ['You start at', 'One level is', 'You learn'],
      others: [['The phone chain: who knows when?', 'The head of the school', 'One minute', 'When each person hears it'], ['A train trip with few changes', 'Your station', 'One more train', 'The trip with the fewest changes'], ['The way out of a maze', 'The entrance', 'One more step', 'The shortest way out'], ['How do I know this person?', 'You', 'One more handshake', 'How many people are between you'], ['A chess puzzle: mate in how many moves?', 'The board now', 'One more move', 'The quickest solution']],
      history: 'In 1590 Micha\u00EBl Eytzinger numbered the ancestors of the kings of Europe level by level. You are 1, your parents are 2 and 3, your grandparents 4 to 7. The father of number n is always 2n, and the mother is 2n + 1. Heaps in today\'s computers use the same numbers. In 1959 Edward Moore went level by level to find the shortest path through a maze.',
      sources: [['Ahnentafel, the ancestor table', 'https://en.wikipedia.org/wiki/Ahnentafel'], ['Micha\u00EBl Eytzinger', 'https://en.wikipedia.org/wiki/Micha%C3%ABl_Eytzinger'], ['Edward F. Moore', 'https://en.wikipedia.org/wiki/Edward_F._Moore']],
      breaks: 'All steps must cost the same. If one call takes a minute and another one takes an hour, the way with the fewest calls may be the slowest. Then you need a heap in place of the line, so that the cheapest way goes first. Also, the line holds a whole level at once. In a wide tree, that can be half of all people.',
      examples: [['The phone chain', { tree: [1, 2, 3, 4, 5, 6, 7, 8, 9, null, 10, null, null, 11], names: ['Ana', 'Ben', 'Cleo', 'Dev', 'Eva', 'Finn', 'Gia', 'Hugo', 'Ida', 'Jon', 'Kim'] }], ['As in patterns.cpp', { tree: [1, 2, 3] }], ['Everybody calls one', { tree: [1, 2, null, 3, null, 4, null, 5, null, 6] }]],
      fields: [['tree', 'People, level by level (- for nobody)']],
      read: typed => {
        const parts = typed.tree.trim().split(/[\s,;]+/).filter(Boolean), tree = parts.map(part => part === '-' ? null : /^\d{1,3}$/.test(part) ? Number(part) : NaN);
        if (!tree.length || tree.some(Number.isNaN)) return refuse('Type numbers from 0 to 999, with commas between them. A - means that nobody is there.');
        if (tree[0] === null) return refuse('Somebody must be at the top.');
        const nodes = treeOf(tree), used = levels(nodes);
        if (nodes.length !== tree.filter(value => value !== null).length) return refuse('Some people have nobody who calls them.');
        if (nodes.length > 15 || depthOf(nodes) > 6) return refuse('At most 15 people in 6 levels, so that the picture stays readable.');
        return { input: { tree: used } };
      },
      write: ({ tree }) => ({ tree: tree.map(value => value ?? '-').join(', ') }),
      grow: { say: 'people, when each one calls only one other', from: 10, to: 1e5, fast: n => n, slow: n => n * (n + 1) / 2 + n },
    });
  }

  {
    // Branch by branch, in order
    const steps = ({ tree }) => {
      const nodes = treeOf(tree), rec = recorder({ tree }), out = [], path = [];
      const scene = more => ({ out: [...out], path: [...path], ...more }), vars = at => [['root->val', nodes[at].val]];
      rec.note('if (!root)', 'We want all scores from small to large. Smaller ones are always on the left, so go left as far as possible.', vars(0), scene());
      const visit = at => {
        const { val, left, right } = nodes[at];
        rec.count(); path.push(at);
        rec.note('treeDFS(root->left);', left < 0 ? `We are at ${val}. There is nothing smaller on its left.` : `We are at ${val}. Everything on its left is smaller, so that comes first. ${val} has to wait.`, vars(at), scene({ here: at }));
        if (left >= 0) visit(left);
        const ask = left >= 0 ? { q: `The whole left branch of ${val} is finished. What comes next?`, right: `Print ${val}`, all: [`Print ${val}`, `Go into the right branch of ${val}`, 'Go back to the top'], why: `Everything smaller is printed. Everything on the right is larger. So now it is the turn of ${val}.` } : undefined;
        out.push(at);
        rec.note('std::print("{} ", root->val);', `Print ${val}.${right >= 0 ? ' Everything in its right branch is larger, so that comes next.' : ''}`, vars(at), scene({ here: at }), ask);
        if (right >= 0) { rec.note('treeDFS(root->right);', `Now everything on the right of ${val}.`, vars(at), scene({ here: at })); visit(right); }
        path.pop();
      };
      visit(0);
      rec.note('treeDFS(root->right);', `All ${nodes.length} scores are printed. Each one was visited once.`, vars(0), scene({ done: true }));
      return rec.end(out.map(at => nodes[at].val).join(' '));
    };

    const slow = ({ tree }) => {
      const nodes = treeOf(tree), rec = recorder({ tree }), out = [];
      for (;;) {
        const last = out.length ? nodes[out.at(-1)].val : undefined;
        let best = -1;
        const visit = at => {
          if (at < 0) return;
          const { val, left, right } = nodes[at], fits = (last === undefined || val > last) && (best < 0 || val < nodes[best].val);
          rec.count();
          if (fits) best = at;
          rec.note(fits ? 'best = node;' : 'const bool is_larger = !last || node->val > last->val;', fits ? `${val} is the smallest so far${last === undefined ? '' : ` that is larger than ${last}`}. Remember it.` : `${val} is ${last !== undefined && val <= last ? 'already printed' : `not smaller than ${nodes[best].val}`}. Go on.`, [['last', last ?? 'nullptr'], ['node->val', val], ['best', best < 0 ? 'nullptr' : nodes[best].val]], { out: [...out], path: [], here: at, best });
          visit(left); visit(right);
        };
        visit(0);
        if (best < 0) break;
        out.push(best);
        rec.note('std::print("{} ", node->val);', `Print ${nodes[best].val}. For the next one, search the whole tree again.`, [['last', nodes[best].val]], { out: [...out], path: [] });
      }
      rec.note('while (const TreeNode* node = nextLarger(root, last, nullptr)) {', 'Nothing larger is left. Done.', [], { out: [...out], path: [], done: true });
      return rec.end(out.map(at => nodes[at].val).join(' '));
    };

    const picture = frame => {
      const { tree, out, path, here: at, best } = frame, nodes = treeOf(tree), spot = spots(nodes), side = 50, wide = Math.max(28 + nodes.length * side, 420), where = i => [14 + spot[i][0] * side + side / 2, 24 + spot[i][1] * 52], floor = depthOf(nodes) * 52 + 26, falls = (place, i) => i > 0 && nodes[out[i - 1]].val > nodes[place].val;
      let body = nodes.map((_, i) => `<path data-id="drop${i}" d="M${where(i)[0]} ${where(i)[1]}V${floor}" stroke="${out.includes(i) ? INK.adr[0] : '#e2e2e8'}" stroke-width="1.5" stroke-dasharray="3 4"/>`).join('');
      body += drawBranches(nodes, where, i => i === at ? [...INK.val, true] : i === best ? [...INK.code, true] : out.includes(i) ? INK.adr : path.includes(i) ? INK.mem : PLAIN, val => val, 40);
      body += label('out', 14, floor + 20, 'Printed:', 'class="dim"') + out.map((place, i) => tile(`out${place}`, 14 + i * side + 4, floor + 28, side - 8, 30, nodes[place].val, falls(place, i) ? INK.val : INK.adr, 'mono strong')).join('');
      return sheet(wide, floor + 68, body);
    };

    addLesson('dfs', {
      steps, slow, picture, truth: ({ tree }) => tree.filter(value => value !== null).sort((a, b) => a - b).join(' '),
      pattern: 'Branch by branch (DFS)', problem: 'How do I list all scores from small to large?',
      story: 'A game keeps its scores in a tree. Each new score starts at the top: {smaller ones go left, larger ones go right}, until there is a free place. Now you want to see {all scores}, {from small to large}.',
      first: 'Look through the whole tree for the smallest score. Then look through the whole tree for the next larger one. And so on, for every score.',
      clues: ['The tree has a rule, and it is true for each branch. So each branch is the same problem again, only smaller.', 'Every place must be visited, and once is enough.', 'First all of the left branch, then the score itself, then all of the right branch. One branch must be complete before the next one starts.'],
      idea: 'Go down one branch to its end. On the way back, each waiting score is printed, and then its right branch follows.',
      work: 'scores visited', roles: ['The branches', 'On the way down', 'On the way back'],
      others: [['The scores in order', 'Smaller left, larger right', 'Go left as far as possible', 'Print, then go right'], ['How large is each folder?', 'Folders in folders', 'Open the next folder', 'Add up the sizes'], ['(2 + 3) * 4', 'Parts of the formula', 'Open the next bracket', 'Calculate this part'], ['How deep is this family tree?', 'Children', 'Go to the next child', 'The deepest child, plus one'], ['Can this network be drawn without crossings?', 'Connections', 'Follow the next one', 'See how far back it leads']],
      history: 'Around 1970, John Hopcroft and Robert Tarjan asked a question that matters for electric circuits: can this network be drawn on paper without two lines that cross? Going deep first gave them the answer, in a time that only grows with the size of the network. The way through mazes was old, but they showed how much more it can do. In 1986 they received the Turing Award.',
      sources: [['Robert Tarjan, Turing Award', 'https://amturing.acm.org/award_recipient/tarjan_1092048.cfm']],
      breaks: 'The list is only in order if the tree follows its rule everywhere. One score in the wrong branch, and the output is wrong. Also, each level is a call that waits. If the scores arrive in order, the tree becomes one long chain, and the pile of calls gets as high as the list is long.',
      broken: { tree: [50, 30, 70, 20, 60] },
      examples: [['Scores of a game', { tree: [50, 30, 70, 20, 40, 60, 90, null, null, 35, 45] }], ['As in patterns.cpp', { tree: [2, 1, 3] }], ['One long chain', { tree: [80, 60, null, 40, null, 30, null, 10] }]],
      fields: [['arr', 'Scores, as they came in']],
      read: typed => { const { arr, error } = readList(typed.arr, { least: 1, most: 14 }); if (error) return refuse(error); const unique = [...new Set(arr)], nodes = sorted(unique); return depthOf(nodes) > 8 ? refuse('This tree gets too deep for the picture. Mix the scores a little.') : { input: { tree: levels(nodes) }, hint: unique.length < arr.length ? 'Scores that came twice were removed.' : '' }; },
      write: ({ tree }) => ({ arr: tree.filter(value => value !== null).join(', ') }),
      grow: { say: 'scores', from: 10, to: 1e5, fast: n => n, slow: n => n * (n + 1) },
    });
  }
}
