// The Patronos morning briefing: prices, headlines, today's events and what the bot did, as data, phone notification and spoken text.
// Pure functions, shared by the morning-brief Edge Function and the app (lite/build.mjs injects this file without the exports).
const COIN = { BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana', XRP: 'XRP', XAU: 'Gold' };
/* What moves a crypto trader's day, most important first. Features, opinion and year-end lists are left out. */
const HOT = [[/\b(fed|fomc|powell|rate (hike|cut)s?|inflation|cpi|pce|payrolls?|tariffs?)\b/i, 4], [/\b(hack(ed|s)?|exploit(ed)?|theft|stolen|breach|insolven\w*|bankrupt\w*|halts?|outage)\b/i, 4], [/\b(bitcoin|btc)\b/i, 3], [/\betfs?\b/i, 3],
  [/\b(ethereum|ether|eth|solana|sol|xrp|ripple)\b/i, 2], [/\b(sec|cftc|lawsuit|sues?|regulat\w*|bill|law|ban(s|ned)?)\b/i, 2], [/\b(binance|liquidat\w*|expiry|options|open interest)\b/i, 2], [/\b(falls?|drops?|slips?|jumps?|surges?|rall(y|ies)|record|plunges?|rebounds?|near \$)/i, 2], [/\bstablecoins?\b/i, 1]];
const SKIP = /\/(magazine|opinion|sponsored|press-release)s?\/|morning minute|the year in|of the year|best-performing|what happened in crypto today|how to (survive|buy)|price prediction/i;
const words = t => new Set(String(t).toLowerCase().replace(/[^a-z0-9$ ]/g, ' ').split(/\s+/).filter(w => w.length > 3));
const alike = (a, b, keep) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n >= 3 && n / Math.min(a.size, b.size) >= keep; };
/* Indonesian sources are shown, not spoken: the assistant's voice reads English. */
export const isID = s => /indonesia|coinvestasi|blockchain media|detik/i.test(s);
/* One subject per headline, for the buttons above the news list. */
const TOPIC = [['safe', /\b(hack(s|ed|ers?)?|exploit\w*|theft|stolen|steals?|breach\w*|scams?|phishing|drain(s|ed)?|insolven\w*|bankrupt\w*)\b/i], ['law', /\b(sec|cftc|lawsuits?|sues?|court|regulat\w*|bill|law|senate|congress|ban(s|ned)?|licen[cs]e|mica|judge)\b/i],
  ['macro', /\b(fed|fomc|powell|rate (hike|cut)s?|inflation|cpi|pce|payrolls?|jobs|tariffs?|treasury|dollar|gold|oil|stocks?|nasdaq|s&p|economy|gdp|yields?|ecb|boj)\b/i], ['btc', /\b(bitcoin|btc)\b/i], ['alt', /\b(ethereum|ether|eth|solana|sol|xrp|ripple|altcoins?|dogecoin|doge|bnb|cardano|ada|tron|trx|chainlink|avalanche|avax|litecoin|memecoins?|tokens?|defi|stablecoins?)\b/i]];
