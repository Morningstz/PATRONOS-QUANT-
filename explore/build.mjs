// Injects the Explore menu into public/index.html. Re-runnable. Order: ... ui, lite, EXPLORE, cine last.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url), rd = n => readFileSync(new URL(n, here), 'utf8');
let h = readFileSync(file, 'utf8').replace(/<!--xp:(\w+)-->[\s\S]*?<!--\/xp:\1-->\n?/g, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, () => b); };
const R = JSON.parse(rd('../research/explore/scouts.json')), rec = { to: R.to, from: R.last50from, m3: R.market3y, s: Object.fromEntries(Object.entries(R.scouts).map(([k, v]) => [k, [v.last50, v.hits, v.rounds, v.avg3y]])) };
h = one(h, '</head>', `<!--xp:css--><style id="xpCss">\n${rd('explore.css')}</style><!--/xp:css-->\n</head>`);
h = one(h, '</body>', `<!--xp:js--><script id="xpJs">\n(function(){\n'use strict';\n${rd('engine.mjs').replace(/^export /gm, '')}\nconst REC=${JSON.stringify(rec)};\n${rd('octopus.js')}\n${rd('explore.js')}\n})();</script><!--/xp:js-->\n</body>`);
writeFileSync(file, h); console.log('public/index.html', h.length, 'bytes');
