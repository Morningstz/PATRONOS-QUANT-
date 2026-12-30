'use strict';
/* Pre-trade checks for Binance USD-M futures, done the way the Binance order panel does them:
   margin mode, leverage limits from the leverage brackets, size from your real balance,
   initial margin against available balance, and the liquidation price against the stop.
   Formula (one-way mode): LP = (WB + cum - side*Q*EP) / (Q*MMR - side*Q), side = 1 long, -1 short.
   Docs: https://www.binance.com/en/support/faq/b3c689c1f50a44cabb3a84e663b81d93 */
const { floorStep, roundTick } = require('./binance');

const TAKER_FEE = 0.0005; // 0.05% per side (VIP 0 taker); used for the fee estimate only

function bracketFor(brackets, notional) {
  const list = (brackets || []).slice().sort((a, b) => a.notionalFloor - b.notionalFloor);
  return list.find(b => notional >= b.notionalFloor && notional < b.notionalCap) || list[list.length - 1] || { initialLeverage: 125, maintMarginRatio: 0.004, cum: 0 };
}

function liqPrice({ long, qty, entry, wallet, mmr, cum }) {
  const side = long ? 1 : -1;
  const lp = (wallet + cum - side * qty * entry) / (qty * mmr - side * qty);
  return lp > 0 && isFinite(lp) ? lp : 0;
}

/* Works out the order exactly as it would go to the exchange. Returns { error } or the plan. Sends nothing. */
function plan({ cfg, info, mark, long, sl, tp, reqQty, sizing, leverage, marginType, balance, brackets }) {
  const errors = [];
  const mt = String(marginType || cfg.marginType).toUpperCase() === 'CROSSED' ? 'CROSSED' : 'ISOLATED';
  const wallet = +balance.wallet || 0, available = +balance.available || 0;
  const stopDist = sl ? Math.abs(mark - sl) : 0;

  // Size: from real-account risk %, from a fixed margin in USDT, or a raw quantity.
  let qty = +reqQty || 0, riskUsd = null;
  const mode = sizing && sizing.mode;
  if (mode === 'risk') {
    const pct = Math.min(+sizing.pct || 0, cfg.maxRiskPct);
    if (!(pct > 0)) return { error: 'Risk per trade must be above 0%.' };
    if (!(stopDist > 0)) return { error: 'Risk sizing needs a stop loss.' };
    riskUsd = wallet * pct / 100;
    qty = riskUsd / stopDist;
  } else if (mode === 'margin' || mode === 'marginPct') {
    // Binance-style: a margin amount (USDT, or % of the available balance) times the leverage.
    const usd = mode === 'marginPct' ? available * Math.min(+sizing.pct || 0, 100) / 100 : +sizing.usd || 0;
    if (!(usd > 0)) return { error: mode === 'marginPct' ? 'Margin per trade must be above 0% of the balance.' : 'Margin per trade must be above 0 USDT.' };
    qty = usd * (+leverage || 1) / mark;
  } else if (mode === 'riskUsd') {
    const usd = +sizing.usd || 0;
    if (!(usd > 0)) return { error: 'Risk per trade must be above 0 USDT.' };
    if (!(stopDist > 0)) return { error: 'Risk sizing needs a stop loss.' };
    riskUsd = Math.min(usd, wallet * cfg.maxRiskPct / 100);
    qty = riskUsd / stopDist;
  }
  // Percent/fixed-margin sizing never risks more than MAX_RISK_PCT of the wallet at the stop; an order can ask for a lower cap.
  const capPct = sizing && +sizing.maxRiskPct > 0 ? Math.min(+sizing.maxRiskPct, cfg.maxRiskPct) : cfg.maxRiskPct;
  const riskCapped = (mode === 'margin' || mode === 'marginPct') && stopDist > 0 && qty * stopDist > wallet * capPct / 100;
  if (riskCapped) qty = wallet * capPct / 100 / stopDist;
  if (!(qty > 0)) return { error: 'quantity must be a positive number' };

  // Leverage: the lower of your setting, the server cap, and what Binance allows for this size.
  // No leverage given: a conservative 5x, never the cap (the cap can be as high as Binance's 125x).
  let lev = Math.max(1, Math.min(cfg.maxLeverage, Math.floor(+leverage || Math.min(5, cfg.maxLeverage))));
  const capped = [];
  if (riskCapped) capped.push(`loss at the stop kept to ${capPct}% of the wallet`);
  if (+leverage > cfg.maxLeverage) capped.push(`server max ${cfg.maxLeverage}x (asked ${Math.floor(+leverage)}x)`);
  let notional = qty * mark;
  if (notional > cfg.maxNotional) { qty = cfg.maxNotional / mark; capped.push(`server cap $${cfg.maxNotional} per order`); }
  if (qty > info.maxQty) { qty = info.maxQty; capped.push('exchange max quantity'); }
  qty = floorStep(qty, info.step);
  notional = qty * mark;
  const br = bracketFor(brackets, notional);
  if (lev > br.initialLeverage) { lev = br.initialLeverage; capped.push(`Binance allows ${br.initialLeverage}x at this size`); }
  if (!(qty >= info.minQty) || notional < info.minNotional) {
    return { error: `Order too small: ${qty} ≈ $${notional.toFixed(2)} (exchange minimum $${info.minNotional}).` };
  }

  const margin = notional / lev, fees = notional * TAKER_FEE * 2;
  if (margin + fees > available) {
    errors.push(`Not enough margin: needs ${(margin + fees).toFixed(2)} USDT (margin ${margin.toFixed(2)} + fees ${fees.toFixed(2)}), available ${available.toFixed(2)} USDT.`);
  }
  // Isolated: only this margin backs the position. Cross: the whole wallet does (approximate, ignores other positions).
  const wb = mt === 'ISOLATED' ? margin : Math.max(margin, wallet);
  const liq = liqPrice({ long, qty, entry: mark, wallet: wb, mmr: +br.maintMarginRatio, cum: +br.cum || 0 });
  const slR = sl ? roundTick(sl, info.tick) : null;
  if (slR && liq && (long ? slR <= liq : slR >= liq)) {
    errors.push(`Stop ${slR} is past the liquidation price ≈ ${roundTick(liq, info.tick)}: the position would be liquidated before the stop fires. Lower the leverage.`);
  }
  const loss = slR ? qty * Math.abs(mark - slR) + fees : null;
  const out = {
    marginType: mt, leverage: lev, quantity: qty, notional: +notional.toFixed(2), margin: +margin.toFixed(2), fees: +fees.toFixed(2),
    liqPrice: liq ? roundTick(liq, info.tick) : null, mark, sl: slR, tp: tp ? roundTick(tp, info.tick) : null,
    lossAtStop: loss != null ? +loss.toFixed(2) : null, lossPctOfWallet: loss != null && wallet ? +(loss / wallet * 100).toFixed(2) : null,
    riskUsd: riskUsd != null ? +riskUsd.toFixed(2) : null, wallet, available, capped,
  };
  if (errors.length) return { error: errors.join(' '), plan: out };
  return out;
}

