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
  assert.deepEqual(pushText({ k: 'fill', t: 1, sym: 'SOL', dir: 1, px: 57.316, sl: 56.94, tp: 58.84 }, 'id', { fut: 'sent', spot: 'refused: Account has insufficient balance' }), { tag: 'SOL-1-fill', title: 'SOL Long dibuka', body: 'Masuk 57.316 · SL 56.94 · TP 58.84\nFutures: order terkirim\nSpot: ditolak, Account has insufficient balance', url: '/?pos=SOL' });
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

test('pushText: no empty price, an honest reason, and what Binance paid', async () => {
  const { pushText } = await load();
  assert.equal(pushText({ k: 'close', t: 1, sym: 'ZEC', dir: 1, px: null, R: -.253, pnl: -12.17, why: 'By hand', by: 'Breakout' }, 'id', { fut: 'nothing to close' }).body, 'Ditutup di Binance sebelum stop atau target · -0.25R\nFutures: sudah tertutup');
  assert.equal(pushText({ k: 'gone', t: 1, sym: 'XRP', dir: -1, pnl: -3.4 }, 'id').title, 'XRP Short ditutup di Binance: rugi -$3.40');
  assert.match(pushText({ k: 'fill', t: 1, sym: 'SUI', dir: -1, px: 1, sl: 2, tp: .5 }, 'id', { fut: 'unsure' }).body, /belum ada jawaban dari Binance/);
  assert.equal(pushText({ k: 'end', t: 1, a: 6437, b: 12880, why: 'goal', by: 'Breakout' }, 'id').title, 'Breakout: target minggu ini tercapai +$6443.00');
});
test('pushRun: everything of one run is one message, and the switches of the phone count', async () => {
  const { pushRun } = await load(), c = (sym, pnl) => ({ ev: { k: 'close', t: 5, sym, dir: -1, px: null, R: 0, pnl, by: 'Breakout' }, ex: {} }), o = (sym, dir = -1) => ({ ev: { k: 'fill', t: 9, sym, dir, px: 1, sl: 2, tp: .5, by: 'Breakout' }, ex: { fut: 'sent' } });
  const all = [c('ZEC', -12.17), c('AVAX', 6.73), c('WLD', 14.33), o('SUI'), o('HBAR')], [m, ...more] = pushRun(all, 'id');
  assert.equal(more.length, 0); assert.equal(m.title, 'Breakout: 3 ditutup +$8.89, 2 dibuka'); assert.equal(m.body, 'Ditutup: ZEC -$12.17, AVAX +$6.73, WLD +$14.33\nDibuka Short: SUI, HBAR');
  assert.equal(pushRun(all, 'id', { close: false })[0].title, 'Breakout: 2 dibuka'); assert.deepEqual(pushRun(all, 'id', { close: false, fill: false }), []);
  assert.equal(pushRun([o('SUI')], 'en')[0].title, 'SUI (Breakout) Short opened'); assert.match(pushRun([o('SUI'), o('ETH', 1)], 'en')[0].body, /Opened: SUI Short, ETH Long/);
  assert.equal(pushRun([...all, { ev: { k: 'end', t: 9, a: 100, b: 200, why: 'goal', by: 'Breakout' } }], 'id').length, 2);
});
test('deliver: the answer is kept in the row, a dead phone loses its row, and nothing is thrown', async () => {
  const { deliver } = await load(), done = [], db = { from: () => { const q = { op: 'read', select: () => q, like: () => q, limit: async () => ({ data: [{ key: 'push:aaaaaaaa', value: { endpoint: 'a' } }, { key: 'push:bbbbbbbb', value: { endpoint: 'b' } }] }), update: v => (q.op = 'update', q.v = v, q), delete: () => (q.op = 'delete', q), eq: (k, v) => { if (k === 'key') done.push([q.op, v, q.v?.value.last?.status]); return q; } }; return q; } };
  const out = await deliver(db, 'u', () => [{ title: 'x' }], async sub => sub.endpoint === 'a' ? { ok: true, status: 201 } : { ok: false, status: 410, gone: true });
  assert.equal(out.length, 2); assert.deepEqual(done.sort(), [['delete', 'push:bbbbbbbb', undefined], ['update', 'push:aaaaaaaa', 201]]);
  assert.deepEqual(await deliver({ from() { throw new Error('off'); } }, 'u', () => []), []);
});
