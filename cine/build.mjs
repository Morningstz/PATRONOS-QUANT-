// Injects the night look, the opening and the glass ball into public/index.html. Re-runnable; run it LAST, after lite/build.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url);
const rd = n => readFileSync(new URL(n, here), 'utf8');
let h = readFileSync(file, 'utf8').replace(/<!--cn:(\w+)-->[\s\S]*?<!--\/cn:\1-->\n?/g, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, () => b); };
h = one(h, '</head>', `<!--cn:css--><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500&display=swap"><style id="cnCss">\n${rd('cine.css').replace('__CONCRETE__', () => 'data:image/webp;base64,' + readFileSync(new URL('concrete.webp', here)).toString('base64'))}</style><!--/cn:css-->\n</head>`);
h = one(h, '<header class="top">', `<!--cn:orb--><script id="cnOrb">\n${rd('worlds.js')}${rd('orb.js')}${rd('stage.js')}</script><!--/cn:orb-->\n<header class="top">`);
h = one(h, '</body>', `<!--cn:js--><script id="cnJs">\n${rd('trade.js')}${rd('places.js')}${rd('check.js')}${rd('cine.js')}</script><!--/cn:js-->\n</body>`);
writeFileSync(file, h);
console.log('public/index.html', h.length, 'bytes');
