// Everything the page calculates. Nothing in here touches the page itself.
const hex = (value, width = 2) => value.toString(16).toUpperCase().padStart(width, '0');
const viewOf = bytes => new DataView(Uint8Array.from(bytes).buffer);

// Characters

const CHAR_NAMES = { 0: '\\0', 9: '\\t', 10: '\\n', 13: '\\r' };
const charName = code => CHAR_NAMES[code] ?? (code >= 32 && code < 127 ? String.fromCharCode(code) : `\\x${hex(code)}`);

function utf8Parts(text) {
  const encoder = new TextEncoder();
  let at = 0;
  return [...text].map(char => {
    const bytes = [...encoder.encode(char)], part = { char, code: char.codePointAt(0), bytes, at };
    at += bytes.length;
    return part;
  });
}

// How many leading bits of a byte only say "this is part 1 of 3" and carry nothing of the character.
const markerBits = byte => (byte < 0x80 ? 1 : byte < 0xC0 ? 2 : byte < 0xE0 ? 3 : byte < 0xF0 ? 4 : 5);

// Integers

function parseInteger(text) {
  const clean = text.replace(/[\s'_,]/g, ''), negative = clean.startsWith('-'), digits = clean.replace(/^[+-]/, '');
  if (!/^(\d+|0x[\da-f]+|0b[01]+)$/i.test(digits)) return null;
  return negative ? -BigInt(digits) : BigInt(digits);
}

function integer(value, bits, signed) {
  const raw = BigInt.asUintN(bits, value), kept = signed ? BigInt.asIntN(bits, value) : raw;
  const bytes = Array.from({ length: bits / 8 }, (_, i) => Number(raw >> BigInt(8 * i) & 0xFFn));
  const low = signed ? -(1n << BigInt(bits - 1)) : 0n, high = (1n << BigInt(signed ? bits - 1 : bits)) - 1n;
  return { raw, value: kept, bytes, low, high, fits: kept === value, asSigned: BigInt.asIntN(bits, raw), asUnsigned: raw };
}

// Floating point

const FLOATS = {
  float: { bits: 32, exponent: 8, fraction: 23, bias: 127 },
  double: { bits: 64, exponent: 11, fraction: 52, bias: 1023 },
};

function floatBits(value, kind) {
  const view = new DataView(new ArrayBuffer(8));
  if (kind === 'float') { view.setFloat32(0, value); return BigInt(view.getUint32(0)); }
  view.setFloat64(0, value);
  return view.getBigUint64(0);
}

function floatParts(raw, kind) {
  const { bits, exponent: expBits, fraction: fracBits, bias } = FLOATS[kind], view = new DataView(new ArrayBuffer(8));
  if (kind === 'float') view.setUint32(0, Number(raw)); else view.setBigUint64(0, raw);
  const value = kind === 'float' ? view.getFloat32(0) : view.getFloat64(0);
  const sign = Number(raw >> BigInt(bits - 1)), exponent = Number(raw >> BigInt(fracBits) & (1n << BigInt(expBits)) - 1n), fraction = raw & (1n << BigInt(fracBits)) - 1n;
  const top = 2 ** expBits - 1, small = exponent === 0;
  const type = exponent === top ? (fraction ? 'nan' : 'infinity') : small ? (fraction ? 'tiny' : 'zero') : 'normal';
  const bytes = Array.from({ length: bits / 8 }, (_, i) => Number(raw >> BigInt(8 * i) & 0xFFn));
  return { value, sign, exponent, fraction, type, bytes, bias, power: small ? 1 - bias : exponent - bias, scale: (small ? 0 : 1) + Number(fraction) / 2 ** fracBits, text: raw.toString(2).padStart(bits, '0') };
}

// Every finite binary fraction ends in decimal too, so the stored number can be written out in full.
function exactDecimal(value) {
  if (!Number.isFinite(value)) return String(value);
  const raw = floatBits(value, 'double'), exponent = Number(raw >> 52n & 0x7FFn), fraction = raw & (1n << 52n) - 1n;
  const whole = exponent ? fraction | 1n << 52n : fraction, shift = (exponent || 1) - 1075, minus = raw >> 63n ? '-' : '';
  if (shift >= 0) return minus + (whole << BigInt(shift)).toString();
  const digits = (whole * 5n ** BigInt(-shift)).toString().padStart(1 - shift, '0'), cut = digits.length + shift;
  const tail = digits.slice(cut).replace(/0+$/, '');
  return minus + digits.slice(0, cut) + (tail && `.${tail}`);
}

// Pictures

const f32 = Math.fround;
const weigh = (color, weights) => f32(f32(f32(f32(weights[0]) * color[0]) + f32(f32(weights[1]) * color[1])) + f32(f32(weights[2]) * color[2]));
const grayOf = color => Math.trunc(weigh(color, [0.299, 0.587, 0.114]));
const FORMATS = {
  rgb: { names: ['R', 'G', 'B'], of: ([r, g, b]) => [r, g, b] },
  bgr: { names: ['B', 'G', 'R'], of: ([r, g, b]) => [b, g, r] },
  rgba: { names: ['R', 'G', 'B', 'A'], of: ([r, g, b]) => [r, g, b, 255] },
  gray: { names: ['Y'], of: color => [grayOf(color)] },
};
const pixelBytes = (pixels, format) => pixels.flatMap(color => FORMATS[format].of(color));

// Sound

const STEPS = 16;
const wave = loud => Array.from({ length: STEPS }, (_, i) => Math.trunc(Math.sin(2 * Math.PI * i / STEPS) * loud));
const sampleBytes = value => [value & 0xFF, value >> 8 & 0xFF];

// Video

const clampByte = value => Math.max(0, Math.min(255, Math.trunc(value)));
const lumaOf = ([r, g, b]) => Math.trunc(16 + 0.257 * r + 0.504 * g + 0.098 * b);
const blueOf = ([r, g, b]) => Math.trunc(128 - 0.148 * r - 0.291 * g + 0.439 * b);
const redOf = ([r, g, b]) => Math.trunc(128 + 0.439 * r - 0.368 * g - 0.071 * b);
const toRgb = (y, cb, cr) => [1.164 * (y - 16) + 1.596 * (cr - 128), 1.164 * (y - 16) - 0.392 * (cb - 128) - 0.813 * (cr - 128), 1.164 * (y - 16) + 2.017 * (cb - 128)].map(clampByte);

const FRAME = { wide: 8, high: 4, count: 7 };
function sceneFrame(index) {
  const sky = [120, 180, 235], grass = [70, 140, 70], ball = [225, 70, 50];
  return Array.from({ length: FRAME.wide * FRAME.high }, (_, i) => {
    const x = i % FRAME.wide, y = Math.floor(i / FRAME.wide);
    if ((x === index || x === index + 1) && (y === 1 || y === 2)) return ball;
    return y === 3 ? grass : sky;
  });
}

// One colour value is kept for each block of 2 x 2 pixels, one brightness value for each pixel.
function yuv420(pixels, wide = FRAME.wide) {
  const high = pixels.length / wide, blocks = [];
  for (let y = 0; y < high; y += 2) for (let x = 0; x < wide; x += 2) {
    const four = [0, 1, wide, wide + 1].map(step => pixels[y * wide + x + step]);
    blocks.push([0, 1, 2].map(c => four.reduce((sum, color) => sum + color[c], 0) / 4));
  }
  return { luma: pixels.map(lumaOf), blue: blocks.map(blueOf), red: blocks.map(redOf) };
}
const fromYuv = ({ luma, blue, red }, wide = FRAME.wide) => luma.map((y, i) => { const block = Math.floor(Math.floor(i / wide) / 2) * (wide / 2) + Math.floor(i % wide / 2); return toRgb(y, blue[block], red[block]); });

// Video with sound

const FRAME_US = 33333, AUDIO_US = 23220;
function packets(videoCount = 4, audioCount = 6) {
  const video = Array.from({ length: videoCount }, (_, i) => ({ kind: 'video', index: i, from: i * FRAME_US, to: (i + 1) * FRAME_US, key: i % 3 === 0, size: i % 3 === 0 ? 8000 : 800 }));
  const audio = Array.from({ length: audioCount }, (_, i) => ({ kind: 'audio', index: i, from: i * AUDIO_US, to: (i + 1) * AUDIO_US, key: true, size: 384 }));
  let at = 0;
  return [...video, ...audio].sort((a, b) => a.from - b.from || (a.kind === 'video' ? -1 : 1)).map(packet => { const placed = { ...packet, at }; at += packet.size; return placed; });
}
