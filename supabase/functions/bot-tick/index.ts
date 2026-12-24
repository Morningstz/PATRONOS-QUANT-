// Patronos 24/7 server bot (paper, optionally mirrored to the owner's Binance). Called every 5 minutes by pg_cron
// (see supabase/migrations/*_bot_cron.sql). For each user with the server bot on:
//   - bot_config.strategy set  -> that user's own strategy from the builder (spec.mjs stepSpec: filters, partial TP, trailing, confidence sizing)
//   - strategy.gold.on       -> gold (XAUUSDT futures) as well, with its own strategy and size (gold.mjs); its trades do not use up the coins' daily limit
//   - strategy.px.on         -> the Day Trade at the New York open next to the 30m breakout, futures only; one position per coin over both (spec.mjs pxSpec)
//   - strategy.trend.on      -> the slow 4h trend on its own coins (TREND.coins), futures only, with the main strategy's size (spec.mjs stepTrend)
//   - strategy.goal.on       -> a one-month try to double a set amount, with Bot 1's rule, one position and its own record, Binance Demo only (spec.mjs goalState)
//   - a position closed by hand on Binance also ends the bot's own paper trade on that coin (sync.mjs)
//   - bot_config.strategy null -> the original Patronos Day Trade bot (step.mjs), unchanged
// It saves orders/positions and closed trades, sends Telegram alerts (TELEGRAM_BOT_TOKEN + the user's linked chat) and,
// for accounts in private.bot_binance_owner who turned "Send to Binance" on, posts each step to /api/signal on Vercel with a
// one-time ticket. The Vercel server keeps its own rails: Binance Demo unless both live switches are set there.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { stepSymbol, toCandles, DEFAULT_OPT } from './step.mjs';
import { stepSpec, normSpec, eventText, specCtx, specEngine, slotFree, exactRisk, pxSpec, PX, goalSpec, goalState, goalRisk, GOAL, TREND, trendSpec, stepTrend, TF_MS } from './spec.mjs';
import { stepGold, goldRule, GOLD } from './gold.mjs';
import { sendPush, pushText } from './push.mjs';
import { reached, flatOn, syncFlat } from './sync.mjs';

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
/* The risk settings of the 30m breakout that differ from the server's own limits. The server follows them on Binance Demo only (FREE in api/signal.js). */
function ownRules(spec: any, px = false, goalUsd = 0, lossUsd = 0) {
  if (goalUsd > 0) return { goal: true, rules: { lossUsd: goalUsd, dayPct: 0, weekPct: 0 } }; // the try stops at its own floor; the server refuses it with real money
  if (!spec || specEngine(spec) !== 'breakout') return {};
  const L = spec.limits, r: any = {};
  if (px) { if (spec.px.usd) r.lossUsd = spec.px.usd; else r.lossPct = spec.px.pct; }
  else if (spec.size.cap && lossUsd > 0) r.lossUsd = lossUsd; // already the smaller of margin x leverage and the dollar cap
  else if (exactRisk(spec)) { if (spec.size.usd) r.lossUsd = spec.size.usd; else r.lossPct = spec.size.maxPct; }
  if (L.losses < 20) r.dayLosses = L.losses; if (L.dayPct !== 3) r.dayPct = L.dayPct; if (L.weekPct !== 6) r.weekPct = L.weekPct;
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
  const { data: cfgs, error } = await db.from('bot_config').select('*').eq('enabled', true).limit(500);
  if (error) return json({ error: error.message }, 500);
  if (!cfgs?.length) return json({ ok: true, users: 0 });

  // candles once per coin and timeframe: 1m/5m/15m entries, 15m, 30m or 1h context (1000 bars: EMA 200 and 4h trend need history)
  const need = new Set<string>();
  for (const c of cfgs) { const p = c.strategy ? normSpec(c.strategy) : null; for (const s of c.symbols as string[]) { need.add(`${s}|${p ? p.tf : '5m'}`); need.add(`${s}|${p ? specCtx(p) : '1h'}`); if (p?.px.on) { need.add(`${s}|5m`); need.add(`${s}|1h`); } if (p?.goal.on) need.add(`${s}|30m`); } }
  const candles: Record<string, any[] | { err: string }> = {};
  await Promise.all([...need].map(async (k) => { const [s, tf] = k.split('|');
    try { candles[k] = await klines(s, tf, tf === '1h' || tf === '30m' || tf === '15m' ? 1000 : 401); } catch (e) { candles[k] = { err: String((e as Error).message || e) }; } }));
  let gold: any = null;
  if (cfgs.some((c) => c.strategy?.gold?.on === true)) try { const [m5, h2] = await Promise.all([goldKlines('5m', 401, 2), goldKlines('2h', 1500, 124)]); gold = { m5, h2 }; } catch (e) { gold = { err: String((e as Error).message || e) }; }

  const report: unknown[] = [];
  for (const cfg of cfgs) {
    const notes: string[] = [];
    try {
      const { data: tr } = await db.from('bot_trades').select('symbol,opened_at,closed_at,r,pnl,why').eq('user_id', cfg.user_id).order('closed_at', { ascending: false }).limit(5000);
      const isGo = (x: any) => String(x.why || '').endsWith(GOAL.tag), realized = (tr || []).filter((x) => !isGo(x)).reduce((s, x) => s + Number(x.pnl), 0);
      const equity = Number(cfg.capital) + realized;
      const recent = (tr || []).filter((x) => x.symbol !== GOLD.sym && !isGo(x) && !String(x.why || '').endsWith(TREND.tag) && Date.parse(x.closed_at) > Date.now() - 2 * 864e5).map((x) => ({ t: Date.parse(x.closed_at), R: Number(x.r), why: String(x.why || '') }));
      const history = recent.filter((x) => !x.why.endsWith(PX.tag)), historyPx = recent.filter((x) => x.why.endsWith(PX.tag)); // each strategy has its own limits a day
      const riskUsd = Math.max(0, equity * Number(cfg.risk_pct) / 100);
      const { data: states } = await db.from('bot_state').select('symbol,state').eq('user_id', cfg.user_id);
      const spec = cfg.strategy ? normSpec(cfg.strategy) : null;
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
      const trCoins = spec ? [...new Set([...(spec.trend.on ? TREND.coins : []), ...Object.keys(now).filter((k) => k.endsWith(TREND.suffix) && now[k]?.pos).map((k) => k.slice(0, -TREND.suffix.length))])] : [];
      await Promise.all(trCoins.flatMap((s) => ['5m', '4h'].map(async (tf) => { try { candles[`${s}|${tf}`] ??= await klines(s, tf, tf === '4h' ? 500 : 401); } catch (e) { candles[`${s}|${tf}`] = { err: String((e as Error).message || e) }; } })));
      const pxOpen = (k: string) => !!now[k + PX.suffix]?.pos, pxCoins = spec ? [...new Set([...(spec.px.on ? cfg.symbols as string[] : []), ...Object.keys(now).filter((k) => k.endsWith(PX.suffix)).map((k) => k.slice(0, -PX.suffix.length)).filter(pxOpen)])] : [];
      if (pxCoins.some((s) => !candles[`${s}|5m`] || !candles[`${s}|1h`])) await Promise.all(pxCoins.flatMap((s) => ['5m', '1h'].map(async (tf) => { try { candles[`${s}|${tf}`] ??= await klines(s, tf, tf === '1h' ? 1000 : 401); } catch (e) { candles[`${s}|${tf}`] = { err: String((e as Error).message || e) }; } })));
      for (const key of [...goCoins.map((k) => k + GOAL.suffix), ...cfg.symbols as string[], ...pxCoins.map((k) => k + PX.suffix), ...trCoins.map((k) => k + TREND.suffix), ...(spec?.gold.on ? [GOLD.sym] : [])]) {
        const isPx = key.endsWith(PX.suffix), isGoal = key.endsWith(GOAL.suffix), isTr = key.endsWith(TREND.suffix), side = isPx || isGoal || isTr, s = side ? key.slice(0, key.indexOf(':')) : key, isGold = s === GOLD.sym, own = isPx ? pxSpec() : isGoal ? goalSpec() : isTr ? trendSpec(spec!) : spec, extra = isPx ? 'Day Trade' : isGoal ? 'Agresif' : isTr ? 'Tren' : ''; if (isGold && !gold?.m5) { notes.push(`${s}: ${gold?.err || 'no data'}`); continue; }
        const etf = own ? own.tf : '5m', cs = isGold ? gold.m5 : candles[`${s}|${etf}`], h = isGold ? gold.h2 : candles[`${s}|${isTr ? '4h' : own ? specCtx(own) : '1h'}`];
        if (!Array.isArray(cs) || !Array.isArray(h)) { notes.push(`${key}: ${(cs as any)?.err || (h as any)?.err || 'no data'}`); continue; }
        const lev = isGold ? spec!.gold.lev : set[`${s}USDT`]?.leverage || Number(cfg.leverage) || 5, marginType = set[`${s}USDT`]?.marginType || spec?.fut.margin || 'ISOLATED';
        let prev = states?.find((x) => x.symbol === key)?.state || null;
        const free = isGold || isTr || !spec || slotFree(spec, cfg.symbols, now, key, toEx), pxRisk = isPx ? spec!.px.usd || equity * spec!.px.pct / 100 : 0;
        if (isPx && prev?.order && !(free && spec!.px.on)) prev = { ...prev, order: null }; // the coin was taken while its limit order was waiting
        const go = isGoal ? goNow() : null;
        const ctx = go ? { riskUsd: 0, marginUsd: 0, lev, riskOf: (e: number, sl: number) => goalRisk(spec!.goal, go.left, e, sl), tradesToday: [], canOpen: spec!.goal.on && spec!.goal.start > 0 && !go.done, slotFree: free, sym: s } : isPx ? { riskUsd: pxRisk, marginUsd: 0, lev, maxRiskUsd: pxRisk, tradesToday: historyPx, canOpen: equity > 0 && spec!.px.on, slotFree: free, sym: s } : { riskUsd, marginUsd: isGold ? spec!.gold.marginUsd : Number(cfg.margin_usd) || 0, lev, maxRiskUsd: equity * (isGold || !spec ? 2 : spec.size.maxPct) / 100, tradesToday: isTr ? [] : history, canOpen: equity > 0 && (!isTr || spec!.trend.on), slotFree: free, sym: s };
        let closed: any[], st: any, evs: any[] = [], text: string[] = [];
        if (isGold) {
          const r = stepGold(cs, h, prev, { ...ctx, now: Date.now() }, goldRule(spec!.gold.mode)); st = r.st; closed = r.closed; evs = r.events;
          text = evs.map((e: any) => e.k === 'note' ? e.text : `${e.k}${e.why ? ' (' + e.why + ')' : ''}`);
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
        await db.from('bot_state').upsert({ user_id: cfg.user_id, symbol: key, state: st, updated_at: new Date().toISOString() });
        if (closed.length) {
          await db.from('bot_trades').upsert(closed.map((t: any) => ({ user_id: cfg.user_id, symbol: s, dir: t.dir, entry: t.entry, exit: t.exit, r: t.R, pnl: t.pnl, why: t.why, conf: t.conf ?? null, mult: t.mult ?? null,
            opened_at: t.opened ? new Date(t.opened).toISOString() : null, closed_at: new Date(t.t).toISOString() })), { onConflict: 'user_id,symbol,closed_at', ignoreDuplicates: true });
          if (isGoal) closed.forEach((t: any) => goTr.push({ why: t.why, opened: t.opened, pnl: t.pnl }));
          else if (!isGold && !isTr) closed.forEach((t: any) => (isPx ? historyPx : history).push({ t: t.t, R: t.R, why: t.why }));
        }
        // only events from the last 15 minutes go out (a long gap would otherwise replay old ones)
        // ghost: the trade never reached Binance, so its later steps must not touch what is open there (the other strategy's, or the user's own)
        let sent = false, ghost = prev?.pos?.noEx === true;
        for (const e of evs) {
          if (!(e.t > Date.now() - 15 * 6e4)) { if (e.k === 'fill') ghost = true; continue; }
          await telegram(cfg.telegram_chat, eventText(e, isGold ? goldRule(spec!.gold.mode) : own, mode));
          const ex: any = {}, b: any = toEx && (e.k === 'fill' || !ghost) ? signalFor(e, s, lev, marginType, isGold || !spec ? 2 : isPx ? (spec.px.usd ? 2 : Math.min(2, spec.px.pct)) : spec.size.maxPct, isGold ? {} : ownRules(spec, isPx, isGoal ? e.riskUsd || 1 : 0, e.riskUsd)) : null;
          if (b && side) b.id += isGoal ? '-go' : isTr ? '-tr' : '-dt';
          if (b) { // longs also go to spot (buy only); the two orders do not wait for each other
            const { marginUsd, leverage: _l, marginType: _m, ...sp } = b as any; if (marginUsd) sp.sizeUsd = +Math.min(marginUsd * lev, spec?.spotUsd ?? 500).toFixed(2);
            [ex.fut, ex.spot] = await Promise.all([toBinance(db, cfg.user_id, b), toSpot && !isGold && !side && e.dir > 0 ? toBinance(db, cfg.user_id, { ...sp, market: 'spot', id: b.id + '-spot' }) : '']);
            if (e.k === 'fill') { sent = reached(ex); ghost = !sent; }
            text.push(`Binance ${b.action}: ${ex.fut}${ex.spot ? ' · spot: ' + ex.spot : ''}`);
          }
          await phones(db, cfg.user_id, e, ex);
        }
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
    const note = (notes.join(' · ') || 'Checked, no new setup').slice(0, 500);
    await db.from('bot_config').update({ last_run: new Date().toISOString(), last_note: note }).eq('user_id', cfg.user_id);
    report.push({ user: String(cfg.user_id).slice(0, 8), note });
  }
  return json({ ok: true, users: cfgs.length, report });
});
