// Patterns for many lists and data that keeps coming: two heaps, K-way merge, merge intervals and trie.

{
  // A binary heap in a list, which counts its moves and comparisons. `before(a, b)` tells whether a belongs above b.
  const heapOf = before => {
    const list = [], swap = (a, b) => { [list[a], list[b]] = [list[b], list[a]]; };
    return {
      list,
      push(one) {
        let at = list.push(one) - 1, moves = 1, compared = 0;
        while (at > 0) { const above = (at - 1) >> 1; compared++; if (!before(list[at], list[above])) break; swap(at, above); at = above; moves++; }
        return { moves, compared };
      },
      pop() {
        const top = list[0], end = list.pop();
        let at = 0, moves = 1, compared = 0;
        if (list.length) list[0] = end;
        for (;;) {
          let best = at;
          for (const below of [2 * at + 1, 2 * at + 2]) if (below < list.length) { compared++; if (before(list[below], list[best])) best = below; }
          if (best === at) return { top, moves, compared };
          swap(at, best); at = best; moves++;
        }
      },
    };
  };

  {
    // Two heaps. Entries are places in `arr`, so that equal prices stay apart.
    const half = value => Number.isInteger(value) ? String(value) : value.toFixed(1);

    const steps = ({ arr }) => {
      const rec = recorder({ arr }), low = heapOf((a, b) => arr[a] > arr[b]), high = heapOf((a, b) => arr[a] < arr[b]), middles = [];
      const scene = more => ({ low: [...low.list], high: [...high.list], middles: [...middles], ...more }), vars = (...more) => [...more, ['max_heap.size()', low.list.length], ['min_heap.size()', high.list.length]];
      rec.note('void addNum(int num) {', 'Two heaps. On the left are the cheaper flats, with the most expensive of them on top. On the right are the others, with the cheapest of them on top.', vars(), scene({ now: -1 }));
      arr.forEach((num, now) => {
        const top = low.list.length ? arr[low.list[0]] : undefined, left = top === undefined || num <= top;
        const ask = top === undefined ? undefined : { q: `A flat for ${num} comes in. On top of the cheaper half is ${top}. Where does the new one go?`, right: left ? 'Into the cheaper half' : 'Into the more expensive half', all: ['Into the cheaper half', 'Into the more expensive half'], why: left ? `${num} is not more than ${top}, so it belongs to the cheaper ones.` : `${num} is more than ${top}, so it belongs to the more expensive ones.` };
        rec.count((left ? low : high).push(now).moves);
        rec.note(left ? 'max_heap.push(num);' : 'min_heap.push(num);', `${num} ${top === undefined ? 'is the first price. It starts the cheaper half' : left ? `is not more than ${top}. It goes to the cheaper half` : `is more than ${top}. It goes to the more expensive half`}.`, vars(['num', num]), scene({ now }), ask);
        if (low.list.length > high.list.length + 1) {
          const { top: moved, moves } = low.pop(); rec.count(moves + high.push(moved).moves);
          rec.note('min_heap.push(max_heap.top());', `The left side has two more than the right. Its top, ${arr[moved]}, changes over.`, vars(['num', num]), scene({ now, moved }));
        } else if (high.list.length > low.list.length) {
          const { top: moved, moves } = high.pop(); rec.count(moves + low.push(moved).moves);
          rec.note('max_heap.push(min_heap.top());', `The right side has more than the left. Its top, ${arr[moved]}, changes over.`, vars(['num', num]), scene({ now, moved }));
        }
        const even = low.list.length === high.list.length, middle = even ? (arr[low.list[0]] + arr[high.list[0]]) / 2 : arr[low.list[0]];
        middles.push(half(middle));
        rec.note(even ? 'return (max_heap.top() + min_heap.top()) / 2.0;' : 'return max_heap.top();', even ? `Both sides have ${low.list.length}. The middle price lies between the two tops: ${half(middle)}.` : `The left side has one more, so its top is the middle price: ${half(middle)}.`, vars(['num', num]), scene({ now, read: true }));
      });
      rec.note('double findMedian() const {', `The middle price was known after every new flat. It is ${middles.at(-1)} now.`, vars(), scene({ now: -1, read: true, done: true }));
      return rec.end(middles.join(' '));
    };

    const slow = ({ arr }) => {
      const rec = recorder({ arr }), sorted = [], middles = [], scene = more => ({ sorted: [...sorted], middles: [...middles], ...more });
      arr.forEach((num, now) => {
        sorted.push(now); rec.count();
        rec.note('m_sorted.push_back(num);', `Put ${num} at the end of the sorted list.`, [['num', num]], scene({ now }));
        for (let i = sorted.length - 1; i > 0 && arr[sorted[i - 1]] > num; i--) {
          [sorted[i - 1], sorted[i]] = [sorted[i], sorted[i - 1]]; rec.count();
          rec.note('std::swap(m_sorted[i - 1], m_sorted[i]);', `${arr[sorted[i]]} is more than ${num}. It has to move over.`, [['num', num], ['i', i]], scene({ now }));
        }
        const at = sorted.length >> 1, odd = sorted.length % 2 === 1;
        middles.push(half(odd ? arr[sorted[at]] : (arr[sorted[at - 1]] + arr[sorted[at]]) / 2));
        rec.note(odd ? 'return m_sorted[half];' : 'return (m_sorted[half - 1] + m_sorted[half]) / 2.0;', `Now the list is in order again. The middle price is ${middles.at(-1)}.`, [['num', num], ['half', at]], scene({ now, read: true }));
      });
      rec.note('auto findMedian() const -> double {', 'Every new flat was pushed to its place by hand.', [], scene({ now: -1, read: true, done: true }));
      return rec.end(middles.join(' '));
    };

    const picture = frame => {
      const { arr, low, high, sorted, middles, now, moved, read } = frame, n = arr.length, wide = Math.max(2 * EDGE + n * BOX, 560), middle_ = wide / 2;
      let body = '';
      const tone = at => at === moved ? INK.adr : at === now ? INK.val : PLAIN;
      if (sorted) {
        body += label('sortedWord', EDGE, 22, 'One sorted list', 'class="dim"');
        const mid = sorted.length >> 1, isMiddle = i => read && (i === mid && sorted.length % 2 || sorted.length % 2 === 0 && (i === mid || i === mid - 1));
        body += [...sorted.entries()].sort((a, b) => a[1] - b[1]).map(([i, at]) => tile(`flat${at}`, EDGE + i * BOX, 40, BOX - 6, 40, arr[at], isMiddle(i) ? INK.mem : tone(at), 'mono strong', isMiddle(i) ? 3 : 1.4)).join('');
      } else {
        const spot = (i, side) => { const depth = Math.floor(Math.log2(i + 1)), nth = i + 1 - 2 ** depth, broad = 224; return [middle_ + side * 142 - broad / 2 + broad * (nth + 0.5) / 2 ** depth, 76 + depth * 52]; };
        const ways = (list, side, id) => list.map((_, i) => { if (!i) return ''; const [x1, y1] = spot((i - 1) >> 1, side), [x2, y2] = spot(i, side); return `<path data-id="${id}${i}" d="M${x1} ${y1}L${x2} ${y2}" stroke="#b9b9c2" stroke-width="1.5"/>`; }).join('');
        body += `<rect data-id="lowSide" x="${middle_ - 262}" y="32" width="252" height="184" fill="#f3f6fc"/><rect data-id="highSide" x="${middle_ + 10}" y="32" width="252" height="184" fill="#f8f5fd"/>` + label('lowWord', middle_ - 142, 22, 'cheaper half', `${middle} class="dim"`) + label('highWord', middle_ + 142, 22, 'more expensive half', `${middle} class="dim"`);
        body += ways(low, -1, 'l') + ways(high, 1, 'h');
        const all = [...low.map((at, i) => [at, i, -1]), ...high.map((at, i) => [at, i, 1])].sort((a, b) => a[0] - b[0]);
        body += all.map(([at, i, side]) => { const [x, y] = spot(i, side), counts = read && i === 0 && (side < 0 || low.length === high.length); return tile(`flat${at}`, x - 24, y - 17, 48, 34, arr[at], counts ? INK.mem : at === now || at === moved ? tone(at) : side < 0 ? [INK.code[0], '#fff'] : [INK.reg[0], '#fff'], 'mono strong', counts ? 3 : 1.4); }).join('');
      }
      const y = sorted ? 112 : 236;
      body += label('inWord', EDGE, y + 14, 'Prices as they came in, and the middle price after each', 'class="dim"');
      body += arr.map((num, i) => { const came = middles.length > i || i === now; return `<g data-id="in${i}"${came ? '' : ' class="faint"'}><rect x="${EDGE + i * BOX}" y="${y + 24}" width="${BOX}" height="32" fill="${i === now ? INK.val[1] : came ? '#fff' : '#f4f4f6'}" stroke="#b9b9c2"/><text x="${EDGE + i * BOX + BOX / 2}" y="${y + 45}" ${middle} class="mono">${num}</text><text x="${EDGE + i * BOX + BOX / 2}" y="${y + 78}" ${middle} class="mono strong" fill="${INK.mem[0]}">${middles[i] ?? ''}</text></g>`; }).join('');
      return sheet(wide, y + 90, body);
    };

    addLesson('heaps', {
      steps, slow, picture,
      pattern: 'Two heaps', problem: 'What does a normal flat cost right now?',
      story: 'You are looking for a flat, and {new offers keep coming in}. After each one, you want to know {the middle price}: half of the flats are cheaper, and half cost more. You need it {after every offer}, not only in the evening.',
      first: 'Keep all prices in one sorted list. A new price has to be pushed to its place, and every more expensive one moves over by one. With a million prices, that can be a million moves for one offer.',
      clues: ['The data is never complete. Sorting once is not enough.', 'You do not need the whole order. You only need to know what is in the middle.', 'You ask again and again, so the answer must be ready at any moment.'],
      idea: 'Split the prices into a cheaper and a more expensive half. A heap keeps its most important entry on top, and the two tops are exactly the middle.',
      names: () => '', work: 'prices moved', roles: ['What keeps coming', 'The lower half', 'The upper half', 'What the tops tell you'],
      others: [['The flats: a normal price', 'Offers', 'Cheaper ones', 'More expensive ones', 'The middle price'], ['How long do visitors wait for our page?', 'Loading times', 'Fast ones', 'Slow ones', 'What a normal visitor sees'], ['A sensor that sometimes goes mad', 'Measurements', 'Low values', 'High values', 'A value that one mad number cannot spoil'], ['An online game: who plays in which league?', 'Points of new players', 'The weaker half', 'The stronger half', 'The border between the leagues']],
      history: 'In 1907 Francis Galton studied a competition at a country fair: what does this ox weigh? There were 787 guesses, from experts and from people who had no idea. Galton looked for the middle one and got 1,207 pounds. The truth was 1,198. A few wild guesses cannot move the middle, but they can spoil an average. The heap came in 1964: J. W. J. Williams invented it to sort numbers.',
      sources: [['Vox Populi, by Francis Galton', 'https://gwern.net/doc/statistics/prediction/1907-galton.pdf'], ['J. W. J. Williams and the heap', 'https://en.wikipedia.org/wiki/J._W._J._Williams']],
      breaks: 'A heap only gives you its top. If only the last 30 days should count, old prices have to leave, and they sit somewhere in the middle of a heap. Then you need a sorted tree, or notes about what to throw away later. And if no new data comes, just sort once.',
      examples: [['Prices are falling', { arr: [950, 870, 910, 760, 820, 700, 790, 640, 680] }], ['As in patterns.cpp', { arr: [3, 1, 5, 4] }], ['One wild price', { arr: [600, 640, 620, 999, 610, 650] }]],
      fields: [['arr', 'Prices, as they come in']],
      read: typed => { const { arr, error } = readList(typed.arr, { least: 1, most: 11 }); return error ? refuse(error) : { input: { arr } }; },
      write: ({ arr }) => ({ arr: arr.join(', ') }),
      grow: { say: 'offers, when prices keep falling', from: 10, to: 1e6, fast: n => n * Math.log2(n), slow: n => n * (n + 1) / 2 },
    });
  }

  {
    // K-way merge. A photo is [list, place in the list].
    const steps = ({ lists }) => {
      const value = ([list, at]) => lists[list][at], rec = recorder({ lists }), heap = heapOf((a, b) => value(a) < value(b)), album = [], phone = list => `phone ${list + 1}`;
      const scene = more => ({ waiting: heap.list.map(one => [...one]), album: album.map(one => [...one]), ...more }), vars = (...more) => [...more, ['min_heap.size()', heap.list.length], ['result.size()', album.length]];
      rec.note('std::vector<int> result;', 'Each phone has its photos in order of time. The number is the minute. We want one album, in order.', vars(), scene());
      lists.forEach((list, i) => { if (!list.length) return; rec.count(heap.push([i, 0]).compared); rec.note('min_heap.push({lists[i][0], i, 0});', `The first photo of ${phone(i)}, minute ${list[0]}, goes to the front.`, vars(['i', i]), scene({ now: [i, 0] })); });
      while (heap.list.length) {
        const front = heap.list.map(value), { top, compared } = heap.pop(), [list, at] = top, time = value(top);
        rec.count(compared); album.push(top);
        const ask = front.length > 1 ? { q: `At the front are the photos from minute ${front.toSorted((a, b) => a - b).join(', ')}. Which one goes into the album?`, right: `Minute ${Math.min(...front)}`, all: choose(`Minute ${Math.min(...front)}`, front.map(one => `Minute ${one}`)), why: 'It is the earliest of the front ones. Behind each of them are only later photos, so nothing earlier can be anywhere.' } : undefined;
        rec.note('result.push_back(val);', `Minute ${time} is the earliest one at the front. It goes into the album.`, vars(['val', time], ['list_idx', list], ['elem_idx', at]), scene({ now: top }), ask);
        if (at + 1 < lists[list].length) { rec.count(heap.push([list, at + 1]).compared); rec.note('min_heap.push({lists[list_idx][elem_idx + 1], list_idx, elem_idx + 1});', `${phone(list).replace('p', 'P')} sends its next photo to the front: minute ${lists[list][at + 1]}.`, vars(['val', time], ['list_idx', list], ['elem_idx', at]), scene({ now: [list, at + 1] })); }
        else rec.note('if (elem_idx + 1 < lists[list_idx].size()) {', `${phone(list).replace('p', 'P')} has no more photos.`, vars(['val', time], ['list_idx', list], ['elem_idx', at]), scene());
      }
      rec.note('return result;', `The album is complete: ${many(album.length, 'photo')}.`, vars(), scene({ done: true }));
      return rec.end(album.map(value).join(' '));
    };

    const slow = ({ lists }) => {
      const value = ([list, at]) => lists[list][at], rec = recorder({ lists }), pile = lists.flatMap((list, i) => list.map((_, at) => [i, at])), album = [];
      const scene = more => ({ pile: pile.map(one => [...one]), album: album.map(one => [...one]), ...more });
      rec.note('pile.insert(pile.end(), list.begin(), list.end());', 'Throw the photos of all phones onto one pile.', [['pile.size()', pile.length]], scene());
      while (pile.length) {
        let first = 0;
        for (let i = 1; i < pile.length; i++) {
          const better = value(pile[i]) < value(pile[first]), before = value(pile[first]);
          rec.count(); if (better) first = i;
          rec.note(better ? 'first = i;' : 'if (pile[i] < pile[first])', better ? `Minute ${value(pile[i])} is earlier than ${before}. Remember it.` : `Minute ${value(pile[i])} is not earlier than ${before}.`, [['i', i], ['first', first], ['pile.size()', pile.length]], scene({ now: pile[i], first: pile[first] }));
        }
        const [one] = pile.splice(first, 1);
        album.push(one);
        rec.note('result.push_back(pile[first]);', `Minute ${value(one)} is the earliest of the pile. It goes into the album.${pile.length ? ' Now look through the whole pile again.' : ''}`, [['first', first], ['pile.size()', pile.length]], scene({ now: one }));
      }
      rec.note('return result;', 'The pile is empty, and the album is complete.', [['result.size()', album.length]], scene({ done: true }));
      return rec.end(album.map(value).join(' '));
    };

    const PHONES = ['code', 'mem', 'reg', 'adr'];
    const picture = frame => {
      const { lists, waiting, album, pile, now, first } = frame, count = lists.flat().length, side = 48, left = 92, wide = Math.max(left + count * side + 10, 480), value = ([list, at]) => lists[list][at], same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
      const places = new Map(), frontY = 14 + lists.length * 46 + 14, albumY = waiting ? frontY + 66 : 30 + Math.ceil(count / Math.floor((wide - left) / side)) * 46 + 14, across = Math.floor((wide - left) / side);
      let body = '';
      if (waiting) body += lists.map((list, i) => label(`phone${i}`, 12, 14 + i * 46 + 25, `Phone ${i + 1}`, 'class="dim"') + list.map((_, at) => `<rect data-id="slot${i}-${at}" x="${left + at * side}" y="${14 + i * 46}" width="${side - 6}" height="38" fill="none" stroke="#dcdce2" stroke-dasharray="3 3"/>`).join('')).join('') + `<rect data-id="front" x="${left - 8}" y="${frontY - 8}" width="${lists.length * (side + 10) + 6}" height="54" fill="#fdf5f4" stroke="${INK.val[0]}" stroke-width="1.5"/>${label('frontWord', 12, frontY + 25, 'The front', 'class="strong"')}`;
      else body += label('pileWord', 12, 40, 'The pile', 'class="strong"');
      body += label('albumWord', 12, albumY + 25, 'The album', 'class="strong"') + `<path data-id="shelf" d="M${left - 4} ${albumY + 44}H${left + count * side}" stroke="#1a1a1a" stroke-width="1.5"/>`;
      lists.forEach((list, i) => list.forEach((_, at) => places.set(`${i}-${at}`, [left + at * side, 14 + i * 46])));
      waiting?.forEach((one, i) => places.set(one.join('-'), [left + i * (side + 10), frontY]));
      pile?.forEach((one, i) => places.set(one.join('-'), [left + i % across * side, 20 + Math.floor(i / across) * 46]));
      album.forEach((one, i) => places.set(one.join('-'), [left + i * side, albumY]));
      const wrong = i => i > 0 && value(album[i]) < value(album[i - 1]);
      lists.forEach((list, i) => list.forEach((_, at) => { const one = [i, at], [x, y] = places.get(one.join('-')), nth = album.findIndex(other => same(other, one)), tone = INK[PHONES[i]], marked = same(one, now) || same(one, first); body += tile(`photo${i}-${at}`, x, y, side - 6, 38, list[at], wrong(nth) ? INK.val : [marked ? INK.val[0] : tone[0], tone[1]], 'mono strong', marked ? 3 : 1.3); }));
      return sheet(wide, albumY + 54, body);
    };

    const parse = text => text.split(/[/|]/).map(part => part.trim() === '' ? [] : numbersIn(part));
    addLesson('merge', {
      steps, slow, picture, truth: ({ lists }) => lists.flat().sort((a, b) => a - b).join(' '),
      pattern: 'K-way merge', problem: 'How do three phones make one wedding album?',
      story: 'Three friends took photos at your wedding. {On each phone}, the photos are {already in order} of time. You want {one album} with all of them, in order too.',
      first: 'Throw all photos onto one pile. Look through the whole pile for the earliest one, put it into the album, and look through the whole pile again.',
      clues: ['There are several lists. With only two, the same idea works without a heap.', 'This is the present: somebody has sorted for you. The earliest photo of a phone is always its first one.', 'The next photo of the album can only be one of the first photos. So compare three, not all.'],
      idea: 'Only the first photo of each phone can be next. Keep these in a small heap, take the earliest, and let the same phone send its next one.',
      work: 'photos compared', roles: ['The sorted lists', 'At the front', 'You take'],
      others: [['The wedding album', 'Photos of each phone', 'The next photo of each phone', 'The earliest'], ['What happened on our 20 servers?', 'The log file of each server', 'The next line of each file', 'The oldest line'], ['Sorting more data than fits into memory', 'Sorted pieces on the disk', 'The first number of each piece', 'The smallest'], ['Your news page', 'The posts of each friend', 'The newest of each friend', 'The newest of all'], ['The cheapest flights of all airlines', 'Each airline, sorted by price', 'The cheapest of each airline', 'The cheapest of all']],
      history: 'In 1937 IBM built a machine that did only this. The American Social Security had just started, and it had to keep millions of punched cards in order. The Type 77 collator took two sorted stacks of cards, compared the card on top of each, and made one sorted stack, with up to 480 cards a minute.',
      sources: [['The IBM 077 collator', 'https://www.ibm.com/history/077-collator'], ['The Type 77, at the Computer History Museum', 'https://www.computerhistory.org/revolution/punched-cards/2/8/73']],
      breaks: 'Every single list must be in order. If the clock of one phone is wrong, or its photos are mixed up, an early photo hides behind a late one. The pattern never looks behind the first photo, so it does not notice.',
      broken: { lists: [[1, 9, 2], [3, 4, 10]] },
      examples: [['Three phones', { lists: [[3, 18, 25, 60], [5, 20, 41], [1, 12, 30, 33]] }], ['As in patterns.cpp', { lists: [[1, 4, 7], [2, 5, 8], [3, 6, 9]] }], ['One after the other', { lists: [[1, 2, 3], [10, 11, 12], [20, 21]] }]],
      fields: [['lists', 'Photos of each phone (/ between phones)']],
      read: typed => {
        const lists = parse(typed.lists);
        if (lists.some(list => list === null)) return refuse('Type whole numbers with commas between them, and a / between two phones.');
        if (lists.length > 4 || lists.some(list => list.length > 5)) return refuse('At most 4 phones with 5 photos each.');
        if (!lists.flat().length) return refuse('There must be at least one photo.');
        if (lists.flat().some(value => value < 0 || value > 999)) return refuse('Use minutes from 0 to 999.');
        const ordered = lists.map(list => list.toSorted((a, b) => a - b));
        return { input: { lists: ordered }, hint: String(ordered) === String(lists) ? '' : 'The photos of each phone were sorted for you. The pattern needs that.' };
      },
      write: ({ lists }) => ({ lists: lists.map(list => list.join(', ')).join(' / ') }),
      grow: { say: 'photos on 100 phones', from: 200, to: 1e6, fast: n => n * 3 * Math.log2(100), slow: n => n * (n - 1) / 2 },
    });
  }
}

