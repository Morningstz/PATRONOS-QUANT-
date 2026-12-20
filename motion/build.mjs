// Injects the motion layer into public/index.html (the main desk).
// Re-runnable: earlier injections between <!--mo:...--> markers are replaced.
// Desk code itself is never touched.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url);
const rd = n => readFileSync(new URL(n, here), 'utf8');
let h = readFileSync(file, 'utf8').replace(/<!--mo:(\w+)-->[\s\S]*?<!--\/mo:\1-->\n?/g, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, b); };
h = one(h, '</head>', `<!--mo:css--><style id="moCss">\n${rd('motion-layer.css')}</style><!--/mo:css-->\n</head>`);
h = one(h, '<body>\n', `<body>\n<!--mo:pre-->${rd('preloader.html')}<!--/mo:pre-->\n`);
h = one(h, '</body>', `<!--mo:js--><script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>\n<script id="moJs">\n${rd('motion-layer.js')}</script><!--/mo:js-->\n</body>`);
writeFileSync(file, h);
console.log('public/index.html', h.length, 'bytes');
