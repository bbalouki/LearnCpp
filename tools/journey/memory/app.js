// Page

const byId = id => document.getElementById(id);
const esc = text => String(text).replace(/[&<>"]/g, sign => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[sign]);
const comma = value => value.toLocaleString('en-US');
const plural = (count, word) => `${comma(count)} ${word}${count === 1 ? '' : 's'}`;

// Long rows of bytes take one stop with the Tab key, the arrow keys move inside them.
function rove(box) {
  if (box.dataset.rove === undefined) return;
  const items = [...box.querySelectorAll('[data-k]')], first = items.find(item => item.classList.contains('sel')) ?? items[0];
  for (const item of items) item.setAttribute('tabindex', item === first ? '0' : '-1');
}
function fill(box, html) {
  const active = document.activeElement, key = box.contains(active) ? active.dataset.k : undefined;
  box.innerHTML = html;
  rove(box);
  if (key !== undefined) { const same = box.querySelector(`[data-k="${CSS.escape(key)}"]`); if (same) { same.setAttribute('tabindex', '0'); same.focus({ preventScroll: true }); } }
}
document.addEventListener('keydown', event => {
  const item = event.target.closest?.('[data-k]');
  if (!item) return;
  if ((event.key === 'Enter' || event.key === ' ') && item.getAttribute('role') === 'button') { event.preventDefault(); item.dispatchEvent(new MouseEvent('click', { bubbles: true })); return; }
  const box = item.closest('[data-rove], #wave, #reel');
  if (!box || event.ctrlKey || event.altKey || event.metaKey) return;
  const items = [...box.querySelectorAll('[data-k]')], at = items.indexOf(item);
  const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: items.length - 1 }[event.key];
  if (to === undefined || !items[to]) return;
  event.preventDefault();
  item.setAttribute('tabindex', '-1'); items[to].setAttribute('tabindex', '0'); items[to].focus();
});
const onPick = (id, act) => byId(id).addEventListener('click', event => { const item = event.target.closest('[data-k]'); if (item) act(item.dataset.k); });
const choices = (id, options, chosen) => fill(byId(id), options.map(([key, name]) => `<button type="button" data-k="${key}"${chosen === undefined ? '' : ` aria-pressed="${key === chosen}"`}>${name}</button>`).join(''));
const cell = (byte, under, { key, look = '', selected = false, say = '', paint = '' } = {}) => `<${key === undefined ? 'span' : `button type="button" data-k="${key}"`} class="cell ${look}${selected ? ' sel' : ''}"${say ? ` aria-label="${esc(say)}"` : ''}><b${paint ? ` style="background:${paint}"` : ''}>${hex(byte)}</b><i>${under}</i></${key === undefined ? 'span' : 'button'}>`;
const columns = (id, count) => { byId(id).style.gridTemplateColumns = `repeat(${count}, minmax(0, 1fr))`; };
const steps = rows => rows.map(([name, value, end]) => `<span${end ? ' class="end"' : ''}>${name}</span><b${end ? ' class="end"' : ''}>${value}</b>`).join('');
const eightBits = (byte, index) => `<div class="eight">${Array.from({ length: 8 }, (_, i) => { const on = byte >> (7 - i) & 1; return `<button type="button" data-k="${index}.${7 - i}"${on ? ' class="on"' : ''} aria-label="Byte ${index}, bit worth ${2 ** (7 - i)}: ${on}">${on}</button>`; }).join('')}</div>`;
const LOOKS = ['c-mem', 'c-code', 'c-adr', 'c-val', 'c-reg', 'c-none', 'c-mem', 'c-code'];

// The same four bytes

const FOUR = [['text', 'Text', [0x48, 0x69, 0x21, 0x3F]], ['answer', '42', [42, 0, 0, 0]], ['real', '6.5', [0, 0, 0xD0, 0x40]], ['orange', 'Orange', [0xF0, 0x8C, 0x28, 0xFF]], ['ones', 'All ones', [255, 255, 255, 255]]];
let four = FOUR[0][2];
function drawFour() {
  const view = viewOf(four), real = view.getFloat32(0, true), [red, green, blue] = four;
  fill(byId('four'), four.map((byte, i) => `<div class="${LOOKS[i]}"><b class="big">${hex(byte)}</b>${eightBits(byte, i)}<span class="at">${i ? `byte ${i}` : 'first byte'}</span></div>`).join(''));
  choices('fourPicks', FOUR, FOUR.find(([, , bytes]) => bytes.every((byte, i) => byte === four[i]))?.[0] ?? '');
  const rows = [
    ['char[4]', '#characters', `<span class="m">${four.map(byte => esc(charName(byte))).join(' ')}</span>`],
    ['std::uint32_t', '#integers', comma(view.getUint32(0, true))],
    ['std::int32_t', '#integers', comma(view.getInt32(0, true))],
    ['float', '#floats', Number.isFinite(real) ? String(Number(real.toPrecision(9))) : Number.isNaN(real) ? 'not a number' : `${real < 0 ? 'minus ' : ''}infinity`],
    ['a pixel, RGBA', '#images', `<span class="swatch" style="background:rgb(${red},${green},${blue})"></span>${red}, ${green}, ${blue}`],
    ['two sound samples', '#sound', `${comma(view.getInt16(0, true))} and ${comma(view.getInt16(2, true))}`],
  ];
  byId('reads').innerHTML = rows.map(([type, to, value]) => `<div><dt><a href="${to}">${type}</a></dt><dd>${value}</dd></div>`).join('');
}
onPick('four', key => { const [byte, bit] = key.split('.').map(Number); four = four.map((old, i) => i === byte ? old ^ 1 << bit : old); drawFour(); });
onPick('fourPicks', key => { four = FOUR.find(([name]) => name === key)[2]; drawFour(); });

// Characters

const TEXTS = [['Hi \u20AC', 'Hi \u20AC'], ['A', 'A'], ['caf\u00E9', 'caf\u00E9'], ['\u65E5\u672C', '\u65E5\u672C'], ['42', '42']];
const KNOWN = [['A', 65], ['Z', 90], ['a', 97], ['z', 122], ['0', 48], ['9', 57], ['space', 32], ['\\n', 10], ['\\0', 0]];
const MAX_LETTERS = 12;
let letterAt = 3;
function drawText() {
  const typed = byId('text').value, all = utf8Parts(typed), parts = all.slice(0, MAX_LETTERS), size = parts.reduce((sum, part) => sum + part.bytes.length, 0);
  const shown = [...parts, { char: '', code: 0, bytes: [0], at: size, end: true }];
  letterAt = Math.min(letterAt, shown.length - 1);
  fill(byId('letters'), shown.map((part, i) => `<div class="letter ${part.end ? 'c-none' : part.bytes.length > 1 ? 'c-val' : 'c-mem'}${i === letterAt ? ' sel' : ''}"><button type="button" class="glyph${i === letterAt ? ' sel' : ''}" data-k="${i}" aria-label="${part.end ? 'The end of the text' : `Letter ${esc(part.char)}`}">${part.end ? '<span class="note">end</span>' : part.char === ' ' ? '<span class="note">space</span>' : esc(part.char)}</button><div class="run">${part.bytes.map((byte, j) => cell(byte, `+${part.at + j}`)).join('')}</div></div>`).join(''));
  byId('textSay').textContent = all.length > MAX_LETTERS ? `Only the first ${MAX_LETTERS} characters are shown.` : `${plural(parts.length, 'character')}, ${plural(size, 'byte')}, and one 0 byte that marks the end.`;
  choices('textPicks', TEXTS, typed);
  drawLetter(shown[letterAt], typed, size, all.length > MAX_LETTERS);
}
function drawLetter(part, typed, size, cut) {
  const many = part.bytes.length > 1, name = part.end ? 'The end' : part.char === ' ' ? 'Space' : esc(part.char);
  const rows = part.bytes.map(byte => {
    const skip = many ? markerBits(byte) : 0;
    return `<div class="weights">${many ? '' : [128, 64, 32, 16, 8, 4, 2, 1].map(weight => `<em>${weight}</em>`).join('')}${[...byte.toString(2).padStart(8, '0')].map((bit, i) => `<span class="${i < skip ? 'mark' : bit === '1' ? 'on' : ''}">${bit}</span>`).join('')}</div>`;
  }).join('');
  const sum = [128, 64, 32, 16, 8, 4, 2, 1].filter(weight => part.code & weight).join(' + ');
  const tell = part.end ? 'A 0 byte tells C++ where the text stops. Without it, functions would keep reading.'
    : many ? `UTF-8 splits this character over ${part.bytes.length} bytes. The dashed bits only say "part of a group". The others, joined together, give its number: <b>${comma(part.code)}</b>, also written U+${hex(part.code, 4)}.`
      : `${sum}${sum.includes('+') ? ` = ${part.code}` : ''}. In the ASCII table, number ${part.code} is ${part.char === ' ' ? 'the space' : `<b>${name}</b>`}.`;
  const code = cut || /[^\x20-\x7E]/.test(typed) || typed.length > 12 ? (cut ? '' : `const std::string text{"${esc(typed)}"};\ntext.size();  // ${size}, not ${[...typed].length}`) : `const std::string text{"${esc(typed.replace(/[\\"]/g, '\\$&'))}"};\ntext.size();  // ${size}`;
  byId('letter').innerHTML = `<h3 class="big">${name}</h3>${rows}<p>${tell}</p>${code ? `<div class="snip">${code}</div>` : ''}`;
}
byId('text').addEventListener('input', () => { letterAt = Math.max(0, Math.min([...byId('text').value].length, MAX_LETTERS) - 1); drawText(); });
onPick('letters', key => { letterAt = Number(key); drawText(); });
onPick('textPicks', key => { byId('text').value = key; letterAt = Math.max(0, utf8Parts(key).findIndex(part => part.bytes.length > 1)); drawText(); });
fill(byId('ascii'), KNOWN.map(([name, code]) => `<li><button type="button" data-k="${code}"><b>${esc(name)}</b>${code}<span>${hex(code)}</span></button></li>`).join(''));
onPick('ascii', key => {
  const code = Number(key);
  if (code < 32) { letterAt = 0; drawLetter({ char: charName(code), code, bytes: [code], end: code === 0 }, 'x'.repeat(99), 0, true); return; }
  byId('text').value = String.fromCharCode(code); letterAt = 0; drawText();
});

// Integers

const INT_TYPES = [['8 u', 'uint8_t'], ['8 s', 'int8_t'], ['16 s', 'int16_t'], ['32 s', 'int32_t'], ['32 u', 'uint32_t']];
const INT_EXAMPLES = [['0x12345678|32 u', '0x12345678'], ['-56|8 s', '-56'], ['-1|32 s', '-1'], ['255|8 u', '255']];
let intType = '32 u', intValue = 0x12345678n, order = 'little', afterAdding = false;
const intShape = () => { const [bits, sign] = intType.split(' '); return [Number(bits), sign === 's']; };
function drawInteger(typed = null) {
  const [bits, signed] = intShape(), size = bits / 8, name = INT_TYPES.find(([key]) => key === intType)[1], now = integer(intValue, bits, signed), big = [...now.bytes].reverse();
  if (typed === null) byId('number').value = String(now.value);
  byId('intWarn').textContent = now.fits ? '' : afterAdding
    ? signed && bits < 32 ? `Too large for ${name}. C++ adds as int, then keeps only the lowest ${bits} bits. They read as ${now.value}.`
      : signed ? `Too large for ${name}. The bits would read ${now.value}, but do not count on it. In C++, this is undefined behavior: anything may happen.` : `${now.high} + 1 does not fit. The number starts again at 0. For unsigned types, C++ guarantees this.`
    : `${name} holds ${comma(now.low)} to ${comma(now.high)}. Only the lowest ${bits} bits stay, which gives ${comma(now.value)}.`;
  choices('intTypes', INT_TYPES, intType); choices('intPicks', INT_EXAMPLES);
  choices('endian', [['little', 'smallest first'], ['big', 'largest first']], order);
  const look = place => LOOKS[place % LOOKS.length], words = byId('words');
  words.classList.toggle('many', size > 2);
  for (const id of ['words', 'intBytes']) { columns(id, size); byId(id).style.maxWidth = byId('cross').style.maxWidth = `${size * 165}px`; }
  fill(words, big.map((byte, i) => `<div class="${look(size - 1 - i)}"><b class="byte">${hex(byte)}</b>${eightBits(byte, size - 1 - i)}</div>`).join(''));
  const cross = byId('cross');
  cross.setAttribute('viewBox', `0 0 ${size * 2} 10`);
  cross.innerHTML = big.map((_, i) => `<line class="${look(size - 1 - i)}" x1="${2 * i + 1}" y1="0.6" x2="${2 * (order === 'little' ? size - 1 - i : i) + 1}" y2="9.6" style="stroke:var(--ink-c)"/>`).join('');
  const stored = order === 'little' ? now.bytes : big;
  byId('intBytes').innerHTML = stored.map((byte, i) => cell(byte, i ? `+${i}` : 'first, +0', { look: look(order === 'little' ? i : size - 1 - i) })).join('');
  const negative = now.asSigned < 0n, plus = negative ? -now.asSigned : now.asSigned, show = value => BigInt.asUintN(bits, value).toString(2).padStart(bits, '0').replace(/(.{8})(?=.)/g, '$1 ');
  const minus = `<h3 class="sub">How minus works</h3><p>Flip all bits of ${plus}, then add 1.</p><div class="snip">${bits <= 16 ? `${show(plus)}\n${show(~plus)}  flipped\n${show(-plus)}  plus 1` : `${hex(plus, size * 2)}\n${hex(BigInt.asUintN(bits, ~plus), size * 2)}  flipped\n${hex(now.raw, size * 2)}  plus 1`}</div>`;
  byId('intSide').innerHTML = `<h3>The same bits, two readings</h3><div class="steps">${steps([[`as uint${bits}_t`, comma(now.asUnsigned)], [`as int${bits}_t`, comma(now.asSigned)], ['in hexadecimal', `0x${hex(now.raw, size * 2)}`]])}</div>${negative ? minus : '<h3 class="sub">Two orders</h3><p>Intel, AMD and Apple computers put the smallest part first. Network messages put the largest part first, so programs must swap the bytes.</p>'}<div class="snip">std::${name} value{${now.fits ? intValue : now.value}};\nsizeof(value);  // ${size}</div>`;
}
byId('number').addEventListener('input', event => {
  const next = parseInteger(event.target.value);
  if (next === null) { byId('intWarn').textContent = 'Type a whole number, such as 200, -56 or 0xFF.'; return; }
  intValue = next; afterAdding = false; drawInteger('typed');
});
const settle = () => { const [bits, signed] = intShape(); intValue = integer(intValue, bits, signed).value; };
onPick('intTypes', key => { settle(); intType = key; afterAdding = false; drawInteger(); });
onPick('intPicks', key => { const [value, type] = key.split('|'); intType = type; intValue = parseInteger(value); afterAdding = false; drawInteger(); });
onPick('endian', key => { order = key; drawInteger(); });
onPick('words', key => { const [byte, bit] = key.split('.').map(Number), [bits, signed] = intShape(); intValue = integer(integer(intValue, bits, signed).raw ^ 1n << BigInt(byte * 8 + bit), bits, signed).value; afterAdding = false; drawInteger(); });
byId('plusOne').addEventListener('click', () => { settle(); intValue += 1n; afterAdding = true; drawInteger(); });

// Floats

const REALS = [['6.5', '6.5'], ['0.1', '0.1'], ['-1', '-1'], ['16777217', '16777217'], ['Infinity', 'infinity'], ['NaN', 'not a number']];
const FIELD_LOOKS = { sign: 'c-val', exponent: 'c-mem', fraction: 'c-adr' };
let realType = 'float', realRaw = floatBits(6.5, 'float');
const realText = value => Object.is(value, -0) ? '-0' : String(value);
function shorten(text, most = 64) { return text.length > most ? `${text.slice(0, most)}... (${plural(text.replace(/\D/g, '').length, 'digit')})` : text; }
function parseReal(text) {
  const clean = text.trim().toLowerCase();
  if (/^[+-]?inf(inity)?$/.test(clean)) return clean.startsWith('-') ? -Infinity : Infinity;
  if (/^(nan|not a number)$/.test(clean)) return NaN;
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?f?$/.test(clean) ? parseFloat(clean) : null;
}
function drawReal(typed = null) {
  const shape = FLOATS[realType], now = floatParts(realRaw, realType), exponentText = now.text.slice(1, 1 + shape.exponent), fieldOf = i => i === 0 ? 'sign' : i <= shape.exponent ? 'exponent' : 'fraction';
  const written = realType === 'float' && Number.isFinite(now.value) ? String(Number(now.value.toPrecision(9))) : realText(now.value);
  if (typed === null) byId('real').value = Object.is(now.value, -0) ? '-0' : written;
  byId('realWarn').textContent = '';
  choices('realTypes', [['float', 'float'], ['double', 'double']], realType); choices('realPicks', REALS);
  fill(byId('realBits'), [...now.text].map((bit, i) => `<button type="button" data-k="${shape.bits - 1 - i}" class="${FIELD_LOOKS[fieldOf(i)]}${bit === '1' ? ' on' : ''}" aria-label="${fieldOf(i)}, bit ${shape.bits - 1 - i}: ${bit}">${bit}</button>`).join(''));
  const normal = now.type === 'normal', count = now.type === 'normal' || now.type === 'tiny' || now.type === 'zero';
  byId('fields').innerHTML = `<div class="c-val"><h3>Sign</h3><b>${now.sign}</b><span>${now.sign ? 'minus' : 'plus'}</span></div>`
    + `<div class="c-mem"><h3>Exponent</h3><b>${now.exponent}</b><span>${count ? normal ? `${now.exponent} - ${now.bias} = ${now.power}` : `0 means: use ${now.power}` : 'All ones: a special value'}</span></div>`
    + `<div class="c-adr"><h3>Fraction</h3><b>${count ? now.scale : now.fraction ? 'not 0' : 0}</b><span>${count ? normal ? '1 plus the part after the point' : 'There is no 1 in front here' : now.fraction ? 'That means: not a number' : 'That means: infinity'}</span></div>`;
  byId('realSum').innerHTML = count ? `${now.sign ? '<span class="c-val">-</span>' : ''}<span class="c-adr">${now.scale}</span> x 2<sup class="c-mem">${now.power}</sup> = ${esc(written)}` : now.type === 'nan' ? 'Not a number' : `${now.sign ? 'Minus ' : ''}${now.sign ? 'infinity' : 'Infinity'}`;
  // One byte can hold bits of two fields, so its box is split in the same places.
  const mixed = from => `linear-gradient(90deg,${Array.from({ length: 8 }, (_, i) => `var(--${{ sign: 'val', exponent: 'mem', fraction: 'adr' }[fieldOf(from + i)]}-w) ${i * 12.5}% ${(i + 1) * 12.5}%`).join(',')})`;
  columns('realBytes', shape.bits / 8); byId('realBytes').style.maxWidth = `${shape.bits / 8 * 76}px`;
  byId('realBytes').innerHTML = now.bytes.map((byte, i) => cell(byte, `+${i}`, { look: 'mixed', paint: mixed(shape.bits - 8 * (i + 1)) })).join('');
  const exact = exactDecimal(now.value), asked = typed === null ? null : parseReal(typed), off = asked !== null && Number.isFinite(asked) && Number.isFinite(now.value) && realText(asked) !== exact;
  const story = now.type === 'nan' ? '<p>This is what you get for 0.0 / 0.0. It is not equal to anything, not even to itself.</p>' : now.type === 'infinity' ? '<p>This is what you get for 1.0 / 0.0, or when a result is too large.</p>' : `<h3>What is really stored</h3><p class="exact">${shorten(exact)}</p>${off ? `<p>You asked for ${esc(typed)}. This is the nearest number that fits.</p>` : ''}`;
  byId('realSide').innerHTML = `${story}<h3 class="sub">Try it with double</h3><div class="steps">${steps([['0.1 + 0.2', String(0.1 + 0.2)], ['0.3', '0.3'], ['equal?', 'no'], ['closer than 0.000001?', 'yes']])}</div><div class="snip">${realType} value{${now.type === 'nan' ? `std::numeric_limits&lt;${realType}&gt;::quiet_NaN()` : now.type === 'infinity' ? `${now.sign ? '-' : ''}std::numeric_limits&lt;${realType}&gt;::infinity()` : /[.e]/.test(written) ? written + (realType === 'float' ? 'F' : '') : `${Object.is(now.value, -0) ? '-0' : written}.0${realType === 'float' ? 'F' : ''}`}};\nsizeof(value);  // ${shape.bits / 8}</div>`;
}
function setReal(text, keep) {
  const next = parseReal(text);
  if (next === null) { byId('realWarn').textContent = 'Type a number, such as 6.5, -0.1 or 1e10.'; return; }
  if (!keep) byId('real').value = text;
  realRaw = floatBits(next, realType); drawReal(text);
}
byId('real').addEventListener('input', event => setReal(event.target.value, true));
onPick('realPicks', key => setReal(key, false));
onPick('realTypes', key => { const text = byId('real').value; realType = key; if (parseReal(text) === null) { realRaw = floatBits(6.5, key); drawReal(); } else setReal(text, true); });
onPick('realBits', key => { realRaw ^= 1n << BigInt(key); drawReal(); });

// Images

const WIDE = 4;
let pixels = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0], [255, 0, 255], [0, 255, 255], [128, 128, 128], [255, 255, 255]];
let pixelAt = 6, format = 'rgb';
const CHANNEL_LOOKS = { R: 'c-val', G: 'c-adr', B: 'c-code', A: 'c-none', Y: 'c-none' };
const FORMAT_SAY = {
  rgb: 'Each row here is one row of the picture. In memory they follow each other without a gap.',
  bgr: 'BMP files store blue first. They also pad each row to a multiple of 4 bytes. This row has 12, so nothing is added.',
  rgba: 'The fourth byte, alpha, says how solid the pixel is: 255 hides everything behind it. Four bytes per pixel are also easier to load.',
  gray: 'One byte per pixel: 0.299 x red + 0.587 x green + 0.114 x blue. Green counts most, as our eyes see it best.',
};
function drawPicture() {
  const { names } = FORMATS[format], each = names.length, bytes = pixelBytes(pixels, format), x = pixelAt % WIDE, y = Math.floor(pixelAt / WIDE), color = pixels[pixelAt];
  choices('formats', [['rgb', 'RGB'], ['bgr', 'BGR, as in BMP files'], ['rgba', 'RGBA'], ['gray', 'Gray']], format);
  fill(byId('canvas'), pixels.map((one, i) => { const [r, g, b] = format === 'gray' ? Array(3).fill(grayOf(one)) : one; return `<button type="button" data-k="${i}" class="${i === pixelAt ? 'sel' : ''}" style="background:rgb(${r},${g},${b})" aria-label="Pixel x ${i % WIDE}, y ${Math.floor(i / WIDE)}: ${one.join(', ')}"></button>`; }).join(''));
  columns('pixelStrip', WIDE * each);
  fill(byId('pixelStrip'), bytes.map((byte, i) => cell(byte, `${names[i % each]}`, { key: i, look: CHANNEL_LOOKS[names[i % each]], selected: Math.floor(i / each) === pixelAt, say: `Byte ${i}, ${names[i % each]} of pixel ${Math.floor(i / each)}: ${byte}` })).join(''));
  byId('formatSay').textContent = FORMAT_SAY[format];
  byId('pixelName').textContent = `Pixel x = ${x}, y = ${y}`;
  byId('color').value = `#${color.map(part => hex(part)).join('')}`.toLowerCase();
  byId('colorSay').textContent = color.join(', ');
  byId('offset').innerHTML = steps([['y x width + x', `${y} x ${WIDE} + ${x} = ${pixelAt}`], ['x bytes per pixel', `${pixelAt} x ${each}`], ['starts at byte', pixelAt * each, true]]);
  const [across, down] = byId('picSize').value.split(',').map(Number), total = across * down * each;
  byId('picBytes').innerHTML = steps([[`${across} x ${down} x ${each}`, comma(total)], ['in megabytes', (total / 1e6).toFixed(1), true]]);
}
onPick('formats', key => { format = key; drawPicture(); });
onPick('canvas', key => { pixelAt = Number(key); drawPicture(); });
onPick('pixelStrip', key => { pixelAt = Math.floor(Number(key) / FORMATS[format].names.length); drawPicture(); });
byId('color').addEventListener('input', event => { const value = parseInt(event.target.value.slice(1), 16); pixels = pixels.with(pixelAt, [value >> 16, value >> 8 & 255, value & 255]); drawPicture(); });
byId('picSize').addEventListener('change', drawPicture);

