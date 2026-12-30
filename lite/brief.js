/* Patronos the assistant (Lite home): greets, shows the briefing, reads it aloud and reports what the bot does while the app is open.
   Shares every rule with the phone notification (bot/brief.mjs is injected right above). Read-only: it never touches trading. */
var q = function (s, r) { return (r || document).querySelector(s); }, T = function (id, en) { return window.__obT ? window.__obT(id, en) : en; };
var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
var TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta', LS = 'patronos.brief.voice';
var lang = function () { return T('id', 'en'); }, acc = function () { return (window.__obAcct && window.__obAcct.get()) || {}; };
var ST = { tickers: null, trades: null, states: null, open: null, sim: false, uid: '', tried: false, all: false, talking: false, html: '' }, seen = null, card = null;
var synth = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
var VK = 'patronos.brief.style', AIOK = !!(window.Worker && window.WebAssembly && (window.AudioContext || window.webkitAudioContext)) && /^https?:$/.test(location.protocol) && !/claude|anthropic/.test(location.hostname);
var style = function () { var v = ''; try { v = localStorage.getItem(VK); } catch (e) { /* default */ } return !AIOK ? 'phone' : v === 'phone' || v === 'friday' ? 'friday' : 'jarvis'; }, canTalk = AIOK || !!synth;
var VOICES = [['jarvis', 'JARVIS'], ['friday', 'FRIDAY']];
var got = function (v) { try { if (v) localStorage.setItem('patronos.voice.got', '1'); return localStorage.getItem('patronos.voice.got') === '1'; } catch (e) { return false; } };
var voiceOn = function () { try { return localStorage.getItem(LS) !== '0'; } catch (e) { return true; } };

/* ---------- voice: JARVIS and FRIDAY (voice.js); the phone's own voice only where those cannot run ---------- */
function voiceFor(l) {
  var vs = synth.getVoices(), own = vs.filter(function (v) { return v.lang.replace('_', '-').toLowerCase().indexOf(l === 'id' ? 'id' : 'en') === 0; });
  if (l === 'id') return own[0] || null;
  var gb = own.filter(function (v) { return /en[-_]gb/i.test(v.lang); });
  return gb.find(function (v) { return /\b(male|daniel|george|ryan|arthur)\b|gb-x-(rjs|gbb|gbd)/i.test(v.name) && !/female/i.test(v.name); }) || gb[0] || own[0] || null;
}
var turn = 0;
/* make(lang) gives the pieces. The assistants speak English only. auto = nobody asked: never start the first download for it.
   ui: what the full screen wants to know (part, wait, load, end). */
function speak(make, auto, ui) {
  var st = style(); ui = ui || {}; var tell = function (k, a, b) { if (ui[k]) ui[k](a, b); }; if (st === 'phone' || auto && !got()) return phoneSpeak(make(lang()), tell);
  if (synth) synth.cancel(); var my = ++turn, alive = function () { return my === turn; }, done = function () { if (alive()) { ST.talking = ST.wait = false; tell('end'); paint(); } };
  ST.talking = ST.wait = true; ST.load = 0; paint(); AIV.onload = function (p) { var v = Math.floor(p * 100); if (v !== ST.load) { ST.load = v; if (alive()) { tell('load'); paint(); } } };
  aiSpeak(make('en'), st, alive, { part: function (i, sec) { if (ST.wait) { ST.wait = false; paint(); } if (AIV.pool[0] && AIV.pool[0].up) got(true); tell('part', i, sec); }, wait: function () { ST.wait = true; tell('wait'); paint(); } }).then(done, function (e) {
    console.warn('voice', e); if (!alive()) return; ST.wait = false; if (!auto && window.__ltData && window.__ltData.toast) window.__ltData.toast(T('Suara ini belum bisa dimuat. Sekarang memakai suara HP.', "This voice could not be loaded. Using the phone's own voice for now.")); if (synth) phoneSpeak(make(lang()), tell); else done(); });
}
function phoneSpeak(parts, tell) {
  if (!synth) return; synth.cancel(); var my = ++turn; tell = tell || function () {}; ST.talking = true; ST.wait = false; paint();
  var end = function () { if (my === turn) { ST.talking = false; tell('end'); paint(); } };
  parts.forEach(function (p, i) { var u = new SpeechSynthesisUtterance(p.text), v = voiceFor(p.lang); if (v) u.voice = v; u.lang = v ? v.lang.replace('_', '-') : p.lang === 'id' ? 'id-ID' : 'en-GB'; u.rate = 1; u.pitch = 0.9; u.onstart = function () { if (my === turn) tell('part', i, Math.max(1, p.text.length * 0.07)); }; u.onerror = end; if (i === parts.length - 1) u.onend = end; (ST.us = ST.us || [])[i] = u; synth.speak(u); });
}
function hush() { turn++; aiStop(); if (synth) synth.cancel(); ST.talking = ST.wait = false; paint(); }

