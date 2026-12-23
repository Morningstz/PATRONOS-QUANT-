'use strict';
/* Who may use the execution server (/api/order, /api/account).
   1. the shared EXEC_TOKEN in the x-exec-token header (old way, still works), or
   2. a signed-in Patronos account (Supabase access token in "Authorization: Bearer ...") whose
      user id or email is listed in EXEC_OWNERS. The token is checked with Supabase on each new token
      (cached 60 s), so no secret has to be stored in the browser.
   The Binance keys belong to the server owner, so only listed owners can trade with them. */
const crypto = require('crypto');
const { authorized } = require('./http');

const cache = new Map(); // sha(token) -> { at, user }

async function supabaseUser(token, cfg, fetchImpl) {
  const k = crypto.createHash('sha256').update(token).digest('hex');
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < 60e3) return hit.user;
  let user = null;
  try {
    const r = await fetchImpl(cfg.supabase.url + '/auth/v1/user', {
      headers: { apikey: cfg.supabase.key, authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined,
    });
    if (r.ok) { const j = await r.json(); if (j && j.id) user = { id: j.id, email: String(j.email || '').toLowerCase() }; }
  } catch (e) { user = null; }
  if (cache.size > 500) cache.clear();
  cache.set(k, { at: Date.now(), user });
  return user;
}

/* → { ok, via:'token'|'account', user } */
async function allowed(req, cfg, fetchImpl = globalThis.fetch, extra = []) {
  const owners = [...(cfg.owners || []), ...extra];
  if (cfg.token && authorized(req, cfg.token)) return { ok: true, via: 'token' };
  const h = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
  const m = /^Bearer\s+([A-Za-z0-9._-]{20,4096})$/.exec(h);
  if (!m || !owners.length) return { ok: false };
  const user = await supabaseUser(m[1], cfg, fetchImpl);
  if (!user) return { ok: false };
  const ok = owners.includes(user.id) || (user.email && owners.includes(user.email));
  return ok ? { ok: true, via: 'account', user } : { ok: false, user };
}

module.exports = { allowed, supabaseUser, _cache: cache };
