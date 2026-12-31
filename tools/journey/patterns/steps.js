// Follows each program line by line and notes a frame for every step.
// A frame holds: the line of code (`at`), a sentence (`say`), the variables, the work so far and what the picture needs.

const signed = value => (value < 0 ? `(${value})` : String(value));
const listed = numbers => numbers.map(signed).join(' + ');
const many = (count, one, more = `${one}s`) => `${count} ${count === 1 ? one : more}`;

function recorder(shared) {
  const frames = [];
  let work = 0;
  return {
    frames,
    count: (steps = 1) => { work += steps; },
    note: (at, say, vars, state, ask) => { if (ask && frames.length) frames.at(-1).ask = ask; frames.push({ at, say, vars, work, ...shared, ...state }); },
    end: answer => ({ frames, answer, work }),
  };
}

// The right answer first, then every wrong one that differs from it.
const choose = (right, wrong) => {
  const all = [...new Set([right, ...wrong].map(String))];
  return all.length > 1 ? all : [...all, String(Number(right) + 1)];
};

// Fixed window

function windowSteps({ arr, k }) {
  const rec = recorder({ arr }), n = arr.length;
  let sum = 0, best;
  rec.note('int window_sum = 0;', `We look for the ${k} neighbors with the largest sum. Start with nothing.`, [['k', k], ['window_sum', 0]], { from: 0, to: -1, sum });
  for (let i = 0; i < k; i++) {
    sum += arr[i]; rec.count();
    rec.note('window_sum += arr[i];', `Add ${signed(arr[i])} to the first window.`, [['i', i], ['window_sum', sum]], { from: 0, to: i, sum, enter: i });
  }
  best = { from: 0, to: k - 1, sum };
  rec.note('int max_sum = window_sum;', `The first window is full. Its sum, ${sum}, is the best so far.`, [['window_sum', sum], ['max_sum', sum]], { from: 0, to: k - 1, sum, best });
  for (let i = k; i < n; i++) {
    const old = sum, inn = arr[i], out = arr[i - k], place = { from: i - k + 1, to: i };
    sum += inn - out; rec.count(2);
    const ask = { q: `The window moves one step to the right. The sum was ${old}. What is it now?`, right: String(sum), all: choose(sum, [old + inn, old - out, old]), why: `${signed(inn)} comes in and ${signed(out)} goes out. The numbers in between stay, so nobody has to add them again.` };
    rec.note('window_sum += arr[i] - arr[i - k];', `${signed(inn)} comes in, ${signed(out)} goes out: ${old} + ${signed(inn)} - ${signed(out)} = ${sum}. The numbers in between are not touched.`, [['i', i], ['window_sum', sum], ['max_sum', best.sum]], { ...place, sum, best, enter: i, leave: i - k }, ask);
    const better = sum > best.sum, before = best.sum;
    if (better) best = { ...place, sum };
    rec.note('max_sum = std::max(max_sum, window_sum);', better ? `${sum} is more than ${before}. This window is the new best.` : `${sum} is not more than ${before}. The best stays.`, [['i', i], ['window_sum', sum], ['max_sum', best.sum]], { ...place, sum, best });
  }
  rec.note('return max_sum;', `Done. The largest sum of ${k} neighbors is ${best.sum}.`, [['max_sum', best.sum]], { from: 0, to: -1, best, done: true });
  return rec.end(best.sum);
}

function windowSlow({ arr, k }) {
  const rec = recorder({ arr });
  let best;
  for (let start = 0; start + k <= arr.length; start++) {
    let sum = 0;
    for (let i = start; i < start + k; i++) {
      sum += arr[i]; rec.count();
      rec.note('window_sum += arr[i];', `Window ${start + 1}: add ${signed(arr[i])}.`, [['start', start], ['i', i], ['window_sum', sum]], { from: start, to: i, sum, best, enter: i });
    }
    if (!best || sum > best.sum) best = { from: start, to: start + k - 1, sum };
    rec.note('max_sum = start == 0', `The sum is ${sum}. The best is ${best.sum}. Now forget the sum and start again.`, [['start', start], ['window_sum', sum], ['max_sum', best.sum]], { from: start, to: start + k - 1, sum, best });
  }
  rec.note('return max_sum;', `Done. The largest sum is ${best.sum}.`, [['max_sum', best.sum]], { from: 0, to: -1, best, done: true });
  return rec.end(best.sum);
}

