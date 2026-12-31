// Patterns for a row of things: monotonic stack, single number, cyclic sort and flipped bits.

{
  // Monotonic stack
  const letter = i => String.fromCharCode(65 + i), floors = count => many(count, 'floor');

  const steps = ({ arr }) => {
    const rec = recorder({ arr }), stack = [], result = arr.map(() => -1);
    const scene = more => ({ stack: [...stack], result: [...result], ...more });
    rec.note('std::vector<int> result(arr.size(), -1);', 'Which house takes away the view of each house? At first, no house has an answer. That is what -1 stands for.', [['s.size()', 0]], scene({ i: -1 }));
    arr.forEach((high, i) => {
      const vars = () => [['i', i], ['arr[i]', high], ['s.size()', stack.length]];
      let ask, asked = false;
      while (stack.length) {
        const top = stack.at(-1), taller = arr[top] < high, answers = [`House ${letter(top)} loses its view and leaves the pile`, `House ${letter(i)} joins the pile, on top of ${letter(top)}`];
        rec.count();
        ask = asked ? undefined : { q: `Next comes house ${letter(i)}, with ${floors(high)}. On top of the pile is house ${letter(top)}, with ${floors(arr[top])}. What happens first?`, right: answers[taller ? 0 : 1], all: answers, why: taller ? `${high} is more than ${arr[top]}. All houses between the two are lower and have left the pile already, so ${letter(i)} is the first one that is in the way.` : `${high} is not more than ${arr[top]}. Every house deeper in the pile is at least as tall as ${letter(top)}, so nobody else needs to be asked.` };
        asked = true;
        if (!taller) break;
        stack.pop(); result[top] = high;
        rec.note('result[s.top()] = arr[i];', `House ${letter(i)} is taller than ${letter(top)}. So the answer for ${letter(top)} is ${high}, and ${letter(top)} leaves the pile.`, vars(), scene({ i, just: top }), ask);
        ask = undefined;
      }
      const under = stack.at(-1);
      stack.push(i);
      rec.note('s.push(i);', under === undefined ? `The pile is empty. House ${letter(i)} still sees the sea, so it goes on the pile.` : `House ${letter(i)} is not taller than ${letter(under)}, so ${letter(under)} keeps its view. ${letter(i)} goes on top of the pile.`, vars(), scene({ i }), ask);
    });
    rec.note('return result;', `The street ends at the sea. ${stack.length === 1 ? `House ${letter(stack[0])} is still on the pile: nothing is in its way.` : `Houses ${stack.map(letter).join(', ')} are still on the pile: nothing is in their way.`} The answer stays -1.`, [['s.size()', stack.length]], scene({ i: arr.length, done: true }));
    return rec.end(result.join(' '));
  };

  const slow = ({ arr }) => {
    const rec = recorder({ arr }), result = arr.map(() => -1), scene = more => ({ result: [...result], ...more });
    for (let i = 0; i < arr.length; i++) for (let other = i + 1; other < arr.length; other++) {
      const hit = arr[other] > arr[i], vars = [['i', i], ['other', other]];
      rec.count();
      if (hit) result[i] = arr[other];
      rec.note(hit ? 'result[i] = arr[other];' : 'if (arr[other] > arr[i]) {', hit ? `House ${letter(other)} is taller than ${letter(i)}. The answer for ${letter(i)} is ${arr[other]}.` : `Walk from ${letter(i)} toward the sea: ${letter(other)} is not taller. Go on.${other === arr.length - 1 ? ' That was the last one, so the view is free.' : ''}`, vars, scene({ i, look: other, just: hit ? i : undefined }));
      if (hit) break;
    }
    rec.note('return result;', 'Every house has walked down the street. Done.', [], scene({ i: arr.length, done: true }));
    return rec.end(result.join(' '));
  };

  const picture = frame => {
    const { arr, i, stack, result, look, just, done } = frame, n = arr.length, ground = Math.max(196, 44 + n * 22), most = Math.max(...arr), x = at => EDGE + at * BOX, roof = at => ground - 22 - arr[at] / most * 112, sea = x(n) + 6, pile = sea + 92;
    let body = label('goal', EDGE, 22, 'The next taller house takes the view', 'class="dim"');
    body += arr.map((high, at) => { const [line, wash] = at === i ? INK.val : at === look ? INK.code : stack?.includes(at) ? INK.mem : done && result[at] < 0 ? INK.adr : PLAIN; return `<g data-id="house${at}"><rect x="${x(at) + 6}" y="${roof(at)}" width="${BOX - 12}" height="${ground - roof(at)}" fill="${wash}" stroke="${line}"/><path d="M${x(at) + 2} ${roof(at)}h${BOX - 4}" stroke="${line}" stroke-width="4"/><text x="${x(at) + BOX / 2}" y="${ground - 7}" ${middle} class="mono big">${high}</text><text x="${x(at) + BOX / 2}" y="${ground + 19}" ${middle} class="dim">${letter(at)}</text><text x="${x(at) + BOX / 2}" y="${ground + 45}" ${middle} class="mono${at === just ? ' strong' : ''}" fill="${at === just ? INK.val[0] : result[at] < 0 && !done ? '#767680' : '#1a1a1a'}">${result[at]}</text></g>`; }).join('');
    body += `<path data-id="ground" d="M${EDGE - 6} ${ground}H${sea}" stroke="#1a1a1a" stroke-width="2"/><rect data-id="sea" x="${sea}" y="${ground - 10}" width="70" height="18" fill="${INK.code[1]}" stroke="${INK.code[0]}"/>${label('seaWord', sea + 35, ground + 24, 'the sea', `${middle} fill="${INK.code[0]}"`)}${label('row', sea, ground + 45, 'answers', 'class="dim small"')}`;
    if (just !== undefined || look !== undefined) { const from = look === undefined ? just : i, to = look ?? i, y = Math.round(roof(from)) + 9; body += pointer('view', [x(from) + BOX - 6, y], [x(to) + 6, y], INK.val[0], { width: 2.5, dash: true }); }
    if (stack) body += label('pile', pile, 22, 'The pile: still see the sea', 'class="dim"') + stack.map((at, deep) => tile(`p${at}`, pile, ground - 22 - deep * 22, 104, 20, `${letter(at)}: ${floors(arr[at])}`, at === i ? INK.val : INK.mem, 'small')).join('');
    return sheet(stack ? pile + 178 : sea + 76, ground + 56, body);
  };

  addLesson('stack', {
    steps, slow, picture,
    pattern: 'Monotonic stack', problem: 'Which house blocks the view of the sea?',
    story: 'A street runs straight down to the sea. Every house looks over the roofs of all lower houses. {For each house}, find {the next} house on the way to the sea that is {taller}. It takes away the view.',
    first: 'Start at each house and walk down the street until a taller one comes. If the houses get lower toward the sea, every walk goes all the way to the end.',
    clues: ['You want an answer for each thing, not one answer for all.', 'It is the nearest one that counts. So go through the row once, and the first match is the right one.', '"Larger" or "smaller" decides. A tall newcomer answers all lower ones that wait. They will never matter again.'],
    idea: 'Keep all houses without an answer on a pile. A new house removes every lower one from the top, and is the answer for each of them.',
    work: 'houses compared', roles: ['The row', 'You look for', 'Who waits', 'What ends the waiting'],
    others: [['The street: who blocks the view?', 'Houses', 'The next taller house', 'Houses that see the sea so far', 'A taller house'], ['How many days until it gets warmer?', 'Days', 'The next warmer day', 'Days without a warmer one so far', 'A warmer day'], ['When is my share worth more than today?', 'Prices by day', 'The next higher price', 'Prices not beaten so far', 'A higher price'], ['2 + 3 * 4: what is calculated first?', 'The signs', 'The next sign that is not stronger', 'Signs that wait for their right side', 'A sign that is not stronger'], ['The largest poster that fits on a skyline', 'Towers', 'The next lower tower', 'Towers where a poster may still get wider', 'A lower tower']],
    history: 'How does a computer read 2 + 3 * 4? In 1961 Edsger Dijkstra published a method. Each sign waits on a stack until a sign comes that is not stronger. Then all the stronger ones leave the stack at once and are calculated. It is called the shunting yard, after the place where railway cars wait on a side track.',
    sources: [['The shunting yard algorithm', 'https://en.wikipedia.org/wiki/Shunting_yard_algorithm']],
    breaks: 'The street must have an end. Around a round square, the last house is followed by the first one, so you have to walk around twice. And the pile knows only the next taller house. For the tallest among the next ten houses, you need a window as well.',
    examples: [['A street', { arr: [6, 4, 3, 2, 1, 5, 2, 7, 3] }], ['As in patterns.cpp', { arr: [2, 1, 2, 4, 3] }], ['Lower and lower', { arr: [9, 8, 6, 5, 3, 2] }]],
    fields: [['arr', 'Floors of the houses']],
    read: typed => { const { arr, error } = readList(typed.arr, { most: 10, high: 99 }); return error ? refuse(error) : { input: { arr } }; },
    write: ({ arr }) => ({ arr: arr.join(', ') }),
    grow: { say: 'houses, in the worst case', from: 10, to: 1e6, fast: n => 2 * n, slow: n => n * (n - 1) / 2 },
  });
}

