import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { listings } from '../patterns/listing.mjs';
import { LLVM, ROOT, hasClang, load } from './load.mjs';

const { TRACES, lineOf, rotate, LESSONS, readInput, writeInput, exampleInput, TRUTH, PATTERNS, GUIDE, QUIZ, PICTURES } = load(['steps', 'lessons', 'guide', 'draw', 'rows', 'links', 'choices', 'streams'].map(name => `patterns/${name}.js`), 'TRACES, lineOf, rotate, LESSONS, readInput, writeInput, exampleInput, TRUTH, PATTERNS, GUIDE, QUIZ, PICTURES');
const CPP = path.join(ROOT, '../../src/dsa/patterns.cpp'), SLOW = path.join(ROOT, 'patterns/slow.cpp');
const LINES = listings(fs.readFileSync(CPP, 'utf8'), fs.readFileSync(SLOW, 'utf8')), IDS = Object.keys(LESSONS);

// A fixed row of numbers that only looks random, so that every run checks the same cases.
let seed = 7;
const roll = below => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % below; };
const row = (length, make) => Array.from({ length }, make);
const some = (count, below) => [...new Set(row(count, () => 1 + roll(below)))];
const twins = () => { const pairs = some(1 + roll(5), 200), alone = 201 + roll(50); return [...pairs, alone, ...pairs].map(value => [roll(1000), value]).sort((a, b) => a[0] - b[0]).map(([, value]) => value); };
// Children are listed after their parents, and `null` is an empty place. The values of a search tree come from its shape.
const levelTree = count => { const tree = [1]; let open = 1, used = 1; while (open) { open--; for (let side = 0; side < 2; side++) { const there = used < count && (open === 0 && side === 1 && used < 2 || roll(3) > 0); if (there) { tree.push(++used); open++; } else tree.push(null); } } while (tree.at(-1) === null) tree.pop(); return tree; };
const CASES = {
  window: row(40, () => { const arr = row(1 + roll(12), () => roll(60) - 25); return { arr, k: 1 + roll(arr.length) }; }),
  budget: row(40, () => ({ arr: row(1 + roll(12), () => 1 + roll(30)), limit: 1 + roll(70) })),
  pairs: row(40, () => ({ arr: row(2 + roll(8), () => roll(40) - 8).sort((a, b) => a - b), target: roll(70) })),
  search: row(60, () => { const arr = rotate([...new Set(row(2 + roll(13), () => roll(60) - 20))].sort((a, b) => a - b), roll(14)); return { arr, target: roll(3) ? arr[roll(arr.length)] : roll(60) - 20 }; }),
  islands: row(25, () => { const wide = 1 + roll(6), dry = 2 + roll(3); return { grid: row(1 + roll(5), () => row(wide, () => roll(dry) > 0)) }; }),
  pack: row(40, () => ({ items: row(1 + roll(4), () => ({ weight: 1 + roll(6), value: roll(20) })), room: 1 + roll(10) })),
  stack: row(40, () => ({ arr: row(1 + roll(10), () => 1 + roll(12)) })),
  xor: row(30, () => ({ arr: twins() })),
  cyclic: row(40, () => { const size = 1 + roll(9); return { arr: row(size, () => roll(size + 2)) }; }),
  flip: [0, 1, 2, 7, 8, 255, 1023, ...row(20, () => roll(1000))].map(num => ({ num })),
  topo: row(50, () => { const count = 2 + roll(7), edges = row(1 + roll(10), () => [roll(count), roll(count)]).filter(([from, to]) => from !== to && (roll(12) === 0 || from > to)); return { count, edges: [...new Map(edges.map(edge => [String(edge), edge])).values()] }; }),
  bfs: row(30, () => ({ tree: levelTree(1 + roll(14)) })),
  dfs: row(30, () => readInput('dfs', { arr: some(1 + roll(9), 90).join(', ') }).input),
  cycle: row(12, i => i + 1).flatMap((_, i) => row(i + 2, (__, back) => ({ count: i + 1, back }))),
  subsets: row(12, () => ({ arr: some(1 + roll(4), 50) })),
  backtrack: row(10, () => ({ arr: some(2 + roll(3), 50) })),
  steps: row(9, (_, i) => ({ n: i + 1 })),
  heaps: row(40, () => ({ arr: row(1 + roll(11), () => 1 + roll(40)) })),
  merge: row(30, () => ({ lists: [[1 + roll(9)], ...row(roll(4), () => row(roll(6), () => roll(60)).sort((a, b) => a - b))] })),
  intervals: row(40, () => ({ spans: row(1 + roll(8), () => { const from = roll(20); return [from, from + 1 + roll(5)]; }) })),
  trie: row(40, () => { const word = () => row(1 + roll(5), () => 'abc'[roll(3)]).join(''); return { words: [...new Set(row(1 + roll(8), word))], prefix: word() }; }),
};
for (const id of IDS) CASES[id].push(...LESSONS[id].examples.map(([, example]) => exampleInput(id, example)));

