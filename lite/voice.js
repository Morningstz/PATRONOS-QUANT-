/* The assistant's own voice: a synthetic British male voice made on the phone (public/vendor/voice-1, free, no key), shaped with Web Audio into
   a calm butler ("jarvis") or a deep machine ("ultron"). It is not a copy of an actor. Without it the phone's own voice reads. */
var AIV = { w: null, n: 0, wait: {}, ctx: null, src: [], onload: null };
var LETTERS = /\b(?!(?:AND|FOR|THE|NEW|ALL|NOT|NATO|OPEC|SOLANA|LONG|SHORT)\b)[A-Z]{2,5}\b/g, SAY = { BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana', XAU: 'gold', USD: 'U S', JPY: 'Japan', EUR: 'Euro zone', GBP: 'U K', CNY: 'China', CAD: 'Canada', AUD: 'Australia', CHF: 'Swiss', NZD: 'New Zealand' };
var UNIT = { k: 'thousand', m: 'million', b: 'billion', t: 'trillion' };
/* Written news -> words a voice can read: money, percent, acronyms, clock times. */
function sayable(t) {
  return String(t).replace(/[‘’]/g, "'").replace(/[“”"]/g, '').replace(/([-−])\$/g, 'minus $')
    .replace(/\$(\d[\d,]*(?:\.\d+)?)(?:\s?(k|m|b|t)\b|\s?(thousand|million|billion|trillion)\b)?/gi, function (_, n, u, w) { return n + (u || w ? ' ' + (w || UNIT[u.toLowerCase()]) : '') + ' dollars'; })
    .replace(/%/g, ' percent').replace(/\bm\/m\b/g, 'month on month').replace(/\by\/y\b/g, 'year on year').replace(/\bq\/q\b/g, 'quarter on quarter')
    .replace(/\b0?(\d{1,2}):(\d\d)\b/g, function (_, h, m) { return m === '00' ? h + " o'clock" : h + ' ' + (m[0] === '0' ? 'oh ' + m[1] : m); })
    .replace(/U\.S\./g, 'US').replace(/&/g, ' and ').replace(LETTERS, function (w) { return SAY[w] || w.split('').join(' '); }).replace(/\s+/g, ' ').trim();
}
function aiWorker() {
  if (AIV.w) return AIV.w; var w = AIV.w = new Worker('/vendor/voice-1/worker.js', { type: 'module' });
  var fail = function (m) { AIV.w = null; w.terminate(); var q0 = AIV.wait; AIV.wait = {}; Object.keys(q0).forEach(function (k) { q0[k][1](new Error(m)); }); };
  w.onmessage = function (e) { var d = e.data; if (d.load != null) { if (AIV.onload) AIV.onload(d.load); return; } var p = AIV.wait[d.id]; delete AIV.wait[d.id]; if (p) { if (d.err) p[1](new Error(d.err)); else p[0](d); } };
  w.onerror = function (e) { e.preventDefault(); fail(e.message || 'voice worker'); }; return w;
}
function aiSynth(text, slow) { return new Promise(function (ok, no) { var w = aiWorker(), id = ++AIV.n; AIV.wait[id] = [ok, no]; w.postMessage({ id: id, text: text, slow: slow }); }); }
/* pace: speech length in the model. rate: playback speed, below 1 also lowers the pitch and makes the speaker sound bigger. */
var STYLE = { jarvis: { slow: 1.12, rate: 0.97, room: 0.35, wet: 0.09 }, ultron: { slow: 0.98, rate: 0.8, room: 1.1, wet: 0.14 } };
function roomOf(ctx, sec) { var n = Math.round(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate); for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); } return b; }
function aiChain(ctx, style) {
  var S = STYLE[style], node = function (k, o) { var x = ctx['create' + k](); Object.keys(o || {}).forEach(function (p) { if (x[p] && x[p].setValueAtTime) x[p].value = o[p]; else x[p] = o[p]; }); return x; };
  var inp = node('Gain'), mix = node('Gain'), out = node('DynamicsCompressor', { threshold: -16, ratio: 4, attack: 0.004, release: 0.15 }), vol = node('Gain', { gain: style === 'ultron' ? 0.8 : 1.1 });
  var link = function () { for (var i = 1; i < arguments.length; i++) arguments[i - 1].connect(arguments[i]); };
  if (style === 'ultron') {
    var curve = new Float32Array(1024); for (var i = 0; i < 1024; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 1.7) / Math.tanh(1.7);
    var low = node('BiquadFilter', { type: 'lowshelf', frequency: 160, gain: 5 }), pres = node('BiquadFilter', { type: 'peaking', frequency: 2600, Q: 0.8, gain: 5 });
    link(inp, low, pres, node('WaveShaper', { curve: curve, oversample: '2x' }), mix);
    var comb = ctx.createDelay(0.1), fb = node('Gain', { gain: 0.42 }), cg = node('Gain', { gain: 0.3 }); comb.delayTime.value = 0.0072; link(pres, comb, fb, comb); link(comb, cg, mix); // metal body
    var ring = node('Gain', { gain: 0 }), osc = node('Oscillator', { frequency: 47 }), rg = node('Gain', { gain: 0.16 }); osc.connect(ring.gain); osc.start(); link(pres, ring, rg, mix); // machine growl
  } else {
    var hp = node('BiquadFilter', { type: 'highpass', frequency: 75 }), warm = node('BiquadFilter', { type: 'lowshelf', frequency: 190, gain: 2.5 }), air = node('BiquadFilter', { type: 'peaking', frequency: 3200, Q: 0.7, gain: 3.5 });
    link(inp, hp, warm, air, mix); var dbl = ctx.createDelay(0.1), dg = node('Gain', { gain: 0.2 }); dbl.delayTime.value = 0.013; link(air, dbl, dg, mix); // speaking through the house
  }
  var rev = node('Convolver', { buffer: roomOf(ctx, S.room) }), wet = node('Gain', { gain: S.wet * 4 }); link(mix, out, vol, ctx.destination); link(mix, rev, wet, out); return inp;
}
function aiStop() { AIV.src.forEach(function (s) { try { s.stop(); } catch (e) { /* already ended */ } }); AIV.src = []; }
/* Speaks the pieces one after another; the next one is made while the current one plays. alive() turns false when stopped. */
async function aiSpeak(parts, style, alive, started) {
  var C = window.AudioContext || window.webkitAudioContext, ctx = AIV.ctx = AIV.ctx || new C(); if (ctx.state === 'suspended') ctx.resume();
  aiStop(); var S = STYLE[style], inp = AIV.inp && AIV.style === style ? AIV.inp : (AIV.inp && AIV.inp.disconnect(), AIV.style = style, AIV.inp = aiChain(ctx, style)), t = 0, next = parts.length ? aiSynth(sayable(parts[0]), S.slow) : null, last = null;
  for (var i = 0; i < parts.length; i++) {
    var a = await next; next = i + 1 < parts.length ? aiSynth(sayable(parts[i + 1]), S.slow) : null; if (next) next.catch(function () {}); if (!alive()) return;
    if (ctx.state !== 'running') { await Promise.race([ctx.resume(), new Promise(function (ok) { setTimeout(ok, 600); })]); if (ctx.state !== 'running') throw new Error('sound blocked'); if (!alive()) return; }
    var b = ctx.createBuffer(1, a.pcm.length, a.rate); b.copyToChannel(a.pcm, 0); var s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = S.rate; s.connect(inp);
    t = Math.max(ctx.currentTime + 0.05, t); s.start(t); t += b.duration / S.rate + 0.28; AIV.src.push(s); last = s; if (!i) started();
  }
  if (last) await new Promise(function (ok) { last.onended = ok; });
}