// Sound

const LOUD = 32000, QUIET = 12000, SAMPLE_RATE = 8000;
let left = wave(LOUD), right = wave(QUIET).map(value => -value), stereo = false, sampleAt = 3, playing = null;
function drawSound() {
  const high = value => 110 - value / 32768 * 95, at = i => 24 + i * 39.5, line = list => list.map((value, i) => `${i ? 'L' : 'M'}${at(i)} ${high(value).toFixed(1)}`).join('');
  const side = sampleAt % 2 && stereo ? 'right' : 'left', index = stereo ? Math.floor(sampleAt / 2) : sampleAt, value = (side === 'right' ? right : left)[index], low = sampleBytes(value);
  choices('channels', [['mono', 'Mono'], ['stereo', 'Stereo']], stereo ? 'stereo' : 'mono');
  fill(byId('wave'), `<path d="M10 110H630" stroke="#b3b3bb"/><text x="630" y="104" text-anchor="end">quiet</text>`
    + (stereo ? `<path d="${line(right)}" fill="none" stroke="#65509f" stroke-width="2" stroke-dasharray="5 4"/>` : '') + `<path d="${line(left)}" fill="none" stroke="#b5443c" stroke-width="2"/>`
    + left.map((one, i) => { const both = stereo ? [['L', one, '#b5443c', 0], ['R', right[i], '#65509f', 1]] : [['', one, '#b5443c', 0]]; return both.map(([mark, amount, ink, second]) => { const key = stereo ? 2 * i + second : i, chosen = key === sampleAt, x = at(i); return `<g data-k="${key}" role="button" tabindex="${chosen ? 0 : -1}" aria-label="Sample ${i} ${mark === 'L' ? 'left' : mark === 'R' ? 'right' : ''}: ${amount}"><rect class="hit" x="${x - 19}" y="${stereo ? high(amount) - 12 : 6}" width="38" height="${stereo ? 24 : 206}" fill="${chosen && !stereo ? '#f8dfdb' : 'transparent'}"/><path d="M${x} 110V${high(amount).toFixed(1)}" stroke="${ink}" stroke-width="${chosen ? 4 : 1.5}"/><circle cx="${x}" cy="${high(amount).toFixed(1)}" r="${chosen ? 8 : 5}" fill="${chosen ? ink : '#fff'}" stroke="${ink}" stroke-width="2"/></g>`; }).join(''); }).join('')
    + left.map((_, i) => `<text x="${at(i)}" y="226" text-anchor="middle">${i}</text>`).join(''));
  const list = stereo ? left.flatMap((one, i) => [one, right[i]]) : left;
  columns('soundStrip', 16);
  fill(byId('soundStrip'), list.flatMap((one, i) => sampleBytes(one).map((byte, j) => cell(byte, j ? '&nbsp;' : stereo ? `${i % 2 ? 'R' : 'L'}${i >> 1}` : i, { key: `${i}.${j}`, look: stereo && i % 2 ? 'c-reg' : 'c-val', selected: i === sampleAt, say: `Sample ${i}, byte ${j}: ${hex(byte)}` }))).join(''));
  byId('soundSay').textContent = stereo ? `Left and right take turns. ${list.length} samples x 2 bytes = ${list.length * 2} bytes.` : `Two bytes for each sample, the smallest part first. ${list.length} samples x 2 bytes = ${list.length * 2} bytes.`;
  byId('sampleName').textContent = `Sample ${index}${stereo ? `, ${side}` : ''}: ${comma(value)}`;
  byId('loud').value = value;
  byId('sampleSteps').innerHTML = steps([['starts at byte', sampleAt * 2], ['its bytes', low.map(byte => hex(byte)).join(' ')], ['smallest and largest', '-32,768 to 32,767']]);
  const [rate, depth, channels] = byId('quality').value.split(',').map(Number), second = rate * depth / 8 * channels;
  byId('soundSize').innerHTML = steps([[`${comma(rate)} a second`, ''], [`x ${depth / 8} bytes x ${channels}`, `${comma(second)} bytes`], ['x 60 seconds', `${(second * 60 / 1e6).toFixed(1)} MB`, true]]);
}
function hush() { playing?.source.stop(); playing?.context.close(); playing = null; byId('hear').setAttribute('aria-pressed', 'false'); byId('hear').textContent = 'Hear it'; }
function loadSound() {
  const buffer = playing.context.createBuffer(stereo ? 2 : 1, STEPS, SAMPLE_RATE);
  (stereo ? [left, right] : [left]).forEach((list, i) => buffer.copyToChannel(Float32Array.from(list, value => value / 32768), i));
  const source = playing.context.createBufferSource();
  source.buffer = buffer; source.loop = true; source.connect(playing.volume); source.start();
  playing.source?.stop(); playing.source = source;
}
byId('hear').addEventListener('click', () => {
  if (playing) return hush();
  const context = new AudioContext(), volume = context.createGain();
  volume.gain.value = 0.12; volume.connect(context.destination);
  playing = { context, volume, source: null }; loadSound();
  byId('hear').setAttribute('aria-pressed', 'true'); byId('hear').textContent = 'Stop';
});
const changeSound = () => { drawSound(); if (playing) loadSound(); };
onPick('channels', key => { const next = key === 'stereo'; if (next !== stereo) sampleAt = next ? sampleAt * 2 : Math.floor(sampleAt / 2); stereo = next; changeSound(); });
onPick('wave', key => { sampleAt = Number(key); drawSound(); });
onPick('soundStrip', key => { sampleAt = Number(key.split('.')[0]); drawSound(); });
byId('loud').addEventListener('input', event => { const value = Number(event.target.value); if (stereo && sampleAt % 2) right = right.with(sampleAt >> 1, value); else left = left.with(stereo ? sampleAt >> 1 : sampleAt, value); changeSound(); });
byId('waveReset').addEventListener('click', () => { left = wave(LOUD); right = wave(QUIET).map(value => -value); changeSound(); });
byId('quality').addEventListener('change', drawSound);