/* ---------- data ---------- */
async function getJ(u) { var r = await fetch(u, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); return r.json(); }
async function prices() {
  var p = '/api/v3/ticker/24hr?symbols=' + encodeURIComponent('["BTCUSDT","ETHUSDT","SOLUSDT"]');
  try { ST.tickers = await getJ('https://data-api.binance.vision' + p); } catch (e) { try { ST.tickers = await getJ('/bx' + p); } catch (e2) { ST.tickers = null; } }
}
async function botData() {
  var A = acc(), uid = A.user && A.user.id || ''; if (uid !== ST.uid) { ST.uid = uid; ST.trades = ST.states = ST.open = null; seen = null; }
  if (!A.sb || !uid || !A.bot) return;
  if (ST.sim !== !A.bot.binance) { ST.sim = !A.bot.binance; ST.trades = ST.states = ST.open = null; seen = null; }
  if (!ST.sim) return onBinance();
  var r = await Promise.all([A.sb.from('bot_state').select('symbol,state'), A.sb.from('bot_trades').select('id,symbol,dir,pnl,why,closed_at').order('closed_at', { ascending: false }).limit(50)]);
  if (uid !== ST.uid || r[0].error || r[1].error) return; ST.states = r[0].data; ST.trades = r[1].data; news();
}
/* The bot trades on Binance: only Binance's own numbers count (closed trades after fees, the same list as Trade history).
   Nothing is shown until that account has been read; the paper record would be a different result. */
function onBinance() {
  if (ST.sim || !ST.uid) return; var c = window.__demoClosed && window.__demoClosed(), o = window.__demoOpen && window.__demoOpen(); if (!c || !o) return;
  ST.trades = c.map(function (x) { return { id: x.id, symbol: x.sym, dir: x.mk === 'spot' ? 1 : x.dir, spot: x.mk === 'spot', pnl: x.pnl, closed_at: new Date(x.t).toISOString() }; }); ST.open = o; news();
}
/* What changed since the last look: a new position or a newly closed trade. The first look only remembers. */
function news() {
  var open = {}, done = {}; if (ST.open) ST.open.forEach(function (p) { open[p.s + (p.spot ? ':spot:' : ':') + p.dir] = { s: p.s, p: p }; });
  else ST.states.forEach(function (x) { var p = x.state && x.state.pos; if (p) open[x.symbol + ':' + p.openT] = { s: x.symbol.split(':')[0], p: p }; }); ST.trades.forEach(function (t) { done[t.id] = t; });
  var was = seen; seen = { open: open, done: done }; if (!was) return; var en = [], id = [];
  Object.keys(done).forEach(function (k) { if (was.done[k]) return; var t = done[k], v = Math.abs(+t.pnl).toFixed(2), sd = t.spot ? 'spot' : +t.dir > 0 ? 'long' : 'short', w = +t.pnl >= 0;
    en.push(t.symbol + ' ' + sd + ' closed, ' + (w ? 'profit ' : 'loss ') + v + ' dollars'); id.push(t.symbol + ' ' + sd + ' ditutup, ' + (w ? 'untung ' : 'rugi ') + v.replace('.', ',') + ' dolar'); });
  Object.keys(open).forEach(function (k) { if (was.open[k]) return; var o = open[k], sd = o.p.spot ? 'spot' : o.p.dir > 0 ? 'long' : 'short', at = +(+o.p.entry).toPrecision(6);
    en.push(o.s + ' ' + sd + ' opened at ' + at); id.push(o.s + ' ' + sd + ' dibuka di ' + String(at).replace('.', ',')); });
  if (!en.length) return; var l = lang(), text = 'Sir, ' + (l === 'id' ? id : en).join('. ') + '.';
  if (window.__ltData && window.__ltData.toast) window.__ltData.toast(text); if (voiceOn() && document.visibilityState === 'visible' && !ST.talking) speak(function (k) { return [{ lang: k, text: 'Sir, ' + (k === 'id' ? id : en).join('. ') + '.' }]; }, true);
}
function brief() { var x = window.__ltData && window.__ltData.ext ? window.__ltData.ext() : {}; return makeBrief({ news: x.news, cal: x.cal, tickers: ST.tickers, trades: ST.trades, states: ST.states, open: ST.open, sim: ST.sim, now: Date.now(), tz: TZ }); }