export const topicOf = x => isID(x.s) ? 'id' : (TOPIC.find(([, re]) => re.test(x.t)) || ['more'])[0];
/* keep: how much two headlines may share before the second one is a repeat (0.3 for the short list, more for the long one). */
export function pickNews(rows, now, n = 5, keep = 0.3) {
  const out = [], list = (Array.isArray(rows) ? rows : []).map(x => ({ t: String(x.t || '').trim(), u: String(x.u || ''), s: String(x.s || ''), at: Date.parse(x.d) }))
    .filter(x => x.t && /^https?:\/\//.test(x.u) && x.at > now - 24 * 36e5 && x.at < now + 36e5 && !SKIP.test(x.u + ' ' + x.t))
    .map(x => ({ ...x, w: words(x.t), pts: HOT.reduce((p, [re, v]) => p + (re.test(x.t) ? v : 0), 0) - (now - x.at) / 36e5 / 8 })).sort((a, b) => b.pts - a.pts);
  for (const x of list) { if (out.length >= n) break; if (!out.some(y => alike(x.w, y.w, keep))) out.push(x); }
  return out.map(({ t, u, s, at }) => ({ t, u, s, at }));
}
/* The next 24 hours: high-impact events anywhere, and medium ones plus holidays in the US. */
export function pickEvents(rows, now, n = 4) {
  return (Array.isArray(rows) ? rows : []).map(x => ({ t: String(x.t || ''), c: String(x.c || ''), i: x.i, at: Date.parse(x.d), f: x.f || '' }))
    .filter(x => x.at >= now - 6e5 && x.at < now + 24 * 36e5 && (x.i === 'High' || x.c === 'USD' && (x.i === 'Medium' || x.i === 'Holiday')))
    .sort((a, b) => (a.i !== 'High') - (b.i !== 'High') || a.at - b.at).slice(0, n).sort((a, b) => a.at - b.at);
}
/* What the bot did on Binance, from the two read-only "check" answers of /api/signal: closed trades after fees, and what is open.
   null when either market could not be read (or it was a dry run), so a wrong total is never shown. */
export function fromBinance(fut, spot) {
  const ok = c => c && c.ok === true && c.dryRun !== true && Array.isArray(c.open) && Array.isArray(c.closed), coin = s => String(s).replace(/USDT$/, '');
  if (!ok(fut) || !ok(spot)) return null;
  return { trades: [...fut.closed, ...spot.closed].map(x => ({ pnl: x.pnl, closed_at: new Date(x.time).toISOString() })),
    open: [...fut.open.map(p => ({ s: coin(p.symbol), dir: p.amt > 0 ? 1 : -1, entry: p.entry })), ...spot.open.map(p => ({ s: coin(p.symbol), dir: 1, spot: true, entry: p.entry, sl: p.sl }))] };
}
/* tickers: Binance /api/v3/ticker/24hr rows. trades: {pnl, closed_at}, from Binance, or bot_trades rows. open: positions on Binance
   ({s, dir, spot, entry}); without it, states: bot_state rows. sim: the bot trades on paper only, and the text says so. tz: IANA name.
   A part that could not be read is null, never a zero. */
export function makeBrief({ news, cal, tickers, trades, states, open, sim, now = Date.now(), tz }) {
  const rows = Array.isArray(news) ? news : [];
  return { now, tz, sim: !!sim, news: pickNews(rows.filter(x => !isID(x.s)), now, 8), local: pickNews(rows.filter(x => isID(x.s)), now, 3), events: pickEvents(cal, now),
    coins: (Array.isArray(tickers) ? tickers : []).map(x => ({ s: String(x.symbol || '').replace(/USDT$/, ''), px: +x.lastPrice, ch: +x.priceChangePercent })).filter(x => x.px > 0 && isFinite(x.ch)),
    closed: Array.isArray(trades) ? (l => ({ n: l.length, win: l.filter(t => +t.pnl > 0).length, pnl: l.reduce((s, t) => s + +t.pnl, 0) }))(trades.filter(t => Date.parse(t.closed_at) > now - 24 * 36e5)) : null,
    open: Array.isArray(open) ? open : Array.isArray(states) ? states.filter(x => x.state && x.state.pos).map(x => ({ s: x.symbol, dir: x.state.pos.dir, entry: +x.state.pos.entry, sl: +x.state.pos.sl })) : null };
}
const hourIn = (t, tz) => +new Date(t).toLocaleString('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: tz });
export function greeting(t, tz) { const h = hourIn(t, tz); return `Good ${h >= 4 && h < 12 ? 'Morning' : h >= 12 && h < 18 ? 'Afternoon' : 'Evening'}, Sir`; }
export const clock = (t, tz) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz });
export const dayIn = (t, tz) => new Date(t).toLocaleDateString('en-CA', { timeZone: tz });
const px = v => (v >= 1000 ? Math.round(v).toLocaleString('en-US') : String(+v.toPrecision(4)));
const pct = v => (v >= 0 ? '+' : '-') + Math.abs(v).toFixed(1) + '%', usd = v => (v >= 0 ? '+' : '-') + '$' + Math.abs(v).toFixed(2);
export function botLine(b, lang) {
  const id = lang === 'id', o = [];
  if (b.closed) o.push(b.closed.n ? id ? `${b.closed.n} trade ditutup dalam 24 jam, ${b.closed.win} untung, hasil ${usd(b.closed.pnl)}` : `${b.closed.n} trade${b.closed.n > 1 ? 's' : ''} closed in 24 hours, ${b.closed.win} won, result ${usd(b.closed.pnl)}` : id ? 'Tidak ada trade yang ditutup dalam 24 jam' : 'No trades closed in 24 hours');
  if (b.open) o.push(b.open.length ? (id ? 'Terbuka: ' : 'Open: ') + b.open.map(p => `${p.s} ${p.spot ? 'Spot' : p.dir > 0 ? 'Long' : 'Short'}`).join(', ') : id ? 'Tidak ada posisi terbuka' : 'No open positions');
  return o.length && b.sim ? o.join('. ') + (id ? ' (simulasi)' : ' (simulated)') : o.join('. ');
}
/* The phone notification. */
export function briefPush(b, lang) {
  const id = lang === 'id', L = [], cut = t => (t.length > 90 ? t.slice(0, 88).trimEnd() + '…' : t);
  if (b.coins.length) L.push(b.coins.map(c => `${c.s} $${px(c.px)} ${pct(c.ch)}`).slice(0, 3).join(' · '));
  [...b.news.slice(0, id && b.local.length ? 4 : 5), ...(id ? b.local.slice(0, 2) : [])].forEach(n => L.push('• ' + cut(n.t)));
  if (b.events.length) L.push((id ? 'Agenda: ' : 'Watch: ') + b.events.slice(0, 2).map(e => `${e.i === 'Holiday' ? '' : clock(e.at, b.tz) + ' '}${e.c} ${e.t}`).join(', '));
  const bot = botLine(b, lang); if (bot) L.push('Bot: ' + bot);
  return { title: greeting(b.now, b.tz), body: L.join('\n') || (id ? 'Berita belum bisa dimuat. Buka Patronos untuk mencoba lagi.' : 'The news could not be loaded. Open Patronos to try again.'), tag: 'brief-' + dayIn(b.now, b.tz), url: '/?brief=1' };
}
/* Spoken version, in short pieces with their own language: headlines stay English, so an English voice reads them.
   k and i say what a piece is about (hi, coin, news, ev, bot, bye), so the screen can show it while it is spoken. */