test('the slow way and the clever way agree', () => {
  for (const id of IDS) for (const input of CASES[id]) { const [clever, slow] = TRACES[id].map(run => run(input).answer), name = `${id} ${JSON.stringify(input)}`; if (LESSONS[id].agrees) assert.ok(LESSONS[id].agrees(input, clever, slow), name); else assert.deepEqual(clever, slow, name); if (id === 'search') assert.equal(slow, input.arr.indexOf(input.target)); }
});

test('every step points at a line of the program', () => {
  for (const id of IDS) for (const input of CASES[id]) TRACES[id].forEach((run, way) => { const lines = LINES[id][way].flat().map(line => line.text); for (const frame of run(input).frames) assert.notEqual(lineOf(lines, frame.at), -1, `${id}: ${frame.at}`); });
});

test('every step has a complete picture', () => {
  for (const id of IDS) for (const input of [...CASES[id], ...(LESSONS[id].broken ? [LESSONS[id].broken] : [])]) for (const run of TRACES[id]) for (const frame of run(input).frames) { const { wide, high, body } = PICTURES[id](frame, LESSONS[id], { editable: true }); assert.ok(wide > 0 && high > 0, id); assert.doesNotMatch(body, /undefined|NaN|null|\[object/, `${id} ${JSON.stringify(input)} ${frame.say}`); const ids = body.match(/data-id="[^"]*"/g); assert.equal(new Set(ids).size, ids.length, `${id}: ${ids.find((one, i) => ids.indexOf(one) !== i)}`); }
});

test('the work only grows, and the sentences are complete', () => {
  for (const id of IDS) for (const input of CASES[id]) for (const run of TRACES[id]) { let before = 0; for (const { work, say } of run(input).frames) { assert.ok(work >= before); before = work; assert.doesNotMatch(say, /undefined|NaN|null|\[object/); assert.match(say, /[.?!]$/, say); } }
});

test('every question has its right answer among different choices', () => {
  let asked = 0;
  for (const id of IDS) for (const input of CASES[id]) for (const { ask } of TRACES[id][0](input).frames) if (ask) { asked++; assert.ok(ask.all.includes(ask.right), `${id}: ${ask.q}`); assert.ok(new Set(ask.all).size === ask.all.length && ask.all.length > 1, `${id}: ${ask.q}`); assert.doesNotMatch(ask.q + ask.why, /undefined|NaN/); }
  assert.ok(asked > 200);
});

test('the clever way never does more work in the examples', () => {
  for (const id of IDS) for (const [name, example] of LESSONS[id].examples) { const [clever, slow] = TRACES[id].map(run => run(exampleInput(id, example)).work); if (name === LESSONS[id].examples[0][0]) assert.ok(clever < slow, `${id}: ${clever} and ${slow}`); }
});

test('the patterns fail on the bad input, as the page says', () => {
  for (const id of IDS) if (LESSONS[id].broken) assert.notEqual(TRACES[id][0](LESSONS[id].broken).answer, TRUTH[id](LESSONS[id].broken), id);
  for (const id of Object.keys(TRUTH)) for (const input of CASES[id]) assert.equal(TRACES[id][0](input).answer, TRUTH[id](input), id);
});

test('examples survive the way through the text fields', () => {
  for (const id of IDS) if (id !== 'islands') for (const [name, example] of LESSONS[id].examples) { const { names, ...input } = exampleInput(id, example), typed = Object.fromEntries(Object.entries(writeInput(id, input)).map(([key, value]) => [key, String(value)])); assert.deepEqual(readInput(id, typed).input, input, `${id}: ${name}`); }
});
test('bad input is refused with a sentence', () => {
  for (const [id, typed] of [['window', { arr: '1, 2', k: '3' }], ['window', { arr: 'a', k: '1' }], ['budget', { arr: '1, -2', limit: '3' }], ['pairs', { arr: '1', target: '3' }], ['search', { arr: '1, 1', turn: '0', target: '1' }], ['pack', { weights: '1, 2', values: '3', room: '5' }], ['pack', { weights: '1', values: '3', room: '50' }], ['window', { arr: '<b>', k: '1' }],
    ['stack', { arr: '1' }], ['xor', { arr: '1, 1, 2, 3' }], ['cyclic', { arr: '-1, 2' }], ['flip', { num: '5000' }], ['cycle', { count: '4', back: '5' }], ['topo', { edges: 'A > A' }], ['topo', { edges: '<b>' }], ['bfs', { tree: '-, 1' }], ['bfs', { tree: '1, -, -, 4' }], ['dfs', { arr: '1, 2, 3, 4, 5, 6, 7, 8, 9' }], ['subsets', { arr: '1, 2, 3, 4, 5' }], ['backtrack', { arr: '3, 3' }], ['steps', { n: '40' }], ['heaps', { arr: '' }], ['merge', { lists: ' / ' }], ['intervals', { spans: '9-3' }], ['trie', { words: '<img>', prefix: 'a' }], ['trie', { words: 'tea', prefix: '' }]]) assert.match(readInput(id, typed).error ?? '', /\.$|\?/, id);
});

test('clues, table rows and columns fit together', () => {
  for (const id of IDS) { const { story, clues, roles, others } = LESSONS[id]; assert.equal(story.match(/\{[^}]+\}/g).length, clues.length, id); for (const line of others) assert.equal(line.length, roles.length + (roles.length === line.length ? 0 : 1), `${id}: ${line[0]}`); }
});
test('the guide and the quiz only name patterns that exist', () => {
  const source = fs.readFileSync(CPP, 'utf8'), led = GUIDE.flatMap(([, , wishes]) => wishes.map(([, key]) => key));
  for (const { fn, name } of Object.values(PATTERNS)) assert.ok(source.includes(` ${fn}(`), name);
  assert.deepEqual(Object.keys(PATTERNS).sort(), [...IDS].sort());
  assert.deepEqual([...new Set(QUIZ.map(([, right]) => right))].sort(), [...IDS].sort());
  assert.deepEqual([...led].sort(), Object.keys(PATTERNS).sort());
  for (const [text, right, wrong] of QUIZ) { assert.ok(PATTERNS[right] && wrong.every(key => PATTERNS[key]) && !wrong.includes(right), text); assert.match(text, /\{/); }
});

test('the compiled programs give the same answers as the pictures', { skip: !hasClang }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'patterns-'));
  try {
    const nodes = tree => `{${tree.map(value => value ?? -1).join(', ')}}`, list = values => `std::vector<int>{${values.join(', ')}}`, land = grid => `std::vector<std::vector<char>>{${grid.map(line => `std::vector<char>{${line.map(cell => (cell ? "'1'" : "'0'")).join(', ')}}`).join(', ')}}`;
    const call = {
      window: input => [`SlidingWindow::maxSubarraySum(${list(input.arr)}, ${input.k})`, `SlowWay::maxSubarraySum(${list(input.arr)}, ${input.k})`],
      budget: input => [`SlidingWindow::longestSubarraySumLimit(${list(input.arr)}, ${input.limit})`, `SlowWay::longestSubarraySumLimit(${list(input.arr)}, ${input.limit})`],
      pairs: input => [`PointerTechniques::pairWithTargetSum(${list(input.arr)}, ${input.target})`, `SlowWay::pairWithTargetSum(${list(input.arr)}, ${input.target})`],
      search: input => [`SearchCombinatorial::searchRotated(${list(input.arr)}, ${input.target})`, `SlowWay::searchRotated(${list(input.arr)}, ${input.target})`],
      islands: input => [`islands(${land(input.grid)})`, `SlowWay::numIslands(${land(input.grid)})`],
      stack: ({ arr }) => [`DataStructures::nextGreaterElement(${list(arr)})`, `SlowWay::nextGreaterElement(${list(arr)})`],
      xor: ({ arr }) => [`BitwiseXOR::findSingleNumber(${list(arr)})`, `SlowWay::findSingleNumber(${list(arr)})`],
      cyclic: ({ arr }) => ['SortingMerging', 'SlowWay'].map(space => `missing(${list(arr)}, ${space}::cyclicSort)`),
      flip: ({ num }) => [`BitwiseXOR::bitwiseComplement(${num})`, `SlowWay::bitwiseComplement(${num})`],
      topo: ({ count, edges }) => ['GraphTreeTraversal', 'SlowWay'].map(space => `order(${space}::topologicalSort(${count}, {${edges.map(([from, to]) => `{${from}, ${to}}`).join(', ')}}))`),
      bfs: ({ tree }) => [`print_tree<GraphTreeTraversal::TreeNode>(${nodes(tree)}, GraphTreeTraversal::treeBFS)`, `print_tree<SlowWay::TreeNode>(${nodes(tree)}, SlowWay::treeBFS)`],
      dfs: ({ tree }) => [`print_tree<GraphTreeTraversal::TreeNode>(${nodes(tree)}, GraphTreeTraversal::treeDFS)`, `print_tree<SlowWay::TreeNode>(${nodes(tree)}, SlowWay::treeDFS)`],
      cycle: ({ count, back }) => [`chain<PointerTechniques::ListNode>(${count}, ${back}, PointerTechniques::hasCycle)`, `chain<SlowWay::ListNode>(${count}, ${back}, SlowWay::hasCycle)`],
      subsets: ({ arr }) => ['SearchCombinatorial', 'SlowWay'].map(space => `selections(${space}::findSubsets(${list(arr)}))`),
      backtrack: ({ arr }) => [`routes(clever_routes(${list(arr)}))`, `routes(SlowWay::getPermutations(${list(arr)}))`],
      steps: ({ n }) => [`DynamicProgramming::fibonacci(${n})`, `SlowWay::fibonacci(${n})`],
      heaps: ({ arr }) => ['DataStructures', 'SlowWay'].map(space => `middles<${space}::MedianFinder>(${list(arr)})`),
      merge: ({ lists }) => ['SortingMerging', 'SlowWay'].map(space => `${space}::mergeKLists(std::vector<std::vector<int>>{${lists.map(list).join(', ')}})`),
      intervals: ({ spans }) => { const all = spans.map(([from, to]) => `{${from}, ${to}}`).join(', '); return [`clever_spans({${all}})`, `blocks(SlowWay::mergeIntervals({${all}}))`]; },
      trie: ({ words, prefix }) => { const all = `std::vector<std::string>{${words.map(word => `"${word}"`).join(', ')}}`; return [`suggests(${all}, "${prefix}")`, `SlowWay::startsWith(${all}, "${prefix}")`]; },
      pack: ({ items, room }) => { const values = list(items.map(item => item.value)), weights = list(items.map(item => item.weight)); return [`DynamicProgramming::knapsack01(${values}, ${weights}, ${room})`, `SlowWay::bestFrom(${values}, ${weights}, 0, ${room})`]; },
    };
    const jobs = IDS.flatMap(id => [...CASES[id], ...(LESSONS[id].broken ? [LESSONS[id].broken] : [])].flatMap(input => TRACES[id].map((run, way) => [call[id](input)[way], run(input).answer, `${id} ${way} ${JSON.stringify(input)}`])));
    const include = file => `#include "${file.replaceAll('\\', '/')}"`, median = 'DataStructures::MedianFinder finder;\n  for (int num : {1, 2, 3, 4, 5}) finder.addNum(num);\n  std::println("{}", finder.findMedian());';
    // The answers are printed one per line, in the same form as the page writes them.
    const helpers = `
auto islands(std::vector<std::vector<char>> grid) -> int { return GraphTreeTraversal::numIslands(grid); }
auto text(int value) -> std::string { return std::to_string(value); }
auto text(const std::string& value) -> std::string { return value; }
auto text(const std::vector<int>& values) -> std::string { std::string out; for (int value : values) out += (out.empty() ? "" : " ") + std::to_string(value); return out; }
template <typename Value> void show(const Value& value) { std::println("{}", text(value)); }
auto order(const std::vector<int>& tasks) -> std::string { return tasks.empty() ? "none" : text(tasks); }
template <typename Sort> auto missing(std::vector<int> seats, Sort sort) -> std::string { sort(seats); std::vector<int> wrong; for (int i = 0; i < static_cast<int>(seats.size()); ++i) if (seats[i] != i + 1) wrong.push_back(i + 1); return order(wrong); }
template <typename Node> auto make_node(int value) -> Node { if constexpr (std::is_constructible_v<Node, int> && !std::is_aggregate_v<Node>) return Node(value); else return Node{value, {}}; }
template <typename Node, typename Print> auto print_tree(const std::vector<int>& values, Print print) -> std::string {
  std::deque<Node> nodes; std::size_t at = 0;
  auto next = [&]() -> Node* { if (at >= values.size() || values[at] < 0) { ++at; return nullptr; } return &nodes.emplace_back(make_node<Node>(values[at++])); };
  next();
  for (std::size_t i = 0; i < nodes.size(); ++i) { Node* left = next(); nodes[i].left = left; Node* right = next(); nodes[i].right = right; }
  print(&nodes[0]);
  return "";
}
template <typename Node, typename Check> auto chain(int count, int back, Check check) -> int { std::deque<Node> pages; for (int i = 1; i <= count; ++i) pages.push_back(make_node<Node>(i)); for (int i = 0; i + 1 < count; ++i) pages[i].next = &pages[i + 1]; if (back > 0) pages[count - 1].next = &pages[back - 1]; return check(&pages[0]); }
auto selections(const std::vector<std::vector<int>>& all) -> std::string { std::string out; for (const auto& one : all) out += (out.empty() ? "{" : " {") + text(one) + "}"; return out; }
auto routes(const std::vector<std::vector<int>>& all) -> std::string { std::string out; for (const auto& one : all) out += (out.empty() ? "" : ", ") + text(one); return out; }
auto clever_routes(std::vector<int> stops) -> std::vector<std::vector<int>> { return SearchCombinatorial::getPermutations(stops); }
template <typename Finder> auto middles(const std::vector<int>& prices) -> std::string { Finder finder; std::string out; for (int price : prices) { finder.addNum(price); out += (out.empty() ? "" : " ") + std::format("{}", finder.findMedian()); } return out; }
template <typename Span> auto blocks(const std::vector<Span>& all) -> std::string { std::string out; for (const auto& one : all) out += (out.empty() ? "" : ", ") + std::format("{}-{}", one.start, one.end); return out; }
auto clever_spans(std::vector<SortingMerging::Interval> all) -> std::string { return blocks(SortingMerging::mergeIntervals(all)); }
auto suggests(const std::vector<std::string>& words, const std::string& prefix) -> int { DataStructures::Trie trie; for (const auto& word : words) trie.insert(word); return trie.startsWith(prefix); }
`;
    // One function with thousands of calls compiles slowly, so the calls are spread over many.
    const parts = Array.from({ length: Math.ceil(jobs.length / 50) }, (_, i) => jobs.slice(i * 50, i * 50 + 50));
    fs.writeFileSync(path.join(dir, 'all.cpp'), `#define main patterns_main\n${include(CPP)}\n#undef main\n${include(SLOW)}\n#include <deque>\n#include <format>\n#include <type_traits>\n${helpers}\n${parts.map((part, i) => `void part${i}() {\n${part.map(([code]) => `  std::print("# "); show(${code});`).join('\n')}\n}`).join('\n')}\nauto main() -> int {\n  ${median}\n${parts.map((_, i) => `  part${i}();`).join('\n')}\n}\n`);
    const built = spawnSync(path.join(LLVM, 'clang++.exe'), ['-std=c++23', '-w', '-O0', 'all.cpp', '-o', 'all.exe'], { cwd: dir, encoding: 'utf8' });
    assert.equal(built.status, 0, built.stderr);
    // Two programs print on their own, level by level, so a line break inside an answer becomes a bar.
    const [middle, ...answers] = spawnSync(path.join(dir, 'all.exe'), { encoding: 'utf8', maxBuffer: 2 ** 26 }).stdout.replace(/\r/g, '').split('# ').map(part => part.trim().split('\n').map(line => line.trim()).filter(Boolean).join(' | '));
    assert.equal(middle, '3', 'the median of 1 to 5');
    assert.equal(answers.length, jobs.length);
    jobs.forEach(([, expected, name], i) => assert.equal(answers[i], String(typeof expected === 'boolean' ? Number(expected) : expected), name));
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