{
  // Merge intervals. A span is [start, end], and `order` holds the places in the first list.
  const written = blocks => blocks.map(([from, to]) => `${from}-${to}`).join(', ');

  const steps = ({ spans }) => {
    const rec = recorder({ spans }), order = spans.map((_, i) => i), blocks = [];
    const scene = more => ({ order: [...order], blocks: blocks.map(block => [...block]), ...more }), text = ([from, to]) => `${from} to ${to}`;
    rec.note('if (intervals.empty())', 'Each bar is one lifeguard. When is the pool watched without a gap?', [], scene({ here: -1 }));
    let compared = 0;
    for (let i = 1; i < order.length; i++) for (let j = i; j > 0; j--) { compared++; if (spans[order[j]][0] >= spans[order[j - 1]][0]) break; [order[j], order[j - 1]] = [order[j - 1], order[j]]; }
    rec.count(compared);
    rec.note('std::sort(intervals.begin()', 'Sort the shifts by their start. Now a shift can only touch the block that is open at the moment.', [], scene({ here: -1 }));
    blocks.push([...spans[order[0]]]);
    rec.note('merged.push_back(intervals[0]);', `The first shift, ${text(blocks[0])}, opens the first block.`, [['last.end', blocks[0][1]]], scene({ here: 0 }));
    for (let i = 1; i < order.length; i++) {
      const [from, to] = spans[order[i]], last = blocks.at(-1), end = last[1], joins = from <= end;
      rec.count();
      const answers = [`It joins the block, which then ends at ${Math.max(end, to)}`, 'It opens a new block'];
      const ask = { q: `The block is open until ${end}. The next shift is ${text([from, to])}. What happens?`, right: answers[joins ? 0 : 1], all: answers, why: joins ? `It starts at ${from}, and at that time somebody is still there. ${to > end ? `So the pool is watched until ${to}.` : `But it ends before ${end}, so nothing gets longer.`}` : `It starts at ${from}, but the last lifeguard left at ${end}. Between ${end} and ${from}, nobody is there. All later shifts start even later, so this block is complete.` };
      if (joins) last[1] = Math.max(end, to); else blocks.push([from, to]);
      rec.note(joins ? 'last.end = std::max(last.end, intervals[i].end);' : 'merged.push_back(intervals[i]);', joins ? `${from} is not after ${end}, so the two touch. The block now ends at ${last[1]}.` : `${from} is after ${end}. There is a gap, so a new block starts.`, [['i', i], ['intervals[i].start', from], ['last.end', blocks.at(-1)[1]]], scene({ here: i }), ask);
    }
    rec.note('return merged;', `The pool is watched in ${many(blocks.length, 'block')}: ${blocks.map(text).join(', and ')}.`, [['merged.size()', blocks.length]], scene({ here: -1, done: true }));
    return rec.end(written(blocks));
  };

  const slow = ({ spans: first }) => {
    const rec = recorder({ spans: first }), spans = first.map((span, i) => ({ span: [...span], from: [i] })), scene = more => ({ groups: spans.map(({ span, from }) => ({ span: [...span], from: [...from] })), ...more });
    rec.note('for (std::size_t i = 0; i < spans.size(); ++i) {', 'Compare each shift with every other one.', [['spans.size()', spans.length]], scene());
    for (let i = 0; i < spans.length; i++) for (let other = i + 1; other < spans.length; other++) {
      const [one, two] = [spans[i].span, spans[other].span], touch = one[0] <= two[1] && two[0] <= one[1], names = `${one.join(' to ')} and ${two.join(' to ')}`;
      rec.count();
      if (!touch) { rec.note('if (spans[i].start <= spans[other].end && spans[other].start <= spans[i].end) {', `${names} do not touch. Try the next pair.`, [['i', i], ['other', other]], scene({ one: spans[i].from, two: spans[other].from })); continue; }
      spans[i] = { span: [Math.min(one[0], two[0]), Math.max(one[1], two[1])], from: [...spans[i].from, ...spans[other].from] };
      spans.splice(other, 1);
      rec.note('i = other = 0;', `${names} touch. Join them to ${spans[i].span.join(' to ')}. It may touch an earlier one now, so begin again.`, [['i', 0], ['other', 0], ['spans.size()', spans.length]], scene({ one: spans[i].from }));
      i = 0; other = 0;
    }
    rec.note('return spans;', 'No two of them touch any more.', [['spans.size()', spans.length]], scene({ done: true }));
    return rec.end(written(spans.map(({ span }) => span)));
  };

  const picture = frame => {
    const { spans, order, blocks, here: at, groups, one, two, done } = frame, n = spans.length, night = spans.some(([from, to]) => to < from), low = night ? 0 : Math.min(...spans.map(span => span[0])), high = night ? 24 : Math.max(...spans.map(span => span[1]), low + 1), left = 24, broad = 640, unit = broad / (high - low), x = hour => left + (hour - low) * unit, line = 34, top = 34, end = top + n * line + 12, wide = broad + 2 * left;
    let body = '';
    const step = [1, 2, 5, 10, 20, 50, 100, 200].find(size => (high - low) / size <= 17);
    for (let hour = Math.ceil(low / step) * step; hour <= high; hour += step) body += `<path data-id="hour${hour}" d="M${x(hour)} ${top - 8}V${end + 44}" stroke="#ececf0"/>${label(`h${hour}`, x(hour), 18, hour, `${middle} class="dim small"`)}`;
    const bar = (id, [from, to], y, tone, bold) => to < from ? bar(`${id}a`, [from, high], y, tone, bold) + bar(`${id}b`, [low, to], y, tone, bold) : `<g data-id="${id}"><rect x="${x(from)}" y="${y}" width="${Math.max(3, (to - from) * unit)}" height="26" fill="${tone[1]}" stroke="${tone[0]}" stroke-width="${bold ? 3 : 1.4}"/><text x="${x(from) + Math.max(3, (to - from) * unit) / 2}" y="${y + 18}" ${middle} class="mono small strong">${(to - from) * unit > 40 ? `${from}-${to}` : ''}</text></g>`;
    const rowOf = i => order ? order.indexOf(i) : i;
    body += spans.map((span, i) => { const row = rowOf(i), tone = order ? (row === at ? INK.val : at >= 0 && row < at || done ? INK.mem : PLAIN) : one?.includes(i) ? INK.val : two?.includes(i) ? INK.code : done ? INK.mem : PLAIN; return bar(`span${i}`, span, top + row * line, tone, row === at || one?.includes(i) || two?.includes(i)); }).join('');
    const shown = blocks ?? groups.map(({ span }) => span).toSorted((a, b) => a[0] - b[0]);
    body += shown.map((block, i) => bar(`block${i}`, block, end + 8, INK.adr, i === shown.length - 1 && blocks && !done)).join('');
    if (blocks) body += blocks.slice(1).map((block, i) => { const from = blocks[i][1], gap = (block[0] - from) * unit; return `<g data-id="gap${i}"><path d="M${x(from) + 3} ${end + 21}H${x(block[0]) - 3}" stroke="${INK.val[0]}" stroke-width="2" stroke-dasharray="4 4"/>${gap > 60 ? `<text x="${x(from) + gap / 2}" y="${end + 14}" ${middle} fill="${INK.val[0]}" class="small">nobody</text>` : ''}</g>`; }).join('');
    if (blocks?.length && at >= 0) body += `<path data-id="edge" d="M${x(blocks.at(-1)[1])} ${top - 6}V${end + 40}" stroke="${INK.adr[0]}" stroke-width="2" stroke-dasharray="6 4"/>`;
    body += label('sum', left, end + 62, blocks ? 'Green: the pool is watched' : 'Green: the list so far', `fill="${INK.adr[0]}" class="strong small"`);
    return sheet(wide, end + 72, body);
  };

  const honest = ({ spans }) => {
    const sorted = spans.map(([from, to]) => [from, to < from ? to + 24 : to]).sort((a, b) => a[0] - b[0]), out = [];
    for (const [from, to] of sorted) if (out.length && from <= out.at(-1)[1]) out.at(-1)[1] = Math.max(out.at(-1)[1], to); else out.push([from, to]);
    return written(out.map(([from, to]) => [from, to > 24 ? to - 24 : to]));
  };

  addLesson('intervals', {
    steps, slow, picture, truth: honest,
    agrees: (_, quick, plain) => String(quick.split(', ').sort()) === String(plain.split(', ').sort()),
    pattern: 'Merge intervals', problem: 'When is the pool without a lifeguard?',
    story: 'A pool may open only while a lifeguard is there. Each of them wrote down {from when to when} they can come. {Some shifts overlap}, and some leave a gap. When is the pool watched {without a gap}?',
    first: 'Compare each shift with every other one. When two of them touch, join them and begin again, because the longer shift may touch another one now.',
    clues: ['Each thing has a start and an end. It does not matter if it is time, meters or bytes.', 'Things that overlap can become one. In the end, only the outer borders matter.', 'You want the blocks, or the gaps between them. Both come from the same list.'],
    idea: 'Sort by the start. Then go through once: each shift either touches the open block, or it starts a new one.',
    work: 'shifts compared', roles: ['The spans', 'Joined when', 'The gaps are'],
    others: [['The pool: when is it watched?', 'Shifts', 'One starts before the other ends', 'Hours without a lifeguard'], ['When does our team have time?', 'Meetings of all people', 'They overlap', 'Free time for a meeting'], ['A download in many parts', 'First to last byte of each part', 'The parts touch', 'What still has to be loaded'], ['Where is this road closed?', 'Building sites, by kilometer', 'They touch', 'Free sections'], ['Reading a long DNA from short pieces', 'The place of each piece', 'The pieces overlap', 'Parts that nobody has read']],
    history: 'In 1959 Seymour Benzer wanted to know the shape of a gene: a line, or something with branches? Nobody could see it. But he had many mutants of a virus, each with a piece missing, and he could test one thing: do two of the missing pieces overlap? He compared 145 mutants. All overlaps fitted to pieces on one single line. His work also started a field of mathematics, the study of interval graphs.',
    sources: [['On the topology of the genetic fine structure, 1959', 'https://ic.unicamp.br/~meidanis/courses/mo640/2005s1/textos/Benzer-1959.pdf']],
    breaks: 'The end must come after the start. A night shift from 22 to 2 breaks this rule, and the pattern loses the hours after midnight. Write 26 in place of 2, or cut the shift in two. The blocks also hide how many people are there at once. To know that, count every start as +1 and every end as -1.',
    broken: { spans: [[14, 18], [22, 2], [20, 23]] },
    examples: [['A day at the pool', { spans: [[8, 10], [13, 15], [18, 19], [16, 17], [9, 11], [14, 16], [19, 21]] }], ['As in patterns.cpp', { spans: [[1, 3], [2, 6], [8, 10], [15, 18]] }], ['One long shift', { spans: [[12, 14], [8, 20], [9, 10], [17, 19]] }]],
    fields: [['spans', 'Shifts, from-to']],
    read: typed => {
      const parts = typed.spans.split(/[,;]/).map(part => part.trim()).filter(Boolean), spans = parts.map(part => /^(\d{1,3})\s*-\s*(\d{1,3})$/.exec(part)?.slice(1).map(Number));
      if (!spans.length || spans.includes(undefined)) return refuse('Type shifts like 8-11, with commas between them.');
      if (spans.length > 8) return refuse('At most 8 shifts, so that the picture stays readable.');
      return spans.some(([from, to]) => to <= from) ? refuse('Every shift must end after it starts. What happens otherwise? See "When it fails" below.') : { input: { spans } };
    },
    write: ({ spans }) => ({ spans: written(spans) }),
    grow: { say: 'shifts that never touch', from: 10, to: 1e6, fast: n => n * Math.log2(n) + n, slow: n => n * (n - 1) / 2 },
  });
}

