/* The briefing on the whole screen: the voice tells it, the grains show it, the words light up as they are spoken.
   One thing at a time: greeting, prices, headlines, calendar, bot. Display only. */
var SW = { el: null, parts: [], ch: [], b: null, at: 0, held: false, ended: false, orb: null, lines: {} };
var fmt = function (v) { return v >= 1000 ? Math.round(v).toLocaleString('en-US') : String(+v.toPrecision(4)); };
var word1 = function (t) { return '<span class="bw">' + esc(t).split(' ').map(function (w, i) { return '<i style="--w:' + i + '">' + w + '</i>'; }).join(' ') + '</span>'; };
var NAMES = { BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana' };
/* The last 24 hours of a coin as 64 heights between 0 and 1. */
function heights(c) { if (!c || c.length < 2) return null; var lo = Math.min.apply(0, c), hi = Math.max.apply(0, c), o = []; for (var i = 0; i < 64; i++) { var f = i / 63 * (c.length - 1), a = Math.floor(f), v = c[a] + ((c[a + 1] == null ? c[a] : c[a + 1]) - c[a]) * (f - a); o.push(hi > lo ? (v - lo) / (hi - lo) : 0.5); } return o; }
async function lineOf(s) {
  if (SW.lines[s] && Date.now() - SW.lines[s].t < 9e5) return SW.lines[s].h; var p = '/api/v3/klines?interval=15m&limit=96&symbol=' + s + 'USDT', r = null;
  try { r = await getJ('https://data-api.binance.vision' + p); } catch (e) { try { r = await getJ('/bx' + p); } catch (e2) { /* the desk's own candles, below */ } }
  var c = Array.isArray(r) ? r.map(function (x) { return +x[4]; }) : window.__ltData && window.__ltData.closes && window.__ltData.closes(s), h = heights(c); if (h) SW.lines[s] = { t: Date.now(), h: h }; return h;
}
/* The briefing that is being prepared or shown stays the same one, so what was made ahead is what is heard. */
function prepare() {
  if (SW.el && SW.el.open || ST.talking || !AIOK || !got() || document.visibilityState !== 'visible' || document.body.dataset.ltab !== 'home' || !ST.tickers) return; var x = window.__ltData && window.__ltData.ext ? window.__ltData.ext() : {};
  if (!x.news || !x.news.length || SW.pre && Date.now() - SW.pre.at < 12e5 && SW.pre.st === style()) return; if (style() === 'phone') return;
  aiDrop(); SW.pre = { at: Date.now(), b: brief(), st: style() }; briefSpeech(SW.pre.b, 'en').forEach(function (p) { aiMake(p.text, SW.pre.st).catch(function () {}); }); SW.pre.b.coins.forEach(function (c) { lineOf(c.s).catch(function () {}); });
}
function build() {
  var d = SW.el = document.createElement('dialog'); d.id = 'bfShow'; d.setAttribute('aria-labelledby', 'bsNow');
  d.innerHTML = '<div class="bs-top"><div class="bs-seg" aria-hidden="true"></div><div class="bs-bar"><div class="bf-style bs-who" role="group"></div><button type="button" class="bs-x" data-bs="close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div></div><div class="bs-main" id="bsNow" aria-live="polite"></div><div class="bs-foot"><p class="bs-say" role="status"></p><div class="bs-ctl"><button type="button" data-bs="prev"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="pp" data-bs="hold"></button><button type="button" data-bs="next"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div></div>';
  document.body.appendChild(d); SP.drag(d);
  d.addEventListener('click', function (e) { var a = e.target.closest('[data-bs]'), who = e.target.closest('[data-who]'); if (who) return pickVoice(who.dataset.who); if (!a) return; var k = a.dataset.bs;
    if (k === 'close') d.close(); else if (k === 'hold') hold(); else if (k === 'next') jump(1); else if (k === 'prev') jump(-1); else if (k === 'again') play(0); else if (k === 'news') { d.close(); var n = q('.bf-news', card); if (n) n.scrollIntoView({ block: 'center' }); } });
  d.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') jump(1); else if (e.key === 'ArrowLeft') jump(-1); });
  d.addEventListener('close', function () { hush(); SP.set({ level: null, zmTo: 0, openTo: 1 }); SP.go(0); SP.to(q('.bf-win', card)); place(); document.documentElement.classList.remove('bs-on'); var O = window.__orb, o = SW.orb; if (O && o && o.host && !O.get('host')) O.to(o.host, o.shape, o.mode); SW.orb = null; if (SW.lock) { SW.lock.release().catch(function () {}); SW.lock = null; } paint(); });
}
function labels() {
  var d = SW.el; q('.bs-x', d).setAttribute('aria-label', T('Tutup briefing', 'Close the briefing')); q('[data-bs="prev"]', d).setAttribute('aria-label', T('Sebelumnya', 'Previous')); q('[data-bs="next"]', d).setAttribute('aria-label', T('Berikutnya', 'Next')); var st = style();
  var w = q('.bs-who', d); w.setAttribute('aria-label', T('Suara', 'Voice')); w.hidden = !AIOK; w.innerHTML = VOICES.map(function (v) { return '<button type="button" data-who="' + v[0] + '" aria-pressed="' + (st === v[0]) + '">' + v[1] + '</button>'; }).join('');
  var p = q('.pp', d), stop = SW.held || SW.ended; p.setAttribute('aria-label', SW.ended ? T('Ulangi', 'Play again') : SW.held ? T('Lanjutkan', 'Continue') : T('Jeda', 'Pause')); p.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (stop ? '<path class="f" d="M8 5l11 7-11 7z"/>' : '<path d="M9 5v14M15 5v14"/>') + '</svg>'; d.classList.toggle('held', SW.held);
}
function say(t) { var e = q('.bs-say', SW.el); if (e.textContent !== t) e.textContent = t; }
function openShow() {
  if (!SW.el) build(); var d = SW.el; if (d.open) return; SW.b = SW.pre && Date.now() - SW.pre.at < 12e5 ? SW.pre.b : brief(); SW.b.coins.forEach(function (c) { lineOf(c.s).catch(function () {}); });
  SW.parts = briefSpeech(SW.b, 'en'); SW.ch = []; SW.parts.forEach(function (p, i) { var l = SW.ch[SW.ch.length - 1]; if (!l || l.k !== p.k || l.i !== p.i) SW.ch.push({ k: p.k, i: p.i, at: i }); });
  q('.bs-seg', d).innerHTML = SW.ch.map(function () { return '<i></i>'; }).join(''); var O = window.__orb; if (O && !O.dead && O.get('host')) { SW.orb = { host: O.get('host'), shape: O.get('shape'), mode: O.get('mode') }; O.to(null); }
  document.documentElement.classList.add('bs-on'); d.showModal(); d.classList.toggle('flat', SP.dead); SP.to(d, true); d.classList.toggle('flat', SP.dead); place(); SP.set({ open: 0, openTo: 1, zm: -1.6, zmTo: 0, burst: 0.6, level: levels }); SP.who(style() === 'jarvis' ? 0 : 1); q('.pp', d).focus();
  if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { if (d.open) SW.lock = l; else l.release(); }).catch(function () {}); play(0);
}
/* Where the picture stands: above the words on a phone, beside them on a wide screen. */
function place() { if (SW.el && SW.el.open) { var w = innerWidth, h = innerHeight; SP.set(w > h * 1.15 ? { mx: 0.68, my: 0.52, big: 0.95 } : { mx: 0.5, my: 0.635, big: w > 600 ? 0.86 : 0.98 }); } else SP.set({ mx: 0.5, my: 0.60, big: 0.92 }); }
/* The phone's own voice gives no sound to look at, so its rhythm is imitated. */
function levels() { if (AIV.src.length) return aiLevel(); if (!ST.talking || ST.wait || SW.held) return [0, 0, 0]; var t = performance.now() / 1000, v = Math.max(0, 0.35 + 0.3 * Math.sin(t * 9) + 0.2 * Math.sin(t * 23)); return [v, v * 0.8, v * 0.6]; }
function play(from) {
  SW.held = SW.ended = false; SW.at = from; scene(from, 0); labels(); say('');
  speak(function (k) { return briefSpeech(SW.b, k).slice(from); }, false, {
    part: function (i, sec) { SW.at = from + i; say(''); scene(SW.at, sec); }, wait: function () { say(waitText()); }, load: function () { if (ST.wait) say(waitText()); },
    end: function () { SW.ended = true; labels(); } });
}
function waitText() { return ST.load > 0 && ST.load < 100 && !got() ? T('Mengunduh suara, sekali saja: ', 'Downloading the voice, only once: ') + ST.load + '%' : T('Menyusun kalimat berikutnya…', 'Preparing the next sentence…'); }
var chapter = function (i) { for (var c = SW.ch.length - 1; c > 0; c--) if (SW.ch[c].at <= i) return c; return 0; };
function jump(n) { var c = Math.max(0, Math.min(SW.ch.length - 1, chapter(SW.at) + n)); if (n > 0 && c === chapter(SW.at)) return; play(SW.ch[c].at); }
function hold() { if (SW.ended) return play(0); if (SW.held) { SW.held = false; if (AIV.src.length) aiHold(false); else return play(SW.at); } else { SW.held = true; if (AIV.src.length) aiHold(true); else hush(); } labels(); }
function pickVoice(v) { if (v === style()) return; hush(); try { localStorage.setItem(VK, v); } catch (x) { /* private mode */ } aiDrop(); SW.pre = null; SP.who(v === 'jarvis' ? 0 : 1); if (SW.el && SW.el.open) { SW.nm = v; play(SW.ended ? 0 : SW.at); } paint(); }
var pair = function (c) { return Math.abs(c.ch) < 0.05 ? T('Hampir tidak berubah dalam 24 jam', 'Almost unchanged in 24 hours') : T(c.ch > 0 ? 'Naik ' : 'Turun ', c.ch > 0 ? 'Up ' : 'Down ') + Math.abs(c.ch).toFixed(1).replace('.', T(',', '.')) + T('% dalam 24 jam', '% in 24 hours'); };
/* A picture for every subject: hacks a city, prices a black hole, coins a planet, the economy the desert, rules a wormhole. Never the same twice in a row. */
var PIC = { safe: 3, btc: 2, alt: 7, macro: 8, law: 9, more: 7, id: 7 };
function picture(i) { var l = 0, order = [2, 8, 7, 9, 3]; for (var j = 0; j <= i; j++) { var k = PIC[topicOf(SW.b.news[j])]; l = k !== l ? k : order[(order.indexOf(k) + 1) % 5]; } return l; }
/* Shows piece n. sec: how long it is spoken, 0 while nothing is heard yet. */
function scene(n, sec) {
  var d = SW.el, p = SW.parts[n], c = chapter(n), b = SW.b, m = q('.bs-main', d), key = p.k + p.i + (SW.nm || ''), h = '', intro = READY.indexOf(p.text) >= 0 && p.k !== 'hi' && p.k !== 'bye';
  Array.prototype.forEach.call(q('.bs-seg', d).children, function (x, i) { x.className = i < c ? 'd' : i === c ? 'n' : ''; });
  if (p.k === 'hi') { if (SW.nm || m.dataset.key !== key) SP.word(style() === 'jarvis' ? 'JARVIS' : 'FRIDAY'); SW.nm = ''; clearTimeout(SW.tm); SW.tm = setTimeout(function () { if (SW.el.open && SW.parts[SW.at].k === 'hi') SP.go(0); }, 2100); h = '<p class="k">' + new Date(b.now).toLocaleDateString(T('id-ID', 'en-GB'), { weekday: 'long', day: 'numeric', month: 'long' }) + '</p><h2>' + word1(greeting(Date.now(), TZ) + '.') + '</h2>'; }
  else if (p.k === 'coin') { var x = b.coins[p.i], up = Math.abs(x.ch) < 0.05 ? 0 : x.ch > 0 ? 1 : -1; SP.set({ sign: up }); lineOf(x.s).then(function (l) { if (l && SW.parts[SW.at].k === 'coin' && SW.parts[SW.at].i === p.i) { SP.S.hTo.set(l); SP.set({}); } }).catch(function () {}); SP.go(1);
    h = '<p class="k">' + (NAMES[x.s] || x.s) + '</p><h2 class="num">$' + fmt(x.px) + '</h2><p class="c ' + (up > 0 ? 'up' : up < 0 ? 'dn' : '') + '">' + pair(x) + '</p>'; }
  else if (p.k === 'news') { var w = b.news[p.i]; SP.set({ burst: m.dataset.key === key ? SP.S.burst : 0.22 }); SP.set({ sign: topicOf(w) === 'safe' ? -1 : 0 }); SP.go(picture(p.i)); h = '<p class="k">' + T('Berita ', 'Headline ') + (p.i + 1) + T(' dari ', ' of ') + SW.ch.filter(function (z) { return z.k === 'news'; }).length + '</p><h2 class="hl">' + word1(w.t) + '</h2><p class="c">' + esc(w.s) + ', ' + ago(w.at) + ' · <a href="' + esc(w.u) + '" target="_blank" rel="noopener noreferrer">' + T('Baca berita', 'Read the story') + '</a></p>'; }
  else if (p.k === 'ev') { var e = b.events.filter(function (z) { return z.i !== 'Holiday'; })[p.i], hm = clock(e.at, TZ).split(':'); SP.set({ handTo: ((+hm[0] % 12) + hm[1] / 60) / 12 * 6.28318 }); SP.go(4); h = '<p class="k">' + T('Agenda ekonomi', 'Economic calendar') + '</p><h2 class="num">' + hm.join(':') + '</h2><p class="c">' + word1(e.c + ' ' + e.t) + '</p>'; }
  else if (p.k === 'bot') { SP.set({ sign: b.closed && b.closed.n ? (b.closed.pnl >= 0 ? 1 : -1) : 0 }); SP.go(3); h = '<p class="k">' + T('Bot kamu', 'Your bot') + '</p><h2 class="hl">' + word1(botLine(b, lang()) + '.') + '</h2>'; }
  else { SP.mark(); h = '<h2>' + T('Sekian, Sir.', 'That is all, Sir.') + '</h2><p class="bs-end"><button type="button" class="pri" data-bs="news">' + T('Lihat semua berita', 'See all the news') + '</button><button type="button" data-bs="again">' + T('Ulangi', 'Play again') + '</button></p>'; }
  if (p.k !== 'hi') SW.nm = ''; if (m.dataset.key !== key) { m.dataset.key = key; m.innerHTML = '<div class="bs-c">' + h + '</div>'; }
  // the words catch light at the speed they are spoken
  m.classList.toggle('lit', sec > 0 && !intro); m.classList.toggle('dimw', !(sec > 0) || intro); if (sec > 0 && !intro) { var ws = m.querySelectorAll('.bw i'), tot = 0, run = 0; ws.forEach(function (z) { tot += z.textContent.length + 2; }); ws.forEach(function (z) { z.style.setProperty('--d', (run / tot * sec * 0.94).toFixed(2) + 's'); run += z.textContent.length + 2; }); }
  labels();
}
