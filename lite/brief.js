/* Patronos the assistant (Lite home): greets, shows the briefing, reads it aloud and reports what the bot does while the app is open.
   Shares every rule with the phone notification (bot/brief.mjs is injected right above). Read-only: it never touches trading. */
var q = function (s, r) { return (r || document).querySelector(s); }, T = function (id, en) { return window.__obT ? window.__obT(id, en) : en; };
var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
var TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta', LS = 'patronos.brief.voice';
var lang = function () { return T('id', 'en'); }, acc = function () { return (window.__obAcct && window.__obAcct.get()) || {}; };
var ST = { tickers: null, trades: null, states: null, open: null, sim: false, uid: '', tried: false, all: false, talking: false, html: '' }, seen = null, card = null;
var synth = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
var VK = 'patronos.brief.style', AIOK = !!(window.Worker && window.WebAssembly && (window.AudioContext || window.webkitAudioContext)) && /^https?:$/.test(location.protocol) && !/claude|anthropic/.test(location.hostname);
var style = function () { var v = ''; try { v = localStorage.getItem(VK); } catch (e) { /* default */ } return !AIOK ? 'phone' : v === 'ultron' || v === 'phone' && synth ? v : 'jarvis'; }, canTalk = AIOK || !!synth;
var got = function (v) { try { if (v) localStorage.setItem('patronos.voice.got', '1'); return localStorage.getItem('patronos.voice.got') === '1'; } catch (e) { return false; } };
var voiceOn = function () { try { return localStorage.getItem(LS) !== '0'; } catch (e) { return true; } };