// Growing window

function budgetSteps({ arr, limit }) {
  const rec = recorder({ arr, limit });
  let start = 0, sum = 0, best = { from: 0, to: -1, len: 0 };
  const vars = end => [['start', start], ['end', end], ['current_sum', sum], ['max_len', best.len]];
  rec.note('int start', `We look for the longest run of neighbors whose sum is at most ${limit}.`, [['target', limit], ['start', 0], ['current_sum', 0], ['max_len', 0]], { from: 0, to: -1, sum });
  for (let end = 0; end < arr.length; end++) {
    sum += arr[end]; rec.count();
    rec.note('current_sum += arr[end];', `Grow to the right: take ${arr[end]}. The sum is ${sum}.`, vars(end), { from: start, to: end, sum, best, enter: end });
    let first = true;
    while (sum > limit) {
      const out = arr[start], over = sum;
      sum -= out; start++; rec.count();
      const ask = first ? { q: `The sum is ${over} and the limit is ${limit}. What happens now?`, right: 'Drop a number on the left', all: ['Drop a number on the left', 'Take the next number on the right', 'Start again with an empty window'], why: `${over} is too much. All numbers are positive, so only a shorter window can help.` } : undefined;
      rec.note('current_sum -= arr[start];', `${over} is more than ${limit}. Drop ${out} on the left. The sum is ${sum}.`, vars(end), { from: start, to: end, sum, best, leave: start - 1 }, ask);
      first = false;
    }
    const len = end - start + 1, better = len > best.len;
    const ask = first ? { q: `The sum is ${sum} and the limit is ${limit}. What happens now?`, right: 'It fits: compare its length with the best', all: ['It fits: compare its length with the best', 'Drop a number on the left'], why: `${sum} is not more than ${limit}, so nothing has to leave.` } : undefined;
    if (better) best = { from: start, to: end, len };
    rec.note('max_len = std::max(max_len, end - start + 1);', len === 0 ? 'The window is empty. This number alone is too large.' : better ? `It fits. ${many(len, 'number')} in a row is the new best.` : `It fits, but ${many(len, 'number')} in a row does not beat ${best.len}.`, vars(end), { from: start, to: end, sum, best }, ask);
  }
  rec.note('return max_len;', `Done. The longest run has ${many(best.len, 'number')}.`, [['max_len', best.len]], { from: 0, to: -1, best, done: true });
  return rec.end(best.len);
}

function budgetSlow({ arr, limit }) {
  const rec = recorder({ arr, limit });
  let best = { from: 0, to: -1, len: 0 };
  for (let start = 0; start < arr.length; start++) {
    let sum = 0;
    for (let end = start; end < arr.length; end++) {
      sum += arr[end]; rec.count();
      const vars = [['start', start], ['end', end], ['current_sum', sum], ['max_len', best.len]];
      if (sum > limit) { rec.note('break;', `Start at place ${start}: the sum ${sum} is too much. Stop, and start again one place later.`, vars, { from: start, to: end, sum, best, enter: end }); break; }
      if (end - start + 1 > best.len) best = { from: start, to: end, len: end - start + 1 };
      rec.note('max_len = std::max(max_len, end - start + 1);', `Start at place ${start}: take ${arr[end]}. The sum is ${sum}.`, [...vars.slice(0, 3), ['max_len', best.len]], { from: start, to: end, sum, best, enter: end });
    }
  }
  rec.note('return max_len;', `Done. The longest run has ${many(best.len, 'number')}.`, [['max_len', best.len]], { from: 0, to: -1, best, done: true });
  return rec.end(best.len);
}

// Two pointers. A pair is written as [first, second].

