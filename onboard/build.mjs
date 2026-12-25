// Injects onboarding, help and accounts into public/index.html (re-runnable, ob:* markers). Run after upgrades/build.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url);
const rd = n => readFileSync(new URL(n, here), 'utf8');
let h = readFileSync(file, 'utf8').replace(/<!--ob:(\w+)-->[\s\S]*?<!--\/ob:\1-->\n?/g, '').replace(/\/\*ob:js\*\/[\s\S]*?\/\*\/ob:js\*\/\n?/g, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, b); };
h = one(h, '</head>', `<!--ob:css--><style id="obCss">\n${rd('onboard.css')}</style><!--/ob:css-->\n</head>`);
const end = h.includes('<!--mo:js-->') ? h.indexOf('<!--mo:js-->') : h.lastIndexOf('</body>');
const close = h.lastIndexOf('})();', end);
if (close < 0 || !/^\}\)\(\);\s*<\/script>\s*$/.test(h.slice(close, end))) throw new Error('desk script end not found');
h = h.slice(0, close) + `/*ob:js*/\n${rd('trade-chart.js')}${rd('trade-card.js')}${rd('onboard.js')}${rd('results.js')}${rd('server-bot.js')}/*/ob:js*/\n` + h.slice(close);
writeFileSync(file, h);
console.log('public/index.html', h.length, 'bytes');
