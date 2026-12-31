// The first stories, and what all of them share. Words in {braces} are the clues, `clues` explains them in the same order.

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LESSONS = {
  window: {
    pattern: 'Fixed window', problem: 'Which three days in a row were the busiest?',
    story: 'A small caf\u00E9 can pay a helper for {three days} {in a row}. The owner has written down the number of guests of every day. Which three days brought {the most guests}?',
    first: 'Add up days 1 to 3. Then days 2 to 4. Then days 3 to 5. It works, but look at day 3: it is added three times. With a window of 100 days, you would add every day 100 times.',
    clues: ['The piece always has the same length.', 'The answer is one piece without gaps.', 'One number says how good a piece is: its sum. When one day comes and one goes, you can correct the sum. You do not need to start again.'],
    idea: 'Keep the sum. When the window moves, add what comes in and subtract what goes out.',
    names: i => DAYS[i % 7], work: 'numbers added or subtracted',
    roles: ['The row', 'Comes in', 'Goes out', 'What you keep'],
    others: [['The caf\u00E9: three busy days', 'Days', 'The next day', 'The first day', 'Sum of guests'], ['Your running watch: pace of the last minute', 'Seconds', 'The new second', 'The oldest second', 'Distance covered'], ['A website: too many requests in one minute?', 'Requests by second', 'The new second', 'The oldest second', 'Number of requests'], ['A biologist: where does DNA hold many G and C?', 'Letters of the DNA', 'The next letter', 'The first letter', 'Count of G and C'], ['Copying a changed file: which parts are already there?', 'Bytes of the file', 'The next byte', 'The first byte', 'A checksum']],
    history: 'The statistician R. H. Hooker used averages of this kind in 1901, and G. U. Yule named them "moving averages" in 1909. In 1996, Andrew Tridgell and Paul Mackerras let a checksum slide over a file, byte by byte. Their tool, rsync, uses it to send only the parts of a file that have changed.',
    sources: [['Who first came up with moving averages?', 'https://mcoscillator.com/learning_center/kb/market_history_and_background/who_first_came_up_with_moving_averages/'], ['The rsync report', 'https://rsync.samba.org/tech_report/node3.html']],
    breaks: 'You must be able to take a value back. With a sum that is easy: subtract it. With "the largest number in the window" it is not: once the largest leaves, you do not know the second largest. For that, you also need a waiting line of candidates.',
    examples: [['Ten days', { arr: [21, 14, 32, 18, 40, 35, 12, 9, 28, 30], k: 3 }], ['As in patterns.cpp', { arr: [2, 1, 5, 1, 3, 2], k: 3 }], ['Gains and losses', { arr: [5, -8, 6, -2, 7, -9, 4], k: 3 }]],
    fields: [['arr', 'Guests per day'], ['k', 'Days in a row']],
    grow: { say: 'days, with a window of 100', from: 200, to: 1e6, fast: n => 100 + 2 * (n - 100), slow: n => 100 * (n - 99) },
  },
  budget: {
    pattern: 'Growing window', problem: 'How many episodes fit into the train ride?',
    story: 'Your train ride takes 60 minutes. You want to watch {as many episodes as possible}, {in a row}, and you may start with any of them. Every episode has its own length. Together they must {not take more than 60 minutes}.',
    first: 'Try every start. Watch until the hour is over, note how far you came, then go back and start one episode later. Most lengths are added again for every start.',
    clues: ['You look for the longest piece, or in other problems for the shortest.', 'The answer is one piece without gaps.', 'There is a limit, but no fixed length. So the window may grow and shrink. All lengths are positive: a longer piece always takes more time. That makes it safe to drop from the left.'],
    idea: 'Grow on the right. When it is too much, shrink on the left until it fits again. Neither end ever goes back.',
    names: i => `E${i + 1}`, work: 'numbers added or subtracted',
    roles: ['The row', 'Grow while', 'Shrink when', 'The answer'],
    others: [['The train: many episodes', 'Episodes', 'There is time left', 'More than 60 minutes', 'The longest run'], ['A text: longest piece with no letter twice', 'Letters', 'The letter is new', 'A letter is there twice', 'The longest piece'], ['Solar panels: how fast do we get 5 kWh?', 'Hours', 'It is less than 5 kWh', 'It is 5 kWh or more', 'The shortest run'], ['A shop: most visits of one customer in 30 days', 'Visits, sorted by date', 'It is within 30 days', 'The first visit is too old', 'The most visits']],
    history: 'In October 1986 the Internet choked. Between two places in Berkeley, only 400 yards apart, the speed fell from 32,000 to 40 bits per second. Van Jacobson and Michael Karels helped with a window: the sender lets it grow while all goes well, and makes it small when data gets lost. It is a cousin of this pattern: a window that feels for a limit.',
    sources: [['Congestion Avoidance and Control, 1988', 'https://people.eecs.berkeley.edu/~sylvia/cs268/papers/congavoid.pdf']],
    breaks: 'With negative numbers, a longer window can have a smaller sum. Think of money that goes in and out. Then the pattern drops numbers that it should have kept.',
    broken: { arr: [2, 5, -4, 1], limit: 4 },
    examples: [['Train ride', { arr: [25, 18, 20, 11, 9, 14, 30, 22], limit: 60 }], ['As in patterns.cpp', { arr: [3, 1, 2, 1, 4, 5], limit: 8 }], ['One is too long', { arr: [10, 15, 75, 20, 12, 25], limit: 60 }]],
    fields: [['arr', 'Minutes per episode'], ['limit', 'Length of the ride']],
    grow: { say: 'episodes, in the worst case', from: 10, to: 1e6, fast: n => 2 * n, slow: n => n * (n + 1) / 2 },
  },
  pairs: {
    pattern: 'Two pointers', problem: 'Which two things cost exactly 50?',
    story: 'You have a gift card for 50 euros. You want {two things} that cost {exactly 50} together, so that nothing is left on the card. The shop shows its prices {sorted}, from cheap to expensive.',
    first: 'Take the first price and try it with every other price. Then take the second price and try again. With 1,000 things, that can be half a million pairs.',
    clues: ['You look for a pair.', 'Every pair is too small, too large, or right. So each try tells you a direction.', 'This is the key word. In a sorted list you know where the larger numbers are. If the list is not sorted, sort it first.'],
    idea: 'Start with the smallest and the largest. Each sum rules out one of the two, together with all its pairs.',
    names: i => String.fromCharCode(65 + i), work: 'pairs tried',
    roles: ['Left starts at', 'Right starts at', 'You compare', 'Each step settles'],
    others: [['The gift card: two prices', 'The cheapest', 'The most expensive', 'The sum with 50', 'One price'], ['Is a word the same backwards?', 'The first letter', 'The last letter', 'The two letters', 'Two letters'], ['Boats for two with a weight limit: how few?', 'The lightest person', 'The heaviest person', 'Their weight with the limit', 'The heaviest, alone or with the lightest'], ['Joining two sorted lists', 'The start of list A', 'The start of list B', 'Which one is smaller', 'The next number of the result'], ['Quicksort: small ones left, large ones right', 'The first place', 'The last place', 'Each number with the middle value', 'Every number already on its side']],
    history: 'In 1959 the student Tony Hoare worked in Moscow on a program that translated Russian into English. The dictionary was on a magnetic tape, in alphabetical order. So the words of each sentence had to be sorted before he could look them up. He invented quicksort for that. In its first form, two pointers start at both ends of the list and move toward each other.',
    sources: [['Quicksort, on Wikipedia', 'https://en.wikipedia.org/wiki/Quicksort']],
    breaks: 'Without sorting, "move to a larger number" means nothing. The arrows then walk past the right pair and throw it away.',
    broken: { arr: [20, 45, 30, 10], target: 50 },
    examples: [['Gift card', { arr: [4, 9, 15, 19, 23, 31, 36, 44], target: 50 }], ['As in patterns.cpp', { arr: [1, 2, 3, 4, 6, 8], target: 10 }], ['No such pair', { arr: [3, 8, 14, 21, 25, 40], target: 50 }]],
    fields: [['arr', 'Prices'], ['target', 'On the card']],
    grow: { say: 'prices, in the worst case', from: 10, to: 1e6, fast: n => n - 1, slow: n => n * (n - 1) / 2 },
  },
  search: {
    pattern: 'Rotated search', problem: 'Where on the memory card is clip 31?',
    story: 'A dashcam gives every clip a number. When its card is full, new clips replace the oldest ones, from the front. So the numbers {climb}, {fall once}, and climb again. Some clips were deleted, so there are gaps. {Where is} clip 31?',
    first: 'Look at the first place, then at the second, then at the third. With a million clips, that can be a million looks.',
    clues: ['The list is sorted. One look in the middle can then rule out half of it.', 'There is only one break. So one of the two halves never has it. Compare two numbers and you know which half that is.', 'You look for one thing, not for a piece or a pair.'],
    idea: 'One half is always in order. Ask whether your number is in there. If not, it is in the other half.',
    names: () => '', work: 'numbers looked at',
    roles: ['The list', 'You ask in the middle', 'You drop'],
    others: [['The dashcam: find one clip', 'Clips by place', 'Which half is in order? Is 31 in it?', 'The other half'], ['git bisect: which change broke the program?', 'Versions by date', 'Is this version broken already?', 'All later or all earlier versions'], ['The smallest truck that moves it all in 5 days', 'Possible sizes', 'Is this size enough?', 'All larger or all smaller sizes'], ['The top of a mountain path', 'Heights along the way', 'Does it still go up here?', 'The part before or behind']],
    history: 'The first search by halves was printed in 1946. The first one without a mistake followed in 1962. Even then it was not over: in 2006 Joshua Bloch told the world that the search inside Java was wrong too. For lists with more than a billion entries, (low + high) / 2 gets too large for an int. The mistake had waited there for about nine years. That is why this program writes left + (right - left) / 2.',
    sources: [['Nearly all binary searches are broken', 'https://research.google/blog/extra-extra-read-all-about-it-nearly-all-binary-searches-and-mergesorts-are-broken/'], ['The 50-year-old bug', 'https://nedbatchelder.com/blog/200606/50yearold_bug']],
    breaks: 'If numbers appear twice, the first and the middle number can be equal. Then nobody can tell which half is in order, and the pattern may drop the wrong one.',
    broken: { arr: [1, 0, 1, 1, 1], target: 0 },
    examples: [['Dashcam', { arr: [33, 34, 36, 37, 39, 24, 25, 27, 28, 30, 31], target: 31 }], ['As in patterns.cpp', { arr: [4, 5, 6, 7, 0, 1, 2], target: 0 }], ['It was deleted', { arr: [33, 34, 36, 37, 39, 24, 25, 27, 28, 30, 31], target: 29 }]],
    fields: [['arr', 'Numbers of the clips'], ['turn', 'Turned by'], ['target', 'Look for']],
    grow: { say: 'clips, in the worst case', from: 10, to: 1e9, fast: n => Math.floor(Math.log2(n)) + 1, slow: n => n },
  },
  islands: {
    pattern: 'Islands', problem: 'How many ferry stops does this coast need?',
    story: 'Every island gets one ferry stop, no matter how large it is. You have {a map} with land and water. Land that {touches} on a side belongs to the same island. {How many} stops do you need?',
    first: 'For every piece of land, walk over its whole island to see whether you know it already. A large island is walked again for every piece of land it has.',
    clues: ['You have cells with neighbors. A network of friends or roads works the same way.', 'Things that touch form a group.', 'You count the groups, or measure them. So visit each cell once, and leave a mark.'],
    idea: 'Find new land, count one, then follow it in all directions and mark every cell. A marked cell is never counted again.',
    names: () => '', work: 'cells looked at',
    roles: ['The cells', 'Joined when', 'The mark', 'The answer'],
    others: [['The coast: ferry stops', 'Pieces of land', 'They touch on a side', 'Turn land into water', 'How often you found new land'], ['The paint bucket in a drawing program', 'Pixels', 'Same color, side by side', 'The new color', 'The painted area'], ['A microscope: how many blood cells?', 'Dark pixels', 'They touch', 'Already counted', 'Number of groups'], ['Friends: how many separate circles?', 'People', 'They know each other', 'Already in a circle', 'Number of circles'], ['Minesweeper: open the empty area', 'Fields', 'Next to each other', 'Open', 'The open area']],
    history: 'In 1882 \u00C9douard Lucas printed a way out of any maze. It came from Mr. Tr\u00E9maux, who worked with telegraphs. Leave a mark at each junction when you come and when you go. If you meet a mark, turn back. This program does just that. Turning \'1\' into \'0\' is the mark. The pile of waiting calls is the way back.',
    sources: [['The game of labyrinths, by Lucas', 'https://www.cantab.net/users/michael.behrend/repubs/maze_maths/pages/lucas_ch3_en.html']],
    breaks: 'Every open step waits in a pile of calls. On an island with a million cells the pile gets too high, and the program crashes. Then keep the waiting cells in a list of your own. Also note that the program erases the map while it marks. Give it a copy if you still need the map.',
    link: ['See a pile of calls overflow', 'program-lab.html#p=runaway'],
    examples: [['Coast', { grid: ['1100010', '0100110', '0000000', '1011100', '1000101'] }], ['As in patterns.cpp', { grid: ['1100', '1100', '0011', '0001'] }], ['One snake', { grid: ['111110', '000010', '111110', '100000', '111111'] }]],
    fields: [], grow: { say: 'cells that are all land', from: 10, to: 1e6, fast: n => 5 * n + 1, slow: n => n * (4 * n + 2) },
  },
  pack: {
    pattern: 'Knapsack', problem: 'What should go into the bag?',
    story: 'A trader walks to the market and can carry {7 kg}. Each thing has a weight and a price, and there is {only one of each}. What should go into the bag to bring {the most money}?',
    first: 'Try every bag. With 4 things there are 16 of them. With 40 things there are more than a trillion.',
    clues: ['There is a limit, and it is a small whole number. So you can make a table with one box for each size of bag.', 'Every thing is a yes or a no.', 'You want the best total. Taking the best price per kg first does not work: here it brings 17, but 22 is possible.'],
    idea: 'Solve all smaller bags first and write the results down. Then each new thing asks only one question: with me, or without me?',
    names: () => '', work: 'boxes or bags worked out',
    roles: ['The limit', 'Yes or no', 'What you want'],
    others: [['The trader: a bag for 7 kg', '7 kg', 'Take this thing?', 'The most money'], ['The evening before an exam', '5 hours', 'Study this chapter?', 'The most points'], ['A break with ads on television', '120 seconds', 'Show this ad?', 'The most money'], ['A town with a fixed budget', '5 million', 'Build this?', 'The most use for people'], ['Two fair teams', 'Half of all the strength', 'Does this player go to team A?', 'As close to half as possible']],
    history: 'Richard Bellman found this way of solving problems around 1950 and called it "dynamic programming". By his own account, the name was a disguise: a powerful man in Washington hated the word "research", and nobody can say anything bad about "dynamic". In 1978, Ralph Merkle and Martin Hellman hid secret messages in a knapsack problem. A few years later, Adi Shamir broke their code.',
    sources: [['Bellman on the name', 'https://web.cs.miami.edu/home/odelia/teaching/csc317_fall19/syllabus/dy_birth.pdf'], ['The knapsack code', 'https://en.wikipedia.org/wiki/Merkle%E2%80%93Hellman_knapsack_cryptosystem']],
    breaks: 'The table has one box for each unit of the limit. Count in grams, and 7 kg becomes 7,000 boxes for each thing. With a huge limit the table is too large. The direction matters too: the row is filled from the right. From the left, the same thing could go into the bag twice.',
    examples: [['As in patterns.cpp', { items: [[1, 1], [2, 6], [3, 10], [5, 16]], room: 7 }], ['Light or heavy', { items: [[4, 9], [3, 6], [3, 6], [2, 1]], room: 6 }], ['All too heavy', { items: [[8, 30], [9, 40]], room: 7 }]],
    fields: [['weights', 'Weights in kg'], ['values', 'Prices'], ['room', 'The bag holds']],
    grow: { say: 'things, and a bag for 1,000 kg', from: 4, to: 60, steps: true, fast: n => n * 1000, slow: n => 2 ** (n + 1) - 1 },
  },
};

