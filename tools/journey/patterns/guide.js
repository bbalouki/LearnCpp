// From a problem to a pattern. `fn` is the function in the C++ file, `see` the lesson that draws it.

const PATTERNS = {
  window: { name: 'Fixed window', fn: 'maxSubarraySum', see: 'window' },
  budget: { name: 'Growing window', fn: 'longestSubarraySumLimit', see: 'budget' },
  pairs: { name: 'Two pointers', fn: 'pairWithTargetSum', see: 'pairs' },
  search: { name: 'Search by halves', fn: 'searchRotated', see: 'search' },
  islands: { name: 'Islands', fn: 'numIslands', see: 'islands' },
  pack: { name: 'Knapsack', fn: 'knapsack01', see: 'pack' },
  stack: { name: 'Monotonic stack', fn: 'nextGreaterElement' },
  xor: { name: 'Single number', fn: 'findSingleNumber' },
  cyclic: { name: 'Cyclic sort', fn: 'cyclicSort' },
  cycle: { name: 'Fast and slow pointers', fn: 'hasCycle' },
  topo: { name: 'Topological sort', fn: 'topologicalSort' },
  bfs: { name: 'Level by level (BFS)', fn: 'treeBFS' },
  dfs: { name: 'Branch by branch (DFS)', fn: 'treeDFS' },
  subsets: { name: 'Subsets', fn: 'findSubsets' },
  backtrack: { name: 'Backtracking', fn: 'permuteHelper' },
  steps: { name: 'Small answers first', fn: 'fibonacci' },
  heaps: { name: 'Two heaps', fn: 'addNum' },
  merge: { name: 'K-way merge', fn: 'mergeKLists' },
  intervals: { name: 'Merge intervals', fn: 'mergeIntervals' },
  trie: { name: 'Trie', fn: 'startsWith' },
};

const GUIDE = [
  ['A row of things', 'days, prices, letters', [
    ['A piece without gaps, with a fixed length', 'window', 'Slide a window over the row. Add what comes in, subtract what goes out.', 'The best seven days in a row for a sale'],
    ['The longest or shortest piece that keeps to a limit', 'budget', 'Let the window grow on the right, and shrink it on the left when it is too much.', 'As many songs in a row as fit into a workout'],
    ['Two things that fit together', 'pairs', 'Sort the row. Then come from both ends. Each comparison rules one end out.', 'Two parcels that fill a truck exactly'],
    ['One thing in a sorted row', 'search', 'Look in the middle and drop the half that cannot have it.', 'The first version of a program with a bug'],
    ['For each thing, the next one that is larger', 'stack', 'Keep the things that still wait for an answer in a stack. A large newcomer answers all smaller ones at once.', 'How many days until it gets warmer?'],
    ['The one thing without a twin', 'xor', 'Combine all numbers with XOR. Twins cancel each other, and the single one is left.', 'One of the paired sensors has lost its partner'],
    ['Which of the numbers 1 to n is missing or doubled', 'cyclic', 'Every number has a home: 5 belongs in place 5. Send each one home, then look who is wrong.', 'Which ticket number was sold twice?'],
  ]],
  ['Things that are connected', 'maps, trees, chains', [
    ['How many separate groups there are', 'islands', 'Find something new, follow it in all directions, and mark everything on the way.', 'Which houses lose power together?'],
    ['An order in which nothing comes too early', 'topo', 'Start with what needs nothing. Cross it off everywhere, and see what is free now.', 'Which course do I have to take first?'],
    ['The nearest one, or one level after the other', 'bfs', 'Keep a waiting line. First all direct neighbors, then their neighbors.', 'How few changes of train do I need?'],
    ['Something about each whole branch', 'dfs', 'Go down one branch to its end, then come back with the result.', 'How large is each folder on the disk?'],
    ['Whether a chain runs in a circle', 'cycle', 'Send two walkers, one twice as fast. In a circle, the fast one meets the slow one again.', 'A web page forwards to a page that forwards back'],
  ]],
  ['Choices to make', 'take it or leave it', [
    ['The best total under a limit', 'pack', 'Solve every smaller limit first, and write the results into a table.', 'Which projects fit into the budget?'],
    ['Every possible selection', 'subsets', 'Start with the empty selection. Each new thing doubles the list: once without it, once with it.', 'All pizzas you can make with five toppings'],
    ['Every order, or a puzzle with rules', 'backtrack', 'Try something, go on, and take it back when it does not work.', 'A sudoku, or a seating plan for a wedding'],
    ['An answer made of smaller answers', 'steps', 'Work out the small cases first and keep only what the next one needs.', 'In how many ways can you climb 30 stairs, one or two at a time?'],
  ]],
  ['Many lists, or data that keeps coming', 'streams, calendars, words', [
    ['The middle value at any moment', 'heaps', 'Keep the smaller half in one heap and the larger half in another. The middle is always on top.', 'The usual price of a flat, while new offers come in'],
    ['One sorted list out of many sorted lists', 'merge', 'Look only at the first entry of each list. Take the smallest, and move on in that list.', 'One time line out of the log files of 20 servers'],
    ['Time spans that overlap', 'intervals', 'Sort them by their start. Each one either touches the last one or begins a new block.', 'When is nobody in a meeting?'],
    ['Words by their first letters', 'trie', 'Store the words as a tree of letters. Words with the same beginning share a path.', 'Suggestions while you type'],
  ]],
];

