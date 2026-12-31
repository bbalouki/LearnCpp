import assert from 'node:assert/strict';
import test from 'node:test';
import { json, load } from './load.mjs';

const { ToyCache, ToyGuesser, walkOrder, humanTime } = load('speed/model.js', 'ToyCache, ToyGuesser, walkOrder, humanTime');
const walk = (kind, room) => { const cache = new ToyCache(room); for (const i of walkOrder(kind, 16, 32)) cache.touch(Math.floor(i / 16)); return [cache.hits, cache.misses]; };

test('row by row misses once for every line', () => assert.deepEqual(walk('rows', 8), [480, 32]));
test('column by column always misses while a column does not fit', () => assert.deepEqual(walk('columns', 8), [0, 512]));
test('column by column is fine once a column fits', () => assert.deepEqual(walk('columns', 16), [480, 32]));
test('every walk visits every box once', () => { for (const kind of ['rows', 'columns', 'random']) assert.equal(new Set(walkOrder(kind, 16, 32)).size, 512, kind); });
test('one surprise does not change a sure guess', () => { const mind = new ToyGuesser(); for (let i = 0; i < 4; i++) mind.see(true); mind.see(false); assert.equal(mind.see(true), true); });
test('times are readable', () => { assert.equal(humanTime(1), '1 second'); assert.equal(humanTime(92), '1 minute and 32 seconds'); assert.equal(humanTime(120), '2 minutes'); });
test('the measured numbers support what the page says', () => {
  const { ladder, grid, branch } = json('speed/measured.json');
  assert.ok(ladder.at(-1)[1] > 20 * ladder[0][1]); assert.ok(grid.columns > 10 * grid.rows); assert.ok(branch.shuffled > 2 * branch.sorted);
});
