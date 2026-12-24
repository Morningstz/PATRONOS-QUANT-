// Patronos morning briefing: "Good Morning, Sir" with prices, crypto headlines, today's events and the bot's last 24 hours.
// Called hourly by pg_cron (x-cron-secret). Each phone with notifications on (user_state "push:<device>") gets it once a day at its
// chosen hour (ev.briefH, default 07:00, ev.tz default Asia/Jakarta). "brief:<device>" remembers the last day sent.
// When the bot trades on Binance its numbers come from Binance: two read-only "check" calls to /api/signal with a one-time ticket,
// the same way bot-tick asks. If Binance cannot be read, the bot line is left out. It never touches trading.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { sendPush } from './push.mjs';
import { makeBrief, briefPush, briefDue, fromBinance } from './brief.mjs';

const APP = 'https://patronos-quant-bot.vercel.app', PX = 'https://data-api.binance.vision/api/v3/ticker/24hr?symbols=' + encodeURIComponent('["BTCUSDT","ETHUSDT","SOLUSDT"]');
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
const get = async (u: string) => { try { const r = await fetch(u, { signal: AbortSignal.timeout(12000) }); return r.ok ? await r.json() : null; } catch (_) { return null; } };

const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function check(db: any, user: string, msg: Record<string, unknown>) {
  try { const body = JSON.stringify({ action: 'check', ...msg }), { data: ticket } = await db.rpc('signal_ticket_new', { u: user, h: await sha(body) }); if (!ticket) return null;
    const r = await fetch(APP + '/api/signal', { method: 'POST', headers: { 'content-type': 'application/json', 'x-bot-ticket': ticket }, signal: AbortSignal.timeout(20000), body }); return r.ok ? await r.json() : null; } catch (_) { return null; }
}
/* The bot's part of the briefing: Binance when it trades there, else its paper record, marked as a simulation. */
async function botPart(db: any, uid: string, now: number) {
  const { data: cfg } = await db.from('bot_config').select('binance').eq('user_id', uid).maybeSingle();
  if (cfg?.binance) { const [f, s] = await Promise.all([check(db, uid, { closed: true }), check(db, uid, { market: 'spot' })]); return fromBinance(f, s) || {}; }
  const [t, s] = await Promise.all([db.from('bot_trades').select('pnl,closed_at').eq('user_id', uid).gte('closed_at', new Date(now - 864e5).toISOString()), db.from('bot_state').select('symbol,state').eq('user_id', uid)]);
  return { trades: t.data, states: s.data, sim: true };
}

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const given = req.headers.get('x-cron-secret') || '', { data: ok } = given ? await db.rpc('bot_cron_check', { s: given }) : { data: false };
  if (ok !== true) return json({ error: 'forbidden' }, 403);
  const { data: rows, error } = await db.from('user_state').select('user_id,key,value').or('key.like.push:%,key.like.brief:%').limit(2000);
  if (error) return json({ error: error.message }, 500);
  const now = Date.now(), sent = new Map((rows || []).filter((r) => r.key.startsWith('brief:')).map((r) => [r.user_id + r.key.slice(6), r.value?.day]));
  const due = (rows || []).filter((r) => r.key.startsWith('push:')).map((r) => ({ ...r, id: r.key.slice(5), d: briefDue(r.value?.ev, sent.get(r.user_id + r.key.slice(5)), now) })).filter((r) => r.d);
  if (!due.length) return json({ ok: true, due: 0 });
  const [news, cal, tickers] = await Promise.all([get(APP + '/api/news'), get(APP + '/api/calendar'), get(PX)]), out: unknown[] = [];
  for (const uid of new Set(due.map((r) => r.user_id))) {
    const bot = await botPart(db, uid, now);
    await Promise.all(due.filter((r) => r.user_id === uid).map(async (r) => {
      const m = briefPush(makeBrief({ news, cal, tickers, ...bot, now, tz: r.d!.tz }), r.value.lang);
      const p: any = await sendPush(r.value, m).catch((e: any) => ({ ok: false, status: 0, gone: false, err: String(e?.message || e).slice(0, 120) }));
      if (p.gone) await db.from('user_state').delete().eq('user_id', uid).eq('key', r.key);
      else if (p.ok) await db.from('user_state').upsert({ user_id: uid, key: 'brief:' + r.id, value: { day: r.d!.day, t: now, status: p.status }, updated_at: new Date(now).toISOString() });
      out.push({ device: r.id.slice(0, 8), ok: p.ok, status: p.status, ...(p.err ? { err: p.err } : {}) }); console.log('brief', JSON.stringify(out[out.length - 1]));
    }));
  }
  return json({ ok: true, due: due.length, out, news: Array.isArray(news) ? news.length : null });
});