// Turning what people type into input for the programs.

const LIMITS = { arr: { window: 14, budget: 14, pairs: 10, search: 15 }, items: 4, room: 10 };
const numbersIn = text => (/^[\s,;]*(-?\d{1,4}([\s,;]+|$))+$/.test(text) ? text.match(/-?\d+/g).map(Number) : null);

function readInput(id, typed) {
  if (LESSONS[id].read) return LESSONS[id].read(typed);
  const wrong = message => ({ error: message });
  const whole = (name, low, high) => { const value = /^\s*-?\d{1,5}\s*$/.test(typed[name]) ? Number(typed[name]) : NaN; return value >= low && value <= high ? value : null; };
  if (id === 'pack') {
    const weights = numbersIn(typed.weights), values = numbersIn(typed.values), room = whole('room', 1, LIMITS.room);
    if (!weights || !values) return wrong('Type whole numbers with commas between them.');
    if (weights.length !== values.length) return wrong(`There are ${weights.length} weights and ${values.length} prices. Every thing needs both.`);
    if (weights.length > LIMITS.items) return wrong(`At most ${LIMITS.items} things, so that the picture stays readable.`);
    if (weights.some(value => value < 1 || value > 99) || values.some(value => value < 0 || value > 999)) return wrong('A weight must be 1 to 99, a price 0 to 999.');
    if (room === null) return wrong(`The bag can hold 1 to ${LIMITS.room} kg here.`);
    return { input: { items: weights.map((weight, i) => ({ weight, value: values[i] })), room } };
  }
  let arr = numbersIn(typed.arr);
  if (!arr) return wrong('Type whole numbers with commas between them.');
  if (arr.length < 2 || arr.length > LIMITS.arr[id]) return wrong(`Type 2 to ${LIMITS.arr[id]} numbers.`);
  if (arr.some(value => Math.abs(value) > 999)) return wrong('Use numbers from -999 to 999.');
  if (id === 'window') { const k = whole('k', 1, arr.length); return k === null ? wrong(`The window must hold 1 to ${arr.length} numbers.`) : { input: { arr, k } }; }
  if (id === 'budget') {
    if (arr.some(value => value < 1)) return wrong('This pattern needs positive numbers. What happens without them? See "When it fails" below.');
    const limit = whole('limit', 1, 9999); return limit === null ? wrong('The limit must be a whole number above 0.') : { input: { arr, limit } };
  }
  const target = whole('target', -9999, 9999), sorted = [...arr].sort((a, b) => a - b);
  if (target === null) return wrong('Type a whole number to look for.');
  if (id === 'pairs') return { input: { arr: sorted, target }, hint: sorted.some((value, i) => value !== arr[i]) ? 'The numbers were sorted for you. The pattern needs that.' : '' };
  const unique = [...new Set(sorted)], turn = whole('turn', 0, 99);
  if (turn === null) return wrong('"Turned by" must be 0 or more.');
  if (unique.length < 2) return wrong('Type at least two different numbers.');
  return { input: { arr: rotate(unique, turn), target }, hint: unique.length < arr.length ? 'Numbers that appeared twice were removed. See "When it fails" below.' : '' };
}

