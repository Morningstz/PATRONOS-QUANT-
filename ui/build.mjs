// Injects UI layers into the desk.
//   node ui/build.mjs              -> public/index.html gets panel minimize (ui-min)
//   node ui/build.mjs --ops <out>  -> writes a copy with the Palantir-style "Ops" skin to <out>
// Re-runnable: earlier injections between <!--ui:...--> markers are replaced. Desk code is not edited.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url);
const rd = n => readFileSync(new URL(n, here), 'utf8');
const ops = process.argv.indexOf('--ops'), out = ops > 0 ? process.argv[ops + 1] : null;
let h = readFileSync(file, 'utf8').replace(/<!--ui:(\w+)-->[\s\S]*?<!--\/ui:\1-->\n?/g, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, b); };
h = one(h, '</head>', `<!--ui:css--><style id="uiCss">\n${rd('ui-min.css')}</style><!--/ui:css-->\n</head>`);
h = one(h, '</body>', `<!--ui:js--><script id="uiJs">\n${rd('ui-min.js')}</script><!--/ui:js-->\n</body>`);
writeFileSync(file, h);
console.log('public/index.html', h.length, 'bytes');
if (out) {
  // first visit with the skin: keep the essentials open, fold the reference panels
  const head = `<!--ui:ops--><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap">
<script>document.documentElement.classList.add('pl');try{if(!localStorage.getItem('patronos.min.v1'))localStorage.setItem('patronos.min.v1',JSON.stringify({"h:strategy settings":1,pCal:1,"h:news":1,"h:backtest":1,"h:trade journal":1,"h:equity curve":1,"h:execution log":1}))}catch(e){}</script>
<style id="plCss">\n${rd('palantir.css')}</style><!--/ui:ops-->\n`;
  let o = one(h, '<!--ui:css-->', head + '<!--ui:css-->');
  o = one(o, '<!--/ui:js-->', `<script id="plJs">\n${rd('palantir.js')}</script><!--/ui:js-->`);
  writeFileSync(out, o);
  console.log(out, o.length, 'bytes');
}
