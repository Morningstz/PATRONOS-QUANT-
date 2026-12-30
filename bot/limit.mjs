// The trial's entry on Binance: a limit order that waits at the exact middle of the 1 minute gap, with its stop already next to it (lib/limit.js on the server).
// The position opens the moment the price touches the line. Binance alone says whether it filled; the candles are not used for that while the order waits.
// state.order = the bot's plan (order.lim: it waits on Binance, order.late: Binance did not take it, so the bot buys at the close of the candle that touches the price).
// state.lim = the order that is on Binance. It stays saved until Binance has confirmed that it filled or is gone, so none is ever forgotten.
// No network here: send(message) -> { code, body } or null when there was no answer; save(state) stores the state.
import { openPos } from './trial.mjs';

const FRESH = 3 * 6e4; // an order found later than this (the bot was away) is not placed any more
const without = st => { const { lim: _l, ...r } = st; return r; };
const msg = (l, action) => ({ symbol: l.sym, action, dir: l.order.dir, sl: l.order.sl, id: l.id, ...(l.algoId ? { algoId: l.algoId } : {}), ...(l.qty ? { qty: l.qty } : {}) });
const current = st => !!(st.order && st.order.lim && st.order.t0 === st.lim.order.t0);

/* What Binance said about the waiting order -> the new state, a fill event when it was filled, and whether the order is settled. */
function settle(st, r, G, now) {
  const b = r && r.code < 300 ? r.body : null, l = st.lim, o = l.order;
  if (b?.status === 'FILLED') {
    const t = b.t || now, px = +b.px, risk = +(Math.abs(px - o.sl) * b.qty).toFixed(4), next = { ...without(st), order: null, gone: undefined }, tell = [];
    if (!((px - o.sl) * o.dir > 0)) return { st: next, events: [], done: true, text: 'limit filled past its stop' };
    const pos = { ...openPos(o, px, Math.floor(t / 6e4) * 6e4, risk, G), lim: true };
    tell.push({ k: 'fill', t, sym: l.sym, dir: o.dir, px, sl: o.sl, tp: pos.tp, riskUsd: risk, conf: 0.5, mult: 1, onEx: true });
    return { st: { ...next, pos }, events: tell, done: true, text: `limit filled${b.open === false ? ', already closed' : ''}${b.closed ? ' (' + b.closed + ')' : ''}` };
  }
  if (b?.status === 'GONE') { const keep = b.was == null && current(st); return { st: { ...without(st), order: keep ? { ...st.order, lim: false, late: true } : current(st) ? null : st.order }, events: [], done: true, text: keep ? 'limit never arrived' : 'limit gone' }; }
  return { st, events: [], done: false, text: b?.status === 'NEW' ? '' : 'limit order not read' };
}

/* Before the normal step: what became of the waiting order. drop: take it away whatever the plan says (the bot was switched off). */
export async function limitBefore(st, send, G, now, drop = false) {
  if (!st?.lim) return { st, events: [], text: '' };
  if (drop) st = { ...st, order: null };
  return settle(st, await send(msg(st.lim, current(st) ? 'limit_check' : 'limit_drop')), G, now);
}

/* After the normal step: take the order away when the plan no longer has it, and place a new one. how(order) = the size and the risk rules for the message. */
export async function limitAfter(st, sym, send, save, how, G, now) {
  const events = [], text = [], add = r => { st = r.st; events.push(...r.events); if (r.text) text.push(r.text); return r.done; };
  if (st?.lim && !current(st) && !add(settle(st, await send(msg(st.lim, 'limit_drop')), G, now))) return { st, events, text }; // not confirmed: again next minute, nothing new until then
  const o = st?.order; if (!o || o.lim || o.late || st.lim || st.pos || !how) return { st, events, text };
  if (now - o.t0 > FRESH) return { st: { ...st, order: { ...o, late: true } }, events, text };
  st = { ...st, order: { ...o, lim: true }, lim: { id: `lim-${sym}-${o.t0}`, sym, order: { dir: o.dir, entry: o.entry, sl: o.sl, leg: o.leg, at: o.at, t0: o.t0 } } };
  await save(st); // written down first: if the answer gets lost, the next minute still knows about it
  const r = await send({ ...msg(st.lim, 'limit_place'), px: o.entry, ...how(o) }), b = r?.body || {};
  if (r && r.code < 300 && b.ok) {
    st = { ...st, lim: { ...st.lim, algoId: b.stop?.algoId, qty: b.quantity } }; text.push('limit placed with its stop');
    if (b.status !== 'NEW') add(settle(st, await send(msg(st.lim, 'limit_check')), G, now));
  } else if (r && r.code < 500 && !b.left) { st = { ...without(st), order: { ...o, late: true } }; text.push(`limit refused: ${b.dryRun ? 'dry run' : b.error || r.code}`); }
  else { text.push(`limit unclear: ${b.error || 'no answer'}`); add(settle(st, await send(msg(st.lim, 'limit_check')), G, now)); }
  return { st, events, text };
}
