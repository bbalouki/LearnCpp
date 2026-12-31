// Puts every page together from its parts. Needs only Node.js.
// `node build.mjs lab` builds one page, `node build.mjs --check` only compares.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listings } from './patterns/listing.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), DOCS = path.join(HERE, '..', '..', 'docs');
const CHECK = process.argv.includes('--check');
const read = name => fs.readFileSync(path.join(HERE, name), 'utf8').replace(/\r\n/g, '\n');
const safe = text => text.replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--');
const font = fs.readFileSync(path.join(HERE, 'shared/illustrate-cabin.woff')).toString('base64');
const FONT = `@font-face{font-family:"Illustrate Cabin";src:url(data:font/woff;base64,${font}) format("woff");font-weight:400 700}`;
const ICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect x="1" y="4" width="14" height="8" fill="#f8ebc4" stroke="#111"/><path d="M5.7 4v8M10.3 4v8" stroke="#111"/></svg>')}`;
const PAGES = [['index.html', 'Start'], ['code-to-cpu.html', 'Journey'], ['program-lab.html', 'Program lab'], ['pattern-lab.html', 'Pattern lab'], ['speed-lab.html', 'Speed lab'], ['memory-layout.html', 'Memory layout']];
const nav = file => `<ul class="pages" aria-label="Pages">${PAGES.map(([f, n]) => `<li><a href="${f}"${f === file ? ' aria-current="page"' : ''}>${n}</a></li>`).join('')}</ul>`;
// The listings come from the real sources, so what people copy is what compiles.
const listing = name => {
  const file = `src/memory/${name}.cpp`, code = read(`../../${file}`).trimEnd().replace(/\s*[\u2013\u2014]\s*/g, ' - ');
  const shown = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<details class="listing"><summary>The C++ program <span class="m">${file}</span> <span>${code.split('\n').length} lines</span></summary><div><button type="button" class="plain copy">Copy</button><pre tabindex="0" aria-label="${file}"><code>${shown}</code></pre></div></details>`;
};
const data = name => safe(JSON.stringify(JSON.parse(read(name))));

function page(file, template, parts, locked = false) {
  let html = read(template).replace('<!--PAGES-->', () => nav(file)).replace(/<!--CODE:(\w+)-->/g, (_, name) => listing(name));
  for (const [key, value] of Object.entries({ FONT, BASE: read('shared/base.css'), ...parts })) html = html.replace(`/*${key}*/`, () => value);
  html = html.replace('</title>', () => `</title>\n<link rel="icon" href="${ICON}">`).replace('<script>', "<script>\n'use strict';");
  // Opened recordings are foreign data, so the browser runs this one script and nothing else.
  if (locked) { const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>')); html = html.replace('<title>', () => `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'sha256-${createHash('sha256').update(code).digest('base64')}'; style-src 'unsafe-inline'; font-src data:; img-src 'self' data:; base-uri 'none'; form-action 'none'">\n<title>`); }
  if (/[\u2013\u2014]/.test(html)) throw new Error(`${file} has a long dash in it.`);
  if (CHECK) { if (fs.readFileSync(path.join(DOCS, file), 'utf8').replace(/\r\n/g, '\n') !== html) { console.error(`${file} is out of date. Run build.mjs.`); process.exitCode = 1; } return; }
  fs.writeFileSync(path.join(DOCS, file), html);
  console.log(file.padEnd(22), `${Math.round(html.length / 1024)} KB`);
}

const wanted = process.argv.slice(2).filter(a => a !== '--check'), on = name => !wanted.length || wanted.includes(name);
if (on('journey')) page('code-to-cpu.html', 'journey/index.tpl.html', { CSS: read('journey/style.css'), DATA: `const DATA = ${data('journey/data.json')};`, MODEL: read('journey/model.js').replace(/^'use strict';\n/, ''), APP: ['app1', 'app2', 'app3', 'quiz', 'app4'].map(n => read(`journey/${n}.js`)).join('') });
if (on('lab')) page('program-lab.html', 'lab/index.tpl.html', { CSS: read('lab/style.css'), DATA: `const DATA = ${data('lab/recordings.json')};`, APP: read('lab/check.js') + read('lab/trace.js') + read('lab/lessons.js') + read('lab/app.js') }, true);
if (on('speed')) page('speed-lab.html', 'speed/index.tpl.html', { CSS: read('speed/style.css'), DATA: `const DATA = ${data('speed/measured.json')};`, APP: read('speed/model.js') + read('speed/app.js') });
if (on('memory')) page('memory-layout.html', 'memory/index.tpl.html', { CSS: read('memory/style.css'), MODEL: read('memory/model.js'), APP: read('memory/app.js') });
if (on('patterns')) page('pattern-lab.html', 'patterns/index.tpl.html', { CSS: read('patterns/style.css'), DATA: `const CODE = ${safe(JSON.stringify(listings(read('../../src/dsa/patterns.cpp'), read('patterns/slow.cpp'))))};`, APP: ['steps', 'lessons', 'guide', 'draw', 'rows', 'links', 'choices', 'streams', 'app'].map(n => read(`patterns/${n}.js`)).join('') });
if (on('start')) page('index.html', 'start/index.tpl.html', { CSS: read('start/style.css') });
