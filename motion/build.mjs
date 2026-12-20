// Builds public/motion.html = public/index.html + motion layer (desk code untouched).
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), pub = new URL('../public/', import.meta.url);
let h = readFileSync(new URL('index.html', pub), 'utf8');
const css = readFileSync(new URL('motion-layer.css', here), 'utf8');
const js = readFileSync(new URL('motion-layer.js', here), 'utf8');
const pre = readFileSync(new URL('preloader.html', here), 'utf8');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, b); };
h = one(h, '<title>Patronos — Quant Trading Desk</title>', '<title>Patronos — Motion preview</title>\n<meta name="claude:search" content="Motion preview of the Patronos crypto trading desk: the same paper, futures and spot desk with charts, strategy checklist and trade panel, redesigned with a loading counter, cursor follower, spotlight panels, magnetic buttons, staggered panel entrances and live number flashes. Dark and light themes.">');
h = one(h, '</head>', `<style id="moCss">\n${css}</style>\n</head>`);
h = one(h, '<body>\n', `<body>\n${pre}\n`);
h = one(h, '</body>', `<script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>\n<script id="moJs">\n${js}</script>\n</body>`);
writeFileSync(new URL('motion.html', pub), h);
console.log('public/motion.html', h.length, 'bytes');
