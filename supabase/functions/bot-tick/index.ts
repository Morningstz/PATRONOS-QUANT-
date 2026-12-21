// Patronos 24/7 server bot (paper). Called every 5 minutes by pg_cron (see supabase/migrations/*_bot_cron.sql).
// For each user with the server bot on, it runs the Patronos Day Trade Strategy on closed Binance 5m candles
// (1h context), exactly like the desk's backtest, and saves orders/positions and closed trades. No exchange keys here.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { stepSymbol, toCandles, DEFAULT_OPT } from './step.mjs';

const BINANCE = 'https://data-api.binance.vision/api/v3/klines';
async function klines(sym: string, interval: string, limit: number) {
  const r = await fetch(`${BINANCE}?symbol=${sym}USDT&interval=${interval}&limit=${limit}`);
  if (!r.ok) throw new Error(`Binance ${sym} ${interval}: ${r.status}`);
  const rows = await r.json();
  return toCandles(rows.slice(0, -1)); // drop the candle that is still forming
}
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  // The caller must know the random secret kept in private.bot_secret (pg_cron reads it from there).
  const given = req.headers.get('x-cron-secret') || '';
  const { data: ok } = given ? await db.rpc('bot_cron_check', { s: given }) : { data: false };
  if (ok !== true) return json({ error: 'forbidden' }, 403);
  const { data: cfgs, error } = await db.from('bot_config').select('*').eq('enabled', true).limit(500);
  if (error) return json({ error: error.message }, 500);
  if (!cfgs?.length) return json({ ok: true, users: 0 });

  const syms = [...new Set(cfgs.flatMap((c) => c.symbols as string[]))];
  const candles: Record<string, { cs: any[]; h: any[] } | { err: string }> = {};
  await Promise.all(syms.map(async (s) => {
    try { const [cs, h] = await Promise.all([klines(s, '5m', 401), klines(s, '1h', 301)]); candles[s] = { cs, h }; }
    catch (e) { candles[s] = { err: String((e as Error).message || e) }; }
  }));

  const report: unknown[] = [];
  for (const cfg of cfgs) {
    const notes: string[] = [];
    try {
      const { data: tr } = await db.from('bot_trades').select('closed_at,r,pnl').eq('user_id', cfg.user_id).order('closed_at', { ascending: false }).limit(5000);
      const realized = (tr || []).reduce((s, x) => s + Number(x.pnl), 0);
      const equity = Number(cfg.capital) + realized;
      const history = (tr || []).filter((x) => Date.parse(x.closed_at) > Date.now() - 2 * 864e5).map((x) => ({ t: Date.parse(x.closed_at), R: Number(x.r) }));
      const riskUsd = Math.max(0, equity * Number(cfg.risk_pct) / 100);
      const { data: states } = await db.from('bot_state').select('symbol,state').eq('user_id', cfg.user_id);
      for (const s of cfg.symbols as string[]) {
        const c = candles[s];
        if (!c || 'err' in c) { notes.push(`${s}: ${c ? c.err : 'no data'}`); continue; }
        const prev = states?.find((x) => x.symbol === s)?.state || null;
        const r = stepSymbol(c.cs, c.h, prev, { riskUsd, marginUsd: Number(cfg.margin_usd) || 0, lev: Number(cfg.leverage) || 5, maxRiskUsd: equity * 0.02, tradesToday: history, canOpen: equity > 0 }, { ...DEFAULT_OPT, anyHour: cfg.any_hour === true });
        await db.from('bot_state').upsert({ user_id: cfg.user_id, symbol: s, state: r.st, updated_at: new Date().toISOString() });
        if (r.closed.length) {
          await db.from('bot_trades').upsert(r.closed.map((t: any) => ({ user_id: cfg.user_id, symbol: s, dir: t.dir, entry: t.entry, exit: t.exit, r: t.R, pnl: t.pnl, why: t.why,
            opened_at: t.opened ? new Date(t.opened).toISOString() : null, closed_at: new Date(t.t).toISOString() })), { onConflict: 'user_id,symbol,closed_at', ignoreDuplicates: true });
          r.closed.forEach((t: any) => history.push({ t: t.t, R: t.R }));
        }
        if (r.events.length) notes.push(`${s}: ${r.events.slice(-3).join(', ')}`);
      }
    } catch (e) { notes.push('error: ' + String((e as Error).message || e)); }
    const note = (notes.join(' · ') || 'Checked, no new setup').slice(0, 500);
    await db.from('bot_config').update({ last_run: new Date().toISOString(), last_note: note }).eq('user_id', cfg.user_id);
    report.push({ user: String(cfg.user_id).slice(0, 8), note });
  }
  return json({ ok: true, users: cfgs.length, report });
});
