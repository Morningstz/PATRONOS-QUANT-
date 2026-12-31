// Web push (phone notifications) with WebCrypto only: RFC 8291 message encryption + RFC 8292 VAPID. Runs in Deno, Node and browsers.
// A saved subscription is {endpoint, keys:{p256dh, auth}, vapid:{pub, jwk}, lang}. Each device makes its own VAPID key pair when
// notifications are switched on and stores it in its owner's own user_state row, so there is no server-wide key to set up.
const te = new TextEncoder();
export const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
/* Only real browser push services: the endpoint comes from the user's own row, so it must never point anywhere else. */
export function pushHostOk(endpoint) {
  try { const u = new URL(endpoint), h = u.hostname; return u.protocol === 'https:' && !u.port && !u.username && (h === 'fcm.googleapis.com' || h === 'updates.push.services.mozilla.com' || h === 'web.push.apple.com' || h.endsWith('.push.apple.com') || h.endsWith('.notify.windows.com')); }
  catch (e) { return false; }
}
/* aes128gcm body for one message. eph and salt are only passed in by the test (RFC 8291 example). */
export async function encrypt(sub, text, eph, salt) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth), EC = { name: 'ECDH', namedCurve: 'P-256' };
  eph = eph || await crypto.subtle.generateKey(EC, true, ['deriveBits']); salt = salt || crypto.getRandomValues(new Uint8Array(16));
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, EC, false, []) }, eph.privateKey, 256));
  const ikm = await hkdf(auth, secret, cat(te.encode('WebPush: info\0'), ua, as), 32);
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, as.length]), as, body);
}
export async function vapidAuth(sub, now = Date.now()) {
  const part = o => b64u(te.encode(JSON.stringify(o)));
  const head = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(sub.endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: 'https://patronos-quant-bot.vercel.app' });
  const { kty, crv, x, y, d } = sub.vapid.jwk, k = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `vapid t=${head}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(head)))}, k=${sub.vapid.pub}`;
}
/* msg: {title, body, tag}. Returns {ok, status, gone}; gone = the phone switched notifications off, the row can go. */
export async function sendPush(sub, msg, fetchImpl = globalThis.fetch) {
  if (!sub || !sub.keys || !sub.vapid || !pushHostOk(sub.endpoint)) return { ok: false, status: 0, gone: false };
  const body = await encrypt(sub, JSON.stringify(msg));
  const r = await fetchImpl(sub.endpoint, { method: 'POST', redirect: 'error', headers: { authorization: await vapidAuth(sub), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' }, body, signal: AbortSignal.timeout(6000) });
  return { ok: r.status >= 200 && r.status < 300, status: r.status, gone: r.status === 404 || r.status === 410 };
}

/* The notification for one bot event, or null when it is not worth a buzz. ex = what /api/signal answered: {fut, spot}, empty when not linked. */
export function pushText(ev, lang = 'id', ex = {}) {
  const T = (id, en) => (lang === 'en' ? en : id), side = ev.dir > 0 ? 'Long' : 'Short', s = (ev.sym || '') + (ev.by ? ` (${ev.by})` : '');
  const p = v => (v == null ? '-' : String(+(+v).toPrecision(6))), usd = v => (v >= 0 ? '+' : '-') + '$' + Math.abs(+v || 0).toFixed(2);
  const say = (n, r) => `${n}: ` + (r === 'sent' ? T('order terkirim', 'order sent') : r === 'unsure' ? T('order terkirim, belum ada jawaban dari Binance', 'order sent, no answer from Binance yet') : /no open|nothing to close/i.test(r) ? T('sudah tertutup', 'already closed') : r.replace(/^refused: /, T('ditolak, ', 'refused, ')).slice(0, 120));
  const bx = [ex.fut && say('Futures', ex.fut), ex.spot && say('Spot', ex.spot)].filter(Boolean).join('\n') || 'Paper';
  const tag = `${s}-${ev.t}-${ev.k}`, url = /^[A-Z0-9]{1,15}$/.test(ev.sym || '') ? '/?pos=' + ev.sym : '/?pos=1'; // where a tap on the message goes
  if (ev.k === 'dca') return { tag, title: ev.side === 'buy' ? T(`Spot DCA beli ${ev.sym} $${(+ev.usd).toFixed(2)}`, `Spot DCA bought ${ev.sym} for $${(+ev.usd).toFixed(2)}`) : T(`Spot DCA jual sebagian ${ev.sym} $${(+ev.usd).toFixed(2)}`, `Spot DCA sold part of its ${ev.sym} for $${(+ev.usd).toFixed(2)}`), body: `${T('Di harga', 'At')} ${p(ev.px)} · ${ev.side === 'sell' ? T('dekat resistance besar', 'near a big resistance') : ev.why === 'support' ? T('dekat support besar', 'near a big support') : T('jadwal rutin', 'regular schedule')}` };
  if (ev.k === 'fill') return { tag, title: T(`${s} ${side} dibuka`, `${s} ${side} opened`), body: `${T('Masuk', 'Entry')} ${p(ev.px)} · SL ${p(ev.sl)}${ev.tp != null ? ' · TP ' + p(ev.tp) : ''}\n${bx}`, url };
  if (ev.k === 'partial') return { tag, title: T(`${s} ${side}: ${ev.pct}% ambil untung`, `${s} ${side}: ${ev.pct}% profit taken`), body: `${T('Di harga', 'At')} ${p(ev.px)} · ${T('SL sekarang', 'SL now')} ${p(ev.sl)}\n${bx}`, url };
  if (ev.k === 'close') {
    const w = String(ev.why || ''), flat = Math.abs(+ev.R || 0) < 0.1;
    const why = /^stop loss/i.test(w) ? T('Kena stop loss', 'Hit the stop loss') : /^break-even/i.test(w) ? T('Tutup di titik impas', 'Closed at break-even') : /^take profit/i.test(w) ? T('Kena take profit', 'Hit the take profit') : /^trailing/i.test(w) ? T('Kena trailing stop', 'Hit the trailing stop') : /^time exit/i.test(w) ? T('Batas waktu habis', 'Time limit reached') : /^by hand/i.test(w) ? T('Ditutup di Binance sebelum stop atau target', 'Closed on Binance before its stop or target') : /^goal/i.test(w) ? T('Target minggu ini tercapai', "This week's goal was reached") : /^floor/i.test(w) ? T('Batas rugi minggu ini tercapai', "This week's loss limit was reached") : w;
    return { tag, title: `${s} ${side} ${T('ditutup', 'closed')}: ${flat ? T('impas', 'flat') : ev.R > 0 ? T('untung', 'profit') : T('rugi', 'loss')} ${usd(ev.pnl)}`, body: [why, ev.px == null ? '' : p(ev.px), `${ev.R >= 0 ? '+' : ''}${(+ev.R || 0).toFixed(2)}R`].filter(Boolean).join(' · ') + '\n' + bx, url: '/?pos=1' };
  }
  if (ev.k === 'gone') { const known = Number.isFinite(ev.pnl); // pnl = what Binance paid, when it could be read
    return { tag, url: '/?pos=1', title: known ? `${s} ${side} ${T('ditutup di Binance', 'closed on Binance')}: ${ev.pnl >= 0 ? T('untung', 'profit') : T('rugi', 'loss')} ${usd(ev.pnl)}` : T(`${s} ${side} sudah tertutup di Binance`, `${s} ${side} is closed on Binance`),
      body: known ? T('Hasil dari Binance, sudah termasuk biaya. Bot mencari peluang baru.', 'The result from Binance, fees included. The bot looks for a new setup.') : T('Ditutup di Binance sebelum bot mencatat stop atau target. Hasilnya ada di riwayat Binance. Bot mencari peluang baru.', 'Closed on Binance before the bot recorded a stop or target. The result is in your Binance history. The bot looks for a new setup.') }; }
  if (ev.k === 'end') return { tag: `end-${ev.t}`, url: '/?pos=1', title: `${ev.by || 'Bot'}: ${ev.why === 'goal' ? T('target minggu ini tercapai', "this week's goal reached") : ev.why === 'floor' ? T('berhenti, batas rugi minggu ini', "stopped at this week's loss limit") : T('satu minggu selesai', 'the week is over')} ${usd(ev.b - ev.a)}`,
    body: `${T('Dari', 'From')} $${(+ev.a).toFixed(0)} ${T('menjadi', 'to')} $${(+ev.b).toFixed(0)}. ${ev.why === 'time' ? T('Minggu baru dimulai.', 'A new week starts.') : T('Semua posisi bot ini ditutup.', 'All positions of this bot are closed.')}` };
  if (ev.k === 'halt') return { tag, title: T('Bot berhenti untuk hari ini', 'Bot stopped for today'), body: T('Batas rugi harian tercapai. Bot mulai lagi besok (waktu New York).', 'Daily loss limit reached. The bot starts again tomorrow (New York time).') };
  return null;
}

/* Which switch in Settings an event belongs to. */
export const pushKind = (k) => (k === 'gone' ? 'close' : k === 'end' ? 'halt' : k);
/* The messages for everything one bot did in one run: trades that opened or closed together make one message instead of one buzz each.
   sw = the switches of this phone (missing = on). items = [{ev, ex}]. */
export function pushRun(items, lang = 'id', sw = {}) {
  const T = (id, en) => (lang === 'en' ? en : id), usd = v => (v >= 0 ? '+' : '-') + '$' + Math.abs(+v || 0).toFixed(2);
  const l = items.filter(x => sw?.[pushKind(x.ev.k)] !== false), trade = x => x.ev.k === 'fill' || x.ev.k === 'close', trades = l.filter(trade);
  const alone = (trades.length > 1 ? l.filter(x => !trade(x)) : l).map(x => pushText(x.ev, lang, x.ex)).filter(Boolean); if (trades.length < 2) return alone;
  const shut = trades.filter(x => x.ev.k === 'close').map(x => x.ev), open = trades.filter(x => x.ev.k === 'fill').map(x => x.ev), sum = shut.reduce((a, e) => a + (+e.pnl || 0), 0), by = trades[0].ev.by || 'Patronos';
  const side = e => (e.dir > 0 ? 'Long' : 'Short'), some = (a, f) => a.slice(0, 8).map(f).join(', ') + (a.length > 8 ? T(` dan ${a.length - 8} lagi`, ` and ${a.length - 8} more`) : ''), same = open.every(e => e.dir === open[0].dir);
  const title = `${by}: ` + [shut.length && T(`${shut.length} ditutup ${usd(sum)}`, `${shut.length} closed ${usd(sum)}`), open.length && T(`${open.length} dibuka`, `${open.length} opened`)].filter(Boolean).join(', ');
  const body = [shut.length && `${T('Ditutup', 'Closed')}: ${some(shut, e => `${e.sym} ${usd(e.pnl)}`)}`, open.length && (same ? `${T('Dibuka', 'Opened')} ${side(open[0])}: ${some(open, e => e.sym)}` : `${T('Dibuka', 'Opened')}: ${some(open, e => `${e.sym} ${side(e)}`)}`)].filter(Boolean).join('\n');
  return [{ tag: `run-${by}-${Math.max(...trades.map(x => +x.ev.t || 0))}`, title, body, url: '/?pos=1' }, ...alone];
}
/* Sends to every phone of one user (user_state rows "push:<device>") what make(row value) gives. Never throws: the bot goes on either way.
   The push service's last answer is logged and kept in the row as `last`, which Settings shows; a phone that switched off loses its row. */
export async function deliver(db, user, make, send = sendPush) {
  const out = [];
  try { const { data } = await db.from('user_state').select('key,value').eq('user_id', user).like('key', 'push:%').limit(5);
    await Promise.all((data || []).map(async (d) => { let last = null, gone = false;
      for (const m of [make(d.value || {})].flat().filter(Boolean)) { const r = await send(d.value, m).catch((e) => ({ ok: false, status: 0, gone: false, err: String(e?.message || e).slice(0, 120) }));
        last = { t: Date.now(), title: m.title, ok: r.ok, status: r.status, ...(r.err ? { err: r.err } : {}) }; out.push({ device: d.key.slice(5, 13), ...last }); console.log('push', JSON.stringify(out[out.length - 1])); if (r.gone) { gone = true; break; } }
      if (gone) await db.from('user_state').delete().eq('user_id', user).eq('key', d.key);
      else if (last) await db.from('user_state').update({ value: { ...d.value, last } }).eq('user_id', user).eq('key', d.key).eq('value->>endpoint', d.value.endpoint); })); } catch (e) { console.log('push failed', String(e?.message || e)); }
  return out;
}