/* ---------- voice: the assistant's own (voice.js), else the phone's, British male where it has one ---------- */
function voiceFor(l) {
  var vs = synth.getVoices(), own = vs.filter(function (v) { return v.lang.replace('_', '-').toLowerCase().indexOf(l === 'id' ? 'id' : 'en') === 0; });
  if (l === 'id') return own[0] || null;
  var gb = own.filter(function (v) { return /en[-_]gb/i.test(v.lang); });
  return gb.find(function (v) { return /\b(male|daniel|george|ryan|arthur)\b|gb-x-(rjs|gbb|gbd)/i.test(v.name) && !/female/i.test(v.name); }) || gb[0] || own[0] || null;
}
var turn = 0;
/* make(lang) gives the pieces. The assistant's own voice speaks English only. auto = nobody asked: never start the first download for it. */
function speak(make, auto) {
  var st = style(); if (st === 'phone' || auto && !got()) return phoneSpeak(make(lang()));
  if (synth) synth.cancel(); var my = ++turn, alive = function () { return my === turn; }, done = function () { if (alive()) { ST.talking = ST.wait = false; paint(); } };
  ST.talking = ST.wait = true; ST.load = 0; paint(); AIV.onload = function (p) { var v = Math.floor(p * 100); if (v !== ST.load) { ST.load = v; if (alive()) paint(); } };
  aiSpeak(make('en').map(function (p) { return p.text; }), st, alive, function () { got(true); ST.wait = false; paint(); }).then(done, function (e) {
    console.warn('voice', e); if (!alive()) return; ST.wait = false; if (!auto && window.__ltData && window.__ltData.toast) window.__ltData.toast(T('Suara ini belum bisa dimuat. Sekarang memakai suara HP.', 'This voice could not be loaded. Using the phone\'s voice for now.')); if (synth) phoneSpeak(make(lang())); else done(); });
}
function phoneSpeak(parts) {
  if (!synth) return; synth.cancel(); var my = ++turn; ST.talking = true; paint();
  var end = function () { if (my === turn) { ST.talking = false; paint(); } };
  parts.forEach(function (p, i) { var u = new SpeechSynthesisUtterance(p.text), v = voiceFor(p.lang); if (v) u.voice = v; u.lang = v ? v.lang.replace('_', '-') : p.lang === 'id' ? 'id-ID' : 'en-GB'; u.rate = 1; u.pitch = 0.9; u.onerror = end; if (i === parts.length - 1) u.onend = end; ST.u = u; synth.speak(u); });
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
  else ST.states.forEach(function (x) { var p = x.state && x.state.pos; if (p) open[x.symbol + ':' + p.openT] = { s: x.symbol, p: p }; }); ST.trades.forEach(function (t) { done[t.id] = t; });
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
function paint() {
  if (!card) return; var b = brief(), x = window.__ltData && window.__ltData.ext ? window.__ltData.ext() : {}, l = lang(), list = ST.all ? b.news : b.news.slice(0, 3), bot = botLine(b, l);
  var h = '<div class="bf-top"><button type="button" class="bf-orb" data-bf="say" aria-label="' + (ST.talking ? T('Berhenti bicara', 'Stop speaking') : T('Dengarkan briefing', 'Listen to the briefing')) + '"' + (canTalk ? '' : ' disabled') + '><svg viewBox="0 0 72 72" aria-hidden="true"><circle class="o1" cx="36" cy="36" r="32"/><circle class="o2" cx="36" cy="36" r="25"/><circle class="o3" cx="36" cy="36" r="17"/><g class="o4"><path d="M27 32v8M33 27v18M39 30v12M45 33v6"/></g></svg></button>' +
    '<div><h2 id="bfT">' + greeting(b.now, TZ) + '.</h2><p>' + esc(lead(b)) + '</p></div></div>' +
    '<div class="bf-act">' + (canTalk ? '<button type="button" class="pri" data-bf="say">' + (ST.wait ? (ST.load > 0 && ST.load < 100 && !got() ? T('Mengunduh suara ', 'Loading voice ') + ST.load + '%' : T('Menyiapkan…', 'One moment…')) : ST.talking ? T('Berhenti', 'Stop') : T('Dengarkan briefing', 'Listen')) + '</button><label><input type="checkbox" role="switch" data-bf="voice"' + (voiceOn() ? ' checked' : '') + '><span>' + T('Umumkan trade', 'Announce trades') + '</span></label>' + (AIOK ? '<fieldset class="bf-style"><legend>' + T('Suara', 'Voice') + '</legend>' + [['jarvis', 'JARVIS'], ['ultron', 'Ultron']].concat(synth ? [['phone', T('Suara HP', 'Phone')]] : []).map(function (v) { return '<label><input type="radio" name="bfStyle" value="' + v[0] + '"' + (style() === v[0] ? ' checked' : '') + '><span>' + v[1] + '</span></label>'; }).join('') + '</fieldset>' + (style() !== 'phone' && !got() ? '<p>' + T('Pertama kali mengunduh sekitar 25 MB, setelah itu tersimpan di HP. Berbicara dalam bahasa Inggris.', 'Downloads about 25 MB the first time, then stays on the phone.') + '</p>' : '') : '') : '<p>' + T('Browser ini tidak punya suara.', 'This browser has no voice.') + '</p>') + '</div>' +
    '<h3>' + T('Berita hari ini', "Today's news") + '</h3>' + (list.length ? '<ul class="bf-news">' + list.map(function (n) { return '<li><a href="' + esc(n.u) + '" target="_blank" rel="noopener noreferrer">' + esc(n.t) + '</a><small>' + esc(n.s) + ', ' + ago(n.at) + '</small></li>'; }).join('') + '</ul>' + (b.news.length > 3 ? '<button type="button" class="bf-more" data-bf="all">' + (ST.all ? T('Lebih sedikit', 'Show less') : T('Berita lainnya', 'More news')) + '</button>' : '') :
      '<p class="bf-none">' + (x.news && x.news.length ? T('Belum ada berita baru dalam 24 jam.', 'No fresh headlines in the last 24 hours.') : ST.tried ? T('Berita belum bisa dimuat. Dicoba lagi otomatis.', 'The news could not be loaded. It retries by itself.') : T('Memuat berita…', 'Loading the news…')) + '</p>') +
    (b.events.length ? '<h3>' + T('Agenda ekonomi 24 jam ke depan', 'Economic events, next 24 hours') + '</h3><ul class="bf-ev">' + b.events.map(function (e) { return '<li><b>' + (e.i === 'Holiday' ? T('Libur', 'Holiday') : clock(e.at, TZ)) + '</b><span>' + esc(e.c + ' ' + e.t) + (e.f ? ' <small>' + T('perkiraan ', 'forecast ') + esc(e.f) + '</small>' : '') + '</span></li>'; }).join('') + '</ul>' : '') +
    (bot ? '<h3>' + T('Bot kamu', 'Your bot') + '</h3><p class="bf-bot">' + esc(bot) + '.</p>' : '');
  card.classList.toggle('talk', ST.talking && !ST.wait); if (h === ST.html) return; ST.html = h;
  var f = card.contains(document.activeElement) ? document.activeElement.dataset.bf || document.activeElement.name : ''; card.innerHTML = h; if (f) { var e = q('.bf-act [data-bf="' + f + '"]', card) || q('[data-bf="' + f + '"]', card) || q('[name="' + f + '"]:checked', card); if (e) e.focus({ preventScroll: true }); }
}
function show() { var t = q('.lttabs [data-t="home"]'), v = q('.ltseg [data-v="lite"]'); if (v && !document.body.classList.contains('lite')) v.click(); if (t) t.click(); setTimeout(function () { if (card) card.scrollIntoView({ block: 'start' }); }, 80); }
function start() {
  var hero = q('#ltHome .lthero'); if (!hero) return setTimeout(start, 200);
  card = document.createElement('section'); card.id = 'ltBrief'; card.setAttribute('aria-labelledby', 'bfT'); hero.after(card);
  card.addEventListener('click', function (e) { var a = e.target.closest('button[data-bf]'); if (!a) return; if (a.dataset.bf === 'all') { ST.all = !ST.all; paint(); } else if (ST.talking) hush(); else speak(function (k) { return briefSpeech(brief(), k); }); });
  card.addEventListener('change', function (e) { if (e.target.name === 'bfStyle') { hush(); try { localStorage.setItem(VK, e.target.value); } catch (x) { /* private mode */ } paint(); speak(function (k) { return [{ lang: 'en', text: greeting(Date.now(), TZ) + '. Patronos is online.' }]; }); return; } if (e.target.dataset.bf !== 'voice') return; try { localStorage.setItem(LS, e.target.checked ? '1' : '0'); } catch (x) { /* private mode */ } });
  if (synth) { synth.getVoices(); addEventListener('pagehide', function () { synth.cancel(); }); }
  var poll = function () { if (document.visibilityState !== 'visible') return; Promise.all([prices(), botData().catch(function () {})]).then(paint); };
  paint(); poll(); setInterval(poll, 60000); setInterval(function () { if (document.visibilityState === 'visible') onBinance(); paint(); }, 5000); setTimeout(function () { ST.tried = true; paint(); }, 12000);
  addEventListener('patronos:bot', function () { botData().then(paint).catch(function () {}); });
  document.addEventListener('visibilitychange', poll);
  if (/[?&]brief=1/.test(location.search)) { show(); try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* stays in the address */ } }
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && /[?&]brief=1/.test(e.data.patronosOpen || '')) show(); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
