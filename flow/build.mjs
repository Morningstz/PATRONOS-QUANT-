// Injects the order flow chart (flow.js) and the volume profile's value area (from bot/week.mjs, the file the bot runs) into the desk script. Re-runnable. Run after builder/build.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url), rd = n => readFileSync(new URL(n, here), 'utf8');
let h = readFileSync(file, 'utf8').replace(/<!--fl:css-->[\s\S]*?<!--\/fl:css-->\n?/g, '').replace(/\/\*fl:js\*\/[\s\S]*?\/\*\/fl:js\*\/\n?/g, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, () => b); };
const W = rd('../bot/week.mjs'), a = W.indexOf('export const VA ='), b = W.indexOf('export const outside', a); if (a < 0 || b < 0) throw new Error('value area not found in bot/week.mjs');
h = one(h, '</head>', `<!--fl:css--><style id="flCss">\n${rd('flow.css')}</style><!--/fl:css-->\n</head>`);
h = one(h, '/*sb:js*/', `/*fl:js*/\nconst FV=(()=>{\n${W.slice(a, b).replace(/^export /gm, '')}\nreturn {VA,value};\n})();\n${rd('flow.js')}/*/fl:js*/\n/*sb:js*/`);
writeFileSync(file, h); console.log('public/index.html', h.length, 'bytes');
