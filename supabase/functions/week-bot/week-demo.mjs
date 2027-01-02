// The same week bot with its orders on Binance Demo. The rules stay in week.mjs; here Binance has the last word: entry price, size, what is still open and what a closed trade paid.
// Every order takes its stop and its target with it, so they work while this is not running. Orders go through /api/signal (send), which refuses them with real-money keys.
import { equity, plan, dayStop, verdict, finish, WEEK } from './week.mjs';
export const LEV = 50, ROOM = 8; // leverage asked (Binance may allow less; the loss at the stop is the same), and entries in one run
const sent = r => r && r.code < 300 && r.body && !r.body.dryRun, sym = c => c + 'USDT';
/* What Binance says about the trades we hold. A trade that is gone is booked with what it really paid, fees and funding included. */
export function reconcile(S, chk, hist, px, t) {
  const ev = []; for (const p of [...S.pos]) { const b = (chk.open || []).find(x => x.symbol === sym(p.c) && x.amt * p.dir > 0);
    if (b) { p.flat = 0; p.unsure = false; if (b.entry > 0) { p.e = b.entry; p.r = Math.max(Math.abs(p.e - p.stop0), p.e * 1e-4); p.q = Math.max(p.q || 0, Math.abs(b.amt)); p.usd = p.q * p.r; p.dust = Math.abs(b.amt) < p.q * .05; } p.last = px[p.c] = b.entry + b.pnl / b.amt; p.pnl = +b.pnl.toFixed(2); continue; }
    const l = (hist || []).filter(x => x.symbol === sym(p.c) && x.time >= p.at - 6e4); if (!l.length && (p.flat = (p.flat || 0) + 1) < 3) continue; // the list on Binance can lag a little
    const usd = l.length ? l.reduce((a, x) => a + x.pnl, 0) : p.unsure ? 0 : p.pnl || 0, R = usd / p.usd; S.pos = S.pos.filter(q => q !== p); S.cash += usd;
    const x = { c: p.c, dir: p.dir, tf: p.tf, rule: p.rule, e: p.e, t0: p.t0, t1: l.length ? Math.max(...l.map(z => z.time)) : t, R: +R.toFixed(3), usd: +usd.toFixed(2), risk: +p.usd.toFixed(2), p: p.p, why: p.closing || (R > 3 ? 'target' : R < -.7 ? 'stop' : 'hand'), ...(l.length ? {} : { guess: true }) };
    if (!(p.unsure && !l.length)) { S.trades.unshift(x); S.trades.length = Math.min(S.trades.length, 200); ev.push({ k: 'close', ...x }); } }
  return ev; }
/* The look between two runs, once a minute: books only what is gone on Binance, so the message does not wait for the next quarter hour. It never opens, closes or moves anything.
   A trade whose result is not in Binance's list yet, or came in the last ten seconds (the rest may follow), waits for the next look. */