{
  // Single number
  const binary = (value, digits) => value.toString(2).padStart(digits, '0');
  const alone = arr => [...new Set(arr)].filter(value => arr.filter(other => other === value).length % 2);

  const steps = ({ arr }) => {
    const rec = recorder({ arr }), digits = Math.max(...arr).toString(2).length;
    let result = 0;
    rec.note('int result = 0;', 'Which card has no twin? Start with 0. In binary, all lamps are off.', [['result', 0]], { i: -1, before: 0, result: 0, waiting: [] });
    arr.forEach((value, i) => {
      const before = result, twin = arr.slice(0, i).includes(value), waiting = alone(arr.slice(0, i + 1));
      result ^= value; rec.count();
      const ask = twin ? { q: `Card ${value} comes for the second time. What does it do to the result?`, right: `It takes the first ${value} out again`, all: [`It takes the first ${value} out again`, `It counts ${value} double`, 'Nothing, the result stays'], why: `The first ${value} switched some lamps. The second one switches exactly the same lamps back.` } : undefined;
      rec.note('result ^= val;', `Card ${value} is ${binary(value, digits)}. Each 1 switches the lamp above it. ${twin ? `The first ${value} did the same, so now both are gone.` : `${value} is in the result now.`}`, [['val', value], ['result', result]], { i, before, result, waiting }, ask);
    });
    rec.note('return result;', `All twins have gone. What is left is ${result}${alone(arr).length === 1 ? ', the card without a twin' : ', a mix of all cards without a twin'}.`, [['result', result]], { i: arr.length, before: result, result, waiting: alone(arr), done: true });
    return rec.end(result);
  };

  const slow = ({ arr }) => {
    const rec = recorder({ arr });
    for (let i = 0; i < arr.length; i++) {
      let twin = false;
      for (let other = 0; other < arr.length && !twin; other++) {
        if (other === i) continue;
        twin = arr[other] === arr[i]; rec.count();
        rec.note('has_twin = other != i && arr[other] == arr[i];', twin ? `Card ${arr[i]} has a twin at place ${other}. So it is not the one.` : `Look for the twin of card ${arr[i]}: ${arr[other]} is not it.`, [['i', i], ['other', other], ['has_twin', twin]], { i, other, twin });
      }
      if (!twin) { rec.note('return arr[i];', `Nobody is like card ${arr[i]}. That is the one.`, [['i', i]], { i, found: i, done: true }); return rec.end(arr[i]); }
    }
    rec.note('return 0;', 'Every card has a twin.', [], { i: -1, done: true });
    return rec.end(0);
  };

  const picture = frame => {
    const { arr, i, other, before, result, waiting, found } = frame, n = arr.length, wide = Math.max(EDGE * 2 + n * BOX, 470), top = 30, value = arr[i];
    const past = at => waiting && at <= i, look = at => at === i ? INK.val : at === found ? INK.adr : at === other ? INK.code : past(at) ? (waiting.includes(arr[at]) ? INK.mem : [...FAINT, true]) : PLAIN;
    let body = boxes(arr, top, found === undefined ? look : at => at === found ? INK.adr : [...FAINT, true], () => '');
    if (!waiting) { if (i >= 0) body += arrow('i', i, top + 70, 'i', 'val') + (other === undefined ? '' : arrow('other', other, top + 70, 'other', 'code')); return sheet(wide, top + 124, body); }
    const digits = Math.max(...arr).toString(2).length, side = 40, left = 116, y = top + 92, x = place => left + place * side;
    const line = (id, title, number, row, tone) => {
      const bits = binary(number, digits);
      return label(`${id}Name`, EDGE, y + row * 46 + 26, title, 'class="dim"') + [...bits].map((bit, place) => { const flips = id === 'after' && bits[place] !== binary(before, digits)[place], [edge, wash] = flips ? INK.val : bit === '1' ? tone : ['#c4c4cc', '#fff']; return `<g data-id="${id}${place}"><rect x="${x(place)}" y="${y + row * 46}" width="${side - 4}" height="36" fill="${wash}" stroke="${edge}" stroke-width="${flips ? 2.5 : 1}"/><text x="${x(place) + side / 2 - 2}" y="${y + row * 46 + 24}" ${middle} class="mono big">${bit}</text></g>`; }).join('') + label(`${id}Value`, x(digits) + 10, y + row * 46 + 25, `= ${number}`, 'class="mono strong"');
    };
    body += Array.from({ length: digits }, (_, place) => label(`w${place}`, x(place) + side / 2 - 2, y - 8, 2 ** (digits - 1 - place), `${middle} class="dim small"`)).join('');
    body += line('before', 'result before', before, 0, INK.mem) + line('card', value === undefined ? 'no card' : `card ${value}`, value ?? 0, 1, INK.code) + line('after', 'result now', result, 2, INK.mem);
    body += chips('alone', 'Without a twin so far:', EDGE, y + 150, waiting, INK.mem);
    return sheet(Math.max(wide, x(digits) + 90), y + 190, body);
  };

  addLesson('xor', {
    steps, slow, picture, truth: ({ arr }) => { const left = alone(arr); return left.length === 1 ? left[0] : left.join(' and '); },
    pattern: 'Single number', problem: 'Which car is still in the garage?',
    story: 'Each car gets a card with a number. The machine at the gate notes the number when the car comes in, and once more when it leaves. In the evening every number is there {twice}, {except one}. Which car is still inside? The machine is small: it can {remember only one number}.',
    first: 'Take the first number and look for its twin in the whole list. Then take the second number and look again.',
    clues: ['Pairs can cancel each other, if you find an operation that takes back what it did.', 'After all pairs are gone, only the one you want is left.', 'No list, no table: the whole memory is one number.'],
    idea: 'XOR switches bits. Whoever comes twice switches the same bits back. At the end, only the single number is left, in any order.',
    work: 'numbers looked at', roles: ['The numbers', 'The twins', 'What is left'],
    others: [['The garage: which car is inside?', 'Cards at the gate', 'In and out', 'The car inside'], ['One of five disks is broken', 'The other disks, and one with the XOR of all', 'All that you can still read', 'The data of the broken disk'], ['Two lists: which entry is new?', 'All entries of both', 'Entries in both lists', 'The new entry'], ['A secret message', 'The message and a key', 'The key, used to lock and to open', 'The message']],
    history: 'In 1988 three researchers in Berkeley proposed to use many cheap disks in place of one large, expensive one. They called it RAID. But with many disks, one breaks sooner or later. So an extra disk keeps the XOR of all others. When a disk dies, the XOR of all that is left is exactly the lost data. It is this pattern, with billions of numbers.',
    sources: [['The RAID paper, at the Computer History Museum', 'https://www.computerhistory.org/storageengine/u-c-berkeley-paper-catalyses-interest-in-raid/'], ['How a parity disk works', 'https://en.wikipedia.org/wiki/Parity_drive']],
    breaks: 'Exactly one number may be alone. With two cars inside, both numbers are mixed together, and the result can be a card that never existed.',
    broken: { arr: [12, 7, 12, 9] },
    examples: [['The garage', { arr: [12, 25, 7, 25, 18, 12, 30, 7, 18] }], ['As in patterns.cpp', { arr: [2, 3, 5, 4, 5, 3, 2] }], ['Neighbors', { arr: [9, 9, 4, 4, 6, 1, 1] }]],
    fields: [['arr', 'Cards at the gate']],
    read: typed => { const { arr, error } = readList(typed.arr, { least: 1, most: 11, high: 255 }); return error ? refuse(error) : alone(arr).length === 1 && new Set(arr).size * 2 === arr.length + 1 ? { input: { arr } } : refuse('Every number must be there twice, except one. What happens otherwise? See "When it fails" below.'); },
    write: ({ arr }) => ({ arr: arr.join(', ') }),
    grow: { say: 'numbers, in the worst case', from: 11, to: 1e6, fast: n => n, slow: n => (n - 1) * (n + 1) / 2 },
  });
}

