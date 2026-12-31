// A toy cache and a toy branch guesser. Both follow the simple rules of the textbook.
class ToyCache {
  constructor(room) { this.room = room; this.clear(); }
  clear() { this.lines = []; this.hits = 0; this.misses = 0; }
  // The line used last sits at the front. When there is no room, the one at the back goes.
  touch(line) {
    const at = this.lines.indexOf(line), hit = at >= 0; let gone = null;
    if (hit) { this.lines.splice(at, 1); this.hits++; } else { this.misses++; if (this.lines.length >= this.room) gone = this.lines.pop(); }
    this.lines.unshift(line); return { hit, gone };
  }
}
// Two bits of memory: 0 and 1 say no, 2 and 3 say yes. One surprise is not enough to change its mind.
class ToyGuesser {
  constructor() { this.clear(); }
  clear() { this.state = 1; this.right = 0; this.wrong = 0; }
  see(truth) { const guess = this.state >= 2; if (guess === truth) this.right++; else this.wrong++; this.state = Math.max(0, Math.min(3, this.state + (truth ? 1 : -1))); return guess; }
}
// The same numbers on every visit, so that the text on the page stays true.
function dice(seed) { let s = seed >>> 0; return n => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor(s / 4294967296 * n); }; }
function mixUp(list, roll) { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = roll(i + 1); [out[i], out[j]] = [out[j], out[i]]; } return out; }
function walkOrder(kind, rows, columns) {
  const all = []; if (kind === 'columns') { for (let c = 0; c < columns; c++) for (let r = 0; r < rows; r++) all.push(r * columns + c); return all; }
  for (let i = 0; i < rows * columns; i++) all.push(i); return kind === 'random' ? mixUp(all, dice(7)) : all;
}
function humanTime(seconds) {
  const s = Math.round(seconds); if (s < 60) return `${s} second${s === 1 ? '' : 's'}`; const m = Math.floor(s / 60), r = s % 60; return `${m} minute${m === 1 ? '' : 's'}${r ? ` and ${r} second${r === 1 ? '' : 's'}` : ''}`;
}
const sizeName = bytes => bytes >= 1048576 ? `${+(bytes / 1048576).toFixed(1)} MB` : `${bytes / 1024} KB`;

// Runs in a worker of the browser, so it may use nothing from outside itself.
function measureHere() {
  const best = (count, times, work) => { let low = Infinity; for (let q = 0; q < times; q++) { const t = performance.now(); self.sink = work(); low = Math.min(low, (performance.now() - t) * 1e6 / count); } return low; };
  let state = 2026; const roll = n => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return Math.floor(state / 4294967296 * n); };
  const tell = (part, value) => self.postMessage({ part, value });
  const chase = bytes => {
    const n = bytes / 64, order = new Int32Array(n), next = new Int32Array(bytes / 4); for (let i = 0; i < n; i++) order[i] = i; for (let i = n - 1; i > 0; i--) { const j = roll(i + 1), o = order[i]; order[i] = order[j]; order[j] = o; } for (let i = 0; i < n; i++) next[order[i] * 16] = order[(i + 1) % n] * 16;
    const steps = 1500000, run = () => { let at = 0; for (let i = 0; i < steps; i++) at = next[at]; return at; }; run(); return best(steps, 4, run);
  };
  const ladder = []; for (let bytes = 4096; bytes <= 134217728; bytes *= 2) { try { ladder.push([bytes, chase(bytes)]); } catch { break; } tell('ladder', ladder); }
  let side = 4000, grid; for (;;) { try { grid = new Int32Array(side * side).fill(1); break; } catch (error) { side /= 2; if (side < 500) throw error; } }
  const total = side * side, walk = (outer, inner) => () => { let sum = 0; for (let a = 0; a < side; a++) for (let b = 0; b < side; b++) sum = sum + grid[a * outer + b * inner] | 0; return sum; };
  const jump = () => { let sum = 0, s = 2026; for (let i = 0; i < total; i++) { s = Math.imul(s, 1664525) + 1013904223 | 0; sum = sum + grid[Math.floor((s >>> 0) / 4294967296 * total)] | 0; } return sum; };
  tell('grid', { rows: best(total, 5, walk(side, 1)), columns: best(total, 3, walk(1, side)), random: best(total, 3, jump) });
  const items = new Int32Array(1000000); for (let i = 0; i < items.length; i++) items[i] = roll(256);
  const large = () => { let sum = 0, other = 0; for (let i = 0; i < items.length; i++) { const v = items[i]; if (v >= 128) sum = sum + v | 0; else other = other ^ i; } return sum + other; };
  for (let i = 0; i < 5; i++) large(); const shuffled = best(items.length, 9, large); items.sort(); const sorted = best(items.length, 9, large);
  tell('branch', { sorted, shuffled }); tell('done', true);
}
