// Injects the portfolio scan into the Advisory panel of public/index.html (re-runnable, fo:* markers). Build order: builder, onboard, advisory, FOLIO, ui, lite, cine.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url), rd = n => readFileSync(new URL(n, here), 'utf8');
let h = readFileSync(file, 'utf8').replace(/<!--fo:(\w+)-->[\s\S]*?<!--\/fo:\1-->\n?/g, '').replace(/\/\*fo:js\*\/[\s\S]*?\/\*\/fo:js\*\/\n?/g, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, () => b); };
h = one(h, '</head>', `<!--fo:css--><style id="foCss">\n${rd('folio.css')}</style><!--/fo:css-->\n</head>`);
h = one(h, '    <div class="adv-top">', `<!--fo:tabs--><div class="seg" id="foTabs" role="group" aria-label="Advisory"></div><div id="foBody"></div><!--/fo:tabs-->\n    <div class="adv-top">`);
const mod = (v, f) => { const src = rd(f), names = [...src.matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]); return `const ${v}=(()=>{\n${src.replace(/^export /gm, '')}\nreturn {${names.join(',')}};\n})();\n`; };
const js = mod('FO', 'engine.mjs') + mod('FP', 'parse.mjs') + rd('folio.js'), end = h.includes('<!--mo:js-->') ? h.indexOf('<!--mo:js-->') : h.lastIndexOf('</body>'), close = h.lastIndexOf('})();', end);
if (close < 0 || !/^\}\)\(\);\s*<\/script>\s*$/.test(h.slice(close, end))) throw new Error('desk script end not found');
writeFileSync(file, h = h.slice(0, close) + `/*fo:js*/\n${js}/*/fo:js*/\n` + h.slice(close));
console.log('public/index.html', h.length, 'bytes');
