'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { allowed, _cache } = require('../lib/auth');
const { config } = require('../lib/config');

const cfg = config({ EXEC_TOKEN: 'secret-token', EXEC_OWNERS: 'Owner@Example.com, 11111111-2222-3333-4444-555555555555' });
const JWT = 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiJ4In0.sig_abcdefghijklmnop';
const users = { [JWT]: { id: '99', email: 'owner@example.com' }, [JWT + 'x']: { id: '11111111-2222-3333-4444-555555555555', email: 'b@x.io' }, [JWT + 'y']: { id: '7', email: 'stranger@x.io' } };
const fetch = async (url, o) => { const t = o.headers.authorization.slice(7); return users[t] ? { ok: true, json: async () => users[t] } : { ok: false, json: async () => ({}) }; };
const req = h => ({ headers: h });

test('auth: execution token still works', async () => {
  assert.equal((await allowed(req({ 'x-exec-token': 'secret-token' }), cfg, fetch)).via, 'token');
  assert.equal((await allowed(req({ 'x-exec-token': 'nope' }), cfg, fetch)).ok, false);
});
test('auth: owner account by email or id; other accounts and bad tokens refused', async () => {
  _cache.clear();
  assert.equal((await allowed(req({ authorization: 'Bearer ' + JWT }), cfg, fetch)).via, 'account');
  assert.equal((await allowed(req({ authorization: 'Bearer ' + JWT + 'x' }), cfg, fetch)).ok, true);
  assert.equal((await allowed(req({ authorization: 'Bearer ' + JWT + 'y' }), cfg, fetch)).ok, false);
  assert.equal((await allowed(req({ authorization: 'Bearer ' + JWT + 'zzz' }), cfg, fetch)).ok, false);
  assert.equal((await allowed(req({ authorization: 'Basic abc' }), cfg, fetch)).ok, false);
});
test('auth: no owners listed → accounts cannot trade; configured needs keys plus a way in', async () => {
  const c2 = config({ EXEC_TOKEN: 't' });
  assert.equal((await allowed(req({ authorization: 'Bearer ' + JWT }), c2, fetch)).ok, false);
  assert.equal(config({ BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's' }).configured, false);
  assert.equal(config({ BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's', EXEC_OWNERS: 'a@b.c' }).configured, true);
});
test('auth: Supabase down → refused, not allowed', async () => {
  _cache.clear();
  assert.equal((await allowed(req({ authorization: 'Bearer ' + JWT }), cfg, async () => { throw new Error('down'); })).ok, false);
});
