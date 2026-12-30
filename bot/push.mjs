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
  const say = (n, r) => `${n}: ` + (r === 'sent' ? T('order terkirim', 'order sent') : /no open|nothing to close/i.test(r) ? T('sudah tertutup', 'already closed') : r.replace(/^refused: /, T('ditolak, ', 'refused, ')).slice(0, 120));
  const bx = [ex.fut && say('Futures', ex.fut), ex.spot && say('Spot', ex.spot)].filter(Boolean).join('\n') || 'Paper';
  const tag = `${s}-${ev.t}-${ev.k}`;
  if (ev.k === 'dca') return { tag, title: ev.side === 'buy' ? T(`Spot DCA beli ${ev.sym} $${(+ev.usd).toFixed(2)}`, `Spot DCA bought ${ev.sym} for $${(+ev.usd).toFixed(2)}`) : T(`Spot DCA jual sebagian ${ev.sym} $${(+ev.usd).toFixed(2)}`, `Spot DCA sold part of its ${ev.sym} for $${(+ev.usd).toFixed(2)}`), body: `${T('Di harga', 'At')} ${p(ev.px)} · ${ev.side === 'sell' ? T('dekat resistance besar', 'near a big resistance') : ev.why === 'support' ? T('dekat support besar', 'near a big support') : T('jadwal rutin', 'regular schedule')}` };
  if (ev.k === 'fill') return { tag, title: T(`${s} ${side} dibuka`, `${s} ${side} opened`), body: `${T('Masuk', 'Entry')} ${p(ev.px)} · SL ${p(ev.sl)}${ev.tp != null ? ' · TP ' + p(ev.tp) : ''}\n${bx}` };
  if (ev.k === 'partial') return { tag, title: T(`${s} ${side}: ${ev.pct}% ambil untung`, `${s} ${side}: ${ev.pct}% profit taken`), body: `${T('Di harga', 'At')} ${p(ev.px)} · ${T('SL sekarang', 'SL now')} ${p(ev.sl)}\n${bx}` };
  if (ev.k === 'close') {
    const w = String(ev.why || ''), flat = Math.abs(+ev.R || 0) < 0.1;
    const why = /^stop loss/i.test(w) ? T('Kena stop loss', 'Hit the stop loss') : /^break-even/i.test(w) ? T('Tutup di titik impas', 'Closed at break-even') : /^take profit/i.test(w) ? T('Kena take profit', 'Hit the take profit') : /^trailing/i.test(w) ? T('Kena trailing stop', 'Hit the trailing stop') : /^time exit/i.test(w) ? T('Batas waktu habis', 'Time limit reached') : w;
    return { tag, title: `${s} ${side} ${T('ditutup', 'closed')}: ${flat ? T('impas', 'flat') : ev.R > 0 ? T('untung', 'profit') : T('rugi', 'loss')} ${usd(ev.pnl)}`, body: `${why} · ${p(ev.px)} · ${ev.R >= 0 ? '+' : ''}${(+ev.R || 0).toFixed(2)}R\n${bx}` };
  }
  if (ev.k === 'gone') return { tag, title: T(`${s} ${side} sudah tertutup di Binance`, `${s} ${side} is closed on Binance`), body: T('Ditutup di Binance sebelum bot mencatat stop atau target. Hasilnya ada di riwayat Binance. Bot mencari peluang baru.', 'Closed on Binance before the bot recorded a stop or target. The result is in your Binance history. The bot looks for a new setup.') };
  if (ev.k === 'halt') return { tag, title: T('Bot berhenti untuk hari ini', 'Bot stopped for today'), body: T('Batas rugi harian tercapai. Bot mulai lagi besok (waktu New York).', 'Daily loss limit reached. The bot starts again tomorrow (New York time).') };
  return null;
}
