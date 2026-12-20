// Injects UI layers (panel minimize) into public/index.html.
// Re-runnable: earlier injections between <!--ui:...--> markers are replaced. Desk code is not edited.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url);
const rd = n => readFileSync(new URL(n, here), 'utf8');
let h = readFileSync(file, 'utf8').replace(/<!--ui:(\w+)-->[\s\S]*?<!--\/ui:\1-->\n?/g, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, b); };
h = one(h, '</head>', `<!--ui:css--><style id="uiCss">\n${rd('ui-min.css')}</style><!--/ui:css-->\n</head>`);
h = one(h, '</body>', `<!--ui:js--><script id="uiJs">\n${rd('ui-min.js')}</script><!--/ui:js-->\n</body>`);
writeFileSync(file, h);
console.log('public/index.html', h.length, 'bytes');