function pairSteps({ arr, target }) {
  const rec = recorder({ arr, target }), n = arr.length, tried = [];
  let left = 0, right = n - 1;
  const total = n * (n - 1) / 2, open = () => { const width = right - left; return width * (width + 1) / 2; };
  rec.note('int right = static_cast<int>(arr.size()) - 1;', `Which two numbers add up to ${target}? The list is sorted. Point at the smallest and at the largest.`, [['target', target], ['left', left], ['right', right]], { left, right, tried: [] });
  while (left < right) {
    const sum = arr[left] + arr[right];
    tried.push([left, right]); rec.count();
    rec.note('int current_sum = arr[left] + arr[right];', `${signed(arr[left])} + ${signed(arr[right])} = ${sum}. We want ${target}.`, [['left', left], ['right', right], ['current_sum', sum]], { left, right, sum, tried: [...tried] });
    const small = sum < target, answers = ['Move the left arrow to a larger number', 'Move the right arrow to a smaller number', 'Stop, this is the pair'];
    const ask = { q: `The sum is ${sum} and we want ${target}. What next?`, right: answers[sum === target ? 2 : small ? 0 : 1], all: answers, why: sum === target ? 'It is exactly what we want.' : small ? `${signed(arr[right])} is the largest number left. If even that is not enough for ${signed(arr[left])}, no other partner will do. So ${signed(arr[left])} is out.` : `${signed(arr[left])} is the smallest number left. If even that is too much for ${signed(arr[right])}, no other partner will do. So ${signed(arr[right])} is out.` };
    if (sum === target) { rec.note('return true;', `Found it: ${signed(arr[left])} + ${signed(arr[right])} = ${target}. ${many(tried.length, 'pair')} tried, out of ${total}.`, [['left', left], ['right', right], ['current_sum', sum]], { left, right, sum, tried: [...tried], found: [left, right], done: true }, ask); return rec.end(true); }
    const before = open();
    if (small) left++; else right--;
    const gone = before - open(), out = small ? arr[left - 1] : arr[right + 1];
    rec.note(small ? 'left++;' : 'right--;', `${small ? 'Too small' : 'Too large'}. ${signed(out)} cannot be part of any pair, so ${gone === 1 ? 'one pair is' : `${gone} pairs are`} ruled out at once.`, [['left', left], ['right', right], ['current_sum', sum]], { left, right, tried: [...tried] }, ask);
  }
  rec.note('return false;', `The arrows met. No two numbers add up to ${target}. ${many(tried.length, 'pair')} tried, out of ${total}.`, [['left', left], ['right', right]], { left, right, tried: [...tried], done: true });
  return rec.end(false);
}

function pairSlow({ arr, target }) {
  const rec = recorder({ arr, target }), tried = [];
  for (let first = 0; first < arr.length; first++) for (let second = first + 1; second < arr.length; second++) {
    const sum = arr[first] + arr[second], vars = [['first', first], ['second', second], ['sum', sum]];
    tried.push([first, second]); rec.count();
    rec.note('if (arr[first] + arr[second] == target)', `${signed(arr[first])} + ${signed(arr[second])} = ${sum}. ${sum === target ? 'That is it.' : 'No. Try the next pair.'}`, vars, { first, second, sum, tried: [...tried], slow: true });
    if (sum === target) { rec.note('return true;', `Found it after ${many(tried.length, 'pair')}.`, vars, { first, second, sum, tried: [...tried], found: [first, second], slow: true, done: true }); return rec.end(true); }
  }
  rec.note('return false;', `No pair adds up to ${target}. All ${tried.length} were tried.`, [], { tried: [...tried], slow: true, done: true });
  return rec.end(false);
}

// Search in a rotated list

function rotate(sorted, turn) { const by = sorted.length ? turn % sorted.length : 0; return [...sorted.slice(by), ...sorted.slice(0, by)]; }