{
  // Cyclic sort. `who` holds which guest sits on each seat, so that the picture can follow them.
  const missing = arr => { const seats = arr.flatMap((ticket, seat) => ticket === seat + 1 ? [] : [seat + 1]); return seats.length ? seats.join(' ') : 'none'; };
  const verdict = arr => { const seats = arr.flatMap((ticket, seat) => ticket === seat + 1 ? [] : [seat]); return seats.length ? seats.map(seat => `Ticket ${seat + 1} is missing: on its seat is ticket ${arr[seat]}.`).join(' ') : 'Everybody has the right seat. No ticket is missing.'; };

  const steps = ({ arr: first }) => {
    const arr = [...first], who = arr.map((_, i) => i), n = arr.length, rec = recorder({ first });
    const scene = more => ({ arr: [...arr], who: [...who], ...more });
    let i = 0;
    rec.note('int i = 0;', `There are ${n} seats and ${n} guests. Each ticket says where its owner belongs. Begin at seat 1.`, [['i', 0]], scene({ i }));
    while (i < n) {
      const ticket = arr[i], home = ticket - 1, valid = ticket > 0 && ticket <= n, moves = valid && ticket !== arr[home];
      rec.count();
      const vars = [['i', i], ['nums[i]', ticket], ['correct_idx', home]], answers = [`Swap with the guest on seat ${ticket}`, 'Everything is fine, go to the next seat', 'Swap with the neighbor'];
      if (moves) {
        const ask = { q: `The guest on seat ${i + 1} has ticket ${ticket}. What now?`, right: answers[0], all: answers, why: `Ticket ${ticket} belongs on seat ${ticket}. One swap, and this guest never has to move again.` };
        rec.note('int correct_idx = nums[i] - 1;', `The guest on seat ${i + 1} has ticket ${ticket}. Seat ${ticket} is at place ${home}.`, vars, scene({ i, home }));
        [arr[i], arr[home]] = [arr[home], arr[i]]; [who[i], who[home]] = [who[home], who[i]];
        rec.note('std::swap(nums[i], nums[correct_idx]);', `Swap. Ticket ${ticket} is at home for good. Now ticket ${arr[i]} is on seat ${i + 1}, so look at this seat again.`, [['i', i], ['nums[i]', arr[i]]], scene({ i, home }), ask);
      } else {
        rec.note('i++;', home === i ? `Ticket ${ticket} is on seat ${ticket}. That is right. Go on.` : valid ? `Seat ${ticket} already has a guest with ticket ${ticket}. So this ticket was sold twice! Leave it here and go on.` : `There is no seat ${ticket}. Leave this guest here and go on.`, vars, scene({ i, odd: home !== i }));
        i++;
      }
    }
    rec.note('while (i < static_cast<int>(nums.size())) {', `The last look: who is on a wrong seat? ${verdict(arr)}`, [['i', i]], scene({ i: -1, done: true }));
    return rec.end(missing(arr));
  };

  const slow = ({ arr: first }) => {
    const arr = [...first], who = arr.map((_, i) => i), n = arr.length, rec = recorder({ first });
    for (let seat = 0; seat < n; seat++) for (let other = 0; other < n; other++) {
      const hit = arr[other] === seat + 1, vars = [['seat', seat], ['other', other]];
      rec.count();
      if (hit) { [arr[seat], arr[other]] = [arr[other], arr[seat]]; [who[seat], who[other]] = [who[other], who[seat]]; }
      rec.note(hit ? 'std::swap(nums[seat], nums[other]);' : 'if (nums[other] == seat + 1) {', hit ? `Found ticket ${seat + 1}. Bring it to seat ${seat + 1}.` : `Who has ticket ${seat + 1}? Not the guest on seat ${other + 1}.${other === n - 1 ? ' Nobody has it!' : ''}`, vars, { arr: [...arr], who: [...who], i: other, home: seat });
      if (hit) break;
    }
    rec.note('for (int seat = 0; seat < count; ++seat) {', `Every seat has called its guest. ${verdict(arr)}`, [], { arr: [...arr], who: [...who], i: -1, done: true });
    return rec.end(missing(arr));
  };

  const picture = frame => {
    const { arr, who, i, home, odd, done } = frame, n = arr.length, side = 66, x = at => EDGE + at * side, top = 74, wide = Math.max(2 * EDGE + n * side, 380);
    let body = label('stage', wide / 2, 24, 'The stage', `${middle} class="dim"`);
    body += arr.map((_, at) => `<g data-id="seat${at}"><path d="M${x(at) + 5} ${top + 30}v44h${side - 10}v-44" fill="#fff" stroke="${at === home ? INK.adr[0] : '#8d8d98'}" stroke-width="${at === home ? 3 : 1.5}"/><text x="${x(at) + side / 2}" y="${top + 96}" ${middle} class="${at === home ? 'strong' : 'dim'}">seat ${at + 1}</text></g>`).join('');
    body += [...who].map((guest, at) => [guest, at]).sort((a, b) => a[0] - b[0]).map(([guest, at]) => { const right = arr[at] === at + 1, tone = at === i ? (odd ? INK.val : INK.mem) : done && !right ? INK.val : right ? INK.adr : PLAIN; return `<g data-id="guest${guest}" class="glide" style="transform:translate(${x(at) + side / 2}px,${top}px)"><circle cy="-15" r="11" fill="${tone[1]}" stroke="${tone[0]}" stroke-width="1.5"/><rect x="-19" y="0" width="38" height="62" fill="${tone[1]}" stroke="${tone[0]}" stroke-width="1.5"/><text y="36" ${middle} class="mono big strong">${arr[at]}</text></g>`; }).join('');
    if (i >= 0 && i < n) body += arrow('i', (x(i) + side / 2 - boxX(0) - BOX / 2) / BOX, top + 106, 'i', 'val');
    return sheet(wide, top + 160, body);
  };

  addLesson('cyclic', {
    steps, slow, picture,
    pattern: 'Cyclic sort', problem: 'Which theater ticket is missing?',
    story: 'A small theater has 8 seats, and its tickets have {the numbers 1 to 8}. The room is dark, and the guests sit down anywhere. Somebody copied a ticket, so one number is there {twice} and {one is missing}. Which one? You have no paper to write on.',
    first: 'Call out each number: "Who has ticket 1? Who has ticket 2?" For every call, you ask through the whole row.',
    clues: ['The numbers are exactly the places. So every number tells you where it belongs. This is the key.', 'A guest whose seat is taken by the same number has the copy.', 'When everybody sits right, the missing number is the seat with a wrong guest. The seats are your list.'],
    idea: 'Send each guest to the seat on the ticket, and look at who comes back in the swap. Then see which seat has the wrong guest.',
    work: 'guests looked at', roles: ['The numbers', 'Their home', 'What you see at the end'],
    others: [['The theater: a copied ticket', 'Tickets 1 to 8', 'The seat with this number', 'The missing ticket'], ['Which exam sheets did not come back?', 'Sheets 1 to 30', 'Place 1 to 30 on the table', 'Empty or wrong places'], ['Is this deck of cards complete?', '52 cards', 'One place for each card', 'The missing card'], ['Did all parts of a download arrive?', 'Part 1 to part 40', 'The place in the list', 'The part to load again']],
    history: 'A puzzle by Anna G\u00E1l and Peter Bro Miltersen, from 2003: 100 prisoners look for their own number in 100 drawers. Each may open 50, and all of them must succeed. If they guess, they have no chance. But each can open the drawer with their own number, then the drawer whose number lies inside, and so on. Now they win in 31 of 100 cases. They walk along the same chains that this program follows with its swaps.',
    sources: [['The 100 prisoners problem', 'https://en.wikipedia.org/wiki/100_prisoners_problem']],
    breaks: 'The numbers must be places. An order number like 40817 has no seat in a row of 8, so the program leaves it where it is. And it mixes up the row: give it a copy if you still need the old order.',
    examples: [['The theater', { arr: [5, 3, 8, 1, 6, 3, 2, 7] }], ['As in patterns.cpp', { arr: [4, 0, 3, 1] }], ['One big circle', { arr: [2, 3, 4, 5, 6, 1] }]],
    fields: [['arr', 'Tickets, by seat']],
    read: typed => { const { arr, error } = readList(typed.arr, { most: 9, low: 0, high: 99 }); return error ? refuse(error) : { input: { arr }, hint: arr.some(ticket => ticket < 1 || ticket > arr.length) ? `There are only seats 1 to ${arr.length}. The other tickets have no home.` : '' }; },
    write: ({ arr }) => ({ arr: arr.join(', ') }),
    grow: { say: 'tickets, in the worst case', from: 10, to: 1e6, fast: n => 2 * n - 1, slow: n => n * n },
  });
}