// Video

const film = Array.from({ length: FRAME.count }, (_, i) => { const seen = sceneFrame(i); return { seen, stored: yuv420(seen) }; });
let filmTimer = 0;
const dots = colors => colors.map(color => `<i style="background:rgb(${color})"></i>`).join('');
function drawFilm() {
  const index = Number(byId('frame').value), { seen, stored } = film[index], before = film[index - 1]?.stored, mark = byId('changed').checked;
  byId('before').innerHTML = dots(seen); byId('after').innerHTML = dots(fromYuv(stored));
  let changes = 0;
  const plane = (part, name, look, wide, say) => `<div class="plane ${look}"><h4>${name}</h4><div class="grid" style="grid-template-columns:repeat(${wide},minmax(0,auto))">${stored[part].map((byte, i) => { const isNew = before && before[part][i] !== byte; changes += isNew ? 1 : 0; return `<span${isNew && mark ? ' class="new"' : ''}>${hex(byte)}</span>`; }).join('')}</div><p class="note">${say}</p></div>`;
  byId('planes').innerHTML = plane('luma', 'Y, brightness', 'c-mem', 8, '8 x 4 = 32 bytes, +0 to +31') + plane('blue', 'Cb, blue or not', 'c-code', 4, '8 bytes, +32 to +39') + plane('red', 'Cr, red or not', 'c-val', 4, '8 bytes, +40 to +47');
  byId('frameSteps').innerHTML = steps([['as RGB, 8 x 4 x 3', '96 bytes'], ['Y + Cb + Cr, 32 + 8 + 8', '48 bytes'], ['saved', 'half', true]]);
  byId('changeSay').textContent = before ? `${changes} of 48 bytes are different. The sky and the grass stay the same, so there is no need to send them again.` : 'This is the first picture. All 48 bytes are needed.';
}
function stopFilm() { clearInterval(filmTimer); filmTimer = 0; byId('filmPlay').textContent = 'Play'; byId('filmPlay').setAttribute('aria-pressed', 'false'); }
byId('filmPlay').addEventListener('click', () => {
  if (filmTimer) return stopFilm();
  byId('filmPlay').textContent = 'Stop'; byId('filmPlay').setAttribute('aria-pressed', 'true');
  filmTimer = setInterval(() => { byId('frame').value = (Number(byId('frame').value) + 1) % FRAME.count; drawFilm(); }, 600);
});
byId('frame').addEventListener('input', () => { stopFilm(); drawFilm(); });
byId('changed').addEventListener('change', drawFilm);