function searchSteps({ arr, target }) {
  const rec = recorder({ arr, target });
  let left = 0, right = arr.length - 1;
  rec.note('int right = static_cast<int>(arr.size()) - 1;', `Where is ${target}? The list was sorted, then turned: the end moved to the front. ${target} can be anywhere.`, [['target', target], ['left', left], ['right', right]], { left, right });
  while (left <= right) {
    const mid = left + Math.floor((right - left) / 2), vars = () => [['left', left], ['right', right], ['mid', mid]];
    rec.count();
    rec.note('int mid = left + (right - left) / 2;', `Look in the middle: ${signed(arr[mid])}. ${arr[mid] === target ? 'That is it.' : `That is not ${target}.`}`, vars(), { left, right, mid });
    if (arr[mid] === target) { rec.note('return mid;', `Found ${target} at place ${mid}, after looking at ${many(rec.frames.at(-1).work, 'number')}.`, vars(), { left, right, mid, found: mid, done: true }); return rec.end(mid); }
    const leftSorted = arr[left] <= arr[mid], range = leftSorted ? [left, mid] : [mid, right];
    rec.note('if (arr[left] <= arr[mid]) {', leftSorted ? `${signed(arr[left])} is not larger than ${signed(arr[mid])}, so the left half climbs without a break.` : `${signed(arr[left])} is larger than ${signed(arr[mid])}. The break is on the left, so the right half climbs without one.`, vars(), { left, right, mid, sorted: range });
    const inside = leftSorted ? target >= arr[left] && target < arr[mid] : target > arr[mid] && target <= arr[right], goLeft = leftSorted === inside;
    const edge = leftSorted ? `${signed(arr[left])} to ${signed(arr[mid])}` : `${signed(arr[mid])} to ${signed(arr[right])}`;
    const ask = { q: `The ${leftSorted ? 'left' : 'right'} half runs from ${edge}. Where can ${target} be?`, right: goLeft ? 'Only in the left half' : 'Only in the right half', all: ['Only in the left half', 'Only in the right half'], why: inside ? `${target} lies between ${edge.replace(' to ', ' and ')}.` : `${target} does not lie between ${edge.replace(' to ', ' and ')}, so it must be in the other half, if it is there at all.` };
    const dropped = goLeft ? [mid, right] : [left, mid];
    if (goLeft) right = mid - 1; else left = mid + 1;
    rec.note(goLeft ? `right = mid - 1;@${leftSorted ? 1 : 2}` : `left = mid + 1;@${leftSorted ? 1 : 2}`, `${ask.why} Drop ${many(dropped[1] - dropped[0] + 1, 'number')}, ${right < left ? 'nothing is' : `${right - left + 1} ${right === left ? 'is' : 'are'}`} left.`, vars(), { left, right, dropped }, ask);
  }
  rec.note('return -1;', `Nothing is left, so ${target} is not in the list. The answer is -1.`, [['left', left], ['right', right]], { left, right, done: true });
  return rec.end(-1);
}

function searchSlow({ arr, target }) {
  const rec = recorder({ arr, target });
  for (let i = 0; i < arr.length; i++) {
    rec.count();
    rec.note('if (arr[i] == target)', `Place ${i}: ${signed(arr[i])}. ${arr[i] === target ? 'That is it.' : 'No. Go on.'}`, [['i', i]], { left: i, right: arr.length - 1, mid: i, slow: true });
    if (arr[i] === target) { rec.note('return i;', `Found ${target} at place ${i}.`, [['i', i]], { left: i, right: arr.length - 1, mid: i, found: i, slow: true, done: true }); return rec.end(i); }
  }
  rec.note('return -1;', `${target} is not in the list. The answer is -1.`, [], { left: arr.length, right: arr.length - 1, slow: true, done: true });
  return rec.end(-1);
}

// Islands. `marks` holds the number of the island for each visited cell, or 0.

const DIRECTIONS = [[1, 0, 'down', 'dfsIsland(grid, r + 1, c);'], [-1, 0, 'up', 'dfsIsland(grid, r - 1, c);'], [0, 1, 'right', 'dfsIsland(grid, r, c + 1);'], [0, -1, 'left', 'dfsIsland(grid, r, c - 1);']];
const place = (r, c) => `(${r}, ${c})`;

