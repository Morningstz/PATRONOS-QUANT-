// Injects Patronos Lite (phone view: Beranda, Chart, Trade, Bot; Pro = the full desk) into public/index.html.
// Re-runnable: earlier injections between <!--lt:...--> / /*lt:js*/ markers are replaced. Run after the other builds.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), file = new URL('../public/index.html', import.meta.url);
const rd = n => readFileSync(new URL(n, here), 'utf8');
let h = readFileSync(file, 'utf8').replace(/<!--lt:(\w+)-->[\s\S]*?<!--\/lt:\1-->\n?/g, '').replace(/\/\*lt:js\*\/[\s\S]*?\/\*\/lt:js\*\/\n?/g, '');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('marker not unique: ' + a); return s.replace(a, () => b); };
h = one(h, '</head>', `<!--lt:css--><style id="ltCss">\n${rd('lite.css')}${rd('brief.css')}</style><!--/lt:css-->\n</head>`);
// a tiny read-only bridge inside the desk's IIFE: candle closes for the market cards
const end = h.includes('<!--mo:js-->') ? h.indexOf('<!--mo:js-->') : h.lastIndexOf('</body>');
const close = h.lastIndexOf('})();', end);
if (close < 0 || !/^\}\)\(\);\s*<\/script>\s*$/.test(h.slice(close, end))) throw new Error('desk script end not found');
h = h.slice(0, close) + `/*lt:js*/\ntry{ window.__ltData={ closes:s=>{ const m=M[s]; return m&&m.ltf?m.ltf.slice(-48).map(c=>c.c):null; }, hours:()=>S.nyOnly!==false?'ny':S.hoursMode==='sessions'?'sess:'+(window.__sessText?window.__sessText():''):'any', ext:()=>({news:EXT.news,cal:EXT.cal}), toast:t=>toast(t) }; }catch(e){}\n${rd('../cine/desk.js')}/*/lt:js*/\n` + h.slice(close);
h = one(h, '</body>', `<!--lt:js--><script id="ltJs">\n${rd('lite.js')}\n${rd('fx.js')}\n(function(){\n'use strict';\n${rd('../bot/brief.mjs').replace(/^export /gm, '')}\n${rd('voice.js')}\n${rd('spirit.js')}\n${rd('show.js')}\n${rd('brief.js')}\n})();</script><!--/lt:js-->\n</body>`);
writeFileSync(file, h);
console.log('public/index.html', h.length, 'bytes');