function exampleInput(id, example) {
  if (LESSONS[id].read) return structuredClone(example);
  if (id === 'islands') return { grid: example.grid.map(row => [...row].map(cell => cell === '1')) };
  if (id === 'pack') return { items: example.items.map(([weight, value]) => ({ weight, value })), room: example.room };
  return { ...example, arr: [...example.arr] };
}

// What the fields should show for an input.
function writeInput(id, input) {
  if (LESSONS[id].write) return LESSONS[id].write(input);
  if (id === 'islands') return {};
  if (id === 'pack') return { weights: input.items.map(item => item.weight).join(', '), values: input.items.map(item => item.value).join(', '), room: input.room };
  const { arr, ...rest } = input;
  if (id !== 'search') return { arr: arr.join(', '), ...rest };
  const sorted = [...arr].sort((a, b) => a - b);
  return { arr: sorted.join(', '), turn: Math.max(0, sorted.indexOf(arr[0])), ...rest };
}

// The honest answer, found without any trick. It shows what the pattern gets wrong on bad input.
const TRUTH = {
  budget: ({ arr, limit }) => { let best = 0; arr.forEach((_, from) => { let sum = 0; for (let to = from; to < arr.length; to++) { sum += arr[to]; if (sum <= limit) best = Math.max(best, to - from + 1); } }); return best; },
  pairs: ({ arr, target }) => arr.some((one, i) => arr.some((two, j) => i < j && one + two === target)),
  search: ({ arr, target }) => arr.indexOf(target),
};

// Everything about one pattern in one place: its steps, its picture, its text and how to read what people type.
function addLesson(id, { steps, slow, picture, truth, ...lesson }) { TRACES[id] = [steps, slow]; PICTURES[id] = picture; LESSONS[id] = lesson; if (truth) TRUTH[id] = truth; }
const refuse = error => ({ error });
const wholeIn = (text, low, high) => { const value = /^\s*-?\d{1,5}\s*$/.test(text) ? Number(text) : NaN; return value >= low && value <= high ? value : null; };
function readList(text, { least = 2, most, low = 1, high = 999 }) {
  const arr = numbersIn(text);
  if (!arr) return refuse('Type whole numbers with commas between them.');
  if (arr.length < least || arr.length > most) return refuse(`Type ${least} to ${most} numbers.`);
  return arr.some(value => value < low || value > high) ? refuse(`Use numbers from ${low} to ${high}.`) : { arr };
}
