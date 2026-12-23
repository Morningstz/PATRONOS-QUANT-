'use strict';
/* /api/push — sends one test notification to the phone that asks for it (signed-in accounts only, fixed text, browser push services only). */
const { send, readJson } = require('../lib/http');
const { config } = require('../lib/config');
const { supabaseUser } = require('../lib/auth');

module.exports = async function handler(req, res, deps = {}) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  const m = /^Bearer\s+([A-Za-z0-9._-]{20,4096})$/.exec(String(req.headers.authorization || ''));
  const user = m && await supabaseUser(m[1], deps.cfg || config(), deps.fetch || globalThis.fetch);
  if (!user) return send(res, 401, { error: 'Sign in first.' });
  let b; try { b = await readJson(req); } catch (e) { return send(res, 400, { error: 'Invalid JSON' }); }
  const { sendPush, pushHostOk } = await import('../bot/push.mjs');
  const sub = b && b.sub;
  if (!sub || !pushHostOk(sub.endpoint)) return send(res, 400, { error: 'Unknown push service.' });
  const en = sub.lang === 'en';
  try {
    const r = await sendPush(sub, { title: 'Hello User', body: en ? 'Patronos notifications are on. You get a message like this when the bot opens or closes a position.' : 'Notifikasi Patronos menyala. Kamu dapat pesan seperti ini saat bot membuka atau menutup posisi.', tag: 'test' }, deps.push);
    return send(res, r.ok ? 200 : 502, r.ok ? { ok: true } : { error: `Push service answered ${r.status}.`, gone: r.gone });
  } catch (e) { return send(res, 502, { error: 'The push service could not be reached or the subscription is not valid.' }); }
};
