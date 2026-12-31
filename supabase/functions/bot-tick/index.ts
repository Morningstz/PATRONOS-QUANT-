// Patronos 24/7 server bot (paper, optionally mirrored to the owner's Binance). Called every 5 minutes by pg_cron
// (see supabase/migrations/*_bot_cron.sql). For each user with the server bot on:
//   - bot_config.strategy set  -> that user's own strategy from the builder (spec.mjs stepSpec: filters, partial TP, trailing, confidence sizing)
//   - strategy.gold.on       -> gold (XAUUSDT futures) as well, with its own strategy and size (gold.mjs); its trades do not use up the coins' daily limit
//   - strategy.px.on         -> the Day Trade at the New York open next to the 30m breakout, futures only; one position per coin over both (spec.mjs pxSpec)
//   - strategy.trend.on      -> the slow 4h trend on its own coins (TREND.coins), futures only, with the main strategy's size (spec.mjs stepTrend)
//   - strategy.trial.on      -> Patronos Day Trade Trial instead of the main strategy (next to it with trial.beside), 1 day to 1 minute (trial.mjs): the main strategy, the slow trend and the
//                                Day Trade open nothing new and only look after their open positions. A second cron job calls {trial: true} in the minutes
//                                between, which only looks after the trial
//                                Its entry is a limit order that waits on Binance with its stop next to it (limit.mjs here, lib/limit.js on Vercel)
//   - strategy.learn.on     -> the main strategy opens nothing here: the learning breakout runs in its own function (supabase/functions/week-bot)
//   - strategy.goal.on       -> a one-month try to double a set amount, with Bot 1's rule, one position and its own record, Binance Demo only (spec.mjs goalState)
//   - a position closed by hand on Binance also ends the bot's own paper trade on that coin (sync.mjs)
//   - user_state 'spotDca'   -> SPOT DCA BOT ETH DAN BTC, long-term spot buying and selling on Binance Demo (dca.mjs, runDca), also while the bots above are off
//   - bot_config.strategy null -> the original Patronos Day Trade bot (step.mjs), unchanged
// It saves orders/positions and closed trades, sends Telegram alerts (TELEGRAM_BOT_TOKEN + the user's linked chat) and,
// for accounts in private.bot_binance_owner who turned "Send to Binance" on, posts each step to /api/signal on Vercel with a
// one-time ticket. The Vercel server keeps its own rails: Binance Demo unless both live switches are set there.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { stepSymbol, toCandles, DEFAULT_OPT } from './step.mjs';
import { stepSpec, normSpec, eventText, specCtx, specEngine, slotFree, trialSides, exactRisk, pxSpec, PX, goalSpec, goalState, goalRisk, GOAL, TREND, TRIAL, trialRisk, trialRule, trialOf, trialSolo, trendSpec, stepTrend, TF_MS } from './spec.mjs';
import { stepTrial, trialBest } from './trial.mjs';
import { limitBefore, limitAfter } from './limit.mjs';
import { stepGold, goldRule, GOLD } from './gold.mjs';
import { sendPush, pushText } from './push.mjs';
import { DCA, normDca, dcaView, dcaDecide, dcaNext, dayOf } from './dca.mjs';
import { reached, flatOn, syncFlat, liveOn, beResult } from './sync.mjs';

const BINANCE = 'https://data-api.binance.vision/api/v3/klines';
async function klines(sym: string, interval: string, limit: number) {
  const r = await fetch(`${BINANCE}?symbol=${sym}USDT&interval=${interval}&limit=${limit}`);
  if (!r.ok) throw new Error(`Binance ${sym} ${interval}: ${r.status}`);
  const rows = await r.json();
  return toCandles(rows.slice(0, -1)); // drop the candle that is still forming
}
/* Gold (XAUUSDT) is a futures contract, so it is not on the spot data host. Straight from Binance Futures, else through the Vercel
   server. Gold is never traded on a stand-in price: no candles = no new trade, and Binance still holds the stop and target. */
