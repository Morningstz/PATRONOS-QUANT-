// Injects the upgrades (Bots panel, Scale/TWAP, Risk guard, Signals) into public/index.html.
// Re-runnable: earlier injections between up:* markers are replaced. Desk code itself is not edited.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url);
const rd = n => readFileSync(new URL(n, here), 'utf8');
const JS_OLD = /\/\*up:js\*\/[\s\S]*?\/\*\/up:js\*\/\n?/g;
let h = readFileSync(file, 'utf8').replace(/<!--up:(\w+)-->[\s\S]*?<!--\/up:\1-->\n?/g, '').replace(JS_OLD, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, b); };
h = one(h, '</head>', `<!--up:css--><style id="upCss">\n${rd('upgrades.css')}</style><!--/up:css-->\n</head>`);
h = one(h, '<section class="p s12" id="pPos">', `<!--up:panel-->${rd('panel.html')}<!--/up:panel-->\n<section class="p s12" id="pPos">`);
// The desk script is one strict-mode IIFE, (() => { ... })(); and the upgrades must run inside it to reach
// its functions (TD, paperApi, canOpen...). Insert just before its closing "})();".
const end = h.includes('<!--mo:js-->') ? h.indexOf('<!--mo:js-->') : h.lastIndexOf('</body>');
const close = h.lastIndexOf('})();', end);
if (close < 0 || !/^\}\)\(\);\s*<\/script>\s*$/.test(h.slice(close, end))) throw new Error('desk script end not found');
const engine = rd('bots-engine.js').replace(/^if \(typeof module[^\n]*\n?/m, '');
h = h.slice(0, close) + `/*up:js*/\n${engine}\n${rd('upgrades.js')}/*/up:js*/\n` + h.slice(close);
writeFileSync(file, h);
console.log('public/index.html', h.length, 'bytes');
