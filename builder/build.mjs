// Injects the strategy builder into public/index.html (re-runnable, sb:* markers). Run after onboard/build.mjs.
// The engine is bot/spec.mjs itself (the file the 24/7 server bot runs), wrapped so its names stay private;
// it uses the desk's own ATR, pxStrategy, htfContext... which are already in the desk script.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url);
const rd = n => readFileSync(new URL(n, here), 'utf8');
let h = readFileSync(file, 'utf8').replace(/<!--sb:(\w+)-->[\s\S]*?<!--\/sb:\1-->\n?/g, '').replace(/\/\*sb:js\*\/[\s\S]*?\/\*\/sb:js\*\/\n?/g, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, b); };
h = one(h, '</head>', `<!--sb:css--><style id="sbCss">\n${rd('builder.css')}</style><!--/sb:css-->\n</head>`);
const spec = readFileSync(new URL('../bot/spec.mjs', import.meta.url), 'utf8');
const names = [...spec.matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]);
const engine = `const SB=(()=>{\n${spec.replace(/^import [^\n]*\n/gm, '').replace(/^export /gm, '')}\nreturn {${names.join(',')}};\n})();\n`;
const end = h.includes('<!--mo:js-->') ? h.indexOf('<!--mo:js-->') : h.lastIndexOf('</body>');
const close = h.lastIndexOf('})();', end);
if (close < 0 || !/^\}\)\(\);\s*<\/script>\s*$/.test(h.slice(close, end))) throw new Error('desk script end not found');
h = h.slice(0, close) + `/*sb:js*/\n${engine}const SB_GRID=${rd('grid.json')};\nconst SB_FIXED=${rd('grid-fixed.json')};\n${rd('builder.js')}/*/sb:js*/\n` + h.slice(close);
writeFileSync(file, h);
console.log('public/index.html', h.length, 'bytes');
