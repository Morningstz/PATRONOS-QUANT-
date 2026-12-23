'use strict';
/* One-time tickets from the Patronos 24/7 bot (supabase/migrations/20261223_bot_binance_ticket.sql).
   The bot gets a ticket for one exact message; redeeming it here deletes it, so it can't be replayed or reused for another order. */
const crypto = require('crypto');
const bodyHash = body => crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');

async function redeem(ticket, body, cfg, fetchImpl = globalThis.fetch) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(String(ticket || ''))) return false;
  try {
    const r = await fetchImpl(cfg.supabase.url + '/rest/v1/rpc/signal_ticket_use', {
      method: 'POST', headers: { apikey: cfg.supabase.key, 'content-type': 'application/json' },
      body: JSON.stringify({ t: ticket, h: bodyHash(body) }),
      signal: AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined,
    });
    return r.ok && (await r.json()) === true;
  } catch (e) { return false; }
}
module.exports = { redeem, bodyHash };
