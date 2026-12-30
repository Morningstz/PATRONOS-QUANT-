/* The assistants' own voices, made on the phone (public/vendor/voice-1, free, no key) and shaped with Web Audio: JARVIS, a calm British man, and
   FRIDAY, an Irish woman. Both are synthetic and not copies of an actor. Without them the phone's own voice reads.
   Smooth speech: sentences are made ahead of time, by two workers where the phone can carry them, and speaking starts only when the phone will
   stay ahead of it. Phrases that never change are ready-made files. */
var AIV = { pool: [], q: [], n: 0, ctx: null, src: [], onload: null, mem: new Map(), rtf: 0 };
var READY = ['Good Morning, Sir.', 'Good Afternoon, Sir.', 'Good Evening, Sir.', 'Over the last 24 hours.', "Today's headlines.", 'On the calendar.', "Here is your bot's report.", 'That is all for now, Sir.', 'Patronos is online.'];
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
/* pace: speech length in the model. rate: playback speed, below 1 also lowers the pitch and makes the speaker sound bigger. sid: the speaker in the voice file. */
var STYLE = { jarvis: { sid: 95, slow: 1.12, rate: 0.97, room: 0.35, wet: 0.09, low: 2.5, air: 3.5, dbl: 0.2 }, friday: { sid: 58, slow: 1.02, rate: 1, room: 0.28, wet: 0.06, low: 1, air: 2.5, dbl: 0.1 } };
function aiRtf(v) { try { if (v) { AIV.rtf = AIV.rtf ? AIV.rtf * 0.7 + v * 0.3 : v; localStorage.setItem('patronos.voice.rtf', AIV.rtf.toFixed(3)); } else if (!AIV.rtf) AIV.rtf = +localStorage.getItem('patronos.voice.rtf') || 0.8; } catch (e) { AIV.rtf = AIV.rtf || 0.8; } return AIV.rtf; }
function aiWorker() {
  var W = { w: new Worker('/vendor/voice-1/worker-2.js', { type: 'module' }), job: null, up: false }; AIV.pool.push(W);
  var fail = function (m) { AIV.pool = AIV.pool.filter(function (x) { return x !== W; }); W.w.terminate(); if (W.job) W.job.no(new Error(m)); if (!AIV.pool.length) { var q0 = AIV.q; AIV.q = []; q0.forEach(function (j) { j.no(new Error(m)); }); } else aiPump(); };
  W.w.onmessage = function (e) { var d = e.data, j = W.job; if (d.load != null) { if (AIV.onload && !W.up) AIV.onload(d.load); if (j) j.t0 = 0; return; } if (!j || j.id !== d.id) return; W.job = null;
    if (d.err) { j.no(new Error(d.err)); if (!W.up) return fail(d.err); } else { if (W.up && j.t0) aiRtf((performance.now() - j.t0) / 1000 / (d.pcm.length / d.rate)); W.up = true; j.ok(aiTrim(d.pcm, d.rate)); } aiPump(); };
  W.w.onerror = function (e) { e.preventDefault(); fail(e.message || 'voice worker'); }; return W;
}
function aiPump() {
  if (!AIV.q.length) return; if (!AIV.pool.length) aiWorker();
  // the second worker only joins when the first one is running, so the voice is downloaded once
  else if (AIV.pool.length < 2 && AIV.pool[0].up && AIV.q.length > 1 && (navigator.hardwareConcurrency || 2) >= 6 && (navigator.deviceMemory || 4) >= 4) aiWorker();
  AIV.pool.forEach(function (W) { if (W.job || !AIV.q.length || !W.up && W !== AIV.pool[0] && AIV.q.length < 2) return; var j = W.job = AIV.q.shift(); j.t0 = performance.now(); W.w.postMessage({ id: j.id, text: j.text, slow: j.S.slow, sid: j.S.sid }); });
}
/* Cuts the silence at both ends and brings every sentence to the same loudness. */
function aiTrim(x, rate) {
  var a = 0, b = x.length - 1, i, e = 0, n = 0, pk = 0; while (a < b && Math.abs(x[a]) < 0.012) a++; while (b > a && Math.abs(x[b]) < 0.012) b--; a = Math.max(0, a - Math.round(rate * 0.03)); b = Math.min(x.length, b + Math.round(rate * 0.09));
  for (i = a; i < b; i++) { var v = Math.abs(x[i]); if (v > pk) pk = v; if (v > 0.02) { e += v * v; n++; } } var g = Math.min(4, 0.9 / (pk || 1), 0.13 / (Math.sqrt(e / (n || 1)) || 1)), o = new Float32Array(b - a); for (i = a; i < b; i++) o[i - a] = x[i] * g; return { pcm: o, rate: rate };
}
/* One sentence as sound; asked again, it is the same sound. The answer carries .a as soon as it is there. */
function aiMake(text, style) {
  var S = STYLE[style], key = style + '|' + text, p = AIV.mem.get(key); if (p) return p; var r = READY.indexOf(text);
  var synth = function () { return new Promise(function (ok, no) { AIV.q.push({ id: ++AIV.n, text: sayable(text), S: S, ok: ok, no: no }); aiPump(); }); };
  p = r < 0 ? synth() : fetch('/vendor/voice-1/ready/' + style + '-' + r + '.mp3').then(function (x) { if (!x.ok) throw new Error(x.status); return x.arrayBuffer(); }).then(function (b) { return aiCtx().decodeAudioData(b); }).then(function (b) { return aiTrim(b.getChannelData(0), b.sampleRate); }).catch(synth);
  p.sec = Math.max(0.8, sayable(text).length * 0.068 * S.slow); p.then(function (a) { p.a = a; p.sec = a.pcm.length / a.rate; }, function () { AIV.mem.delete(key); });
  AIV.mem.set(key, p); if (AIV.mem.size > 90) AIV.mem.delete(AIV.mem.keys().next().value); return p;
}
/* Forget sentences nobody waits for any more (the one being made right now still finishes). */
function aiDrop() { var q0 = AIV.q; AIV.q = []; q0.forEach(function (j) { j.no(new Error('dropped')); }); }
/* How long to wait before speaking so that no later sentence comes too late. list: {sec, ready}, r: seconds of work per second of speech. */
function aiLag(list, r) { var work = 0, play = 0, lag = 0; list.forEach(function (x) { if (!x.ready) { work += x.sec * r; lag = Math.max(lag, work - play); } play += x.sec + 0.2; }); return lag; }
function aiCtx() { var C = window.AudioContext || window.webkitAudioContext; return AIV.ctx = AIV.ctx || new C({ latencyHint: 'playback' }); }
function roomOf(ctx, sec) { var n = Math.round(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate); for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); } return b; }
function aiChain(ctx, style) {
  var S = STYLE[style], node = function (k, o) { var x = ctx['create' + k](); Object.keys(o || {}).forEach(function (p) { if (x[p] && x[p].setValueAtTime) x[p].value = o[p]; else x[p] = o[p]; }); return x; };
  var inp = node('Gain'), mix = node('Gain'), out = node('DynamicsCompressor', { threshold: -16, ratio: 4, attack: 0.004, release: 0.15 }), vol = node('Gain', { gain: 1.1 });
  var link = function () { for (var i = 1; i < arguments.length; i++) arguments[i - 1].connect(arguments[i]); };
  var hp = node('BiquadFilter', { type: 'highpass', frequency: 75 }), warm = node('BiquadFilter', { type: 'lowshelf', frequency: 190, gain: S.low }), air = node('BiquadFilter', { type: 'peaking', frequency: 3200, Q: 0.7, gain: S.air });
  link(inp, hp, warm, air, mix); var dbl = ctx.createDelay(0.1), dg = node('Gain', { gain: S.dbl }); dbl.delayTime.value = 0.013; link(air, dbl, dg, mix); // speaking through the house
  AIV.an = node('Analyser', { fftSize: 256, smoothingTimeConstant: 0.6 }); AIV.bins = new Uint8Array(AIV.an.frequencyBinCount); vol.connect(AIV.an);
  var rev = node('Convolver', { buffer: roomOf(ctx, S.room) }), wet = node('Gain', { gain: S.wet * 4 }); link(mix, out, vol, ctx.destination); link(mix, rev, wet, out); return inp;
}
/* Loudness of the voice right now, 0 to 1: all, low, high. */
function aiLevel() { if (!AIV.an || !AIV.src.length || AIV.ctx.state !== 'running') return [0, 0, 0]; AIV.an.getByteFrequencyData(AIV.bins); var s = function (a, b) { var t = 0; for (var i = a; i < b; i++) t += AIV.bins[i]; return t / (b - a) / 255; }; return [Math.min(1, s(1, 24) * 1.7), Math.min(1, s(1, 5) * 1.3), Math.min(1, s(10, 40) * 2.2)]; }
function aiStop() { AIV.src.forEach(function (s) { try { s.onended = null; s.stop(); } catch (e) { /* already ended */ } }); AIV.src = []; if (AIV.ctx && AIV.ctx.state === 'suspended' && AIV.held) AIV.ctx.resume(); AIV.held = false; }
function aiHold(on) { AIV.held = on; if (AIV.ctx) on ? AIV.ctx.suspend() : AIV.ctx.resume(); }
var nap = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
/* Speaks the pieces ({text, k}) one after another. alive() turns false when stopped. on.part(i, sec) runs when piece i is heard, on.wait() when speech has to wait. */
async function aiSpeak(parts, style, alive, on) {
  aiStop(); var ctx = aiCtx(); if (ctx.state === 'suspended') ctx.resume(); var S = STYLE[style];
  if (!AIV.inp || AIV.style !== style) { if (AIV.inp) AIV.inp.disconnect(); AIV.style = style; AIV.inp = aiChain(ctx, style); }
  var ps = parts.map(function (p) { return aiMake(p.text, style); }), marks = [], t = 0, last = null, patient = true; ps.forEach(function (p) { p.catch(function () {}); });
  var clock = setInterval(function () { if (!alive()) return clearInterval(clock); while (marks.length && ctx.currentTime >= marks[0].at) { var m = marks.shift(); on.part(m.i, m.sec); } }, 40);
  try {
    for (var i = 0; i < parts.length; i++) {
      if (t < ctx.currentTime + 0.1) { // nothing is left to hear: wait until the rest can follow without a hole
        if (!ps[i].a) on.wait(); for (var w = 0; patient && w < 80; w++) { var r = aiRtf() * 1.15 / Math.max(1, AIV.pool.length); if (ps[i].a && (READY.indexOf(parts[i].text) >= 0 || aiLag(ps.slice(i).map(function (p) { return { sec: p.sec, ready: !!p.a }; }), r) < 0.3)) break; await Promise.race([nap(150), ps[i].a ? nap(150) : ps[i]]); if (!alive()) return; } if (w === 80) patient = false;
      }
      var a = await ps[i]; if (!alive()) return;
      if (ctx.state !== 'running' && !AIV.held) { await Promise.race([ctx.resume(), nap(600)]); if (ctx.state !== 'running' && !AIV.held) throw new Error('sound blocked'); if (!alive()) return; }
      var b = ctx.createBuffer(1, a.pcm.length, a.rate); b.copyToChannel(a.pcm, 0); var s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = S.rate; s.connect(AIV.inp);
      t = Math.max(ctx.currentTime + 0.06, t); s.start(t); var sec = b.duration / S.rate; marks.push({ at: t + (ctx.outputLatency || 0), i: i, sec: sec }); var nx = parts[i + 1]; t += sec + (nx && nx.k !== parts[i].k ? 0.5 : 0.26); AIV.src.push(s); last = s;
    }
    if (last) await new Promise(function (ok) { last.onended = ok; }); if (alive()) AIV.src = [];
  } finally { clearInterval(clock); }
}