function islandSteps({ grid }) {
  const high = grid.length, wide = grid[0].length, rec = recorder({ grid }), marks = grid.map(row => row.map(() => 0)), stack = [];
  let count = 0;
  const seen = () => marks.map(row => [...row]), scene = (r, c, more) => ({ at2: [r, c], marks: seen(), stack: stack.map(one => [...one]), count, ...more });
  const visit = (r, c, way) => {
    rec.count();
    const outside = r < 0 || c < 0 || r >= high || c >= wide, land = !outside && grid[r][c] && !marks[r][c];
    if (!land) { rec.note('return;', outside ? `Look ${way}: that is outside the map. Go back.` : grid[r][c] ? `Look ${way}: ${place(r, c)} is already marked. Go back.` : `Look ${way}: ${place(r, c)} is water. Go back.`, [['r', r], ['c', c], ['count', count]], scene(r, c, { peek: true, outside })); return; }
    marks[r][c] = count; stack.push([r, c]);
    rec.note("grid[r][c] = '0';", `${way ? `Look ${way}: ` : ''}${place(r, c)} is land. Mark it, so that nobody counts it again. Then look at its four neighbors.`, [['r', r], ['c', c], ['count', count]], scene(r, c));
    for (const [dr, dc, name] of DIRECTIONS) visit(r + dr, c + dc, name);
    stack.pop();
    const back = stack.at(-1), others = stack.slice(0, -1);
    const ask = back && { q: `All four neighbors of ${place(r, c)} are done. Where does the program go on?`, right: `In the call for ${place(...back)}, which was waiting`, all: choose(`In the call for ${place(...back)}, which was waiting`, [...(others.length ? [`In the first call, for ${place(...others[0])}`] : []), 'With the next cell of the map', 'Nowhere, the island is finished']), why: 'A call always returns to the one that made it. The calls wait in a pile, and the newest one goes on first.' };
    if (back) { const from = DIRECTIONS.find(([dr, dc]) => back[0] + dr === r && back[1] + dc === c); rec.note(from[3], `${place(r, c)} is finished. Back to ${place(...back)}, which was waiting.`, [['r', back[0]], ['c', back[1]], ['count', count]], scene(...back), ask); }
  };
  rec.note('int count = 0;', 'How many islands are there? Land joins up, down, left and right. Go through the map cell by cell.', [['count', 0]], scene(-1, -1));
  for (let r = 0; r < high; r++) for (let c = 0; c < wide; c++) {
    rec.count();
    if (!grid[r][c] || marks[r][c]) { rec.note("if (grid[r][c] == '1') {", grid[r][c] ? `${place(r, c)} belongs to island ${marks[r][c]}, which is marked already. Go on.` : `${place(r, c)} is water. Go on.`, [['r', r], ['c', c], ['count', count]], scene(r, c, { scan: true })); continue; }
    count++;
    rec.note('count++;', `${place(r, c)} is land that nobody has marked. This is island number ${count}. Now find all of it.`, [['r', r], ['c', c], ['count', count]], scene(r, c, { scan: true }));
    visit(r, c, '');
  }
  rec.note('return count;', `The whole map is done: ${many(count, 'island')}.`, [['count', count]], scene(-1, -1, { done: true }));
  return rec.end(count);
}

function islandSlow({ grid }) {
  const high = grid.length, wide = grid[0].length, rec = recorder({ grid }), counted = [];
  let count = 0;
  for (let r0 = 0; r0 < high; r0++) for (let c0 = 0; c0 < wide; c0++) {
    rec.count();
    const marks = grid.map(row => row.map(() => 0)), stack = [], scene = (r, c, more) => ({ at2: [r, c], marks: marks.map(row => [...row]), stack: stack.map(one => [...one]), count, home: [r0, c0], ...more });
    if (!grid[r0][c0]) { rec.note('continue;', `${place(r0, c0)} is water. Go on.`, [['r', r0], ['c', c0], ['count', count]], scene(r0, c0, { scan: true })); continue; }
    let first = true;
    const visit = (r, c) => {
      rec.count();
      if (r < 0 || c < 0 || r >= high || c >= wide || !grid[r][c] || marks[r][c]) { rec.note('return;', `${place(r, c)}: nothing new. Go back.`, [['r', r], ['c', c], ['count', count]], scene(r, c, { peek: true, outside: r < 0 || c < 0 || r >= high || c >= wide })); return; }
      if (r < r0 || r === r0 && c < c0) first = false;
      marks[r][c] = 1; stack.push([r, c]);
      rec.note('seen.insert({r, c});', `Walk the whole island of ${place(r0, c0)}, with a fresh list: ${place(r, c)}.`, [['r', r], ['c', c], ['count', count]], scene(r, c));
      for (const [dr, dc] of DIRECTIONS) visit(r + dr, c + dc);
      stack.pop();
    };
    visit(r0, c0);
    if (first) { count++; counted.push([r0, c0]); }
    rec.note(first ? 'count++;' : 'if (*seen.begin() == std::pair {r, c})', first ? `${place(r0, c0)} is the first cell of its island. Count it: ${count}.` : `The island of ${place(r0, c0)} has an earlier cell, so it was counted before. All this work for nothing.`, [['r', r0], ['c', c0], ['count', count]], scene(r0, c0, { scan: true }));
  }
  rec.note('return count;', `Done: ${many(count, 'island')}.`, [['count', count]], { at2: [-1, -1], marks: grid.map(row => row.map(() => 0)), stack: [], count, done: true });
  return rec.end(count);
}

// Knapsack. The program keeps one row, the picture keeps every row it had.

