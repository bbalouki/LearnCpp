// Cuts single functions out of a C++ file, with their real line numbers. Members of a class lose their indentation.
export function functionLines(source, name) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const from = lines.findIndex(line => /^( {4})?[A-Za-z]/.test(line) && !line.endsWith(';') && line.includes(` ${name}(`)), edge = lines[from]?.match(/^ */)[0] ?? '', to = lines.findIndex((line, i) => i >= from && line === `${edge}}`);
  if (from < 0 || to < 0) throw new Error(`Function ${name} was not found.`);
  return lines.slice(from, to + 1).map((text, i) => ({ number: from + i + 1, text: text.slice(edge.length) }));
}

const NAMES = {
  window: [['maxSubarraySum']], budget: [['longestSubarraySumLimit']], pairs: [['pairWithTargetSum']], search: [['searchRotated']],
  stack: [['nextGreaterElement']], xor: [['findSingleNumber']], cyclic: [['cyclicSort']], flip: [['bitwiseComplement']],
  islands: [['numIslands', 'dfsIsland'], ['numIslands', 'walkIsland']], topo: [['topologicalSort']], bfs: [['treeBFS'], ['treeBFS', 'printLevel']], dfs: [['treeDFS'], ['treeDFS', 'nextLarger']], cycle: [['hasCycle']],
  pack: [['knapsack01'], ['bestFrom']], subsets: [['findSubsets']], backtrack: [['permuteHelper'], ['getPermutations']], steps: [['fibonacci']],
  heaps: [['addNum', 'findMedian']], merge: [['mergeKLists']], intervals: [['mergeIntervals']], trie: [['startsWith', 'insert'], ['startsWith']],
};
export const listings = (clever, slow) => Object.fromEntries(Object.entries(NAMES).map(([id, [quick, plain = quick]]) => [id, [quick, plain].map((names, i) => names.map(name => functionLines(i ? slow : clever, name)))]));