export async function look(S, { send, t, px = {} }) {
  if (!S.pos?.length) return { ev: [] }; const r = await send({ action: 'check', learn: true, coins: S.pos.map(p => sym(p.c)) });
  if (!sent(r) || !r.body.ok || !Array.isArray(r.body.open)) return { ev: [], err: 'Binance not read: ' + (r?.body?.error || r?.code || 'no answer') }; if (r.body.testnet !== true) return { ev: [], err: 'not Binance Demo' };
  const gone = S.pos.filter(p => !r.body.open.some(x => x.symbol === sym(p.c) && x.amt * p.dir > 0)); if (!gone.length) return { ev: [] };
  const h = await send({ action: 'check', history: true }), l = (sent(h) && h.body.trades) || [], ready = gone.filter(p => { const x = l.filter(z => z.symbol === sym(p.c) && z.time >= p.at - 6e4); return x.length && Math.max(...x.map(z => z.time)) <= t - 1e4; });
  if (!ready.length) return { ev: [] }; const rest = S.pos.filter(p => !ready.includes(p)); S.pos = ready; const ev = reconcile(S, r.body, l, px, t); S.pos = [...rest, ...S.pos]; return { ev };
}
export async function demo(S, C, { send, ideas, px, t, coins, skip = new Set(), late = false, keep = async () => {}, now = Date.now }) {
  const ask = () => send({ action: 'check', learn: true, coins: coins.map(sym) }), r = await ask(), ev = [];
  if (!sent(r) || !r.body.ok) return { ev, err: 'Binance not read: ' + (r?.body?.error || r?.code || 'no answer') }; if (r.body.testnet !== true) return { ev, err: 'not Binance Demo' };
  let chk = r.body; if (!S.base || S.over && t >= S.t0 + WEEK && !S.pos.length) { const again = !!S.base; if (again) { S.round++; ev.push({ k: 'round', n: S.round, usd: chk.wallet }); } else S.first = chk.wallet; S.cash = S.base = chk.wallet; S.t0 = t; S.over = null; S.day = null; }
  const book = async () => { const gone = S.pos.some(p => !(chk.open || []).some(x => x.symbol === sym(p.c) && x.amt * p.dir > 0)), h = gone ? await send({ action: 'check', history: true }) : null; ev.push(...reconcile(S, chk, sent(h) ? h.body.trades : null, px, t)); };
  await book();
  for (const p of S.pos) if (p.dust && !p.flat) await send({ symbol: p.c, action: 'close', learn: true, id: `learn-${p.c}-${t}-rest` }); // closed by hand but not quite: the rest would keep the coin busy
  if (!S.over) S.ending = S.ending || verdict(S, C, equity(S, px, t), t);
  if (S.ending && S.pos.length) { for (const p of S.pos) { p.closing = S.ending; if (!p.flat) await send({ symbol: p.c, action: 'close', learn: true, id: `learn-${p.c}-${t}-close` }); } await keep(S); const q = await ask(); if (sent(q) && q.body.ok) { chk = q.body; await book(); } }
  if (S.ending && !S.pos.length) { ev.push(finish(S, S.ending, t)); if (S.ending === 'time') { S.round++; S.base = S.cash; S.t0 = t; S.over = null; S.day = null; ev.push({ k: 'round', n: S.round, usd: S.base }); } S.ending = null; }
  if (S.over || S.ending || dayStop(S, C, px, t)) return { ev };
  if (late) return { ev }; let n = 0; const busy = new Set([...(chk.open || []).map(x => x.symbol)]), refused = [];
  for (const x of [...ideas].sort((a, b) => b.p - a.p)) { S.ideas++; if (n >= ROOM || busy.has(sym(x.c)) || skip.has(x.c) || !chk.settings?.[sym(x.c)]) continue; const p = plan(S, C, x, px, t); if (!p) continue; busy.add(sym(x.c)); n++; p.at = now();
    const a = await send({ symbol: x.c, action: p.dir > 0 ? 'buy' : 'sell', sl: p.stop, tp: p.tp ?? undefined, marginUsd: +(p.usd / (p.r / p.e) / LEV).toFixed(4), leverage: LEV, marginType: 'CROSSED', learn: true, rules: { lossUsd: +p.usd.toFixed(2), dayPct: +(C.day * 100).toFixed(2), weekPct: 0, noExtra: true }, id: `learn-${x.c}-${t}` });
    if (a && !sent(a)) { refused.push(`${x.c}: ${a.body?.dryRun ? 'dry run' : a.body?.error || a.code}`.slice(0, 160)); if (a.body?.risk) break; continue; }
    if (a && a.body.avgPrice > 0) { p.e = a.body.avgPrice; p.r = Math.abs(p.e - p.stop); p.q = a.body.executedQty; p.usd = p.q * p.r; } else { p.unsure = true; if (a && !a.body.capped) p.q = p.usd / p.r; } // Demo often answers before the fill: remember the size sent. With no answer: the next look at Binance settles it
    S.pos.push(p); S.taken++; ev.push({ k: 'open', ...p }); await keep(S); }
  return { ev, refused }; }
