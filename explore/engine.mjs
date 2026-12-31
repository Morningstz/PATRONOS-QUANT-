// Explore: the six scouts and the idea tester. Pure functions on daily candles, shared by the page, the research script and the tests.
// A candle is [day number, open, high, low, close, dollars traded, dollars bought at market]. Nothing here can place an order.
// Coins that stand for a dollar, another currency, gold or a share: none of them can take off like a coin.
const FIAT = /^(USDC|BUSD|TUSD|USDP|PAX|FDUSD|DAI|UST|USTC|SUSD|USDS|USDSB|USDE|USD1|XUSD|BFUSD|RLUSD|RWUSD|FRAX|USDT|U|EUR|EURI|AEUR|GBP|AUD|TRY|RUB|UAH|BRL|NGN|IDRT|BIDR|BKRW|ZAR|JPY|MXN|PLN|RON|ARS|COP|CZK|KGST|PAXG|XAUT|WBTC|WBETH|BNSOL|WETH)$|(UP|DOWN|BULL|BEAR)$/;
const YES = new Set(['JUP', 'SYRUP', 'PUMP', 'BNB', 'DGB', 'TRB', 'CKB', 'SHIB', 'ARB', 'BB', 'YB', 'MOB', 'PHB', 'VIB', 'AMB']); // the rest that ends in B is a share on Binance (NVDAB, TSLAB)
export const isCoin = b => YES.has(b) || (!FIAT.test(b) && !/.B$/.test(b) && /^[A-Z0-9]+$/.test(b));
export const NEED = 34, FLOOR = 3e5;
const avg = (a, f) => { let s = 0; for (const x of a) s += f(x); return a.length ? s / a.length : 0; };
const med = a => { const b = [...a].sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2) : 0; };

/* ---------- six scouts: each reads one thing, over the last 34 closed days ---------- */
// k = 34 closed candles of one coin, b = the same 34 days of BTC. Returns null when a coin is too thin to trade.
export function scout(k, b) {
  if (k.length !== NEED || b.length !== NEED) return null;
  const n = NEED, c = i => k[i][4], last = c(n - 1); if (!(last > 0) || med(k.slice(-14).map(x => x[5])) < FLOOR) return null;
  const r = i => c(i) / c(i - 1) - 1, d20 = k.slice(-20), hi = Math.max(...d20.map(x => x[2])), lo = Math.min(...d20.map(x => x[3])), tight = (hi - lo) / last, at = hi > lo ? (last - lo) / (hi - lo) : 0;
  const base = avg(k.slice(1, 31), x => x[5]), vol = base > 0 ? avg(k.slice(-3), x => x[5]) / base : 0;
  let m = 0, v = 0; for (let i = 1; i < 31; i++) m += r(i) / 30; for (let i = 1; i < 31; i++) v += (r(i) - m) ** 2 / 30;
  const r3 = last / c(n - 4) - 1, speed = v > 0 ? r3 / Math.sqrt(v * 3) : 0;
  const d14 = k.slice(-14), sum = f => d14.reduce((a, x) => a + f(x), 0), buy = sum(x => x[6]) / sum(x => x[5]), r14 = last / c(n - 15) - 1;
  let down = 0, beat = 0, move = 0; for (let i = 1; i < n; i++) { const rb = b[i][4] / b[i - 1][4] - 1; if (rb < 0) { down++; beat += r(i) - rb; } if (i >= n - 14) move += Math.abs(r(i)); }
  const cash = move > 0 ? sum(x => x[5]) / (move * 100) : Infinity; // dollars traded for every 1% of movement
  return { volume: { s: vol, a: vol }, breakout: { s: tight > 0 ? at / tight : 0, a: tight, b: at }, momentum: { s: speed, a: r3, b: speed },
    accumulation: { s: Math.abs(r14) <= .1 ? buy : -1, a: buy, b: r14 }, strength: { s: down ? beat / down : -1, a: down ? beat / down : 0, b: down }, liquidity: { s: cash > 0 ? 1 / cash : 0, a: cash } };
}
export const JOBS = ['volume', 'breakout', 'momentum', 'accumulation', 'strength', 'liquidity'];
// coins: {name: candles}; every scout names its best few. A coin without the same last day as BTC is left out, not guessed.
export function patrol(coins, top = 3) {
  const B = coins.BTC, out = {}, read = {}; if (!B || B.length < NEED) return null; const b = B.slice(-NEED), day = b[NEED - 1][0]; let skipped = 0;
  for (const c in coins) { const k = coins[c].slice(-NEED); if (k.length < NEED || k[0][0] !== b[0][0] || k[NEED - 1][0] !== day) { skipped++; continue; } const s = scout(k, b); if (s) read[c] = s; else skipped++; }
  for (const j of JOBS) out[j] = Object.keys(read).filter(c => read[c][j].s > 0).sort((x, y) => read[y][j].s - read[x][j].s).slice(0, top).map(c => ({ c, ...read[c][j] }));
  return { day, picks: out, read, skipped };
}

