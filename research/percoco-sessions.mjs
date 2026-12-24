// James's question: Percoco's strategy with $200 lost at the stop, 1:3 and 1:4, 24 hours against the New York session, one position at a time.
// Two ways to read "one coin": always the same coin, or whichever of the four fills first. From $5,000, 0.10% cost, 4 years.
//   node research/percoco-sessions.mjs [folder with bot/spec.mjs of branch f4wvrc]     (candles: 5m and 1m4y, see percoco-one-coin.mjs)
// With the folder it also runs the "Day Trade New York" rule that is live on Demo since Dec 24, with its own code.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { COINS, FEE, series, agg, flip } from './percoco-models.mjs';
import { find, go, START, RISK } from './percoco-one-coin.mjs';

const YR = 365.25 * 864e5, ny = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), memo = new Map();
const minute = t => { const k = Math.floor(t / 18e5); if (!memo.has(k)) { const p = Object.fromEntries(ny.formatToParts(k * 18e5).map(x => [x.type, x.value])); memo.set(k, /Sat|Sun/.test(p.weekday) ? -1 : +p.hour * 60 + +p.minute); } return memo.get(k); };
const HOURS = { '24 hours': () => true, 'NY session 9:30-16:00': t => { const m = minute(t); return m >= 570 && m < 960; }, 'NY open 9:30-11:30': t => { const m = minute(t); return m >= 570 && m < 690; } };
const BOT = { '24 hours': { hours: 'any' }, 'NY session 9:30-16:00': { hours: 'sessions', sessions: ['newyork'] }, 'NY open 9:30-11:30': { hours: 'ny' } };

async function coin({ s, src, bot }) {
  const out = {};
  if (src === 'bot') {
    const B = await import(pathToFileURL(bot + '/bot/spec.mjs')), m5 = JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))).map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5], tb: x[6] || 0 })), h = B.aggregateTf(m5, 3e5, 36e5);
    for (const [hr, H] of Object.entries(BOT)) for (const rr of [3, 4]) {
      const spec = B.normSpec({ entry: { type: 'daytrade' }, ...H, exit: { rr, be: true, legBe: true } });
      out[`Live Day Trade 5m|${hr}|${rr}`] = B.stepSpec(m5, h, { lastT: m5[140].t, order: null, pos: null, used: [], halt: null }, spec, { riskUsd: RISK, sym: s }, { ...B.SPEC_OPT, fee: FEE }).closed.map(t => ({ o: t.opened, t: t.t, R: t.R, c: t.entry / Math.abs(t.entry - t.sl0) }));
    }
    return out;
  }
  const S = series(s, src, src === '5m' ? 3e5 : 6e4), q = agg(S, 1), r = src === '5m' ? 12 : 15, tn = src === '5m' ? '5m' : '1m', L = find(q, r).choch, H = find(flip(q), r).choch;
  const all = [...L.map(g => ({ ...g, d: 1 })), ...H.map(g => ({ ...g, d: -1, px: -g.px, be: -g.be, sl: { gap: -g.sl.gap, swing: -g.sl.swing } }))].sort((a, b) => a.b - b.b);
  for (const [cn, ck] of [['', () => true], [' + bigger gap', g => g.ctx]]) for (const [hr, hk] of Object.entries(HOURS)) for (const rr of [3, 4]) for (const [fn, cap] of tn === '1m' ? [['every trade', Infinity], ['cheap trades only', 0.25]] : [['', 0.25]])
    out[`2026 model ${tn}${cn}${fn && ', ' + fn}|${hr}|${rr}`] = go(S, all.filter(g => ck(g) && hk(S.T0 + (g.b + 1) * S.ms)), 1, q.c, { sl: 'gap', tp: rr, be: 1 }, FEE, cap);
  return out;
}

if (!isMainThread) { if (workerData?.ses) parentPort.postMessage(await coin(workerData)); }
else {
  const bot = process.argv[2], job = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { ses: 1, bot, ...d }, resourceLimits: { maxOldGenerationSizeMb: 5000 } }); w.on('message', ok); w.on('error', no); });
  const res = Object.fromEntries(COINS.map(s => [s, {}])), T0 = JSON.parse(readFileSync(new URL('./data/adv-BTC-5m.json', import.meta.url)))[0][0];
  for (const src of ['5m', ...(bot ? ['bot'] : [])]) (await Promise.all(COINS.map(s => job({ s, src })))).forEach((r, i) => Object.assign(res[COINS[i]], r));
  for (let i = 0; i < 4; i += 2) (await Promise.all(COINS.slice(i, i + 2).map(s => job({ s, src: '1m4y' })))).forEach((r, k) => Object.assign(res[COINS[i + k]], r));
  // whichever coin fills first: every other order is dropped while a position is open
  const first = id => { const l = COINS.flatMap(s => res[s][id]).sort((a, b) => a.o - b.o), out = []; let free = 0; for (const t of l) if (t.o > free) { out.push(t); free = t.t; } return out; };
  const stat = ts => { // stops trading once the balance can no longer pay for one loss
    let w = START, p = w, dd = 0, win = 0, lose = 0, worst = 0, n = 0, bust = null, net = 0, gross = 0; const y = [0, 0, 0, 0];
    for (const t of ts) { net += t.R * RISK; gross += (t.R + FEE * t.c) * RISK; if (bust) continue; const g = t.R * RISK; w += g; n++; win += t.R > 0; lose = t.R > 0 ? 0 : lose + 1; worst = Math.max(worst, lose); p = Math.max(p, w); dd = Math.max(dd, p - w); y[Math.min(3, Math.floor((t.o - T0) / YR))] += g; if (w < RISK) bust = t.t; }
    return { all: ts.length, n, w, dd, worst, bust, net, gross, y, win: 100 * ts.filter(t => t.R > 0).length / (ts.length || 1), size: ts.map(t => t.c * RISK).sort((a, b) => a - b)[ts.length >> 1] || 0 };
  };
  const $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US'), W = 4 * 365.25 / 7;
  const cell = ts => { const r = stat(ts); return `${$(r.w - START)} (${((r.w / START - 1) * 100).toFixed(0)}%)${r.bust ? ', empty ' + new Date(r.bust).toISOString().slice(0, 7) : ''}`; };
  const line = id => { const [n, hr, rr] = id.split('|'), f = first(id), r = stat(f); return `| ${n} | ${hr} | 1:${rr} | ${(r.all / W).toFixed(1)} | ${r.win.toFixed(0)}% | ${$(r.gross)} | ${cell(f)} | $${Math.round(r.dd).toLocaleString('en-US')} | ${r.worst} | $${Math.round(r.size).toLocaleString('en-US')} | ${COINS.map(s => cell(res[s][id])).join(' | ')} |`; };
  const ids = Object.keys(res.BTC), md = ['# 24 hours against the New York session', '', `Percoco's rules, $${RISK} lost at the stop, one position at a time, stop to entry after the next structure break, ${100 * FEE}% cost, from $${START}, ${new Date(T0).toISOString().slice(0, 10)} to 2026-12-24. Trading stops ("empty") once the balance is below $${RISK}. "Before cost" is the total over all trades, without stopping.`, '',
    '| Rule | Hours | Target | Trades a week | Won | Before cost | First coin that fills | Deepest drop | Losing run | Middle position | ' + COINS.map(s => 'Only ' + s).join(' | ') + ' |', '|' + '---|'.repeat(14), ...ids.map(line), ''].join('\n');
  writeFileSync(new URL('./percoco-sessions-results.md', import.meta.url), md); console.log(md);
}
