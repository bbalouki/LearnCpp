// Cuts single functions out of a C++ file, with their real line numbers.
export function functionLines(source, name) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const from = lines.findIndex(line => /^[A-Za-z]/.test(line) && line.includes(` ${name}(`)), to = lines.findIndex((line, i) => i >= from && line === '}');
  if (from < 0 || to < 0) throw new Error(`Function ${name} was not found.`);
  return lines.slice(from, to + 1).map((text, i) => ({ number: from + i + 1, text }));
}

const NAMES = {
  window: [['maxSubarraySum'], ['maxSubarraySum']], budget: [['longestSubarraySumLimit'], ['longestSubarraySumLimit']],
  pairs: [['pairWithTargetSum'], ['pairWithTargetSum']], search: [['searchRotated'], ['searchRotated']],
  islands: [['numIslands', 'dfsIsland'], ['numIslands', 'walkIsland']], pack: [['knapsack01'], ['bestFrom']],
};
export const listings = (clever, slow) => Object.fromEntries(Object.entries(NAMES).map(([id, pair]) => [id, pair.map((names, i) => names.map(name => functionLines(i ? slow : clever, name)))]));