export function briefSpeech(b, lang) {
  const id = lang === 'id', S = [], en = (t, k, i) => S.push({ lang: 'en', text: t, k, i: i || 0 }), loc = (t, k, i) => S.push({ lang: id ? 'id' : 'en', text: t, k, i: i || 0 });
  en(greeting(b.now, b.tz) + '.', 'hi');
  const say = c => Math.abs(c.ch) < 0.05 ? `${COIN[c.s] || c.s} ${id ? 'hampir tidak berubah, di ' + px(c.px).replace(/[.,]/g, x => (x === ',' ? '.' : ',')) + ' dolar' : 'is almost unchanged, at ' + px(c.px) + ' dollars'}.` : `${COIN[c.s] || c.s} ${id ? (c.ch >= 0 ? 'naik' : 'turun') : c.ch >= 0 ? 'is up' : 'is down'} ${id ? Math.abs(c.ch).toFixed(1).replace('.', ',') + ' persen' : Math.abs(c.ch).toFixed(1) + ' percent'}${id ? ', di ' + px(c.px).replace(/[.,]/g, x => (x === ',' ? '.' : ',')) + ' dolar' : ', at ' + px(c.px) + ' dollars'}.`;
  if (b.coins.length) { loc(id ? 'Dalam 24 jam terakhir.' : 'Over the last 24 hours.', 'coin'); b.coins.slice(0, 3).forEach((c, i) => loc(say(c), 'coin', i)); }
  if (b.news.length) { loc(id ? 'Berita utama hari ini.' : "Today's headlines.", 'news'); b.news.slice(0, 7).forEach((n, i) => en(n.t.replace(/\s*[|–—]\s*/g, ', ').replace(/[.\s]+$/, '') + (/[?!]$/.test(n.t) ? '' : '.'), 'news', i)); }
  const ev = b.events.filter(e => e.i !== 'Holiday'); if (ev.length) { loc(id ? 'Agenda ekonomi hari ini.' : 'On the calendar.', 'ev'); ev.slice(0, 3).forEach((e, i) => en(`${e.c} ${e.t}, ${clock(e.at, b.tz)}.`, 'ev', i)); }
  const bot = botLine(b, lang).replace(/([+-])\$(\d+\.\d\d)/g, (_, s, v) => (id ? (s === '-' ? 'rugi ' : 'untung ') + v.replace('.', ',') + ' dolar' : (s === '-' ? 'minus ' : 'plus ') + v + ' dollars')); if (bot) { loc(id ? 'Laporan bot.' : "Here is your bot's report.", 'bot'); loc(bot + '.', 'bot'); }
  loc(id ? 'Sekian untuk saat ini, Sir.' : 'That is all for now, Sir.', 'bye');
  return S;
}
/* Due when the phone's chosen hour has come (up to 3 hours late, if a run was missed) and today's was not sent yet. */
export function briefDue(ev, lastDay, now) {
  const e = ev || {}; if (e.brief === false) return null;
  let tz = e.tz || 'Asia/Jakarta'; try { hourIn(now, tz); } catch (_) { tz = 'Asia/Jakarta'; }
  const at = Number.isInteger(e.briefH) ? e.briefH : 7, h = hourIn(now, tz), day = dayIn(now, tz);
  return h >= at && h < at + 3 && lastDay !== day ? { tz, day } : null;
}
