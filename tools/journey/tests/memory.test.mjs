import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load.mjs';

const m = load('memory/model.js', 'hex, utf8Parts, markerBits, charName, parseInteger, integer, floatBits, floatParts, exactDecimal, pixelBytes, grayOf, wave, sampleBytes, sceneFrame, yuv420, fromYuv, packets');
const PIXELS = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0], [255, 0, 255], [0, 255, 255], [128, 128, 128], [255, 255, 255]];

test('text becomes its UTF-8 bytes, one group for each character', () => {
  assert.deepEqual(m.utf8Parts('H\u20AC').map(part => [part.at, part.bytes]), [[0, [0x48]], [1, [0xE2, 0x82, 0xAC]]]);
});
test('the bits after the markers give the number of the character', () => {
  for (const char of ['A', '\u00E9', '\u20AC', '\u{1F600}']) {
    const [part] = m.utf8Parts(char), bits = part.bytes.map(byte => byte.toString(2).padStart(8, '0').slice(m.markerBits(byte))).join('');
    assert.equal(parseInt(bits, 2), char.codePointAt(0), char);
  }
});
test('unprintable characters are shown as C++ writes them', () => assert.deepEqual([0, 10, 65, 200].map(m.charName), ['\\0', '\\n', 'A', '\\xC8']));

test('integers can be typed the way C++ writes them', () => {
  assert.deepEqual(["200", "-56", "0xFF", "0b101", "1'000"].map(m.parseInteger), [200n, -56n, 255n, 5n, 1000n]);
  for (const wrong of ['', '-', '1.5', 'abc', '0x', '--1']) assert.equal(m.parseInteger(wrong), null, wrong);
});
test('an integer is stored with its smallest byte first', () => assert.deepEqual(m.integer(0x12345678n, 32, false).bytes, [0x78, 0x56, 0x34, 0x12]));
test('200 and -56 have the same bits', () => assert.equal(m.integer(200n, 8, false).raw, m.integer(-56n, 8, true).raw));
test('numbers at the edges wrap around', () => {
  assert.deepEqual([[256n, 8, false], [128n, 8, true], [-1n, 32, false]].map(args => m.integer(...args).value), [0n, -128n, 4294967295n]);
  assert.equal(m.integer(256n, 8, false).fits, false); assert.equal(m.integer(-128n, 8, true).fits, true);
});

test('6.5 is 1.625 x 2 to the power of 2', () => {
  const parts = m.floatParts(m.floatBits(6.5, 'float'), 'float');
  assert.deepEqual([parts.sign, parts.exponent, parts.power, parts.scale, parts.bytes], [0, 129, 2, 1.625, [0, 0, 0xD0, 0x40]]);
});
test('sign, exponent and fraction give the value back', () => {
  for (const kind of ['float', 'double']) for (const value of [1, -0.1, 3.14159, 1e30, 5e-324, 1e-42, 0]) {
    const parts = m.floatParts(m.floatBits(value, kind), kind);
    assert.equal((parts.sign ? -1 : 1) * parts.scale * 2 ** parts.power, parts.value, `${kind} ${value}`);
  }
});
test('special values are recognised', () => assert.deepEqual([Infinity, -Infinity, NaN, 0, 1e-42, 1].map(value => m.floatParts(m.floatBits(value, 'float'), 'float').type), ['infinity', 'infinity', 'nan', 'zero', 'tiny', 'normal']));
test('stored numbers are written out in full', () => {
  assert.equal(m.exactDecimal(0.1), '0.1000000000000000055511151231257827021181583404541015625');
  assert.equal(m.exactDecimal(Math.fround(0.1)), '0.100000001490116119384765625');
  assert.deepEqual([6.5, -1, 1e21, 0.5].map(m.exactDecimal), ['6.5', '-1', '1000000000000000000000', '0.5']);
});

test('the formats differ only in order and number of bytes', () => {
  assert.deepEqual(['rgb', 'bgr', 'rgba', 'gray'].map(format => m.pixelBytes(PIXELS, format).length), [24, 24, 32, 8]);
  assert.deepEqual(m.pixelBytes([[1, 2, 3]], 'bgr'), [3, 2, 1]);
});
test('gray values are those that images.cpp prints', () => assert.deepEqual(PIXELS.map(m.grayOf), [76, 149, 29, 225, 105, 178, 128, 255]));

test('samples survive the way into two bytes and back', () => {
  for (const value of [...m.wave(32000), -32768, 32767, -1]) { const [low, high] = m.sampleBytes(value); assert.equal((high << 8 | low) << 16 >> 16, value); }
});

test('4:2:0 halves the bytes and keeps flat areas', () => {
  const frame = m.sceneFrame(2), stored = m.yuv420(frame);
  assert.deepEqual([stored.luma.length, stored.blue.length, stored.red.length], [32, 8, 8]);
  m.fromYuv(stored)[7].forEach((part, i) => assert.ok(Math.abs(part - frame[7][i]) < 6, `${part} and ${frame[7][i]}`));
});

test('packets lie in the file in the order of their time stamps', () => {
  const list = m.packets();
  assert.deepEqual(list.map(packet => `${packet.kind[0]}${Math.floor(packet.from / 1000)}`), ['v0', 'a0', 'a23', 'v33', 'a46', 'v66', 'a69', 'a92', 'v99', 'a116']);
  list.forEach((packet, i) => assert.equal(packet.at, i ? list[i - 1].at + list[i - 1].size : 0));
});
