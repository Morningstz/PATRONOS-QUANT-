// Injects UI layers into the desk.
//   node ui/build.mjs  -> public/index.html gets panel minimize (ui-min) + the Ops layout (workspace rail, Menu, header strips)
// Re-runnable: earlier injections between <!--ui:...--> markers are replaced. Desk code is not edited.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url);
const rd = n => readFileSync(new URL(n, here), 'utf8');
let h = readFileSync(file, 'utf8').replace(/<!--ui:(\w+)-->[\s\S]*?<!--\/ui:\1-->\n?/g, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, b); };
h = one(h, '</head>', `<!--ui:css--><style id="uiCss">\n${rd('ui-min.css')}</style><!--/ui:css-->\n</head>`);
h = one(h, '</body>', `<!--ui:js--><script id="uiJs">\n${rd('ui-min.js')}</script><!--/ui:js-->\n</body>`);
// Ops layout (James chose it Dec 20, Patronos colors). Dec 24: Pro always shows every panel, so nothing starts folded;
// panels folded by the old first-visit default are opened once, later folds by the user are kept
const head = `<!--ui:ops--><script>document.documentElement.classList.add('pl');try{if(!localStorage.getItem('patronos.proAll')){localStorage.removeItem('patronos.min.v1');localStorage.setItem('patronos.proAll','1')}}catch(e){}</script>
<style id="plCss">\n${rd('ops.css')}</style><!--/ui:ops-->\n`;
h = one(h, '<!--ui:css-->', head + '<!--ui:css-->');
h = one(h, '<!--/ui:js-->', `<script id="plJs">\n${rd('ops.js')}</script><!--/ui:js-->`);
writeFileSync(file, h);
console.log('public/index.html', h.length, 'bytes');
