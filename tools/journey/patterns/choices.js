// Patterns for choices: subsets, backtracking and small answers first.

{
  // Subsets. A selection is a list of places in `arr`.
  const written = (arr, picks) => `{${picks.map(at => arr[at]).join(' ')}}`;
  const total = answer => many(answer.split('}').length - 1, 'pizza');

  const steps = ({ arr, names }) => {
    const rec = recorder({ arr, names }), all = [[]], name = at => names?.[at] ?? String(arr[at]);
    rec.note('subsets = {{}};', 'Start with one pizza, the one without extras.', [['subsets.size()', 1]], { all: [[]], old: 1, now: -1 });
    arr.forEach((num, now) => {
      const old = all.length;
      const ask = { q: `There are ${many(old, 'pizza')} on the list. Now ${name(now)} can be on it or not. How many will there be?`, right: String(old * 2), all: choose(old * 2, [old + 1, old * old, old + 2]), why: 'Each pizza stays as it is, and gets a twin with the new extra. So the list doubles.' };
      rec.note('size_t n = subsets.size();', `Next extra: ${name(now)}. Each of the ${many(old, 'pizza')} gets a twin with it.`, [['num', num], ['n', old]], { all: all.map(picks => [...picks]), old, now }, now ? ask : undefined);
      for (let i = 0; i < old; i++) {
        all.push([...all[i], now]); rec.count();
        rec.note('subsets.push_back(current_subset);', `Copy pizza ${i + 1}, and put ${name(now)} on it. That is pizza ${all.length}.`, [['num', num], ['n', old], ['i', i], ['subsets.size()', all.length]], { all: all.map(picks => [...picks]), old, now, from: i });
      }
    });
    rec.note('return subsets;', `Every choice was made, in both ways. There are ${many(all.length, 'pizza')}, and none was forgotten.`, [['subsets.size()', all.length]], { all: all.map(picks => [...picks]), old: all.length, now: -1, done: true });
    return rec.end(all.map(picks => written(arr, picks)).join(' '));
  };

  const slow = ({ arr, names }) => {
    const rec = recorder({ arr, names }), all = [[]], key = picks => picks.map(at => arr[at]).sort((a, b) => a - b).join(), name = at => names?.[at] ?? String(arr[at]);
    for (let i = 0; i < all.length; i++) for (let now = 0; now < arr.length; now++) {
      if (all[i].some(at => arr[at] === arr[now])) continue;
      const idea = [...all[i], now].sort((a, b) => arr[a] - arr[b]), hit = all.findIndex(picks => key(picks) === key(idea));
      rec.count(1 + (hit < 0 ? all.length : hit + 1));
      if (hit < 0) all.push(idea);
      rec.note(hit < 0 ? 'found.push_back(idea);' : 'if (!std::ranges::contains(found, idea))', hit < 0 ? `Idea: pizza ${i + 1} with ${name(now)}. Read the whole list: it is new. Write it down.` : `Idea: pizza ${i + 1} with ${name(now)}. Read the list: it is there already, as pizza ${hit + 1}.`, [['i', i], ['num', arr[now]], ['found.size()', all.length]], { all: all.map(picks => [...picks]), old: all.length, now, from: i, hit: hit < 0 ? all.length - 1 : hit, again: hit >= 0 });
    }
    rec.note('return found;', `No new idea is left. There are ${many(all.length, 'pizza')}.`, [['found.size()', all.length]], { all: all.map(picks => [...picks]), old: all.length, now: -1, done: true });
    return rec.end(all.map(picks => written(arr, picks)).join(' '));
  };

  const TONES = ['val', 'adr', 'code', 'reg'], PLACES = [[-9, -8], [9, -7], [-7, 9], [9, 9]];
  const picture = frame => {
    const { arr, names, all, old, now, from, hit, again, done } = frame, side = 74, high = 92, top = 52, across = 8, x = i => 44 + i % across * side, y = i => top + 40 + Math.floor(i / across) * high, rows = Math.ceil(2 ** arr.length / across);
    let at = 14, body = '';
    arr.forEach((num, i) => { const text = names?.[i] ?? num, tone = INK[TONES[i]]; body += `<g data-id="extra${i}"><rect x="${at}" y="8" width="${26 + String(text).length * 8.4}" height="28" fill="${i === now ? tone[1] : '#fff'}" stroke="${i === now ? tone[0] : '#c4c4cc'}" stroke-width="${i === now ? 2.5 : 1}"/><circle cx="${at + 13}" cy="22" r="5.5" fill="${tone[0]}"/><text x="${at + 24}" y="27">${safeText(text)}</text></g>`; at += 38 + String(text).length * 8.4; });
    body += all.map((picks, i) => {
      const fresh = i >= old && !done, tone = i === hit ? (again ? INK.val : INK.adr) : i === from ? INK.code : fresh ? INK.adr : ['#8a6410', '#fdf8e8'], strong = i === hit || i === from || i === all.length - 1 && fresh;
      return `<g data-id="pizza${i}"><circle cx="${x(i)}" cy="${y(i)}" r="26" fill="${tone[1]}" stroke="${tone[0]}" stroke-width="${strong ? 3 : 1.5}"/>${picks.map(pick => `<circle cx="${x(i) + PLACES[pick][0]}" cy="${y(i) + PLACES[pick][1]}" r="6" fill="${INK[TONES[pick]][0]}"/>`).join('')}<text x="${x(i)}" y="${y(i) + 44}" ${middle} class="mono small">${picks.length ? picks.map(pick => arr[pick]).join(' ') : 'plain'}</text></g>`;
    }).join('');
    if (from !== undefined && hit === undefined) { const to = all.length - 1, level = y(from) === y(to); body += level ? `<g data-id="copy"><path d="M${x(from)} ${y(from) - 28}Q${(x(from) + x(to)) / 2} ${y(from) - 76} ${x(to) - 4} ${y(to) - 36}" stroke="${INK.adr[0]}" stroke-width="2" stroke-dasharray="6 5" fill="none"/><path d="M${x(to)} ${y(to) - 29}l-11 -4l7 -8z" fill="${INK.adr[0]}"/></g>` : pointer('copy', [x(from), y(from) + 20], [x(to), y(to)], INK.adr[0], { width: 2, from: 28, to: 29, dash: true }); }
    return sheet(Math.max(44 + Math.min(across, 2 ** arr.length) * side - 26, at, 400), top + rows * high + 6, body);
  };

  addLesson('subsets', {
    steps, slow, picture, truth: ({ arr }) => { const seen = new Set(); return steps({ arr }).answer.match(/\{[^}]*\}/g).filter(one => !seen.has(one) && seen.add(one)).join(' '); },
    show: total, agrees: (_, quick, plain) => { const same = [quick, plain].map(text => text.match(/\{[^}]*\}/g).map(one => one.slice(1, -1).split(' ').sort().join(' ')).sort().join()); return same[0] === same[1]; },
    pattern: 'Subsets', problem: 'Which pizzas can we offer?',
    story: 'A pizza place has a few extras. The kitchen wants a price for {every possible pizza}. Each extra is {on it or not}, and the order does not matter. No pizza may be {forgotten or listed twice}.',
    first: 'Take a pizza, put another extra on it, and look whether it is on the list already. Mushrooms with olives and olives with mushrooms are the same, so many ideas are for nothing.',
    clues: ['You want all selections, not the best one.', 'Every thing is a yes or a no. With 3 extras, that is 2 x 2 x 2 = 8 pizzas.', 'You need an order in which nothing can go wrong: extra by extra.'],
    idea: 'Take one extra after the other. Everything on the list stays, and gets a twin with the new extra.',
    work: 'pizzas written or compared', roles: ['The things', 'Yes or no', 'The list'],
    others: [['The pizza place', 'Extras', 'Put it on?', 'All pizzas'], ['Testing an app with 5 switches', 'Switches', 'On?', '32 cases to test'], ['Which of these bills make exactly 100?', 'Bills', 'Use this one?', 'All sums'], ['Rights for a file', 'Read, write, run', 'Allowed?', '8 kinds of rights'], ['Rhythms with 4 syllables', 'Syllables', 'Long?', '16 rhythms']],
    history: 'More than 2,000 years ago, the Indian scholar Pingala wanted to list every rhythm that a verse can have. Each syllable is short or long. He started with one syllable and made each longer list out of the shorter one, so that it doubled with every syllable. Today we would write short and long as 0 and 1, and count in binary.',
    sources: [['Pingala', 'https://en.wikipedia.org/wiki/Pingala'], ['Pingala and binary numbers', 'https://historyofinformation.com/detail.php?entryid=161']],
    breaks: 'The same extra must not be there twice, or pizzas appear twice too. And doubling is merciless: 20 extras make a million pizzas, and 40 make a trillion. Then do not list them all. If you only want the best one under a limit, take the knapsack.',
    broken: { arr: [1, 1, 2] },
    examples: [['Three extras', { arr: [1, 2, 3], names: ['Mushrooms', 'Olives', 'Peppers'] }], ['As in patterns.cpp', { arr: [1, 2] }], ['Four extras', { arr: [1, 2, 3, 4], names: ['Mushrooms', 'Olives', 'Peppers', 'Onions'] }]],
    fields: [['arr', 'Extras, as numbers']],
    read: typed => { const { arr, error } = readList(typed.arr, { least: 1, most: 4, high: 99 }); if (error) return refuse(error); const unique = [...new Set(arr)]; return { input: { arr: unique }, hint: unique.length < arr.length ? 'Extras that were there twice were removed. See "When it fails" below.' : '' }; },
    write: ({ arr }) => ({ arr: arr.join(', ') }),
    grow: { say: 'extras', from: 2, to: 30, steps: true, fast: n => 2 ** n - 1, slow: n => n * 2 ** (n - 1) * (0.6 * 2 ** n + 2) },
  });
}

