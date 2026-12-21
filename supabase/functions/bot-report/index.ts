// Patronos bot reports and Telegram linking.
//   cron (x-cron-secret, {action:'weekly'})       -> weekly report to every linked user with weekly_report on (Mondays 08:00 WIB)
//   signed-in user (Authorization: Bearer <jwt>):
//     {action:'status'} -> {telegram, bot, linked}
//     {action:'link'}   -> finds "/start <telegram_code>" sent to the Patronos Telegram bot and links that chat
//     {action:'test'}   -> test message      {action:'report'} -> this week's report now (also returned as text)
//     {action:'unlink'} -> forget the chat
import { createClient } from 'npm:@supabase/supabase-js@2';
import { weeklyText } from './spec.mjs';

const TG = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json', ...CORS } });
async function tg(method: string, body: unknown) {
  const r = await fetch(`https://api.telegram.org/bot${TG}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  return r.json();
}
const send = (chat: number, text: string) => tg('sendMessage', { chat_id: chat, text: text.slice(0, 4000), disable_web_page_preview: true });

async function tradesFor(db: any, uid: string, days = 7) {
  const { data } = await db.from('bot_trades').select('symbol,r,pnl,closed_at').eq('user_id', uid).gte('closed_at', new Date(Date.now() - days * 864e5).toISOString()).limit(5000);
  return (data || []).map((x: any) => ({ t: Date.parse(x.closed_at), R: Number(x.r), pnl: Number(x.pnl), sym: x.symbol }));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || 'status');

  const cron = req.headers.get('x-cron-secret');
  if (cron) {
    const { data: ok } = await db.rpc('bot_cron_check', { s: cron });
    if (ok !== true) return json({ error: 'forbidden' }, 403);
    if (action !== 'weekly' || !TG) return json({ ok: true, sent: 0, note: TG ? 'nothing to do' : 'TELEGRAM_BOT_TOKEN not set' });
    const { data: cfgs } = await db.from('bot_config').select('user_id,telegram_chat,strategy').not('telegram_chat', 'is', null).eq('weekly_report', true).limit(1000);
    let sent = 0;
    for (const c of cfgs || []) {
      try { const text = weeklyText(await tradesFor(db, c.user_id), Date.now(), `Patronos weekly report${c.strategy?.name ? ' · ' + c.strategy.name : ''}`);
        const r = await send(c.telegram_chat, text); if (r.ok) { sent++; await db.from('bot_config').update({ last_report: new Date().toISOString() }).eq('user_id', c.user_id); } } catch (_) { /* next user */ }
    }
    return json({ ok: true, sent });
  }

  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = jwt ? await db.auth.getUser(jwt) : { data: { user: null } };
  const user = u?.user; if (!user) return json({ error: 'Sign in first.' }, 401);
  const { data: cfg } = await db.from('bot_config').select('telegram_code,telegram_chat,strategy').eq('user_id', user.id).maybeSingle();
  if (!TG) return json({ telegram: false, error: 'Telegram is not set up on the server yet (TELEGRAM_BOT_TOKEN).' }, action === 'status' ? 200 : 503);
  const me = await tg('getMe', {}).catch(() => null);
  const bot = me?.result?.username || null;
  if (action === 'status') return json({ telegram: true, bot, linked: !!cfg?.telegram_chat });
  if (action === 'link') {
    const code = cfg?.telegram_code; if (!code) return json({ error: 'Save your settings first so a link code exists.' }, 400);
    const up = await tg('getUpdates', { limit: 100, allowed_updates: ['message'] });
    const hit = (up.result || []).reverse().find((x: any) => x.message && String(x.message.text || '').trim().split(/\s+/).pop() === code);
    if (!hit) return json({ linked: false, bot, error: 'Not found yet. Open the bot in Telegram, press Start (or send the code), then try again.' }, 404);
    const chat = hit.message.chat.id;
    await db.from('bot_config').update({ telegram_chat: chat }).eq('user_id', user.id);
    await send(chat, 'Patronos is connected. You will get a message when the bot opens, takes profit, stops out or hits the kill switch, plus a weekly report on Mondays.');
    return json({ linked: true, bot });
  }
  if (!cfg?.telegram_chat) return json({ error: 'Connect Telegram first.' }, 400);
  if (action === 'unlink') { await db.from('bot_config').update({ telegram_chat: null }).eq('user_id', user.id); return json({ linked: false }); }
  if (action === 'test') { const r = await send(cfg.telegram_chat, 'Patronos test message: alerts work.'); return json({ sent: !!r.ok }); }
  if (action === 'report') { const text = weeklyText(await tradesFor(db, user.id), Date.now(), `Patronos weekly report${cfg.strategy?.name ? ' · ' + cfg.strategy.name : ''}`); const r = await send(cfg.telegram_chat, text); return json({ sent: !!r.ok, text }); }
  return json({ error: 'unknown action' }, 400);
});