/* ---------- the idea tester ---------- */
export const IDEAS = {
  breakout: { p: [20, 10], pos: (k, [a, b]) => { const s = []; let on = 0; for (let i = 0; i < k.length; i++) { if (i >= a) { let hi = 0, lo = Infinity; for (let j = i - a; j < i; j++) hi = Math.max(hi, k[j][2]); for (let j = Math.max(0, i - b); j < i; j++) lo = Math.min(lo, k[j][3]); if (!on && k[i][4] > hi) on = 1; else if (on && k[i][4] < lo) on = 0; } s.push(on); } return s; } },
  cross: { p: [20, 50], pos: (k, [a, b]) => { let x = 0, y = 0; return k.map((c, i) => { x += c[4]; y += c[4]; if (i >= a) x -= k[i - a][4]; if (i >= b) y -= k[i - b][4]; return i >= b && x / a > y / b ? 1 : 0; }); } },
  dip: { p: [14, 30], pos: (k, [n, lvl]) => { let u = 0, d = 0, on = 0; return k.map((c, i) => { if (!i) return 0; const m = c[4] - k[i - 1][4], g = Math.max(m, 0), l = Math.max(-m, 0); if (i <= n) { u += g / n; d += l / n; } else { u = (u * (n - 1) + g) / n; d = (d * (n - 1) + l) / n; } if (i < n) return 0; const rsi = u + d ? 100 * u / (u + d) : 50; if (!on && rsi < lvl) on = 1; else if (on && rsi > 55) on = 0; return on; }); } },
  climb: { p: [30, 0], pos: (k, [n]) => k.map((c, i) => i >= n && c[4] > k[i - n][4] ? 1 : 0) },
};
// The signal of a day's close is traded at the next day's open, never at the same close. cost = fee and slippage of one side.
export function run(k, pos, { cost = .0015, late = 0, from = 0, to = k.length } = {}) {
  let cash = 1, open = null; const eq = [], trades = []; let top = 1, drop = 0, since = from, longest = 0;
  for (let i = from; i < to; i++) { const w = i - 1 - late, want = w >= from ? pos[w] : 0;
    if (want && !open) { open = { i, px: k[i][1] * (1 + cost), cash }; } else if (!want && open) { cash = open.cash * k[i][1] * (1 - cost) / open.px; trades.push({ i: open.i, o: i, r: cash / open.cash - 1 }); open = null; }
    const e = open ? open.cash * k[i][4] * (1 - cost) / open.px : cash; eq.push(e); if (e >= top) { top = e; since = i; } drop = Math.max(drop, 1 - e / top); longest = Math.max(longest, i - since); }
  if (open) { cash = eq[eq.length - 1]; trades.push({ i: open.i, o: to, r: cash / open.cash - 1, still: true }); }
  let streak = 0, worst = 0; for (const t of trades) { streak = t.r <= 0 ? streak + 1 : 0; worst = Math.max(worst, streak); }
  return { end: cash, eq, trades, drop, longest, streak: worst };
}
export const rnd = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Luck: the same number of trades with the same lengths, thrown on random days, without overlap.
export function luck(k, trades, to, cost = .0015, tries = 1000, seed = 7) {
  const R = rnd(seed), len = trades.map(t => Math.max(1, t.o - t.i)), used = len.reduce((a, b) => a + b, 0), free = to - 1 - used, ends = []; if (!len.length || free < 0) return ends;
  for (let n = 0; n < tries; n++) { const L = [...len]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } const cut = L.map(() => Math.floor(R() * (free + 1))).sort((a, b) => a - b); let v = 1, at = 0; L.forEach((l, i) => { const s = cut[i] + at, e = Math.min(to - 1, s + l); v *= k[e][1] * (1 - cost) / (k[s][1] * (1 + cost)); at += l; }); ends.push(v); }
  return ends.sort((a, b) => a - b);
}
const year = d => new Date(d * 864e5).getUTCFullYear();
// others = {name: candles} of coins the idea was not made for. The last fifth stays shut until the idea has passed everything else.
export function attack(k, idea, others = {}, cost = .0015) {
  const I = IDEAS[idea], cut = Math.floor(k.length * .8), A = k.slice(0, cut), P = I.pos(k, I.p), base = run(A, P, { cost }), hold = A[A.length - 1][4] * (1 - cost) / (A[0][1] * (1 + cost)), won = base.end - 1, T = [];
  const add = (id, ok, v) => T.push({ id, ok, ...v });
  add('cost', run(A, P, { cost: cost * 2 }).end > 1, { v: run(A, P, { cost: cost * 2 }).end });
  let top = 1, hd = 0; for (const c of A) { top = Math.max(top, c[4]); hd = Math.max(hd, 1 - c[4] / top); }
  add('hold', base.end > hold || (base.end > 1 && (base.end - 1) / base.drop > (hold - 1) / hd), { v: hold, hd });
  add('late', run(A, P, { cost, late: 1 }).end > 1 + won * .5 && won > 0, { v: run(A, P, { cost, late: 1 }).end });
  const near = []; for (const a of [.8, 1, 1.2]) for (const b of [.8, 1, 1.2]) if (a !== 1 || b !== 1) { const p = [Math.round(I.p[0] * a), Math.round(I.p[1] * b)]; if (I.p[1] === 0 && b !== 1) continue; near.push(run(A, I.pos(k, p), { cost }).end); }
  add('shake', near.every(x => x > 1), { v: Math.min(...near), n: near.length, bad: near.filter(x => x <= 1).length });
  const less = [...base.trades].sort((a, b) => b.r - a.r).slice(10).reduce((a, t) => a * (1 + t.r), 1); add('best', base.trades.length > 10 && less > 1, { v: less });
  const L = luck(A, base.trades, A.length, cost), beat = L.length ? L.filter(x => x >= base.end).length / L.length : 1; add('luck', beat <= .05, { v: beat, mid: L[L.length >> 1] });
  const oth = Object.entries(others).map(([c, x]) => { const y = x.slice(0, Math.floor(x.length * .8)); return { c, v: run(y, I.pos(y, I.p), { cost }).end }; }); add('other', oth.length > 0 && oth.filter(x => x.v > 1).length > oth.length / 2, { v: oth.filter(x => x.v > 1).length, n: oth.length, list: oth });
  // a bad year may cost a tenth at most, or a third of what holding lost that year
  const yrs = [2018, 2020, 2022].map(y => { const f = A.findIndex(x => year(x[0]) === y), z = A.findLastIndex(x => year(x[0]) === y); if (f < 0 || z - f < 300) return null; const h = A[z][4] / A[f][1]; return { y, v: run(A, P, { cost, from: f, to: z + 1 }).end, h }; }).filter(Boolean);
  add('years', yrs.length > 0 && yrs.every(x => x.v >= .9 || 1 - x.v <= (1 - x.h) / 3), { list: yrs, v: yrs.length ? Math.min(...yrs.map(x => x.v)) : null });
  const bad = T.filter(x => !x.ok).map(x => x.id); let verdict = won <= 0 || bad.includes('cost') || bad.includes('luck') ? 'dead' : bad.length ? 'weak' : 'alive', drawer = null;
  if (verdict === 'alive') { const z = run(k, P, { cost, from: cut }), days = k.length - cut, need = 1 + (Math.pow(base.end, days / cut) - 1) / 2; drawer = { v: z.end, need, h: k[k.length - 1][4] / k[cut][1] }; if (z.end < need) verdict = 'dead'; }
  return { verdict, tests: T, bad, base, hold, holdDrop: hd, drawer, days: cut, from: k[0][0], to: A[A.length - 1][0], line: A.map(c => c[4] / A[0][1]) };
}