{
  // Trie. A node is named by the letters that lead to it, so the root is the empty text.
  const steps = ({ words, prefix }) => {
    const rec = recorder({ words, prefix }), nodes = new Set(['']), ends = new Set();
    const scene = more => ({ nodes: [...nodes], ends: [...ends], ...more });
    rec.note('void insert(const std::string& word) {', 'First we build the tree, letter by letter. This happens once, long before anybody types, so it is not counted here.', [], scene({ path: '' }));
    for (const word of words) {
      let shared = 0;
      while (shared < word.length && nodes.has(word.slice(0, shared + 1))) shared++;
      for (let at = shared; at < word.length; at++) nodes.add(word.slice(0, at + 1));
      ends.add(word);
      rec.note(shared < word.length ? 'curr->children[ch] = std::make_unique<TrieNode>();' : 'curr->is_end = true;', `"${word}": ${shared === 0 ? 'nothing begins like this yet. Every letter is new.' : shared === word.length ? 'all its letters are there already. Only mark that a word ends here.' : `"${word.slice(0, shared)}" is there already. Only "${word.slice(shared)}" is new.`}`, [['word', word]], scene({ path: word, fresh: shared }));
    }
    rec.note('TrieNode* curr = root.get();@1', `The tree is ready. Now somebody types "${prefix}". Is there a word that starts like this? Begin at the top.`, [['prefix', prefix]], scene({ path: '', typed: 0 }));
    for (let at = 0; at < prefix.length; at++) {
      const next = prefix.slice(0, at + 1), there = nodes.has(next), ch = prefix[at];
      rec.count();
      const ask = { q: `We are ${at ? `at "${prefix.slice(0, at)}"` : 'at the top'}. The next letter is "${ch}". What do we have to look at?`, right: `Only the branches that leave ${at ? 'this letter' : 'the top'}`, all: [`Only the branches that leave ${at ? 'this letter' : 'the top'}`, 'All words in the tree', 'All words of the same length'], why: at ? `Every word that starts with "${prefix.slice(0, at)}" is below this point, and nothing else is.` : 'The first letter splits all words into groups, and each group has a branch of its own.' };
      if (!there) { rec.note('return false;', `There is no branch with "${ch}". So no word starts with "${prefix}". We know it after ${many(at + 1, 'letter')}.`, [['prefix', prefix], ['ch', ch]], scene({ path: prefix.slice(0, at), typed: at, missing: ch, done: true }), at < 2 ? ask : undefined); return rec.end(false); }
      rec.note('curr = curr->children.at(ch).get();', `There is a branch with "${ch}". Follow it to "${next}".`, [['prefix', prefix], ['ch', ch]], scene({ path: next, typed: at + 1 }), at < 2 ? ask : undefined);
    }
    const below = [...ends].filter(word => word.startsWith(prefix));
    rec.note('return true;', `Yes. Every word below this point starts with "${prefix}": ${below.join(', ')}. That is your list of suggestions.`, [['prefix', prefix]], scene({ path: prefix, typed: prefix.length, below: true, done: true }));
    return rec.end(true);
  };

  const slow = ({ words, prefix }) => {
    const rec = recorder({ words, prefix });
    for (const [nth, word] of words.entries()) {
      let same = 0;
      for (;;) {
        if (same === prefix.length || same === word.length) break;
        const hit = word[same] === prefix[same];
        rec.count();
        rec.note(hit ? '++same;' : 'std::size_t same = 0;', hit ? `"${word}": letter ${same + 1} is "${word[same]}". That fits.` : `"${word}": letter ${same + 1} is "${word[same]}", not "${prefix[same]}". Take the next word.`, [['word', word], ['same', hit ? same + 1 : same]], { nth, same, hit });
        if (!hit) break;
        same++;
      }
      if (same === prefix.length) { rec.note('return true;', `"${word}" starts with "${prefix}".`, [['word', word], ['same', same]], { nth, same, found: true, done: true }); return rec.end(true); }
    }
    rec.note('return false;', `Every word was checked. None starts with "${prefix}".`, [], { nth: words.length, same: 0, done: true });
    return rec.end(false);
  };

  const picture = frame => {
    const { words, prefix, nodes, ends, path, fresh, typed, missing, below, nth, same, hit, found } = frame;
    if (!nodes) {
      const cell = 28;
      let body = label('typed', 14, 26, `typed: ${prefix}`, 'class="value"');
      body += words.map((word, row) => [...word].map((ch, at) => { const here = row === nth, tone = here && at === same && hit === false ? INK.val : here && (at < same || at === same && hit) ? INK.adr : row < nth ? FAINT : PLAIN; return `<g data-id="w${row}-${at}"${row < nth ? ' class="faint"' : ''}><rect x="${14 + at * cell}" y="${46 + row * 34}" width="${cell - 2}" height="28" fill="${tone[1]}" stroke="${tone[0]}" stroke-width="${here && at === same && !found ? 2.5 : 1.2}"/><text x="${14 + at * cell + cell / 2 - 1}" y="${65 + row * 34}" ${middle} class="mono strong">${safeText(ch)}</text></g>`; }).join('')).join('');
      return sheet(Math.max(14 + Math.max(...words.map(word => word.length)) * cell + 14, 320), 54 + words.length * 34, body);
    }
    // The place of every node comes from the whole tree, so that nothing moves while it grows.
    const whole = [...new Set(words.flatMap(word => Array.from({ length: word.length + 1 }, (_, i) => word.slice(0, i))))], kids = node => whole.filter(other => other.length === node.length + 1 && other.startsWith(node)), spot = {}, side = 62, down = 52;
    let column = 0;
    const visit = node => { const below_ = kids(node); below_.forEach(visit); spot[node] = [below_.length ? (spot[below_[0]][0] + spot[below_.at(-1)][0]) / 2 : column++, node.length]; };
    visit('');
    const where = node => [30 + spot[node][0] * side + 14, 64 + spot[node][1] * down], deepest = Math.max(...whole.map(node => node.length)), wide = Math.max(60 + column * side, 420);
    const on = node => typed === undefined ? fresh !== undefined && path.startsWith(node) : path.startsWith(node), under = node => below && node.startsWith(path);
    let body = typed === undefined ? label('typed', 14, 26, path ? `insert: ${path}` : 'an empty tree', 'class="value"') : `<g data-id="typed"><rect x="14" y="6" width="${40 + prefix.length * 14}" height="30" fill="#fff" stroke="#1a1a1a" stroke-width="1.5"/>${[...prefix].map((ch, i) => `<text x="${24 + i * 14}" y="27" class="mono big strong" fill="${i < typed ? INK.adr[0] : missing && i === typed ? INK.val[0] : '#767680'}">${safeText(ch)}</text>`).join('')}</g>`;
    body += nodes.filter(node => node).map(node => { const [x1, y1] = where(node.slice(0, -1)), [x2, y2] = where(node), hot = on(node), isNew = typed === undefined && hot && node.length > fresh, color = isNew ? INK.val[0] : hot || under(node) ? INK.adr[0] : '#b9b9c2'; return `<path data-id="way${safeText(node)}" d="M${x1} ${y1}L${x2} ${y2}" stroke="${color}" stroke-width="${hot || under(node) ? 3 : 1.4}"/>`; }).join('');
    body += nodes.map(node => { const [x, y] = where(node), hot = on(node), isNew = typed === undefined && hot && node.length > fresh, tone = isNew ? INK.val : hot || under(node) ? INK.adr : PLAIN; return `<g data-id="node${safeText(node)}"><circle cx="${x}" cy="${y}" r="${node ? 15 : 6}" fill="${node ? tone[1] : '#1a1a1a'}" stroke="${node ? tone[0] : '#1a1a1a'}" stroke-width="${hot ? 2.5 : 1.3}"/>${ends.includes(node) ? `<circle cx="${x}" cy="${y}" r="19" fill="none" stroke="${tone[0]}" stroke-width="1.3"/>` : ''}${node ? `<text x="${x}" y="${y + 5}" ${middle} class="mono strong">${safeText(node.at(-1))}</text>` : ''}</g>`; }).join('');
    if (missing) { const [x, y] = where(path); body += `<g data-id="missing"><circle cx="${x + 46}" cy="${y + 4}" r="15" fill="#fff" stroke="${INK.val[0]}" stroke-width="2" stroke-dasharray="4 3"/><text x="${x + 46}" y="${y + 9}" ${middle} fill="${INK.val[0]}" class="mono strong">${safeText(missing)}</text></g>`; }
    body += label('key', 14, 64 + deepest * down + 38, 'A double ring: a word ends here', 'class="dim small"');
    return sheet(wide, 64 + deepest * down + 48, body);
  };

  addLesson('trie', {
    steps, slow, picture, truth: ({ words, prefix }) => words.some(word => word.toLowerCase().startsWith(prefix.toLowerCase())),
    pattern: 'Trie', problem: 'How does a search box know what I want to type?',
    story: 'You type into a search box, and after {each letter} it shows words that {start with} what you have typed. It knows {a million words}, and it must answer before you press the next key.',
    first: 'Go through all words and compare their first letters with what was typed. For each new letter, go through all words again.',
    clues: ['The question comes in small pieces, and the answer to the last piece helps with the next one.', 'Only the beginning counts. Words with the same beginning can share it.', 'There are many words, but they stay the same. So it pays to prepare something once.'],
    idea: 'Store the words as a tree of letters. Each letter you type is one step down, and everything below you is a suggestion.',
    work: 'letters compared', roles: ['The words', 'One step', 'What you find'],
    others: [['The search box', 'All known words', 'The next letter', 'Suggestions'], ['Which country is calling?', '+33, +351, +49', 'The next digit', 'The country'], ['Where does this packet go on the Internet?', 'Addresses of networks', 'The next bit', 'The longest address that fits'], ['Is this word spelled right?', 'A dictionary', 'The next letter', 'Does a word end here?'], ['A word game', 'All allowed words', 'The next tile', 'Can this still become a word?']],
    history: 'Ren\u00E9 de la Briandais described this tree in 1959, and Edward Fredkin gave it its name in 1960. He took it from the middle of the word "retrieval", which means getting something back. So he said it like "tree". But then nobody could hear which of the two you meant, and today many people say "try".',
    sources: [['Trie, in the NIST dictionary of algorithms', 'https://xlinux.nist.gov/dads/HTML/trie.html'], ['Trie', 'https://en.wikipedia.org/wiki/Trie']],
    breaks: 'Letters must be exactly the same. To a computer, "B" and "b" are two different letters, so change everything to small letters first. Only the beginning counts: "lin" does not find Berlin. And the tree needs much more memory than a list, because every letter becomes a box of its own.',
    broken: { words: ['Berlin', 'Bern', 'Bonn'], prefix: 'ber' },
    examples: [['A search box', { words: ['tea', 'ten', 'team', 'to', 'inn', 'in', 'card', 'care', 'cat'], prefix: 'car' }], ['As in patterns.cpp', { words: ['algorithm'], prefix: 'algo' }], ['Nothing starts like this', { words: ['tea', 'ten', 'to', 'card', 'cat'], prefix: 'cup' }]],
    fields: [['words', 'Words'], ['prefix', 'Typed']],
    read: typed => {
      const words = [...new Set(typed.words.toLowerCase().split(/[\s,;]+/).filter(Boolean))], prefix = typed.prefix.trim().toLowerCase();
      if (!words.length || words.some(word => !/^[a-z]{1,10}$/.test(word))) return refuse('Type words with up to 10 letters from a to z, and commas between them.');
      if (words.length > 10) return refuse('At most 10 words, so that the picture stays readable.');
      if (!/^[a-z]{1,10}$/.test(prefix)) return refuse('Type 1 to 10 letters into "Typed".');
      return { input: { words, prefix }, hint: /[A-Z]/.test(typed.words + typed.prefix) ? 'All letters were made small. See "When it fails" below.' : '' };
    },
    write: ({ words, prefix }) => ({ words: words.join(', '), prefix }),
    grow: { say: 'words, when you type 6 letters', from: 10, to: 1e6, fast: () => 6, slow: n => n },
  });
}