// Practice. Words in {braces} light up after the answer.
const QUIZ = [
  ['A nurse checks a patient\'s pulse. An alarm must sound when the average of {the last 10 measurements} is too high. A {new measurement arrives every second}.', 'window', ['budget', 'heaps', 'search'], 'The length is fixed: always 10. One value comes in, one goes out, and the sum follows.'],
  ['A hiker has water for 20 km. The trail has huts with known distances between them. What is {the longest part of the trail}, hut to hut, that is {not longer than 20 km}?', 'budget', ['window', 'pack', 'search'], 'It is one piece without gaps, with a limit but no fixed length. Distances are positive, so the window may grow and shrink.'],
  ['A chemist has a {sorted} list of weights and needs {two} of them that are {exactly 100 grams} together.', 'pairs', ['pack', 'search', 'xor'], 'Two things, sorted, with a goal. Come from both ends.'],
  ['A test passes on Monday\'s version of a program and fails on Friday\'s. There were 500 changes in between, {in order}. {Which change} broke it?', 'search', ['topo', 'budget', 'cycle'], 'Before the bad change all is fine, after it all is broken. So one test in the middle rules out half of the changes. Nine tests are enough.'],
  ['After a storm, you have a photo from the air with wet and dry spots. {How many separate} puddles are there, if spots that {touch} belong together?', 'islands', ['intervals', 'bfs', 'subsets'], 'Cells that touch form groups, and you count the groups. Mark each puddle completely before you look for the next.'],
  ['A radio station has {exactly 60 minutes} and 30 songs, each with a length and a score from listeners. Songs may be {played in any order}, each {at most once}. What is {the best total score}?', 'pack', ['budget', 'window', 'backtrack'], 'It sounds like a growing window, but the songs do not have to be neighbors. Each song is a yes or a no, under a limit.'],
  ['A house has 40 steps in its building plan. The roof {needs} the walls, the walls {need} the floor. {In which order} should the work be done?', 'topo', ['bfs', 'intervals', 'backtrack'], '"This before that" is a network of arrows. Start with the steps that need nothing.'],
  ['Everyone in the team sent the times when they are busy. {Join the times that overlap} to see when the whole team is busy.', 'intervals', ['merge', 'budget', 'heaps'], 'Spans with a start and an end that overlap: sort by start, then join.'],
  ['For each day of the year: how many days do you have to wait {until the next warmer day}?', 'stack', ['window', 'pairs', 'search'], '"The next larger one, for each" is the sign of a stack of waiting days.'],
  ['A shop with a million products should suggest names {while you type the first letters}.', 'trie', ['search', 'subsets', 'merge'], 'First letters mean a tree of letters. A sorted list and search by halves would also work, but the tree goes on with each new letter.'],
  ['Salaries arrive one by one. After each of them, the page must show {the middle} salary.', 'heaps', ['window', 'search', 'merge'], 'The middle of data that keeps coming: two heaps, one for each half.'],
  ['Eight sensors write {sorted} log files. You need {one sorted file} with everything.', 'merge', ['intervals', 'heaps', 'pairs'], 'Many sorted lists become one. Only the first line of each file matters.'],
  ['A treasure hunt: each note {tells you where the next note is}. Is there an end, or do you {run in circles} forever?', 'cycle', ['bfs', 'topo', 'xor'], 'A chain that may be a circle: send a fast and a slow walker.'],
  ['You change trains as {few times} as possible. From your city you know all direct connections, and from those cities too.', 'bfs', ['dfs', 'pack', 'topo'], 'Fewest steps means level by level: first everything you reach directly, then everything with one change.'],
  ['You have to seat 9 guests. Some do {not want to sit next to each other}. Find {any plan that works}.', 'backtrack', ['subsets', 'pack', 'topo'], 'An order with rules: seat one guest after the other, and take the last one back when nobody fits.'],
  ['Every glove in the box has a partner with the same number, {except one}. Which one? You may {not write anything down}.', 'xor', ['pairs', 'cyclic', 'search'], 'Twins cancel out with XOR, and it needs only one number of memory.'],
];
