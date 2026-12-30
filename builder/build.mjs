// Injects the strategy builder into public/index.html (re-runnable, sb:* markers). Run after onboard/build.mjs.
// The engine is bot/spec.mjs itself (the file the 24/7 server bot runs), wrapped so its names stay private;
// it uses the desk's own ATR, pxStrategy, htfContext... which are already in the desk script.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url);
const rd = n => readFileSync(new URL(n, here), 'utf8');
let h = readFileSync(file, 'utf8').replace(/<!--sb:(\w+)-->[\s\S]*?<!--\/sb:\1-->\n?/g, '').replace(/\/\*sb:js\*\/[\s\S]*?\/\*\/sb:js\*\/\n?/g, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, b); };
h = one(h, '</head>', `<!--sb:css--><style id="sbCss">\n${rd('builder.css')}</style><!--/sb:css-->\n</head>`);
const spec = readFileSync(new URL('../bot/spec.mjs', import.meta.url), 'utf8');
const trial = readFileSync(new URL('../bot/trial.mjs', import.meta.url), 'utf8');
const dca = readFileSync(new URL('../bot/dca.mjs', import.meta.url), 'utf8'), dcaNames = [...dca.matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]); // the Spot DCA rules keep names of their own
const names = [...(spec + trial).matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]);
const engine = `const SB=(()=>{\n${(spec + trial).replace(/^import [^\n]*\n/gm, '').replace(/^export /gm, '')}\nreturn {${names.join(',')}};\n})();\nconst SDCA=(()=>{\n${dca.replace(/^export /gm, '')}\nreturn {${dcaNames.join(',')}};\n})();\n`;
/* The four-year result of the two ready-made bots, worked out here so the app shows it without loading the signals. */
const tester = rd('tester.js'), { decodeTests, runTest } = new Function(tester + '\nreturn { decodeTests, runTest };')(), SPEC = await import('../bot/spec.mjs');
const pack = decodeTests(new Uint8Array(gunzipSync(readFileSync(new URL('../public/vendor/b30-4y-v1-20.bin', import.meta.url))))), known = {};
for (const id in SPEC.PRESETS) { const s = SPEC.applyPreset({}, id); known[id] = runTest(pack, s, { size: 12500, hoursOk: t => SPEC.breakoutHours(s, t), fee: SPEC.BREAKOUT.fee, maxCost: SPEC.BREAKOUT.maxCost }); }
const end = h.includes('<!--mo:js-->') ? h.indexOf('<!--mo:js-->') : h.lastIndexOf('</body>');
const close = h.lastIndexOf('})();', end);
if (close < 0 || !/^\}\)\(\);\s*<\/script>\s*$/.test(h.slice(close, end))) throw new Error('desk script end not found');
h = h.slice(0, close) + `/*sb:js*/\n${engine}const SB_KNOWN=${JSON.stringify(known)};\n${tester}${rd('builder.js').replace('__TRT__', () => JSON.stringify(JSON.parse(readFileSync(new URL('../research/trend-beside.json', import.meta.url), 'utf8'))))}${rd('trial.js').replace('__TRIAL__', () => JSON.stringify(JSON.parse(readFileSync(new URL('../research/trial.json', import.meta.url), 'utf8'))))}${rd('bot-menu.js')}${rd('spot-dca.js').replace('__DCAT__', () => JSON.stringify(JSON.parse(readFileSync(new URL('../research/spot-dca.json', import.meta.url), 'utf8'))))}/*/sb:js*/\n` + h.slice(close);
writeFileSync(file, h);
console.log('public/index.html', h.length, 'bytes');