// Video with sound

const reel = packets(), REEL_US = 4 * FRAME_US, SLOWER = 40;
let packetAt = 0, reelFrame = 0;
const packetName = packet => packet === 'table' ? 'The table of contents' : `${packet.kind === 'video' ? 'Video' : 'Sound'} packet ${packet.index}`;
function drawReel() {
  const now = Number(byId('clock').value) * 1000, x0 = 70, room = 1000, time = us => x0 + us / REEL_US * room, tableWide = 74, bytes = reel.at(-1).at + reel.at(-1).size, place = at => x0 + tableWide + at / bytes * (room - tableWide);
  const look = packet => packet.kind === 'video' ? 'c-code' : 'c-adr', live = packet => now >= packet.from && now < packet.to;
  const block = (packet, i, x, wide, y, label) => `<g data-k="${label ? 't' : 'f'}${i}" role="button" tabindex="${i === packetAt && label ? 0 : -1}" class="${look(packet)}${i === packetAt ? ' sel' : ''}${live(packet) ? ' now' : ''}" aria-label="${packetName(packet)}, ${Math.floor(packet.from / 1000)} ms"><rect x="${x}" y="${y}" width="${Math.max(wide, 5)}" height="50"/>${label ? `<text x="${x + 9}" y="${y + 22}">${packet.kind === 'video' ? packet.key ? 'full picture' : 'changes only' : `sound ${packet.index}`}</text><text class="dim" x="${x + 9}" y="${y + 40}">${Math.floor(packet.from / 1000)} ms</text>` : ''}</g>`;
  const chosen = reel[packetAt], link = chosen ? `<path d="M${Math.min((time(chosen.from) + time(chosen.to)) / 2, 1058)} 192L${place(chosen.at) + Math.max(chosen.size / bytes * (room - tableWide), 5) / 2} 236" fill="none" stroke="#1a1a1a" stroke-width="1.5" stroke-dasharray="4 4"/>` : '';
  const ticks = [0, 20, 40, 60, 80, 100, 120].map(ms => `<path d="M${time(ms * 1000)} 160v6" stroke="#8d8d98"/><text class="dim" x="${time(ms * 1000)}" y="182" text-anchor="middle">${ms} ms</text>`).join('');
  fill(byId('reel'), `<defs><clipPath id="reelEnd"><rect x="0" y="0" width="1071" height="330"/></clipPath></defs><text x="0" y="55">Video</text><text x="0" y="121">Sound</text><text x="0" y="269">The file</text><g clip-path="url(#reelEnd)">${reel.map((packet, i) => block(packet, i, time(packet.from), (packet.to - packet.from) / REEL_US * room, packet.kind === 'video' ? 25 : 91, true)).join('')}</g>`
    + `<path d="M${x0} 160H1070" stroke="#8d8d98"/>${ticks}${link}`
    + `<g data-k="table" role="button" tabindex="-1" class="c-reg${packetAt === 'table' ? ' sel' : ''}" aria-label="The table of contents"><rect x="${x0}" y="238" width="${tableWide}" height="50"/><text x="${x0 + 9}" y="268">contents</text></g>`
    + reel.map((packet, i) => block(packet, i, place(packet.at), packet.size / bytes * (room - tableWide), 238, false)).join('')
    + `<text x="${place(0) + 12}" y="268">video 0</text><text x="${place(reel.find(packet => packet.kind === 'video' && packet.index === 3).at) + 12}" y="268">video 3</text><text class="dim" x="${x0}" y="312">first byte</text><text class="dim" x="1070" y="312" text-anchor="end">Width shows the size: a full picture is ten times larger than the changes.</text>`
    + `<path d="M${time(now)} 14V166" stroke="#b5443c" stroke-width="2.5" pointer-events="none"/><circle cx="${time(now)}" cy="12" r="6" fill="#b5443c"/>`);
  byId('clockSay').textContent = `${byId('clock').value} ms`;
  const packet = packetAt === 'table' ? 'table' : chosen;
  byId('packetSide').innerHTML = `<h3>${packetName(packet)}</h3>` + (packet === 'table'
    ? '<p>The player reads this first. It lists width, height, pictures per second, the kind of compression, and the place of every packet. With it, the player can jump to any moment.</p>'
    : `<div class="steps">${steps([['time stamp (PTS)', `${(packet.from / 1000).toFixed(1)} ms`], ['lasts', `${(packet.to / 1000 - packet.from / 1000).toFixed(1)} ms`], ['size', `${comma(packet.size)} bytes`], ['packets before it', `${comma(packet.at)} bytes`]])}</div><p class="note">${packet.kind === 'audio' ? '1,024 samples at 44,100 a second, compressed with AAC.' : packet.key ? 'An I-frame. A player can start here, as nothing before it is needed.' : 'A P-frame. It only makes sense together with the pictures before it.'}</p>`);
}
function stopReel() { cancelAnimationFrame(reelFrame); reelFrame = 0; byId('reelPlay').textContent = 'Play slowly'; byId('reelPlay').setAttribute('aria-pressed', 'false'); }
byId('reelPlay').addEventListener('click', () => {
  if (reelFrame) return stopReel();
  const clock = byId('clock'), from = Number(clock.value) >= 133 ? 0 : Number(clock.value), start = performance.now();
  byId('reelPlay').textContent = 'Stop'; byId('reelPlay').setAttribute('aria-pressed', 'true');
  const move = time => { const ms = from + (time - start) / SLOWER; clock.value = Math.min(133, Math.max(0, ms)); drawReel(); if (ms >= 133) stopReel(); else reelFrame = requestAnimationFrame(move); };
  reelFrame = requestAnimationFrame(move);
});
byId('clock').addEventListener('input', () => { stopReel(); drawReel(); });
onPick('reel', key => { packetAt = key === 'table' ? 'table' : Number(key.slice(1)); drawReel(); });