/* leverage:'binance' / marginType:'binance' mean "use what is set on Binance for this symbol right now",
   so the desk and the autopilot follow the leverage you choose in the Binance app. */
async function followBinance(bx, symbol, body) {
  const wantLev = body.leverage === 'binance', wantMt = body.marginType === 'binance';
  if (!wantLev && !wantMt) return { leverage: body.leverage, marginType: body.marginType, followed: null };
  const s = await bx.symbolSettings(symbol);
  return {
    leverage: wantLev ? s.leverage || undefined : body.leverage,
    marginType: wantMt ? s.marginType || undefined : body.marginType,
    followed: s,
  };
}

/* Sends the entry. Binance can refuse the size at a leverage its own bracket list allows (-2027, seen on Demo with XRP at 50x). The position then keeps its
   size and stop, so the loss at the stop stays the same, and the leverage goes down step by step: more margin is set aside, never more than is available.
   Changes p.leverage and p.margin to what was used. A refusal for any other reason is passed on at once. */
const STEPS = [100, 75, 50, 40, 25, 20, 10, 5];
async function sendWithin(bx, symbol, p, brackets, go) {
  const tried = [];
  for (;;) {
    try { return await go(); }
    catch (e) {
      if (e.code !== -2027) throw e;
      tried.push(p.leverage);
      const all = [...new Set([...(brackets || []).map(b => +b.initialLeverage), ...STEPS])].sort((a, b) => b - a), lev = all.find(l => l < p.leverage), margin = lev ? p.notional / lev : Infinity;
      const stop = why => Object.assign(e, { message: `${e.message} (size $${p.notional}, tried ${tried.map(l => l + 'x').join(', ')}${why})` });
      if (!lev) throw stop('');
      if (margin + p.fees > p.available) throw stop(`; ${lev}x needs $${margin.toFixed(2)} margin, available $${p.available.toFixed(2)}`);
      const set = await bx.setLeverage(symbol, lev);
      if (set && set.leverage != null && +set.leverage !== lev) throw stop(`; Binance set ${set.leverage}x instead of ${lev}x`);
      p.leverage = lev; p.margin = +margin.toFixed(2); p.capped.push(`Binance took this size only at ${lev}x`);
    }
  }
}

module.exports = { sendWithin, plan, followBinance, bracketFor, liqPrice, TAKER_FEE };
