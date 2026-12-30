'use strict';
const err = (code, message = 'no') => Object.assign(new Error(message), { code, status: 400 });
/* A small Binance: one coin, limit orders, stops and a position. opt: flatAll (takes a close-all stop without a position), qty (takes the plain stop). */
function fake(opt = {}) {
  const x = { pos: 0, mark: 50500, orders: [], algos: [], calls: [], n: 0, settings: { leverage: 20, marginType: 'ISOLATED' } }, o = { flatAll: true, qty: true, ...opt };
  const fill = (ord, q = ord.origQty - ord.executedQty) => { ord.executedQty = +(ord.executedQty + q).toFixed(6); ord.status = ord.executedQty >= ord.origQty ? 'FILLED' : 'PARTIALLY_FILLED'; ord.avgPrice = ord.price; ord.updateTime = 777; x.pos = +(x.pos + (ord.side === 'BUY' ? q : -q)).toFixed(6); };
  const open = () => x.orders.filter(r => ['NEW', 'PARTIALLY_FILLED'].includes(r.status)); let cid = null;
  return Object.assign(x, { fill, o, open,
    symbolInfo: async () => ({ step: '0.001', minQty: 0.001, maxQty: 1000, tick: '0.1', minNotional: 5 }), markPrice: async () => x.mark,
    positionMode: async () => ({ dualSidePosition: false }), positions: async () => [{ symbol: 'BTCUSDT', positionSide: 'BOTH', positionAmt: String(x.pos) }],
    openOrders: async () => open(), openAlgos: async () => x.algos.slice(), balances: async () => [{ asset: 'USDT', balance: '5000', availableBalance: String(o.free ?? 5000) }], income: async () => o.income || [],
    leverageBracket: async () => [{ initialLeverage: 125, notionalFloor: 0, notionalCap: 1e9, maintMarginRatio: 0.004, cum: 0 }], symbolSettings: async () => x.settings,
    setMarginType: async () => {}, setLeverage: async (s, l) => { x.calls.push(['lev', l]); return { leverage: l }; }, useCid: c => { cid = c; },
    orderByCid: async (s, c) => { const r = x.orders.find(k => k.cid === c); return r ? { ...r } : null; },
    limit: async (s, side, q, price) => { const lv = x.calls.filter(c => c[0] === 'lev').pop()[1]; if (o.maxLev && lv > o.maxLev) throw err(-2027, 'Exceeded the maximum allowable position at current leverage.'); const r = { symbol: s, orderId: ++x.n, cid, side, origQty: q, executedQty: 0, price, status: 'NEW' }; x.orders.push(r); x.calls.push(['limit', side, q, price]); if (o.atOnce) fill(r, o.atOnce === true ? undefined : o.atOnce); return { ...r }; },
    cancelOrder: async (s, id) => { x.calls.push(['cancel', id]); if (o.cancelFails) throw err(-1001, 'lost'); const r = x.orders.find(k => k.orderId === id); if (o.fillOnCancel) { fill(r); throw err(-2011); } if (!open().includes(r)) throw err(-2011); r.status = 'CANCELED'; },
    conditional: async (s, side, type, px) => { x.calls.push(['all', side, px]); if (o.noStop || (!x.pos && !o.flatAll)) throw err(-4509); const a = { algoId: ++x.n, type, side, triggerPrice: px, closePosition: true }; x.algos.push(a); return a; },
    stopQty: async (s, side, px, q) => { x.calls.push(['qty', side, px, q]); if (!o.qty) throw err(-2022); const a = { algoId: ++x.n, type: 'STOP_MARKET', side, triggerPrice: px, quantity: q, closePosition: false }; x.algos.push(a); return a; },
    cancelAlgo: async id => { x.algos = x.algos.filter(a => a.algoId !== id); }, cancelAllAlgos: async () => { x.calls.push(['cancelAlgos']); x.algos = []; },
    market: async (s, side, q) => { x.calls.push(['market', side, q]); x.pos = +(x.pos + (side === 'BUY' ? q : -q)).toFixed(6); return { orderId: ++x.n, executedQty: q, avgPrice: x.mark }; } });
}
module.exports = { fake, err };
