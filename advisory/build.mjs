// Injects the Advisory panel into public/index.html (re-runnable, adv:* markers).
// Build order: upgrades -> onboard -> builder -> advisory -> ui. Retrain the model with research/advisory-model.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url), rd = n => readFileSync(new URL(n, here), 'utf8');
let h = readFileSync(file, 'utf8').replace(/<!--adv:(\w+)-->[\s\S]*?<!--\/adv:\1-->\n?/g, '').replace(/\/\*adv:js\*\/[\s\S]*?\/\*\/adv:js\*\/\n?/g, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, () => b); };
h = one(h, '</head>', `<!--adv:css--><style id="advCss">\n${rd('advisory.css')}</style><!--/adv:css-->\n</head>`);
const src = rd('engine.mjs'), names = [...src.matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]);
const js = `const ADVM=${rd('model.json').trim()};\nconst ADVE=(()=>{\n${src.replace(/^export /gm, '')}\nreturn {${names.join(',')}};\n})();\n${rd('advisory.js')}`;
const end = h.includes('<!--mo:js-->') ? h.indexOf('<!--mo:js-->') : h.lastIndexOf('</body>'), close = h.lastIndexOf('})();', end);
if (close < 0 || !/^\}\)\(\);\s*<\/script>\s*$/.test(h.slice(close, end))) throw new Error('desk script end not found');
writeFileSync(file, h = h.slice(0, close) + `/*adv:js*/\n${js}/*/adv:js*/\n` + h.slice(close));
console.log('public/index.html', h.length, 'bytes');