async function goldKlines(interval: string, limit: number, days: number) {
  try {
    const r = await fetch(`https://fapi.binance.com/fapi/v1/klines?symbol=XAUUSDT&interval=${interval}&limit=${limit}`, { signal: AbortSignal.timeout(6000) });
    if (r.ok) return toCandles((await r.json()).slice(0, -1));
  } catch (_) { /* next source */ }
  const r = await fetch(`${new URL(SIGNAL_URL).origin}/api/klines?symbol=XAUUSDT&market=futures&interval=${interval}&days=${days}`, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`gold ${interval}: ${r.status}`);
  return (await r.json()).candles.map((x: number[]) => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5], tb: x[6] }));
}
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
const TG = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
async function telegram(chat: number | null, text: string | null) {
  if (!TG || !chat || !text) return;
  try { await fetch(`https://api.telegram.org/bot${TG}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(4000),
    body: JSON.stringify({ chat_id: chat, text: text.slice(0, 4000), disable_web_page_preview: true }) }); } catch (_) { /* an alert never blocks the bot */ }
}
const SIGNAL_URL = Deno.env.get('SIGNAL_URL') || 'https://patronos-quant-bot.vercel.app/api/signal';
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function post(db: any, user: string, msg: Record<string, unknown>) {
  const body = JSON.stringify(msg), { data: ticket } = await db.rpc('signal_ticket_new', { u: user, h: await sha(body) });
  if (!ticket) return null;
  return await fetch(SIGNAL_URL, { method: 'POST', headers: { 'content-type': 'application/json', 'x-bot-ticket': ticket }, signal: AbortSignal.timeout(20000), body });
}
async function toBinance(db: any, user: string, msg: Record<string, unknown>) {
  try { const r = await post(db, user, msg); if (!r) return 'refused: this account may not use the Binance keys';
    const j = await r.json().catch(() => ({})); return r.ok ? (j.dryRun ? 'dry run' : j.closed === false ? 'nothing to close' : 'sent') : `refused: ${j.error || r.status}`; }
  catch (e) { return 'unreachable: ' + String((e as Error).message || e); }
}
/* The same for the trial's waiting limit order, with the whole answer (limit.mjs reads it). null = no answer. */
const limitSend = (db: any, user: string) => async (msg: Record<string, unknown>) => { try { const r = await post(db, user, msg); return r ? { code: r.status, body: await r.json().catch(() => ({})) } : { code: 403, body: { error: 'this account may not use the Binance keys' } }; } catch (_) { return null; } };
/* Leverage and margin mode per coin as set on Binance now ({} when it cannot be read: the bot then uses its own setting). */
async function onBinance(db: any, user: string) {
  try { const r = await post(db, user, { action: 'check' }); return (r?.ok && (await r.json()).settings) || {}; } catch (_) { return {}; }
}
/* What is open on Binance now, for the coins the bot still holds on paper (null = could not be read). */
async function openOnBinance(db: any, user: string, market?: string) {
  try { const r = await post(db, user, { action: 'check', ...(market ? { market } : {}) }); return r?.ok ? await r.json() : null; } catch (_) { return null; }
}
/* Phone notifications: every device the user switched on (user_state rows "push:<device>"). Never blocks the bot.
   What the push service answered is logged and kept in the row as `last`, so Settings can show whether a message went out. */
async function phones(db: any, user: string, ev: any, ex: any) {
  const out: unknown[] = [];
  try { const { data } = await db.from('user_state').select('key,value').eq('user_id', user).like('key', 'push:%').limit(5);
    await Promise.all((data || []).map(async (d: any) => { const m = ev.k === 'test' ? { title: 'Patronos', body: d.value?.lang === 'en' ? 'Test from the 24/7 bot. Position messages arrive the same way.' : 'Tes dari bot 24 jam. Pesan posisi masuk dengan cara yang sama.', tag: `test-${ev.t}` } : d.value?.ev?.[ev.k === 'gone' ? 'close' : ev.k] === false ? null : pushText(ev, d.value?.lang, ex); if (!m) return;
      const r: any = await sendPush(d.value, m).catch((e: any) => ({ ok: false, status: 0, gone: false, err: String(e?.message || e).slice(0, 120) }));
      const last = { t: Date.now(), title: m.title, ok: r.ok, status: r.status, ...(r.err ? { err: r.err } : {}) }; out.push({ device: d.key.slice(5, 13), ...last }); console.log('push', JSON.stringify(out[out.length - 1]));
      if (r.gone) await db.from('user_state').delete().eq('user_id', user).eq('key', d.key);
      else await db.from('user_state').update({ value: { ...d.value, last } }).eq('user_id', user).eq('key', d.key).eq('value->>endpoint', d.value.endpoint); })); } catch (e) { console.log('push failed', String((e as Error)?.message || e)); /* the trade is saved either way */ }
  return out;
}
/* SPOT DCA BOT ETH DAN BTC (dca.mjs): its own switch and settings in user_state 'spotDca', next to the futures bots and also while those are off.
   One decision per coin after each daily close (00:00 UTC). A failed order is tried again on the next run; the server places at most one buy and one sell per coin a day. */
async function runDca(db: any) {
  const out: unknown[] = [], day = dayOf(Date.now()) - 1;
  const { data: rows } = await db.from('user_state').select('user_id,value').eq('key', DCA.key).eq('value->>on', 'true').limit(50);
  for (const row of rows || []) try {
    const cfg = normDca(row.value), user = row.user_id, { data: old } = await db.from('bot_state').select('symbol,state').eq('user_id', user).like('symbol', '%' + DCA.suffix);
    const was = Object.fromEntries((old || []).map((x: any) => [x.symbol, x.state])), todo = DCA.coins.filter((s) => was[s + DCA.suffix]?.day !== day); if (!todo.length) continue;
    const r = await post(db, user, { action: 'dca_check', market: 'spot' }), acc = r?.ok ? await r.json() : null;
    if (!acc) { out.push({ user: user.slice(0, 8), dca: `Binance not read: ${r ? (await r.json().catch(() => ({}))).error || r.status : 'no access'}` }); continue; }
    let cash = Math.min(acc.free, cfg.pot + DCA.coins.reduce((a, s) => a + acc.coins[s].got - acc.coins[s].spent, 0));
    for (const s of todo) {
      const key = s + DCA.suffix, st = was[key] || {}, d = await klines(s, '1d', DCA.days), v = dcaView(d); if (!v || dayOf(v.t) !== day) { out.push({ dca: `${s}: daily candle not there yet` }); continue; }
      const x = dcaDecide(v, acc.coins[s], cash, cfg, st), view = { ...v, k: x.k, why: x.why }; let next: any = { ...dcaNext(x, day, st), view, err: null }, sent: any = null;
      if (x.k === 'buy' || x.k === 'sell') {
        const p = await post(db, user, { action: 'dca_' + x.k, market: 'spot', symbol: s, day: day + 1, ...(x.k === 'buy' ? { usd: x.usd } : { pct: x.pct }) }).catch((e) => ({ ok: false, status: 0, json: async () => ({ error: String(e?.message || e) }) })), j = await p?.json().catch(() => ({}));
        if (p?.ok && j.qty > 0) { sent = { t: Date.now(), k: x.k, why: x.why, qty: j.qty, px: j.price, usd: j.quote }; next.log = [sent, ...(st.log || [])].slice(0, 60); if (x.k === 'buy') cash -= j.quote; }
        else next = { ...st, view, err: { t: Date.now(), k: x.k, msg: String(j?.dryRun ? 'dry run' : j?.error || p?.status || 'no access').slice(0, 200) } }; // the day stays open: tried again on the next run
      }
      await db.from('bot_state').upsert({ user_id: user, symbol: key, state: next, updated_at: new Date().toISOString() });
      if (sent) await phones(db, user, { ...sent, k: 'dca', side: sent.k, sym: s }, {});
      out.push({ user: user.slice(0, 8), dca: `${s} ${x.k} (${x.why})${next.err ? ': ' + next.err.msg : ''}` });
    }
  } catch (e) { out.push({ dca: 'error: ' + String((e as Error)?.message || e) }); }
  if (out.length) console.log('dca', JSON.stringify(out)); return out;
}
/* The risk settings of the 30m breakout that differ from the server's own limits. The server follows them on Binance Demo only (FREE in api/signal.js). */
function ownRules(spec: any, px = false, goalUsd = 0, lossUsd = 0, trial = false, trialLost = 0) {
  if (goalUsd > 0) return { goal: true, rules: { lossUsd: goalUsd, dayPct: 0, weekPct: 0 } }; // the try stops at its own floor; the server refuses it with real money
  if (!spec || specEngine(spec) !== 'breakout') return {};
  const L = spec.limits, r: any = {};
  // the server counts losing trades over the whole account: the trial's own count is kept in stepTrial, and its losses are added on top for the main strategy
  if (trial) { r.lossUsd = lossUsd || spec.trial.usd; r.noExtra = true; if (L.dayPct !== 3) r.dayPct = L.dayPct; if (L.weekPct !== 6) r.weekPct = L.weekPct; return { rules: r }; }
  if (px) { if (spec.px.usd) r.lossUsd = spec.px.usd; else r.lossPct = spec.px.pct; }
  else if (spec.size.cap && lossUsd > 0) r.lossUsd = lossUsd; // already the smaller of margin x leverage and the dollar cap
  else if (exactRisk(spec)) { if (spec.size.usd) r.lossUsd = spec.size.usd; else r.lossPct = spec.size.maxPct; }
  if (L.losses < 20) r.dayLosses = Math.min(19, L.losses + trialLost); if (L.dayPct !== 3) r.dayPct = L.dayPct; if (L.weekPct !== 6) r.weekPct = L.weekPct;
  return Object.keys(r).length ? { rules: r } : {};
}
/* One bot event -> the matching /api/signal call. */
function signalFor(ev: any, sym: string, lev: number, marginType: string, maxRiskPct: number, rules: any = {}) {
  if (ev.k === 'fill') { const dist = Math.abs(ev.px - ev.sl) / ev.px; if (!(dist > 0)) return null;
    return { symbol: sym, action: ev.dir > 0 ? 'buy' : 'sell', sl: ev.sl, tp: ev.tp ?? undefined, ...(ev.tpPart ? { tpPart: ev.tpPart } : {}), marginUsd: +(ev.riskUsd / dist / lev).toFixed(4), leverage: lev, marginType, maxRiskPct, ...rules, id: `bot-${sym}-${ev.t}` }; }
  if (ev.k === 'partial' && ev.run) return { symbol: sym, action: 'move_stop', sl: ev.sl, id: `bot-${sym}-${ev.t}-tp1` }; // Binance holds a target for that half since the entry, so only the stop moves
  if (ev.k === 'partial') return { symbol: sym, action: 'reduce', pct: ev.pct, id: `bot-${sym}-${ev.t}-tp1` };
  if (ev.k === 'stop') return { symbol: sym, action: 'move_stop', sl: ev.sl, id: `bot-${sym}-${ev.t}-sl` };
  if (ev.k === 'close') return { symbol: sym, action: 'close', id: `bot-${sym}-${ev.t}-close` };
  return null;
}

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  // The caller must know the random secret kept in private.bot_secret (pg_cron reads it from there).
  const given = req.headers.get('x-cron-secret') || '';
  const { data: ok } = given ? await db.rpc('bot_cron_check', { s: given }) : { data: false };
  if (ok !== true) return json({ error: 'forbidden' }, 403);
  const ask = await req.json().catch(() => ({})); // {testPush: <user id>}: one test notification to that user's phones, nothing else
  if (ask?.testPush) return json({ ok: true, push: await phones(db, String(ask.testPush), { k: 'test', t: Date.now() }, {}) });
  if (ask?.dca === true) return json({ ok: true, dca: await runDca(db) }); // only the Spot DCA bot
  if (ask?.limitTest) { // {limitTest: 'XRP', fill?: true}: one tiny waiting order on Binance Demo and back, to see what Binance accepts (lib/limit.js probe)
    const { data: u } = await db.from('bot_config').select('user_id').eq('enabled', true).eq('binance', true).limit(1), r = u?.[0] ? await post(db, u[0].user_id, { action: 'limit_probe', symbol: String(ask.limitTest), fill: ask.fill === true }) : null;
    return json({ status: r?.status ?? null, out: r ? await r.json().catch(() => null) : null });
  }
  const dcaRun = ask?.trial === true ? null : runDca(db).catch((e) => [{ dca: String(e?.message || e) }]); // next to the main run, which never waits for it before trading
  const { data: rows, error } = await db.from('bot_config').select('*').eq('enabled', true).limit(500);
  if (error) { await dcaRun; return json({ error: error.message }, 500); }
  // a waiting limit order of an account that was switched off is taken away; when it filled in the meantime, the position stays with its stop
  const { data: lims } = await db.from('bot_state').select('user_id,symbol,state').like('symbol', '%' + TRIAL.suffix).not('state->lim', 'is', null);
  for (const x of lims || []) if (!rows?.some((c: any) => c.user_id === x.user_id && c.strategy)) try {
    const { data: o } = await db.from('bot_config').select('strategy').eq('user_id', x.user_id).limit(1);
    const q = await limitBefore(x.state, limitSend(db, x.user_id), trialRule(normSpec(o?.[0]?.strategy).trial), Date.now(), true); if (q.st === x.state) continue;
    await db.from('bot_state').update({ state: q.st, updated_at: new Date().toISOString() }).eq('user_id', x.user_id).eq('symbol', x.symbol); for (const e of q.events) await phones(db, x.user_id, e, { fut: 'sent' });
  } catch (e) { console.log('limit left', String((e as Error)?.message || e)); }
  const only = ask?.trial === true; let cfgs = rows; // the minutes between: only accounts that run the trial or still hold one of its positions
  if (only) { const { data: h } = await db.from('bot_state').select('user_id').like('symbol', '%' + TRIAL.suffix).not('state->pos', 'is', null).neq('state->>pos', 'null'); cfgs = (rows || []).filter((c: any) => normSpec(c.strategy).trial.on || [...(h || []), ...(lims || [])].some((x: any) => x.user_id === c.user_id)); }
  if (!cfgs?.length) return json({ ok: true, users: 0, dca: await dcaRun });

  // candles once per coin and timeframe: 1m/5m/15m entries, 15m, 30m or 1h context (1000 bars: EMA 200 and 4h trend need history)
  const need = new Set<string>();
  if (!only) for (const c of cfgs) { const p = c.strategy ? normSpec(c.strategy) : null; for (const s of c.symbols as string[]) { need.add(`${s}|${p ? p.tf : '5m'}`); need.add(`${s}|${p ? specCtx(p) : '1h'}`); if (p?.px.on) { need.add(`${s}|5m`); need.add(`${s}|1h`); } if (p?.goal.on) need.add(`${s}|30m`); } }
  const candles: Record<string, any[] | { err: string }> = {};
  await Promise.all([...need].map(async (k) => { const [s, tf] = k.split('|');
    try { candles[k] = await klines(s, tf, tf === '1h' || tf === '30m' || tf === '15m' ? 1000 : 401); } catch (e) { candles[k] = { err: String((e as Error).message || e) }; } }));
  let gold: any = null;
  if (!only && cfgs.some((c) => c.strategy?.gold?.on === true)) try { const [m5, h2] = await Promise.all([goldKlines('5m', 401, 2), goldKlines('2h', 1500, 124)]); gold = { m5, h2 }; } catch (e) { gold = { err: String((e as Error).message || e) }; }

  const report: unknown[] = [];
  for (const cfg of cfgs) {
    const notes: string[] = [];
    try {
      const { data: tr } = await db.from('bot_trades').select('symbol,opened_at,closed_at,r,pnl,why').eq('user_id', cfg.user_id).order('closed_at', { ascending: false }).limit(5000);
      const isPt = (x: any) => String(x.why || '').endsWith(TRIAL.tag), isGo = (x: any) => String(x.why || '').endsWith(GOAL.tag), realized = (tr || []).filter((x) => !isGo(x)).reduce((s, x) => s + Number(x.pnl), 0);
      const equity = Number(cfg.capital) + realized;
      const recent = (tr || []).filter((x) => x.symbol !== GOLD.sym && !isGo(x) && !String(x.why || '').endsWith(TREND.tag) && !isPt(x) && Date.parse(x.closed_at) > Date.now() - 2 * 864e5).map((x) => ({ t: Date.parse(x.closed_at), R: Number(x.r), why: String(x.why || '') }));
      const history = recent.filter((x) => !x.why.endsWith(PX.tag)), historyPx = recent.filter((x) => x.why.endsWith(PX.tag)); // each strategy has its own limits a day
      const historyPt = (tr || []).filter((x) => isPt(x) && Date.parse(x.closed_at) > Date.now() - 2 * 864e5).map((x) => ({ t: Date.parse(x.closed_at), R: Number(x.r), why: String(x.why) }));
      const riskUsd = Math.max(0, equity * Number(cfg.risk_pct) / 100);
      const { data: states } = await db.from('bot_state').select('symbol,state').eq('user_id', cfg.user_id);
      const spec = cfg.strategy ? normSpec(cfg.strategy) : null;
      const solo = trialSolo(spec); // the trial in place of the main strategy; with trial.beside both open positions
      const toEx = cfg.binance === true;
      const toSpot = toEx && (spec ? spec.spot : true);
      const set: any = toEx && spec?.fut.follow ? await onBinance(db, cfg.user_id) : {};
      const now: Record<string, any> = Object.fromEntries((states || []).map((x) => [x.symbol, x.state])); // each coin's latest state, for the limit on open positions
      const held: { s: string; key: string; st: any; tfMs: number; spot: boolean }[] = []; // paper trades still open after this run, to compare with Binance
      const mode = toEx ? 'Paper + Binance' : 'Paper';
      // the Day Trade comes after the main strategy; switched off, it still looks after a position it has open
      // the one-month try goes first, so the main strategy does not take the coin on the same signal; ended or switched off, it still looks after its open position
      const goTr = (tr || []).filter(isGo).map((x) => ({ why: x.why, opened: Date.parse(x.opened_at), pnl: Number(x.pnl) })), goNow = () => goalState(spec!.goal, goTr, Date.now());
      const goCoins = spec ? [...new Set([...(spec.goal.on ? cfg.symbols as string[] : []), ...Object.keys(now).filter((k) => k.endsWith(GOAL.suffix) && now[k]?.pos).map((k) => k.slice(0, -GOAL.suffix.length))])] : [];
      if (goCoins.some((s) => !candles[`${s}|5m`] || !candles[`${s}|30m`])) await Promise.all(goCoins.flatMap((s) => ['5m', '30m'].map(async (tf) => { try { candles[`${s}|${tf}`] ??= await klines(s, tf, tf === '30m' ? 1000 : 401); } catch (e) { candles[`${s}|${tf}`] = { err: String((e as Error).message || e) }; } })));
      // the slow trend trades its own coins; switched off, it still looks after its open positions
      const trCoins = spec ? [...new Set([...(spec.trend.on && !solo ? TREND.coins : []), ...Object.keys(now).filter((k) => k.endsWith(TREND.suffix) && now[k]?.pos).map((k) => k.slice(0, -TREND.suffix.length))])] : [];
      await Promise.all(trCoins.flatMap((s) => ['5m', '4h'].map(async (tf) => { try { candles[`${s}|${tf}`] ??= await klines(s, tf, tf === '4h' ? 500 : 401); } catch (e) { candles[`${s}|${tf}`] = { err: String((e as Error).message || e) }; } })));
      // the Day Trade Trial reads five charts per coin; switched off, it still looks after its open positions
      const ptCoins = spec ? [...new Set([...(spec.trial.on ? TRIAL.coins : []), ...Object.keys(now).filter((k) => k.endsWith(TRIAL.suffix) && (now[k]?.pos || now[k]?.lim)).map((k) => k.slice(0, -TRIAL.suffix.length))])] : [];
      await Promise.all(ptCoins.flatMap((s) => [['1m', 1000], ['15m', 1000], ['1h', 1000], ['4h', 500], ['1d', 400]].map(async ([tf, n]) => { const k = `${s}|${tf}`; if (Array.isArray(candles[k]) && candles[k].length >= Number(n) - 1) return; try { candles[k] = await klines(s, tf as string, n as number); } catch (e) { candles[k] = { err: String((e as Error).message || e) }; } })));
      const m15s = Object.fromEntries(TRIAL.coins.map((s) => [s, candles[`${s}|15m`]])), bests = new Map(); // the trial buys only the strongest coin and sells only the weakest
      const best = (t: number) => { const k = Math.floor(t / 9e5); if (!bests.has(k)) bests.set(k, Object.values(m15s).every(Array.isArray) ? trialBest(m15s as any, t) : null); return bests.get(k); };
      const pxOpen = (k: string) => !!now[k + PX.suffix]?.pos, pxCoins = spec ? [...new Set([...(spec.px.on && !solo ? cfg.symbols as string[] : []), ...Object.keys(now).filter((k) => k.endsWith(PX.suffix)).map((k) => k.slice(0, -PX.suffix.length)).filter(pxOpen)])] : [];
      if (pxCoins.some((s) => !candles[`${s}|5m`] || !candles[`${s}|1h`])) await Promise.all(pxCoins.flatMap((s) => ['5m', '1h'].map(async (tf) => { try { candles[`${s}|${tf}`] ??= await klines(s, tf, tf === '1h' ? 1000 : 401); } catch (e) { candles[`${s}|${tf}`] = { err: String((e as Error).message || e) }; } })));
      for (const key of only ? ptCoins.map((k) => k + TRIAL.suffix) : [...goCoins.map((k) => k + GOAL.suffix), ...cfg.symbols as string[], ...pxCoins.map((k) => k + PX.suffix), ...trCoins.map((k) => k + TREND.suffix), ...(spec?.gold.on ? [GOLD.sym] : []), ...ptCoins.map((k) => k + TRIAL.suffix)]) {
        const isPx = key.endsWith(PX.suffix), isGoal = key.endsWith(GOAL.suffix), isTr = key.endsWith(TREND.suffix), isPt2 = key.endsWith(TRIAL.suffix), side = isPx || isGoal || isTr || isPt2, s = side ? key.slice(0, key.indexOf(':')) : key, isGold = s === GOLD.sym, own = isPx ? pxSpec() : isGoal ? goalSpec() : isTr ? trendSpec(spec!) : spec, extra = isPx ? 'Day Trade' : isGoal ? 'Agresif' : isTr ? 'Tren' : isPt2 ? 'Day Trade Trial' : ''; if (isGold && !gold?.m5) { notes.push(`${s}: ${gold?.err || 'no data'}`); continue; }
        const etf = isPt2 ? '1m' : own ? own.tf : '5m', cs = isGold ? gold.m5 : candles[`${s}|${etf}`], h = isGold ? gold.h2 : candles[`${s}|${isPt2 ? '15m' : isTr ? '4h' : own ? specCtx(own) : '1h'}`];
        if (!Array.isArray(cs) || !Array.isArray(h)) { notes.push(`${key}: ${(cs as any)?.err || (h as any)?.err || 'no data'}`); continue; }
        const lev = isGold ? spec!.gold.lev : isPt2 ? trialOf(spec!.trial, s).lev : set[`${s}USDT`]?.leverage || Number(cfg.leverage) || 5, marginType = set[`${s}USDT`]?.marginType || spec?.fut.margin || 'ISOLATED';
        let prev = states?.find((x) => x.symbol === key)?.state || null; const early: any[] = [], said: string[] = [], ptRule = isPt2 ? trialRule(trialOf(spec!.trial, s)) : null, sendLim = limitSend(db, cfg.user_id);
        if (isPt2 && prev?.lim) { const q = await limitBefore(prev, sendLim, ptRule!, Date.now(), !toEx); prev = q.st; early.push(...q.events.map((e: any) => ({ ...e, by: extra }))); if (q.text) said.push(q.text); }
        const free = isGold || isTr || !spec || slotFree(spec, cfg.symbols, now, key, toEx), pxRisk = isPx ? spec!.px.usd || equity * spec!.px.pct / 100 : 0;
        if (isPx && prev?.order && !(free && spec!.px.on && !solo)) prev = { ...prev, order: null }; // the coin was taken while its limit order was waiting
        const go = isGoal ? goNow() : null, tf = isPt2 ? { m15: h, h1: candles[`${s}|1h`], h4: candles[`${s}|4h`], d1: candles[`${s}|1d`] } : null;
        if (tf && ![tf.h1, tf.h4, tf.d1].every(Array.isArray)) { notes.push(`${key}: no higher charts`); continue; }
        const ctx = go ? { riskUsd: 0, marginUsd: 0, lev, riskOf: (e: number, sl: number) => goalRisk(spec!.goal, go.left, e, sl), tradesToday: [], canOpen: spec!.goal.on && spec!.goal.start > 0 && !go.done, slotFree: free, sym: s } : isPt2 ? { riskUsd: 0, riskOf: (e: number, sl: number) => trialRisk(trialOf(spec!.trial, s), e, sl), rr: spec!.trial.rr, best, tradesToday: historyPt, canOpen: spec!.trial.on, slotFree: free, sides: trialSides(spec!, now, key, toEx), sym: s } : isPx ? { riskUsd: pxRisk, marginUsd: 0, lev, maxRiskUsd: pxRisk, tradesToday: historyPx, canOpen: equity > 0 && spec!.px.on && !solo, slotFree: free, sym: s } : { riskUsd, marginUsd: isGold ? spec!.gold.marginUsd : Number(cfg.margin_usd) || 0, lev, maxRiskUsd: equity * (isGold || !spec ? 2 : spec.size.maxPct) / 100, tradesToday: isTr ? [] : history, canOpen: equity > 0 && (isGold || !solo) && (!isTr || spec!.trend.on) && (side || isGold || !spec?.learn.on), slotFree: free, sym: s };
        if (isPt2 && toEx && prev?.pos && !prev.pos.noEx) (ctx as any).live = liveOn(`${s}USDT`, await openOnBinance(db, cfg.user_id), prev.pos.dir); // the stop only goes to the entry while the trade is in profit there
        let closed: any[], st: any, evs: any[] = [], text: string[] = [];
        if (isGold) {
          const r = stepGold(cs, h, prev, { ...ctx, now: Date.now() }, goldRule(spec!.gold.mode)); st = r.st; closed = r.closed; evs = r.events;
          text = evs.map((e: any) => e.k === 'note' ? e.text : `${e.k}${e.why ? ' (' + e.why + ')' : ''}`);
        } else if (isPt2) {
          const r = stepTrial(cs, tf!, prev, { ...ctx, now: Date.now() }, ptRule!); st = r.st;
          closed = r.closed.map((t: any) => ({ ...t, why: t.why + TRIAL.tag })); evs = [...early, ...r.events.map((e: any) => ({ ...e, by: extra }))];
          text = evs.filter((e: any) => e.k !== 'skip').map((e: any) => e.k === 'note' ? e.text : `${e.k}${e.why ? ' (' + e.why + ')' : ''}`);
        } else if (own) {
          // switching engines (or strategies of a different timeframe) starts the coin fresh
          const engine = specEngine(own); if (prev && (prev.engine !== engine || prev.tf !== own.tf)) { if (prev.pos) notes.push(`${s}: open paper position dropped (strategy changed)`); prev = null; }
          const r = isTr ? stepTrend(cs, h, prev, spec!, { ...ctx, now: Date.now() }) : stepSpec(cs, h, prev, own, { ...ctx, now: Date.now() }); st = { ...r.st, engine, tf: own.tf }; closed = r.closed; evs = r.events;
          if (side) { closed = closed.map((t: any) => ({ ...t, why: t.why + (isGoal ? GOAL.tag : isTr ? TREND.tag : PX.tag) })); evs = evs.map((e: any) => ({ ...e, by: extra })); }
          text = evs.filter((e: any) => e.k !== 'skip').map((e: any) => e.k === 'note' ? e.text : `${e.k}${e.why ? ' (' + e.why + ')' : ''}`);
          const skips = evs.filter((e: any) => e.k === 'skip'); if (skips.length) text.push(`skipped: ${skips[skips.length - 1].why}`);
        } else {
          if (prev && (prev.engine === 'spec' || prev.engine === 'breakout')) prev = null;
          const r = stepSymbol(cs, h, prev, ctx, { ...DEFAULT_OPT, anyHour: cfg.any_hour === true }); st = r.st; closed = r.closed; text = r.events;
          evs = closed.map((t: any) => ({ k: 'close', t: t.t, sym: s, dir: t.dir, px: t.exit, R: t.R, pnl: t.pnl, why: t.why }));
        }
        const keep = (x: any) => db.from('bot_state').upsert({ user_id: cfg.user_id, symbol: key, state: x, updated_at: new Date().toISOString() });
        await keep(st);
        if (isPt2 && (st.lim || toEx && st.order && !st.order.lim && !st.order.late)) { // the waiting order on Binance follows the plan
          const t2 = trialOf(spec!.trial, s), how = (o: any) => { const risk = trialRisk(t2, o.entry, o.sl), dist = Math.abs(o.entry - o.sl) / o.entry; return { marginUsd: +(risk / dist / lev).toFixed(4), leverage: lev, marginType, maxRiskPct: spec!.size.maxPct, ...ownRules(spec, false, 0, risk, true) }; };
          const q = await limitAfter(st, s, sendLim, keep, toEx ? how : null, ptRule!, Date.now()); if (q.st !== st) { st = q.st; await keep(st); } evs.push(...q.events.map((e: any) => ({ ...e, by: extra }))); said.push(...q.text);
        }
        text.push(...said);
        if (closed.length) {
          await db.from('bot_trades').upsert(closed.map((t: any) => ({ user_id: cfg.user_id, symbol: s, dir: t.dir, entry: t.entry, exit: t.exit, r: t.R, pnl: t.pnl, why: t.why, conf: t.conf ?? null, mult: t.mult ?? null,
            opened_at: t.opened ? new Date(t.opened).toISOString() : null, closed_at: new Date(t.t).toISOString() })), { onConflict: 'user_id,symbol,closed_at', ignoreDuplicates: true });
          if (isGoal) closed.forEach((t: any) => goTr.push({ why: t.why, opened: t.opened, pnl: t.pnl }));
          else if (isPt2) closed.forEach((t: any) => historyPt.push({ t: t.t, R: t.R, why: t.why }));
          else if (!isGold && !isTr) closed.forEach((t: any) => (isPx ? historyPx : history).push({ t: t.t, R: t.R, why: t.why }));
        }
        // only events from the last 15 minutes go out (a long gap would otherwise replay old ones)
        // ghost: the trade never reached Binance, so its later steps must not touch what is open there (the other strategy's, or the user's own)
        let sent = false, stopOk = false, ghost = prev?.pos?.noEx === true;
        for (const e of evs) {
          if (!(e.t > Date.now() - 15 * 6e4) && !e.onEx) { if (e.k === 'fill') ghost = true; continue; }
          await telegram(cfg.telegram_chat, eventText(e, isGold ? goldRule(spec!.gold.mode) : isPt2 ? TRIAL : own, mode));
          const ex: any = e.onEx ? { fut: 'sent' } : {}, b: any = toEx && !e.onEx && (e.k === 'fill' || !ghost) ? signalFor(e, s, lev, marginType, isGold || !spec ? 2 : isPx ? (spec.px.usd ? 2 : Math.min(2, spec.px.pct)) : spec.size.maxPct, isGold ? {} : ownRules(spec, isPx, isGoal ? e.riskUsd || 1 : 0, e.riskUsd, isPt2, historyPt.filter((x) => x.R < -0.3 && x.t >= Math.floor(Date.now() / 864e5) * 864e5).length)) : null;
          if (b && side) b.id += isGoal ? '-go' : isTr ? '-tr' : isPt2 ? '-pt' : '-dt';
          if (b) { // longs also go to spot (buy only); the two orders do not wait for each other
            const { marginUsd, leverage: _l, marginType: _m, ...sp } = b as any; if (marginUsd) sp.sizeUsd = +Math.min(marginUsd * lev, spec?.spotUsd ?? 500).toFixed(2);
            [ex.fut, ex.spot] = await Promise.all([toBinance(db, cfg.user_id, b), toSpot && !isGold && !side && e.dir > 0 ? toBinance(db, cfg.user_id, { ...sp, market: 'spot', id: b.id + '-spot' }) : '']);
            if (e.k === 'fill') { sent = reached(ex); ghost = !sent; } else if (b.action === 'move_stop') stopOk = ex.fut === 'sent';
            text.push(`Binance ${b.action}: ${ex.fut}${ex.spot ? ' · spot: ' + ex.spot : ''}`);
          }
          if (e.onEx) sent = true, ghost = false; // Binance filled the waiting order itself
          await phones(db, cfg.user_id, e, ex);
        }
        if (isPt2 && toEx && !ghost) { const r = beResult(st, evs, stopOk); if (r !== st) { st = r; await db.from('bot_state').update({ state: st }).eq('user_id', cfg.user_id).eq('symbol', key); } }
        if (isGoal && toEx && st?.pos && evs.some((e: any) => e.k === 'fill') && !sent) { // refused by Binance: the try only counts trades that were really placed
          st = { ...st, pos: null }; await db.from('bot_state').update({ state: st }).eq('user_id', cfg.user_id).eq('symbol', key);
        } else if (st?.pos && evs.some((e: any) => e.k === 'fill') && !sent) { // never reached Binance: paper only, so there is nothing to compare
          st = { ...st, pos: { ...st.pos, noEx: true } }; await db.from('bot_state').update({ state: st }).eq('user_id', cfg.user_id).eq('symbol', key);
        } else if (toEx && st?.pos && !st.pos.noEx) held.push({ s, key, st, by: side ? extra : '', tfMs: TF_MS[etf as '5m'], spot: toSpot && !isGold && !side && st.pos.dir > 0 });
        now[key] = st;
        if (text.length) notes.push(`${extra ? s + ' ' + extra : s}: ${text.slice(-3).join(', ')}`);
      }
      // closed by hand on Binance: let go of the paper trade, so the bot looks for a new setup on that coin
      if (held.length) {
        const [fut, spot] = await Promise.all([openOnBinance(db, cfg.user_id), held.some((x) => x.spot) ? openOnBinance(db, cfg.user_id, 'spot') : null]);
        for (const x of held) {
          const r = syncFlat(x.st, flatOn(`${x.s}USDT`, fut, spot, x.spot), Date.now(), x.tfMs); if (!r.changed) continue;
          await db.from('bot_state').update({ state: r.st, updated_at: new Date().toISOString() }).eq('user_id', cfg.user_id).eq('symbol', x.key);
          if (r.dropped) { notes.push(`${x.s}: closed on Binance, looking for a new setup`); console.log('closed on Binance', x.s);
            await phones(db, cfg.user_id, { k: 'gone', t: Date.now(), sym: x.s, dir: x.st.pos.dir, ...(x.by ? { by: x.by } : {}) }, {}); }
        }
      }
    } catch (e) { notes.push('error: ' + String((e as Error).message || e)); }
    if (only) { report.push({ user: String(cfg.user_id).slice(0, 8), note: notes.join(' · ').slice(0, 300) }); continue; } // the main run writes the note
    const note = (notes.join(' · ') || 'Checked, no new setup').slice(0, 500);
    await db.from('bot_config').update({ last_run: new Date().toISOString(), last_note: note }).eq('user_id', cfg.user_id);
    report.push({ user: String(cfg.user_id).slice(0, 8), note });
  }
  return json({ ok: true, users: cfgs.length, report, dca: await dcaRun });
});
