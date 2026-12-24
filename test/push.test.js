'use strict';
const test = require('node:test'), assert = require('node:assert');
const load = () => import('../bot/push.mjs');
const EC = { name: 'ECDH', namedCurve: 'P-256' };

test('push: encryption matches the RFC 8291 example byte for byte', async () => {
  const { encrypt, b64u, unb64u } = await load();
  const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', d = 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw';
  const raw = unb64u(pub), jwk = { kty: 'EC', crv: 'P-256', x: b64u(raw.slice(1, 33)), y: b64u(raw.slice(33)) };
  const eph = { publicKey: await crypto.subtle.importKey('jwk', jwk, EC, true, []), privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d }, EC, false, ['deriveBits']) };
  const out = await encrypt({ keys: { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' } }, 'When I grow up, I want to be a watermelon', eph, unb64u('DGv6ra1nlYgDCS1FRnbzlw'));
  assert.equal(b64u(out), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
async function device() {
  const { b64u } = await load(), k = await crypto.subtle.generateKey(EC, true, ['deriveBits']), v = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { sub: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), auth: b64u(crypto.getRandomValues(new Uint8Array(16))) }, vapid: { pub: b64u(await crypto.subtle.exportKey('raw', v.publicKey)), jwk: await crypto.subtle.exportKey('jwk', v.privateKey) }, lang: 'id' }, v };
}
test('push: signed for the right push service; dead subscriptions are reported; other hosts are never called', async () => {
  const { sendPush, unb64u } = await load(), { sub, v } = await device(); let got;
  assert.equal((await sendPush(sub, { title: 'x' }, async (u, o) => { got = { u, o }; return { status: 201 }; })).ok, true);
  const [, jwt] = /^vapid t=([^,]+), k=/.exec(got.o.headers.authorization), [h, p, s] = jwt.split('.');
  assert.equal(JSON.parse(Buffer.from(p, 'base64url')).aud, 'https://fcm.googleapis.com');
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, v.publicKey, unb64u(s), new TextEncoder().encode(h + '.' + p)));
  assert.equal((await sendPush(sub, {}, async () => ({ status: 410 }))).gone, true);
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.io/x', 'https://169.254.169.254/', 'https://fcm.googleapis.com:8443/x'])
    assert.equal((await sendPush({ ...sub, endpoint }, {}, async () => assert.fail('called'))).ok, false);
});
test('push: open and close texts', async () => {
  const { pushText } = await load();
  assert.deepEqual(pushText({ k: 'fill', t: 1, sym: 'SOL', dir: 1, px: 57.316, sl: 56.94, tp: 58.84 }, 'id', { fut: 'sent', spot: 'refused: Account has insufficient balance' }), { tag: 'SOL-1-fill', title: 'SOL Long dibuka', body: 'Masuk 57.316 · SL 56.94 · TP 58.84\nFutures: order terkirim\nSpot: ditolak, Account has insufficient balance' });
  assert.equal(pushText({ k: 'close', t: 2, sym: 'BTC', dir: -1, px: 46000, R: -1.05, pnl: -2.6, why: 'Stop loss' }, 'id', { fut: 'nothing to close' }).title, 'BTC Short ditutup: rugi -$2.60');
  assert.match(pushText({ k: 'close', t: 2, sym: 'BTC', dir: -1, px: 46000, R: 3.9, pnl: 9, why: 'Take profit 4R' }, 'en').body, /Hit the take profit .*\+3\.90R\nPaper/);
  assert.equal(pushText({ k: 'skip' }), null); assert.equal(pushText({ k: 'stop' }), null);
});
test('/api/push: signed-in only, and only to a browser push service', async () => {
  const h = require('../api/push'), { _cache } = require('../lib/auth'), { config } = require('../lib/config'), { sub } = await device(); let sent = 0;
  const call = async (tok, s) => { _cache.clear(); const res = { setHeader() {}, end(b) { this.body = JSON.parse(b); } };
    await h({ method: 'POST', headers: tok ? { authorization: 'Bearer ' + tok } : {}, body: { sub: s } }, res, { cfg: config({}), fetch: async (u, o) => ({ ok: o.headers.authorization.endsWith('good'), json: async () => ({ id: '1' }) }), push: async () => { sent++; return { status: 201 }; } }); return res.statusCode; };
  const good = 'a'.repeat(20) + 'good', bad = 'a'.repeat(24);
  assert.equal(await call(null, sub), 401); assert.equal(await call(bad, sub), 401); assert.equal(await call(good, { ...sub, endpoint: 'https://example.com/' }), 400); assert.equal(sent, 0);
  assert.equal(await call(good, sub), 200); assert.equal(sent, 1);
});

test('pushText: a position closed on Binance outside the bot gets its own message', async () => {
  const { pushText } = await import('../bot/push.mjs');
  const m = pushText({ k: 'gone', t: 1, sym: 'BTC', dir: 1 }, 'en');
  assert.equal(m.title, 'BTC Long is closed on Binance'); assert.match(m.body, /Binance history/);
  assert.match(pushText({ k: 'gone', t: 1, sym: 'TRX', dir: -1, by: 'Tren' }, 'id').title, /^TRX \(Tren\) Short sudah tertutup/);
});