// Program listings

const KEYWORDS = new Set('alignas auto bool break case catch char class const constexpr continue default delete do double else enum explicit false float for if inline int int16_t int32_t int64_t int8_t long namespace new noexcept nullptr operator override private public return short signed size_t sizeof static static_cast reinterpret_cast struct switch template this throw true try typename uint16_t uint32_t uint64_t uint8_t unsigned using virtual void while'.split(' '));
const TOKENS = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(^[ \t]*#[^\n]*)|(\b\d[\w.']*)|([A-Za-z_]\w*)|([\s\S])/gm;
const paint = source => source.replace(TOKENS, (all, comment, string, hash, number, word) => { const kind = comment ? 'c' : string ? 's' : hash ? 'p' : number ? 'n' : KEYWORDS.has(word) ? 'k' : ''; return kind ? `<span class="t-${kind}">${esc(all)}</span>` : esc(all); });
for (const box of document.querySelectorAll('.listing')) {
  const code = box.querySelector('code'), source = code.textContent, button = box.querySelector('.copy');
  box.addEventListener('toggle', () => { code.innerHTML = paint(source); }, { once: true });
  button.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(source); button.textContent = 'Copied'; }
    catch { getSelection().selectAllChildren(code); button.textContent = 'Selected, press Ctrl+C'; }
    setTimeout(() => { button.textContent = 'Copy'; }, 2500);
  });
}

// Where am I?

const jumps = [...document.querySelectorAll('.jump a')];
const watcher = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    const link = jumps.find(one => one.hash === `#${target.id}`);
    if (!isIntersecting) { link.removeAttribute('aria-current'); continue; }
    link.setAttribute('aria-current', 'true');
    const list = link.closest('ul'); list.scrollTo({ left: link.offsetLeft - list.offsetLeft - 40 });
  }
}, { rootMargin: '-35% 0px -65% 0px' });
for (const one of document.querySelectorAll('main > section')) watcher.observe(one);

byId('text').value = TEXTS[0][0];
drawFour(); drawText(); drawInteger(); drawReal(); drawPicture(); drawSound(); drawFilm(); drawReel();