{
  // Flipped bits. `rooms` is only there when the row has more places than the number has digits.
  const binary = (value, digits = 1) => value.toString(2).padStart(digits, '0');

  const steps = ({ num, rooms }) => {
    const rec = recorder({ num, rooms });
    if (num === 0) { rec.count(); rec.note('return 1;', 'The number is 0. Turned around, that is 1.', [['num', 0]], { mask: 1, result: 1, done: true }); return rec.end(1); }
    let mask = 0, temp = num;
    rec.note('int mask = 0;', `The number is ${num}, in binary ${binary(num)}. First build a mask: a 1 for every digit.`, [['num', num], ['temp', temp], ['mask', 0]], { mask });
    while (temp > 0) {
      mask = mask << 1 | 1; temp >>= 1; rec.count(2);
      const left = binary(temp).length;
      rec.note('mask = (mask << 1) | 1;', `The mask gets one more 1: ${binary(mask)}. ${temp > 0 ? `${many(left, 'digit')} to go.` : 'It is as long as the number now.'}`, [['num', num], ['temp', temp], ['mask', mask]], { mask });
    }
    const ask = { q: `The number is ${binary(num)} and the mask is ${binary(mask)}. What does XOR do where the mask has a 1?`, right: 'It turns the digit around', all: ['It turns the digit around', 'It keeps the digit', 'It makes it a 1'], why: '1 ^ 1 is 0, and 0 ^ 1 is 1. So a 1 in the mask turns every digit around, all of them in one single step.' };
    rec.count();
    rec.note('return num ^ mask;', `One XOR turns all digits around at once: ${binary(num ^ mask, binary(num).length)}, which is ${num ^ mask}.`, [['num', num], ['mask', mask]], { mask, result: num ^ mask, done: true }, ask);
    return rec.end(num ^ mask);
  };

  const slow = ({ num: first, rooms }) => {
    const rec = recorder({ num: first, rooms });
    if (first === 0) { rec.count(); rec.note('return 1;', 'The number is 0. Turned around, that is 1.', [['num', 0]], { result: 1, done: true }); return rec.end(1); }
    let result = 0, num = first, place = 0;
    for (let value = 1; num > 0; value *= 2, place++) {
      const free = num % 2 === 0;
      if (free) result += value;
      rec.count(free ? 4 : 3);
      rec.note(free ? 'result += value;' : 'if (num % 2 == 0)', free ? `The last digit of ${binary(num)} is 0. So this room gets a 1, which is worth ${value}. Then cut the digit off.` : `The last digit of ${binary(num)} is 1. So this room gets a 0. Then cut the digit off.`, [['num', num], ['value', value], ['result', result]], { result, upTo: place });
      num = Math.floor(num / 2);
    }
    rec.note('return result;', `Every digit was turned around on its own. The result is ${result}.`, [['result', result]], { result, done: true });
    return rec.end(result);
  };

  const picture = frame => {
    const { num, rooms, mask, result, upTo } = frame, own = binary(num).length, digits = Math.max(own, rooms ?? 0), side = 52, left = 104, x = place => left + place * side, wide = Math.max(x(digits) + 78, 380);
    let body = Array.from({ length: digits }, (_, place) => label(`w${place}`, x(place) + side / 2 - 3, 24, 2 ** (digits - 1 - place), `${middle} class="dim small"`)).join('');
    const line = (id, title, text, y, known, total) => label(`${id}Name`, EDGE, y + 32, title, 'class="dim"') + [...text].map((bit, place) => {
      const shown = known(digits - 1 - place), lost = id === 'result' && shown && place < digits - own, [edge, wash] = !shown ? ['#dcdce2', '#fafafb'] : lost ? INK.val : id === 'mask' ? INK.reg : bit === '1' ? (id === 'num' ? INK.mem : INK.adr) : PLAIN;
      return `<g data-id="${id}${place}"><rect x="${x(place)}" y="${y}" width="${side - 6}" height="50" fill="${wash}" stroke="${edge}" stroke-width="${lost ? 2.5 : 1.3}"${lost ? ' stroke-dasharray="5 4"' : ''}/><text x="${x(place) + side / 2 - 3}" y="${y + 32}" ${middle} class="mono big">${shown ? bit : ''}</text></g>`;
    }).join('') + label(`${id}Value`, x(digits) + 6, y + 32, total === undefined ? '' : `= ${total}`, 'class="mono strong"');
    body += line('num', 'taken', binary(num, digits), 34, () => true, num);
    let y = 98;
    if (mask !== undefined) { const long = mask ? binary(mask).length : 0; body += line('mask', 'mask', '1'.repeat(digits), y, place => place < long, mask); y += 64; }
    const ready = result === undefined ? () => false : upTo === undefined ? () => true : place => place <= upTo;
    body += line('result', 'free', binary(result ?? 0, digits), y, ready, result);
    if (rooms) body += label('lost', left, y + 74, result === undefined ? `This hotel has ${rooms} rooms.` : `The hotel has ${rooms} rooms. The free ones at the front were forgotten.`, `fill="${INK.val[0]}" class="strong small"`);
    return sheet(rooms ? Math.max(wide, 560) : wide, y + (rooms ? 90 : 64), body);
  };

  addLesson('flip', {
    steps, slow, picture, truth: ({ num, rooms }) => rooms ? num ^ 2 ** rooms - 1 : num === 0 ? 1 : num ^ 2 ** binary(num).length - 1, show: value => `${value}, in binary ${binary(value)}`,
    pattern: 'Flipped bits', problem: 'Which hotel rooms are free?',
    story: 'A small hotel keeps all its rooms in a single number. Written in binary, {each digit is a room}: 1 is taken and 0 is free. The first room belongs to the owner and is {always taken}. A guest calls: which rooms are free? You need the same number with {every digit turned around}.',
    first: 'Go from room to room: look at the last digit, write down the opposite, cut the digit off, and go on.',
    clues: ['Many yes and no answers fit into one number. The computer can work on all of them at the same time.', 'So the number begins with a 1, and its length is the number of rooms.', 'Turning around is what XOR does wherever the other number has a 1.'],
    idea: 'Build a mask with a 1 for every digit. One XOR with the mask turns all digits around together.',
    work: 'calculations', roles: ['The digits', 'What 1 means', 'Turned around'],
    others: [['The hotel: free rooms', 'Rooms', 'Taken', 'Free rooms'], ['A home network: which part is my device?', 'The 32 bits of the network mask', 'Belongs to the network', 'Belongs to the device'], ['A photo as a negative', 'The 8 bits of each color', 'Bright', 'Dark becomes bright'], ['A shop: on which days is it closed?', 'Days of the week', 'Open', 'Closed days'], ['How a computer stores -5', 'All 32 bits of 5', 'Part of the number', 'Add 1, and it is -5']],
    history: 'In 1642 Blaise Pascal built a machine that could add. Its wheels turned in one direction only, so it could not subtract. His trick: replace each digit by what is missing to 9, add, and turn the result around in the same way. Computers do this with 0 and 1 to this day. To subtract a number, they turn all its bits around, add 1, and then add.',
    sources: [['The Pascaline', 'https://en.wikipedia.org/wiki/Pascaline'], ['The method of complements', 'https://en.wikipedia.org/wiki/Method_of_complements']],
    breaks: 'A number does not know about zeros at its front. If the owner moves out, the first rooms are 0, and the program forgets them. Then you have to say how many rooms there are, and use a mask of that length.',
    broken: { num: 5, rooms: 8 },
    examples: [['The hotel', { num: 178 }], ['As in patterns.cpp', { num: 5 }], ['All rooms taken', { num: 63 }]],
    fields: [['num', 'The rooms as a number']],
    read: ({ num }) => { const value = wholeIn(num, 0, 1023); return value === null ? refuse('Type a whole number from 0 to 1023.') : { input: { num: value } }; },
    write: ({ num }) => ({ num }),
    grow: { say: 'hotels with 31 rooms each, and one mask for all', from: 10, to: 1e6, fast: n => 62 + n, slow: n => 109 * n },
  });
}