{
  // Backtracking. `who` holds the places in the first list, so that the picture can follow each stop.
  const steps = ({ arr: first, names }) => {
    const arr = first.map((_, i) => i), n = arr.length, rec = recorder({ first, names }), routes = [], tree = [], name = at => names?.[at] ?? String(first[at]);
    const scene = more => ({ who: [...arr], found: routes.length, tree: tree.map(node => ({ ...node })), ...more });
    rec.note('if (start == static_cast<int>(nums.size())) {', 'Which orders are there? Choose a stop for place 1, then one for place 2, and so on.', [['start', 0]], scene({ start: 0, path: '' }));
    let afterLeaf = false;
    const visit = (start, path, low, width) => {
      if (start === n) { routes.push([...arr]); afterLeaf = true; rec.note('result.push_back(nums);', `Every place is filled. Write down route ${routes.length}: ${arr.map(name).join(', ')}.`, [['start', start], ['result.size()', routes.length]], scene({ start, path, leaf: true })); return; }
      for (let i = start; i < n; i++) {
        const vars = () => [['start', start], ['i', i], ['result.size()', routes.length]];
        [arr[start], arr[i]] = [arr[i], arr[start]]; rec.count();
        const share = width / (n - start), here = `${path}/${arr[start]}`;
        tree.push({ key: here, parent: path, depth: start + 1, x: low + share * (i - start + 0.5), stop: arr[start] });
        rec.note('std::swap(nums[start], nums[i]);@1', i === start ? `Place ${start + 1}: try ${name(arr[start])}, which stands there already.` : `Place ${start + 1}: try ${name(arr[start])}. It changes places with ${name(arr[i])}.`, vars(), scene({ start, path: here }));
        visit(start + 1, here, low + share * (i - start), share);
        [arr[start], arr[i]] = [arr[i], arr[start]];
        if (i > start) {
          const ask = afterLeaf ? { q: 'This route is on the list. How does the program get to the next one?', right: 'It takes back the last choice and tries another one', all: ['It takes back the last choice and tries another one', 'It starts again with an empty route', 'It mixes the stops at random'], why: 'The beginning of the route stays. Only the last choice is taken back, so all routes that begin alike share this work.' } : undefined;
          rec.note('std::swap(nums[start], nums[i]);@2', `Take it back: ${name(arr[i])} leaves place ${start + 1}. The row is as it was before.`, vars(), scene({ start, path, undo: true }), ask);
          afterLeaf = false;
        }
      }
    };
    visit(0, '', 0, 1);
    rec.note('for (int i = start; i < static_cast<int>(nums.size()); ++i) {', `Every choice was tried at every place. There are ${many(routes.length, 'route')}, and the row is as it was at the beginning.`, [['result.size()', routes.length]], scene({ start: -1, path: '', done: true }));
    return rec.end(routes.map(route => route.map(at => first[at]).join(' ')).join(', '));
  };

  const slow = ({ arr: first, names }) => {
    const n = first.length, rec = recorder({ first, names }), pick = first.map(() => 0), tries = [], routes = [], name = at => names?.[at] ?? String(first[at]);
    for (;;) {
      const good = new Set(pick).size === n;
      rec.count(n); tries.push(good);
      if (good) routes.push([...pick]);
      rec.note(good ? 'result.push_back(route);' : 'if (different.size() == nums.size())', `Try ${tries.length}: ${pick.map(name).join(', ')}. ${good ? `Every stop is in it. That is route ${routes.length}.` : 'A stop is in it twice. Throw it away.'}`, [['pick', pick.join(' ')], ['result.size()', routes.length]], { pick: [...pick], tried: tries.length, good, tries, found: routes.length });
      let place = n - 1;
      while (place >= 0 && ++pick[place] === n) { pick[place] = 0; place--; }
      if (place < 0) break;
    }
    rec.note('return result;', `${tries.length} tries, and only ${routes.length} of them were routes.`, [['result.size()', routes.length]], { pick: null, tried: tries.length, tries, found: routes.length, done: true });
    return rec.end(routes.map(route => route.map(at => first[at]).join(' ')).join(', '));
  };

  const picture = frame => {
    const { first, names, who, start, path, tree, undo, leaf, found, pick, tries, tried, good } = frame, n = first.length, side = names ? 104 : 60, name = at => names?.[at] ?? String(first[at]), left = 14;
    let body = label('found', left, 24, `routes found: ${found}`, 'class="value"');
    if (tries) {
      const across = n > 3 ? 32 : n > 2 ? 9 : n * n, cell = n > 3 ? 18 : 30, rows = Math.ceil(n ** n / across);
      if (pick) body += pick.map((at, place) => tile(`pick${place}`, left + place * side, 42, side - 6, 42, name(at), good ? INK.adr : INK.val, names ? 'strong' : 'mono big')).join('');
      body += Array.from({ length: n ** n }, (_, i) => { const [line, wash] = i >= tried ? ['#e2e2e8', '#fff'] : tries[i] ? INK.adr : ['#c4c4cc', '#e9e9ee']; return `<rect data-id="try${i}" x="${left + i % across * cell}" y="${106 + Math.floor(i / across) * cell}" width="${cell - 3}" height="${cell - 3}" fill="${wash}" stroke="${i === tried - 1 && pick ? INK.val[0] : line}" stroke-width="${i === tried - 1 && pick ? 2.5 : 1}"/>`; }).join('');
      return sheet(Math.max(left * 2 + across * cell, left * 2 + n * side, 400), 118 + rows * cell, body);
    }
    body += who.map((at, place) => [at, place]).sort((a, b) => a[0] - b[0]).map(([at, place]) => tile(`stop${at}`, left + place * side, 42, side - 6, 42, name(at), leaf || place < start ? INK.adr : place === start && path.split('/').length === start + 2 ? (undo ? INK.mem : INK.val) : PLAIN, names ? 'strong' : 'mono big')).join('');
    const leaves = Array.from({ length: n }, (_, i) => i + 1).reduce((all, one) => all * one, 1), short = names ? name(0).length > 3 : false, wide = Math.max(leaves * 34 + 28, n * side + 28, 420), y = depth => 122 + depth * 54, x = node => left + node.x * (wide - 2 * left), spot = Object.fromEntries(tree.map(node => [node.key, node])), on = key => key === '' || path === key || path.startsWith(`${key}/`);
    body += `<circle data-id="root" cx="${wide / 2}" cy="${y(0)}" r="6" fill="#1a1a1a"/>`;
    body += tree.map(node => { const from = spot[node.parent], hot = on(node.key) && path !== ''; return `<path data-id="way${node.key}" d="M${from ? x(from) : wide / 2} ${y(node.depth - 1)}L${x(node)} ${y(node.depth)}" stroke="${hot ? INK.val[0] : '#b9b9c2'}" stroke-width="${hot ? 3 : 1.4}"/>`; }).join('');
    body += tree.map(node => { const hot = on(node.key) && path !== '', tone = hot ? INK.val : node.depth === n ? INK.adr : PLAIN; return `<g data-id="at${node.key}"><circle cx="${x(node)}" cy="${y(node.depth)}" r="14" fill="${tone[1]}" stroke="${tone[0]}" stroke-width="${hot ? 2.5 : 1.3}"/><text x="${x(node)}" y="${y(node.depth) + 5}" ${middle} class="mono small strong">${short ? name(node.stop)[0] : first[node.stop]}</text></g>`; }).join('');
    return sheet(wide, y(n) + 24, body);
  };

  addLesson('backtrack', {
    steps, slow, picture, truth: ({ arr }) => [...new Set(steps({ arr }).answer.split(', '))].join(', '),
    show: answer => many(answer.split(', ').length, 'route'), agrees: (_, quick, plain) => String(quick.split(', ').sort()) === String(plain.split(', ').sort()),
    pattern: 'Backtracking', problem: 'In which orders can the courier drive?',
    story: 'A courier has three stops and wants the shortest tour. To compare them all, the courier needs {every order} of the stops, with {each stop exactly once}. A tour is built {stop by stop}.',
    first: 'Count through all codes, like on a bicycle lock: 1 1 1, 1 1 2, 1 1 3. Throw away every code with a stop that is in it twice. Most of them go into the bin.',
    clues: ['You want all possibilities, or one that obeys all rules. No formula gives it to you.', 'There is a rule, and you can check it early: a used stop is out for all later places.', 'The answer grows step by step. So you can take back the last step without losing the rest.'],
    idea: 'Choose, go on, and come back. Then take the last choice back and try the next one. All tours that begin alike share the same beginning.',
    work: 'stops put into place', roles: ['One step', 'Go back when', 'You look for'],
    others: [['The courier: all tours', 'The next stop', 'The tour is complete', 'Every order'], ['Sudoku', 'A digit for the next field', 'No digit fits', 'The one solution'], ['Who sits where at a wedding?', 'A guest for the next chair', 'The neighbors do not get along', 'One plan without trouble'], ['Eight queens on a chessboard', 'A queen in the next row', 'Every place is under attack', 'A safe place for all eight'], ['A maze', 'The next turn', 'It is a dead end', 'The exit']],
    history: 'Since the 17th century, English bell ringers have tried to ring their bells in every possible order, and none of them twice. The first book about it appeared in 1668. In 1963, a team in Loughborough rang all 40,320 orders of eight bells. It took them almost 18 hours. The word "backtrack" is younger: it goes back to the mathematician D. H. Lehmer, in the 1950s.',
    sources: [['Tintinnalogia, or, the Art of Ringing, 1668', 'https://gutenberg.org/files/18567/18567-h/18567-h.htm'], ['Change ringing', 'https://en.wikipedia.org/wiki/Change_ringing'], ['Backtracking', 'https://en.wikipedia.org/wiki/Backtracking']],
    breaks: 'If two stops are the same, the same tour appears more than once. And the number of tours explodes: 10 stops have 3.6 million orders, 15 have more than a trillion. The pattern gets its real power from rules that stop bad ways early, such as "already longer than the best tour".',
    broken: { arr: [1, 1, 2] },
    examples: [['Three stops', { arr: [1, 2, 3], names: ['Bakery', 'School', 'Hospital'] }], ['As in patterns.cpp', { arr: [1, 2, 3] }], ['Four stops', { arr: [1, 2, 3, 4], names: ['Bakery', 'School', 'Hospital', 'Museum'] }]],
    fields: [['arr', 'Stops, as numbers']],
    read: typed => { const { arr, error } = readList(typed.arr, { most: 4, high: 99 }); if (error) return refuse(error); const unique = [...new Set(arr)]; return unique.length < 2 ? refuse('Type at least two different numbers.') : { input: { arr: unique }, hint: unique.length < arr.length ? 'Stops that were there twice were removed. See "When it fails" below.' : '' }; },
    write: ({ arr }) => ({ arr: arr.join(', ') }),
    grow: { say: 'stops', from: 3, to: 15, steps: true, fast: n => { let sum = 0, part = 1; for (let i = 0; i < n; i++) { part *= n - i; sum += part; } return sum; }, slow: n => n ** (n + 1) },
  });
}