function packSteps({ items, room }) {
  const rec = recorder({ items, room }), rows = [Array(room + 1).fill(0)];
  const copy = () => rows.map(row => [...row]);
  rec.note('std::vector<int> dp(capacity + 1, 0);', `The bag holds ${room} kg. The table has one box for every size of bag from 0 to ${room}. Without things, every bag is worth 0.`, [['capacity', room]], { rows: copy(), item: -1 });
  items.forEach(({ weight, value }, i) => {
    const above = rows[i], row = [...above];
    rows.push(row);
    const fixed = c => c >= weight ? c : room + 1;
    let ready = room + 1;
    rec.note('for (size_t i = 0; i < profits.size(); ++i) {', `Next: thing ${i + 1}, ${weight} kg, worth ${value}. Is it worth its place? Ask for every size of bag, the largest first.`, [['i', i], ['weights[i]', weight], ['profits[i]', value]], { rows: copy(), item: i, ready });
    for (let c = room; c >= weight; c--) {
      const leave = above[c], rest = above[c - weight], take = value + rest, better = take > leave;
      row[c] = Math.max(leave, take); ready = fixed(c); rec.count();
      const ask = { q: `A bag for ${c} kg. Without thing ${i + 1} it is worth ${leave}. With it: ${value}, plus ${rest} for the ${c - weight} kg that are left. What goes into the box?`, right: String(row[c]), all: choose(row[c], [leave, take, leave + value]), why: better ? `Taking it gives ${value} + ${rest} = ${take}, which is more than ${leave}.` : `Taking it gives ${value} + ${rest} = ${take}, which is not more than ${leave}. Leave it out.` };
      rec.note('dp[c] = std::max(dp[c], profits[i] + dp[c - weights[i]]);', `Bag for ${c} kg: leave it, ${leave}. Take it, ${value} + ${rest} = ${take}. ${better ? 'Take it.' : 'Leave it.'}`, [['i', i], ['c', c], ['leave', leave], ['take', take]], { rows: copy(), item: i, ready, cell: c, leave: c, take: c - weight, better }, ask);
    }
  });
  const chosen = [];
  for (let i = items.length, c = room; i > 0; i--) if (rows[i][c] !== rows[i - 1][c]) { chosen.push(i - 1); c -= items[i - 1].weight; }
  rec.note('return dp[capacity];', `The best bag is worth ${rows.at(-1)[room]}. It holds ${chosen.length ? `thing ${chosen.reverse().map(i => i + 1).join(' and thing ')}` : 'nothing'}.`, [['dp[capacity]', rows.at(-1)[room]]], { rows: copy(), item: items.length, chosen, done: true });
  return rec.end(rows.at(-1)[room]);
}

function packSlow({ items, room }) {
  const rec = recorder({ items, room }), nodes = [];
  const visit = (i, left, value, slot, parent) => {
    const id = nodes.length;
    nodes.push({ depth: i, slot, parent, value, took: slot % 2 === 1 });
    rec.count();
    rec.note(i === items.length ? 'return 0;' : 'int best = bestFrom(profits, weights, item + 1, room);', i === items.length ? `One complete bag: worth ${value}. Go back and try the next one.` : `Thing ${i + 1}: first try all bags without it, then all bags with it. ${left} kg are free.`, [['item', i], ['room', left]], { nodes: nodes.map(node => ({ ...node })), now: id });
    if (i === items.length) return 0;
    const without = visit(i + 1, left, value, slot * 2, id);
    return items[i].weight <= left ? Math.max(without, items[i].value + visit(i + 1, left - items[i].weight, value + items[i].value, slot * 2 + 1, id)) : without;
  };
  const answer = visit(0, room, 0, 0, -1);
  rec.note('return best;', `Every bag was tried. The best is worth ${answer}.`, [['best', answer]], { nodes: nodes.map(node => ({ ...node })), now: -1, best: answer, done: true });
  return rec.end(answer);
}

const TRACES = {
  window: [windowSteps, windowSlow], budget: [budgetSteps, budgetSlow], pairs: [pairSteps, pairSlow],
  search: [searchSteps, searchSlow], islands: [islandSteps, islandSlow], pack: [packSteps, packSlow],
};

// Which program line a frame belongs to. "text@2" means the second line that contains the text.
function lineOf(lines, at) {
  const [text, nth] = at.split('@'), hits = lines.flatMap((line, i) => (line.includes(text) ? [i] : []));
  if (!nth && hits.length > 1) { const exact = hits.filter(i => lines[i].trim() === text); if (exact.length === 1) return exact[0]; }
  return hits[Number(nth ?? 1) - 1] ?? -1;
}