/* ---------- card ---------- */
var ago = function (t) { var m = Math.max(1, Math.round((Date.now() - t) / 6e4)); return m < 60 ? m + T(' mnt', 'm') : Math.round(m / 60) + T(' jam', 'h'); };
function lead(b) {
  var c = b.coins[0]; if (!c) return T('Ini ringkasan hari ini.', "Here is today's summary.");
  var n = Math.abs(c.ch).toFixed(1) + '%', p = '$' + Math.round(c.px).toLocaleString('en-US');
  if (Math.abs(c.ch) < 0.05) return T('Bitcoin hampir tidak berubah dalam 24 jam, sekarang ' + p + '.', 'Bitcoin is almost unchanged over 24 hours, now ' + p + '.');
  return T('Bitcoin ' + (c.ch >= 0 ? 'naik ' : 'turun ') + n + ' dalam 24 jam, sekarang ' + p + '.', 'Bitcoin is ' + (c.ch >= 0 ? 'up ' : 'down ') + n + ' in 24 hours, now ' + p + '.');
}
var TOPICS = [['all', 'Semua', 'All'], ['btc', 'Bitcoin', 'Bitcoin'], ['alt', 'Koin lain', 'Other coins'], ['macro', 'Ekonomi', 'Economy'], ['law', 'Aturan', 'Rules'], ['safe', 'Keamanan', 'Security'], ['id', 'Indonesia', 'Indonesia']];
/* Everything of the last 24 hours: the most important first, in one subject the newest first. */
function wire(x) { var k = (x.news ? x.news.length + (x.news[0] || {}).u : '') + Math.floor(Date.now() / 3e5); if (ST.wk !== k) { ST.wk = k; ST.wire = pickNews(x.news, Date.now(), 90, 0.6).map(function (n) { n.k = topicOf(n); return n; }); } return ST.wire; }
function paint() {
  if (!card) return; var b = brief(), x = window.__ltData && window.__ltData.ext ? window.__ltData.ext() : {}, l = lang(), all = wire(x), tp = ST.topic || 'all', rows = tp === 'all' ? all : all.filter(function (n) { return n.k === tp; }).sort(function (a, c) { return c.at - a.at; }), list = rows.slice(0, ST.n || 6), bot = botLine(b, l), shown = SW.el && SW.el.open;
  var g = greeting(b.now, TZ) + '.', ld = lead(b); if (q('#bfT').textContent !== g) q('#bfT').textContent = g; if (q('.bf-lead', card).textContent !== ld) q('.bf-lead', card).textContent = ld;
  var h = '<div class="bf-act">' + (canTalk ? '<button type="button" class="pri" data-bf="say"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (ST.talking && !shown ? 'M7 7h10v10H7z' : 'M8 5l11 7-11 7z') + '"/></svg>' + (ST.talking && !shown ? T('Berhenti', 'Stop') : T('Putar briefing', 'Play the briefing')) + '</button>' + (AIOK ? '<fieldset class="bf-style"><legend>' + T('Suara', 'Voice') + '</legend>' + VOICES.map(function (v) { return '<label><input type="radio" name="bfStyle" value="' + v[0] + '"' + (style() === v[0] ? ' checked' : '') + '><span>' + v[1] + '</span></label>'; }).join('') + '</fieldset>' : '') + '<label><input type="checkbox" role="switch" data-bf="voice"' + (voiceOn() ? ' checked' : '') + '><span>' + T('Umumkan trade dengan suara', 'Announce trades aloud') + '</span></label>' + (AIOK && !got() ? '<p>' + T('Pertama kali mengunduh sekitar 25 MB, setelah itu tersimpan di HP. Keduanya berbicara dalam bahasa Inggris.', 'Downloads about 25 MB the first time, then stays on the phone.') + '</p>' : '') : '<p>' + T('Browser ini tidak punya suara.', 'This browser has no voice.') + '</p>') + '</div>' +
    '<h3>' + T('Berita 24 jam terakhir', 'News of the last 24 hours') + (all.length ? ' <span>' + all.length + '</span>' : '') + '</h3>' + (all.length ? '<div class="bf-chips" role="group" aria-label="' + T('Pilih topik berita', 'Choose a news topic') + '">' + TOPICS.filter(function (t) { return t[0] === 'all' || all.some(function (n) { return n.k === t[0]; }); }).map(function (t) { return '<button type="button" data-bf="topic" data-t="' + t[0] + '" aria-pressed="' + (tp === t[0]) + '">' + T(t[1], t[2]) + '</button>'; }).join('') + '</div>' +
      '<ul class="bf-news">' + list.map(function (n, i) { return '<li style="--i:' + i % 12 + '"><a href="' + esc(n.u) + '" target="_blank" rel="noopener noreferrer">' + esc(n.t) + '</a><small>' + esc(n.s) + ', ' + ago(n.at) + '</small></li>'; }).join('') + '</ul>' + (rows.length > list.length ? '<button type="button" class="bf-more" data-bf="all">' + T('Tampilkan ' + Math.min(12, rows.length - list.length) + ' berita lagi', 'Show ' + Math.min(12, rows.length - list.length) + ' more') + '</button>' : '') :
      '<p class="bf-none">' + (x.news && x.news.length ? T('Belum ada berita baru dalam 24 jam.', 'No fresh headlines in the last 24 hours.') : ST.tried ? T('Berita belum bisa dimuat. Dicoba lagi otomatis.', 'The news could not be loaded. It retries by itself.') : T('Memuat berita…', 'Loading the news…')) + '</p>') +
    (b.events.length ? '<h3>' + T('Agenda ekonomi 24 jam ke depan', 'Economic events, next 24 hours') + '</h3><ul class="bf-ev">' + b.events.map(function (e) { return '<li><b>' + (e.i === 'Holiday' ? T('Libur', 'Holiday') : clock(e.at, TZ)) + '</b><span>' + esc(e.c + ' ' + e.t) + (e.f ? ' <small>' + T('perkiraan ', 'forecast ') + esc(e.f) + '</small>' : '') + '</span></li>'; }).join('') + '</ul>' : '') +
    (bot ? '<h3>' + T('Bot kamu', 'Your bot') + '</h3><p class="bf-bot">' + esc(bot) + '.</p>' : '');
  if (h === ST.html) return; ST.html = h; var body = q('.bf-body', card), a = document.activeElement, sel = card.contains(a) && a.dataset ? a.dataset.t ? '[data-t="' + a.dataset.t + '"]' : a.dataset.bf ? '[data-bf="' + a.dataset.bf + '"]' : a.name ? '[name="' + a.name + '"]:checked' : '' : '', sx = (q('.bf-chips', card) || {}).scrollLeft || 0;
  body.innerHTML = h; var cp = q('.bf-chips', card); if (cp) cp.scrollLeft = sx; if (sel) { var e2 = q(sel, body); if (e2) e2.focus({ preventScroll: true }); }
}
function show() { var t = q('.lttabs [data-t="home"]'), v = q('.ltseg [data-v="lite"]'); if (v && !document.body.classList.contains('lite')) v.click(); if (t) t.click(); setTimeout(function () { if (card) card.scrollIntoView({ block: 'start' }); }, 80); }
function start() {
  var hero = q('#ltHome .lthero'); if (!hero) return setTimeout(start, 200);
  card = document.createElement('section'); card.id = 'ltBrief'; card.setAttribute('aria-labelledby', 'bfT');
  card.innerHTML = '<div class="bf-win"><div class="bf-hi"><h2 id="bfT"></h2><p class="bf-lead"></p></div></div><div class="bf-body"></div>'; hero.after(card); place(); SP.who(style() === 'jarvis' ? 0 : 1); SP.to(q('.bf-win', card)); SP.go(0);
  q('.bf-win', card).addEventListener('click', function () { if (canTalk) { hush(); openShow(); } });
  card.addEventListener('click', function (e) { var a = e.target.closest('button[data-bf]'); if (!a) return; var k = a.dataset.bf; if (k === 'all') { ST.n = (ST.n || 6) + 12; paint(); } else if (k === 'topic') { ST.topic = a.dataset.t; ST.n = 6; paint(); var ul = q('.bf-news', card); if (ul) ul.classList.add('in'); } else if (ST.talking) hush(); else openShow(); });
  card.addEventListener('change', function (e) { if (e.target.name === 'bfStyle') { pickVoice(e.target.value); SP.set({ level: levels }); if (got()) speak(function () { return [{ lang: 'en', k: 'hi', text: greeting(Date.now(), TZ) + '.' }, { lang: 'en', k: 'hi', text: 'Patronos is online.' }]; }); return; } if (e.target.dataset.bf !== 'voice') return; try { localStorage.setItem(LS, e.target.checked ? '1' : '0'); } catch (x) { /* private mode */ } });
  addEventListener('resize', place);
  if (synth) { synth.getVoices(); addEventListener('pagehide', function () { synth.cancel(); }); }
  var poll = function () { if (document.visibilityState !== 'visible') return; Promise.all([prices(), botData().catch(function () {})]).then(paint); };
  paint(); poll(); setInterval(poll, 60000); setInterval(function () { if (document.visibilityState === 'visible') onBinance(); paint(); prepare(); }, 5000); setTimeout(function () { ST.tried = true; paint(); }, 12000);
  addEventListener('patronos:bot', function () { botData().then(paint).catch(function () {}); });
  document.addEventListener('visibilitychange', poll);
  if (/[?&]brief=1/.test(location.search)) { show(); try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* stays in the address */ } }
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && /[?&]brief=1/.test(e.data.patronosOpen || '')) show(); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