{
  // Small answers first
  const ways = count => many(count, 'way');

  const steps = ({ n }) => {
    const rec = recorder({ n });
    if (n <= 1) { rec.count(); rec.note('return n;', `You stand on stone ${n} already. The answer is ${n}.`, [['n', n]], { known: [0, 1], here: n, done: true }); return rec.end(n); }
    const known = [0, 1];
    let prev2 = 0, prev1 = 1;
    rec.note('int prev1 = 1;', 'You stand on stone 1. There is one way to be there: do nothing. Stone 0 does not exist, so it has 0 ways.', [['prev2', prev2], ['prev1', prev1]], { known: [...known], here: 1, held: [0, 1] });
    for (let i = 2; i <= n; i++) {
      const current = prev1 + prev2;
      rec.count();
      const ask = i > 2 ? { q: `${ways(prev2)} ${prev2 === 1 ? 'leads' : 'lead'} to stone ${i - 2}, and ${ways(prev1)} to stone ${i - 1}. How many lead to stone ${i}?`, right: String(current), all: choose(current, [current + 1, prev1 * 2, prev1 * prev2 + prev1, prev1 + 1]), why: `The last move comes from stone ${i - 1} or from stone ${i - 2}, there is no other way. So add the two: ${prev1} + ${prev2} = ${current}.` } : undefined;
      known[i] = current;
      rec.note('int current = prev1 + prev2;', `Stone ${i} can be reached from stone ${i - 1} and from stone ${i - 2}. ${prev1} + ${prev2} = ${current}.`, [['i', i], ['prev2', prev2], ['prev1', prev1], ['current', current]], { known: [...known], here: i, held: [i - 2, i - 1], arcs: true }, ask);
      prev2 = prev1; prev1 = current;
      rec.note('prev1       = current;', `For the next stone, only the last two numbers matter: ${prev2} and ${prev1}. Forget the rest.`, [['i', i], ['prev2', prev2], ['prev1', prev1]], { known: [...known], here: i, held: [i - 1, i] });
    }
    rec.note('return prev1;', `${ways(prev1)} lead to stone ${n}.`.replace(/^1 way lead/, '1 way leads'), [['prev1', prev1]], { known: [...known], here: n, held: [n], done: true });
    return rec.end(prev1);
  };

  // The tree of calls is the same for every frame. `from` and `to` tell when a call starts and when its answer is known.
  const slow = ({ n: first }) => {
    const nodes = [], rec = recorder({ n: first, nodes }), seen = new Set();
    let time = 0, leaf = 0;
    const visit = (n, depth, parent) => {
      const node = { n, depth, parent, again: seen.has(n) && n > 1, from: time++, to: 0, x: 0, value: n }, id = nodes.push(node) - 1;
      seen.add(n); rec.count();
      rec.note(n <= 1 ? 'return n;' : 'return fibonacci(n - 1) + fibonacci(n - 2);', n <= 1 ? `Stone ${n}: that is ${ways(n)}. Go back.` : `Stone ${n}? Ask for stone ${n - 1} and stone ${n - 2}.${node.again ? ` But stone ${n} was worked out before. All of this is done again!` : ''}`, [['n', n]], { time: node.from, now: id });
      if (n <= 1) node.x = leaf++;
      else { const one = visit(n - 1, depth + 1, id), two = visit(n - 2, depth + 1, id); node.x = (one.x + two.x) / 2; node.value = one.value + two.value; }
      node.to = time;
      return node;
    };
    const { value } = visit(first, 0, -1);
    rec.note('return fibonacci(n - 1) + fibonacci(n - 2);', `${value === 1 ? '1 way leads' : `${value} ways lead`} to stone ${first}. That took ${many(nodes.length, 'call')}.`, [['n', first]], { time, now: -1, done: true });
    return rec.end(value);
  };

  const picture = frame => {
    const { n, known, here: at, held, arcs, done, nodes, time, now } = frame;
    if (nodes) {
      const leaves = nodes.filter(node => node.n <= 1).length, side = 25, wide = Math.max(leaves * side + 20, 420), x = node => 10 + (node.x + 0.5) * (wide - 20) / leaves, y = node => 52 + node.depth * 44, again = nodes.filter(node => node.again && node.from <= time).length;
      let body = label('goal', 10, 22, `asked again: ${again}`, `class="value"${again ? ` fill="${INK.val[0]}"` : ''}`);
      body += nodes.map((node, i) => node.parent < 0 || node.from > time ? '' : `<path data-id="line${i}" d="M${x(nodes[node.parent])} ${y(nodes[node.parent])}L${x(node)} ${y(node)}" stroke="#b9b9c2" stroke-width="1.3"/>`).join('');
      body += nodes.map((node, i) => { if (node.from > time) return ''; const tone = i === now ? INK.code : node.again ? INK.val : node.to <= time ? INK.adr : INK.mem; return `<g data-id="call${i}"><rect x="${(x(node) - 11.5).toFixed(1)}" y="${y(node) - 13}" width="23" height="26" rx="3" fill="${tone[1]}" stroke="${tone[0]}" stroke-width="${i === now ? 3 : 1.3}"/><text x="${x(node).toFixed(1)}" y="${y(node) + 5}" ${middle} class="mono small strong">${node.n}</text></g>`; }).join('');
      return sheet(wide, 52 + Math.max(...nodes.map(node => node.depth)) * 44 + 24, body);
    }
    const side = 74, x = i => 40 + i * side, y = 128, wide = Math.max(x(n) + 44, 420);
    let body = `<rect x="0" y="${y - 6}" width="${wide}" height="62" fill="${INK.code[1]}"/><path d="M0 ${y + 42}${'q9 -7 18 0t18 0'.repeat(Math.ceil(wide / 36))}" stroke="${INK.code[0]}" stroke-width="1.2" fill="none" opacity=".5"/>`;
    for (let i = 0; i <= n; i++) {
      const has = known[i] !== undefined, keeps = held?.includes(i), tone = i === at ? (done ? INK.adr : INK.val) : keeps ? INK.mem : PLAIN;
      body += `<g data-id="stone${i}"${i ? '' : ' class="faint"'}><ellipse cx="${x(i)}" cy="${y + 14}" rx="30" ry="19" fill="${tone[1]}" stroke="${tone[0]}" stroke-width="${keeps || i === at ? 2.5 : 1.3}"${i ? '' : ' stroke-dasharray="4 4"'}/><text x="${x(i)}" y="${y + 20}" ${middle} class="mono big strong${has && !keeps && i !== at && !done ? ' ghost' : ''}">${has ? known[i] : ''}</text><text x="${x(i)}" y="${y + 74}" ${middle} class="dim">${i ? `stone ${i}` : 'none'}</text></g>`;
    }
    if (arcs) body += [[at - 2, 66, 'adr'], [at - 1, 34, 'code']].map(([from, up, tone]) => `<g data-id="arc${tone}"><path d="M${x(from)} ${y - 8}Q${(x(from) + x(at)) / 2} ${y - 8 - up * 1.5} ${x(at) - 3} ${y - 14}" stroke="${INK[tone][0]}" stroke-width="3" fill="none"/><path d="M${x(at) - 1} ${y - 7}l-10 -5l8 -7z" fill="${INK[tone][0]}"/><text x="${(x(from) + x(at)) / 2}" y="${y - 14 - up * 0.75}" ${middle} fill="${INK[tone][0]}" class="mono strong">+ ${known[from]}</text></g>`).join('');
    body += label('rule', 14, 24, 'Ways to reach each stone', 'class="dim"');
    return sheet(wide, y + 86, body);
  };

  const fib = n => { let one = 0, two = 1; for (let i = 0; i < n; i++) [one, two] = [two, one + two]; return one; };
  addLesson('steps', {
    steps, slow, picture,
    pattern: 'Small answers first', problem: 'In how many ways can you cross the river?',
    story: 'Stones lead through a river. With each move, you go {to the next stone, or you jump over one}. You stand on stone 1. {In how many ways} can you get to {stone 7}?',
    first: 'Begin at the goal. For stone 7, ask for stones 6 and 5. For stone 6, ask for stones 5 and 4. The answer is right, but stone 5 is worked out twice, stone 4 three times, and so on.',
    clues: ['The last move has only two forms. So the ways to a stone are the ways to the two stones before it, added up.', 'You want the number of ways, not the list of all ways. Numbers can be added without looking at each way.', 'The same question for a smaller stone helps with the larger one. And it is needed more than once.'],
    idea: 'Begin with the smallest answer and work toward the goal. Each answer is made of the last two, so keep only those.',
    work: 'sums or calls', roles: ['The question', 'The last step', 'What you keep'],
    others: [['The river: how many ways?', 'From the next stone, or over one', 'The last two numbers'], ['How many rhythms last 8 beats?', 'A short sound (1) or a long one (2)', 'The last two numbers'], ['The fewest coins that make 63 cents', 'The last coin', 'The best answer for each smaller amount'], ['The cheapest way over toll roads', 'The last town before the goal', 'The best price for each town'], ['How different are two words?', 'The last letter: same, changed, new or gone', 'A table for all shorter beginnings']],
    history: 'These numbers carry the name of Fibonacci, who counted rabbits with them in 1202. But scholars in India knew them earlier. They asked how many rhythms fit into a line of verse, if a long syllable lasts as long as two short ones. Around 1150, Hemachandra wrote down the rule: add the last two numbers, and you get the next one.',
    sources: [['The so-called Fibonacci numbers in India', 'https://courses.cs.cornell.edu/cs2110/2017fa/L25-Fibonacci/Singh-so-called-Fibs.pdf'], ['Hemachandra', 'https://mathshistory.st-andrews.ac.uk/Biographies/Hemchandra.html']],
    breaks: 'It only works if the answer is really made of smaller answers. If a jump makes you tired and changes what you can do next, "stone 5" is no longer one question. Also watch the size: the number for stone 47 is 2,971,215,073, and that no longer fits into an int.',
    examples: [['Seven stones', { n: 7 }], ['As in patterns.cpp', { n: 8 }], ['A small river', { n: 4 }]],
    fields: [['n', 'Go to stone']],
    read: ({ n }) => { const value = wholeIn(n, 1, 9); return value === null ? refuse('Type a stone from 1 to 9. The tree of the first idea gets too wide after that.') : { input: { n: value } }; },
    write: ({ n }) => ({ n }),
    grow: { say: 'stones', from: 5, to: 60, steps: true, fast: n => n - 1, slow: n => 2 * fib(n + 1) - 1 },
  });
}
