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
