// Patronos strategy builder engine. A strategy is a small JSON "spec" the user builds in the desk
// (entry type, filters, exits, sizing, limits). The same code runs in three places:
//   - the desk (builder backtest; injected by builder/build.mjs inside the desk script, where ATR, pxStrategy... exist),
//   - the 24/7 server bot (supabase/functions/bot-tick, copied there by bot/extract.mjs),
//   - research/walkforward.mjs (1-year walk-forward test).
// Pure: candles + state in, new state + closed trades + events out. No network, no clock (ctx.now only).
import { ATR, RSIat, isPiv, pivots, htfContext, nyMinutes, nyDay, MODES, pxStrategy } from './engine.mjs';

/* ---------- the spec ---------- */
export const ENTRY_TYPES = {
  daytrade: { label: 'Patronos Day Trade', note: 'Gap reaction at the New York open: sweep, change of character, limit at the new gap, 4R.' },
  pullback: { label: 'Trend pullback', note: 'Trend up (fast EMA above slow EMA), price dips to the fast EMA and closes back above it. Mirror for shorts.' },
  breakout: { label: 'Range breakout', note: 'Close beyond the highest high / lowest low of the last N candles. Stop a set number of ATRs away.' },
  reversal: { label: 'RSI reversal', note: 'RSI leaves oversold (long) or overbought (short). Best with the regime filter off.' },
  breakout30: { label: 'Patronos Breakout 30m', note: 'A 30m candle closes beyond the high or low of the last 20 candles. Stop 3 ATR, target 4R unless changed. Filters and exits below do not apply.' },
  // Tested Dec 2026 (research/upgrade-results.md): the trend retest lost in every version (-238R in a year), so it is not offered in the app.
  retest: { hidden: true, label: 'Trend retest', note: 'With the 1h trend: a level breaks with a strong candle that leaves a gap, then a limit waits where price comes back to test the broken level from the other side.' },
  combo: { hidden: true, label: 'Day Trade + Trend retest', note: 'Both setups: the Day Trade gap reaction and the trend retest, whichever comes first.' },
};
/* Trading hours. 'ny' = New York open 9:30-11:30; 'any' = 24h; 'sessions' = only inside the ticked market sessions
   (each in its own city's time, so summer time is handled), and/or a custom window in UTC minutes. */
export const SESSIONS = {
  asia: { label: 'Asia (Tokyo 9:00-15:00)', tz: 'Asia/Tokyo', from: 540, to: 900 },
  london: { label: 'London (8:00-12:00)', tz: 'Europe/London', from: 480, to: 720 },
  newyork: { label: 'New York (9:30-16:00)', tz: 'America/New_York', from: 570, to: 960 },
};
const _tzF = {};
function tzMinutes(t, tz) { try { const f = _tzF[tz] = _tzF[tz] || new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = f.formatToParts(new Date(t)); return (+p.find(x => x.type === 'hour').value) * 60 + (+p.find(x => x.type === 'minute').value); } catch (e) { return Math.floor(t / 6e4) % 1440; } }
/* Is time t inside the spec's trading hours? */
export function inHours(spec, t) {
  if (spec.hours === 'any') return true;
  if (spec.hours === 'ny') { const m = nyMinutes(t); return m >= 570 && m < 690; }
  const inWin = (m, a, b) => (a <= b ? m >= a && m < b : m >= a || m < b);
  for (const k of spec.sessions) { const S = SESSIONS[k]; if (S && inWin(tzMinutes(t, S.tz), S.from, S.to)) return true; }
  const w = spec.custom; if (w && w.on) { const m = Math.floor(t / 6e4) % 1440; if (inWin(m, w.from, w.to)) return true; }
  return false;
}
export const DEFAULT_SPEC = {
  v: 1, name: 'Patronos Day Trade',
  entry: { type: 'daytrade', fast: 20, slow: 50, look: 48, rsiLo: 30, rsiHi: 70, stopAtr: 1.5 },
  tf: '5m', hours: 'ny', sessions: [], custom: { on: false, from: 0, to: 0 }, coins: ['BTC', 'ETH', 'SOL', 'XRP'], side: 'both',
  btc: { on: false },                                // altcoins: no trade against the BTC 1h structure trend
  // Defaults = the original Day Trade bot. The 1-year walk-forward (research/walkforward-results.md, Dec 2026) found the
  // trend filter, 4H filter, partial TP and trailing did not improve it, so they start off and are the user's choice.
  regime: { on: false, adx: 20, ema: 200 },         // 1h ADX(14) >= adx and price on the trade's side of the 1h EMA
  mtf: { on: false, ema: 50 },                       // 4h close and 4h EMA slope agree with the trade
  exit: { rr: 4, partial: { on: false, at: 1, pct: 50 }, be: true, trail: { on: false, atr: 2.5 }, legBe: true, maxBars: 0, runner: { on: false, pct: 50 } },
  vol: { on: false },                                // 30m breakout only: trade only while volatility is above its norm
  brk: { look: 20, stopAtr: 3, rr: 4 },              // 30m breakout only: candles in the range, stop in ATRs, target in times the stop (entry.look and exit.rr belong to the older rules)
  size: { conf: { on: false, min: 0.5, max: 1.5 }, maxPct: 2, usd: 0, cap: 0 }, // 30m breakout only: usd = lose these dollars at the stop on every trade, 0 = use maxPct; cap = margin x leverage, made smaller when the stop would lose more than these dollars, 0 = maxPct is the limit
  limits: { losses: 2, trades: 3, dayLossR: 3, beFree: false, maxOpen: 4, dayPct: 3, weekPct: 6 }, // beFree: a break-even exit is a trade, but not one of the losses; maxOpen: coins with a position at the same time (always one per coin); dayPct, weekPct: the server's loss stops in % of the Futures balance, 0 = none (30m breakout on Binance Demo; real money keeps 3 and 6)
  gold: { on: false, marginUsd: 100, lev: 20, mode: 'swing' }, // XAUUSDT futures next to the coins, with its own strategy (bot/gold.mjs) and size
  px: { on: false, pct: 0.5, usd: 0 },               // the Patronos Day Trade at the New York open next to the 30m breakout (pxSpec below), futures only; loses pct % of the balance, or usd dollars, at the stop
  trend: { on: false, rr: 3 },                       // the slow 4h trend on its own coins next to the 30m breakout (TREND below), futures only, same size setting; rr = target in times the stop, 3 or 4
  trial: { on: false, usd: 100, margin: 200, lev: 100, rr: 4, losses: 3, maxOpen: 2, beside: false, since: 0, trail: true, often: 0, altLev: 0, month: false, chase: 0, one: false, gap: 1, box: false }, // Patronos Day Trade Trial in place of the main strategy (TRIAL below, bot/trial.mjs), or next to it with beside: true (since = when that comparison began, ms; trail = the stop follows the profit, TRIAL_TRAIL, instead of a stop to the entry and two targets), futures only; margin x lev = the position, usd = the most a trade may lose, fees included (trialRisk); rr = target in times the stop, 3 or 4; losses = stop losses in a New York day before it stops, TRIAL.trades = no limit of its own; maxOpen = coins with a trial position at the same time, 1 to 4
  learn: { on: false, risk: .75, floor: 30, coins: 'top', vp: false, box: false, entry: 'now', fake: false }, // the breakout is run by the learning bot instead (bot/week.mjs, supabase/functions/week-bot): its own 13 signals and model on the most traded coins, futures on Binance Demo only; risk = % of the week's start a trade may lose, floor = most % it may lose in a week; coins = 'top' (the 30 most traded) or one of LEARN_COINS; vp = volume profile: 'poc' = only breakouts with the volume right behind them, 'value' = only breakouts that closed outside the value area, where 70% of the volume was traded (bot/week.mjs); entry = 'now' (at the breakout), 'retest' (only once a candle closed beyond the 20-candle level and price came back to it and held) or 'both' (that, and a level that price failed to break); fake = mind fake breakouts of the 4h value area: no trade for 24 hours in the direction that failed, and a trade the other way once the edge holds. The 30m rule then opens nothing new
  goal: { on: false, usd: 500, floor: 50, start: 0 }, // one try to double usd dollars within 30 days (goalState below), next to the main strategy; stops for good at +100%, at floor % of the money, or after 30 days. Binance Demo only
};
const num = (v, d, lo, hi) => { v = +v; if (!Number.isFinite(v)) v = d; return Math.max(lo, Math.min(hi, v)); };
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
/* Fills in defaults and clamps every number, so a bad or old spec can never break the bot or break the risk caps. */
const pick = (o, k, list) => (o && list.includes(+o[k]) ? +o[k] : list[0]);
export function normSpec(s) {
  s = s && typeof s === 'object' ? s : {}; const D = DEFAULT_SPEC, e = s.entry || {}, x = s.exit || {}, p = x.partial || {}, tr = x.trail || {};
  const r = s.regime || {}, m = s.mtf || {}, c = (s.size && s.size.conf) || {}, l = s.limits || {};
  const coins = Array.isArray(s.coins) ? s.coins.filter(k => D.coins.includes(k)) : D.coins;
  const free = e.type === 'breakout30', fixed = free && +((s.size || {}).usd) > 0, running = free && !!(s.mng || {}).run, capped = free && !fixed && +((s.size || {}).cap) > 0;
  const lo = num(c.min, D.size.conf.min, 0.25, 1), hi = num(c.max, D.size.conf.max, 1, 2);
  return {
    v: 1, name: String(s.name || D.name).slice(0, 60),
    entry: { type: ENTRY_TYPES[e.type] ? e.type : 'daytrade', fast: Math.round(num(e.fast, 20, 3, 100)), slow: Math.round(num(e.slow, 50, 5, 300)),
      look: Math.round(num(e.look, 48, 5, 300)), rsiLo: num(e.rsiLo, 30, 5, 45), rsiHi: num(e.rsiHi, 70, 55, 95), stopAtr: num(e.stopAtr, 1.5, 0.5, 5) },
    tf: ['1m', '15m'].includes(s.tf) && e.type !== 'breakout30' ? s.tf : '5m', hours: ['any', 'sessions'].includes(s.hours) ? s.hours : 'ny', coins: coins.length ? coins : D.coins.slice(),
    sessions: Array.isArray(s.sessions) ? [...new Set(s.sessions.filter(k => SESSIONS[k]))] : [],
    custom: { on: bool((s.custom || {}).on, false), from: Math.round(num((s.custom || {}).from, 0, 0, 1439)), to: Math.round(num((s.custom || {}).to, 0, 0, 1439)) },
    btc: { on: bool((s.btc || {}).on, false) },
    side: ['long', 'short'].includes(s.side) ? s.side : 'both',
    spot: bool(s.spot, true), // with "Send to Binance" on: buys go to spot too (never leveraged, never short)
    spotUsd: num(s.spotUsd, 500, 10, 15000), // most dollars per spot buy, whatever the futures leverage
    fut: { follow: bool((s.fut || {}).follow, false), margin: (s.fut || {}).margin === 'CROSSED' ? 'CROSSED' : 'ISOLATED' }, // futures margin mode; follow = leverage and mode as set on Binance per coin
    regime: { on: bool(r.on, D.regime.on), adx: num(r.adx, 20, 5, 50), ema: Math.round(num(r.ema, 200, 20, 400)) },
    vol: { on: bool((s.vol || {}).on, false) },
    brk: { look: Math.round(num((s.brk || {}).look, 20, 10, 96)), stopAtr: num((s.brk || {}).stopAtr, 3, 1.5, 5), rr: num((s.brk || {}).rr, 4, 1.5, 8) },
    mng: { run: running ? 1 : 0, be: free && !running ? pick(s.mng, 'be', [0, 1, 2]) : 0, part: free && !running ? pick(s.mng, 'part', [0, 1, 2]) : 0, pct: Math.round(num((s.mng || {}).pct, 50, 10, 90)) }, // 30m breakout, in times the stop distance: be = move the stop to the entry price there, part = take pct % of the profit there, 0 = off; run = 1: at the target only half closes, the rest goes on with a stop behind the swing points (swingStops)
    days: free && s.days === 'week' ? 'week' : 'all', // 'week' = Monday to Friday only (UTC)
    mtf: { on: bool(m.on, D.mtf.on), ema: Math.round(num(m.ema, 50, 10, 200)) },
    exit: { rr: num(x.rr, 4, 0, 20), partial: { on: bool(p.on, D.exit.partial.on), at: num(p.at, 1, 0.3, 10), pct: num(p.pct, 50, 10, 90) },
      be: bool(x.be, true), trail: { on: bool(tr.on, D.exit.trail.on), atr: num(tr.atr, 2.5, 0.5, 10) }, legBe: bool(x.legBe, true), maxBars: Math.round(num(x.maxBars, 0, 0, 2000)),
      runner: { on: bool((x.runner || {}).on, false), pct: num((x.runner || {}).pct, 50, 10, 90) } },
    size: { conf: { on: bool(c.on, D.size.conf.on), min: lo, max: hi }, full: bool((s.size || {}).full, false), maxPct: num((s.size || {}).maxPct, 2, 0.25, free ? 20 : 2), usd: fixed ? num(s.size.usd, 0, 10, 2000) : 0, cap: capped ? num(s.size.cap, 0, 10, 2000) : 0 }, // maxPct: most % of the balance lost at the stop (paper capital here, the Futures wallet on Binance); full (30m breakout only): always margin x leverage, without the 2% cap on the loss at the stop
    limits: { losses: Math.round(num(l.losses, 2, 1, 20)), trades: Math.round(num(l.trades, 3, 1, 50)), dayLossR: num(l.dayLossR, 3, 0.5, 50), beFree: bool(l.beFree, false), maxOpen: Math.round(num(l.maxOpen, 4, 1, 4)), dayPct: free ? num(l.dayPct, 3, 0, 90) : 3, weekPct: free ? num(l.weekPct, 6, 0, 90) : 6 },
    px: { on: free && bool((s.px || {}).on, false), pct: num((s.px || {}).pct, D.px.pct, 0.1, 5), usd: +((s.px || {}).usd) > 0 ? num(s.px.usd, 0, 10, 2000) : 0 },
    trend: { on: free && bool((s.trend || {}).on, false), rr: pick(s.trend, 'rr', [3, 4]) },
    trial: { on: free && bool((s.trial || {}).on, false), usd: +((s.trial || {}).usd) > 0 ? Math.round(num(s.trial.usd, 0, 5, 500)) : D.trial.usd, margin: Math.round(num((s.trial || {}).margin, D.trial.margin, 5, 1000)), lev: Math.round(num((s.trial || {}).lev, D.trial.lev, 1, 125)), rr: pick(s.trial, 'rr', [4, 3]), losses: Math.round(num((s.trial || {}).losses, D.trial.losses, 1, 10)), maxOpen: Math.round(num((s.trial || {}).maxOpen, D.trial.maxOpen, 1, 4)), beside: bool((s.trial || {}).beside, false), since: Math.max(0, +((s.trial || {}).since) || 0), trail: bool((s.trial || {}).trail, true), often: Math.round(num((s.trial || {}).often, 0, 0, 2)), altLev: Math.round(num((s.trial || {}).altLev, 0, 0, 125)), month: bool((s.trial || {}).month, false), chase: Math.round(num((s.trial || {}).chase, 0, 0, 3)), one: bool((s.trial || {}).one, false), gap: pick(s.trial, 'gap', [1, 15]), box: bool((s.trial || {}).box, false) },
    learn: { on: free && bool((s.learn || {}).on, false), risk: num((s.learn || {}).risk, D.learn.risk, .25, 2), floor: Math.round(num((s.learn || {}).floor, D.learn.floor, 10, 50)), coins: LEARN_COINS[(s.learn || {}).coins] ? s.learn.coins : 'top', vp: (v => v === true ? 'poc' : v === 'poc' || v === 'value' ? v : false)((s.learn || {}).vp), box: bool((s.learn || {}).box, false), entry: ['retest', 'both'].includes((s.learn || {}).entry) ? s.learn.entry : 'now', fake: bool((s.learn || {}).fake, false) },
    goal: { on: free && bool((s.goal || {}).on, false), usd: Math.round(num((s.goal || {}).usd, D.goal.usd, 50, 2000)), floor: [50, 0, 30, 70].includes((s.goal || {}).floor) ? s.goal.floor : 50, start: Math.round(num((s.goal || {}).start, 0, 0, 1e13)) },
    gold: { on: bool((s.gold || {}).on, false), marginUsd: num((s.gold || {}).marginUsd, D.gold.marginUsd, 5, 100000), lev: Math.round(num((s.gold || {}).lev, D.gold.lev, 1, 125)), mode: (s.gold || {}).mode === 'daily' ? 'daily' : 'swing' },
  };
}
/* The two ready-made bots behind the buttons in the app: the 30m breakout with the volatility filter, in two trading hours.
   They set the rule with its range, stop and target, the hours and the loss cap; coins, positions at the same time, margin, leverage, spot, gold and Binance settings stay the user's own. */
export const PRESETS = {
  ny: { name: 'Patronos Breakout · New York', hours: 'ny', maxPct: 2 },
  any: { name: 'Patronos Breakout · 24h', hours: 'any', maxPct: 1 },
};
export function applyPreset(s, id) {
  const P = PRESETS[id]; s = normSpec(s); if (!P) return s;
  return normSpec({ ...s, name: P.name, entry: { ...s.entry, type: 'breakout30' }, hours: P.hours, side: 'both', vol: { on: true }, brk: { ...DEFAULT_SPEC.brk }, mng: {}, days: 'all',
    size: { ...s.size, full: false, maxPct: P.maxPct, usd: 0, cap: 0 }, limits: { losses: 20, trades: 50, dayLossR: 50, beFree: true, maxOpen: s.limits.maxOpen, dayPct: 3, weekPct: 6 } });
}
/* The Day Trade that runs next to the 30m breakout: the original rule, New York open, at most 2 losses or 3 trades a day of its own. Its saved
   state is kept under "<coin>:DT". Four years, 0.10% cost: 319 trades, -40R (research/px-beside-results.md). On only because the owner asked for it. */
export const PX = { suffix: ':DT', tag: ' \u00b7 Day Trade' };
export const pxSpec = () => normSpec({ name: 'Patronos Day Trade', entry: { type: 'daytrade' }, hours: 'ny' });
/* The slow trend that runs next to the 30m breakout, on coins the breakout does not trade (Binance keeps one position per coin): a 4h candle (UTC) closes
   beyond the high or low of the 120 before it, stop 3 x ATR(14) of the 4h chart, target 3 (or 4) times the stop, any hour, any day. It has no volatility filter,
   no daily limits of its own and takes no place from maxOpen. State is saved as "<coin>:TR". Tests: research/trend-beside-results.md. */
export const TREND = { suffix: ':TR', tag: ' \u00b7 Tren', coins: ['BNB', 'DOGE', 'NEAR', 'TRX', 'ADA', 'UNI', 'LINK', 'AVAX', 'LTC', 'BCH'], tf: 144e5, look: 120, stopAtr: 3, warm: 260 };
export const trendRule = spec => ({ ...BREAKOUT, ...TREND, name: 'Patronos Trend \u00b7 4h', rr: spec.trend.rr });
export const trendSpec = spec => { const b = applyPreset({}, 'any'); return normSpec({ ...b, name: 'Patronos Trend \u00b7 4h', vol: { on: false }, brk: { ...b.brk, rr: spec.trend.rr }, size: spec.size }); };
/* h4: closed 4h candles; the rest as in stepBreakout, with the user's own strategy as spec. */
export const stepTrend = (m5, h4, st, spec, ctx) => { spec = normSpec(spec); return stepBreakout(m5, h4, st, trendSpec(spec), ctx, trendRule(spec)); };
/* Patronos Day Trade Trial: the owner's trial of a top-down day trade from the 1 day to the 1 minute chart, with entries on fair value gaps. The rules
   are in bot/trial.mjs, checked every minute. While it is on without strategy.trial.beside, the main strategy, the slow trend and the Day Trade open nothing new (trialSolo). With beside both bots trade. A coin
   on which one of them still holds a position stays closed to it. At most strategy.trial.maxOpen positions and its own daily limits. State is saved as "<coin>:PT". dir 'none': the side of the 15 minute gap that holds
   decides long or short; 'day' also needs the 1 day and 4 hour charts on that side. exit 'fixed': the whole
   position closes at strategy.trial.rr times the stop and the stop stays where it is (be false); 'levels' closes half there and the rest at the next level. The bot itself runs these with TRIAL_FULL on top (trialRule); TRIAL alone is the first version, kept for research. The smallest stop follows the
   size (trialRule): the distance at which margin x lev loses exactly usd, fees included. $200 x 100 with a $100 loss = 0.4%, $100 x 125 = 0.7%.
   It never goes above maxStop: a smaller position keeps the 0.7% stop and simply loses less than usd. sizes = the sizes that were tested; the app takes any margin and leverage.
   Tests: research/trial-results.md. */
export const TRIAL = { suffix: ':PT', tag: ' \u00b7 Day Trade Trial', name: 'Patronos Day Trade Trial', coins: ['BTC', 'ETH', 'SOL', 'XRP'], maxOpen: 2,
  dir: 'none', minStop: 0.004, maxStop: 0.007, exit: 'fixed', be: false, sizes: [{ margin: 200, lev: 100 }, { margin: 100, lev: 125 }, { margin: 200, lev: 125 }, { margin: 200, lev: 125, altLev: 50, usd: 150 }], alts: ['SOL', 'XRP'], wait: 20, fee: 0.001, warm: 140, late: 4 * 6e4, losses: 3, trades: 10 };
/* limit (Dec 30 2026, the owner's choice on a card): the entry is a limit order at the exact middle of the gap, bot/limit.mjs.
   hold (Dec 31 2026, also on a card): that order waits the full 20 minutes; until then it was taken away after 5 minutes when a candle closed beyond the move. */
export const TRIAL_FULL = { full: true, exit: 'levels', be: true, limit: true, hold: true };
/* strategy.trial.trail, the owner's choice on a card on Dec 27 2026: no target and no early stop to the entry. Once the price was 2% in profit the stop keeps 40% of the
   best profit so far and follows it. A position still open after 30 days is closed: the
   tests ran with that limit, and the result depends on it (14 days: +$161 / +$134 a month instead of +$263 / +$459, 7 days: about zero).
   The best of 1,584 ways out on 8 years, but it lives from a few large wins: research/trial-trail-results.md. */
/* lock, the owner's choice on a card on Dec 30 2026 after a trade that was 0.98% up closed at its stop: once 0.75% in profit the stop goes to 0.2% past the entry, which is a
   small profit after fees: research/trial-secure-results.md. Later that day the owner chose on a card to start the trailing at 6% and keep 30% (it was 2% and 40%, the numbers
   above): with this lock +$181 / +$507 a month instead of -$158 / +$191 at $200 x 125, research/trial-sweep-results.md. */
/* Since the sizes of Dec 30 2026 (BTC and ETH $200 x 125, SOL and XRP $200 x 50, the owner) the stop is wider and both steps moved: +0.2% from 1%, trailing from 4%.
   27,000 combinations of stop, lock, trailing and coins at once: research/trial-often-results.md. */
export const TRIAL_TRAIL = { from: 0.04, keep: 0.3, days: 30, lock: [0.01, 0.002] };
/* strategy.trial.chase (Dec 30 2026, the owner: "trailing stop mengejar kalau sudah profit ... 1 R banding 3 sampai 4 R"): the same entries, but the stop climbs in steps counted in
   times the first risk (R). steps: [best so far, where the stop goes]; a step below 1 also pays the fees. Then it keeps 30% from 8R. 0 = TRIAL_TRAIL above.
   Every tighter way of following (1R to 2R behind the price, or a fixed 1:3 / 1:4 target) lost money in both halves of 8 years: research/trial-chase-results.md.
   3 (Dec 31 2026, the owner, as one more choice in the menu): the first step already at 1.5 times the risk, research/trial-scalp-results.md. */
export const TRIAL_CHASE = [null, { r: 1, from: 8, keep: 0.3, days: 30, steps: [[3, 0.2], [6, 3], [8, 4]] }, { r: 1, from: 8, keep: 0.3, days: 30, steps: [[4, 3]] }, { r: 1, from: 8, keep: 0.3, days: 30, steps: [[1.5, 0.2], [6, 3], [8, 4]] }];
/* The trial's settings for one coin: SOL and XRP (TRIAL.alts) can have their own leverage, strategy.trial.altLev (0 = the same as the others). */
export const trialOf = (t, sym) => (t.altLev && TRIAL.alts.includes(sym) ? { ...t, lev: t.altLev } : t);
/* The coins the learning breakout may be limited to: the Trial's own four, four the Trial does not trade, so the two never wait for each other, or all eight. null = no limit. */
export const LEARN_COINS = { main: ['BTC', 'ETH', 'SOL', 'XRP'], other: ['BNB', 'DOGE', 'ADA', 'LINK'], all8: ['BNB', 'DOGE', 'ADA', 'LINK', 'BTC', 'ETH', 'SOL', 'XRP'] }; // all8: whatever the Trial holds or waits for is skipped for the next best signal on another coin
export const learnCoins = spec => LEARN_COINS[spec?.learn?.coins] || null;
/* Coins the learning breakout (week_bot.state) holds on Binance: closed to every other bot until it lets go. */
export const learnHolds = state => new Set(state?.mode === 'demo' ? (state.pos || []).map(p => p.c) : []);
/* Coins the Trial holds or waits for, from its saved states: closed to the learning breakout. */
export const trialHolds = rows => new Set((rows || []).filter(r => r.symbol.endsWith(TRIAL.suffix) && (r.state?.pos && !r.state.pos.noEx || r.state?.lim || r.state?.order)).map(r => r.symbol.slice(0, -TRIAL.suffix.length)));
export const trialSolo = spec => !!(spec && spec.trial.on && !spec.trial.beside);
/* Dollars lost at the stop before fees: a position of margin x lev, made smaller when the stop and the fees together would cost more than usd. */
export const trialRisk = (t, entry, sl) => { const d = Math.abs(entry - sl) / entry; return d > 0 ? +(d * Math.min(t.margin * t.lev, t.usd / (d + TRIAL.fee))).toFixed(4) : 0; };
/* strategy.trial.often (Dec 30 2026, the owner wants many trades a day): 0 = every condition, 1 = the 1 minute break may be a weak candle, 2 = also without a 15 minute level.
   Trend, strongest / weakest coin and the new 1 minute gap always count. Tests: research/trial-often-results.md. */
/* strategy.trial.month (Dec 30 2026): only trades in the direction of the coin's own last 30 days. The one addition out of 40 (trend, volatility, volume, candle patterns, hours,
   four learning models) that also did better on four coins the rules had never seen: research/trial-smart-results.md. */
/* The trial's rule with the user's own number of stop losses a day and positions at once, and the smallest stop that fits the size, never closer than 0.25% and never forced beyond 0.7%. */
/* strategy.trial.gap 15 (Dec 31 2026, the owner's choice on a card): the entry is the middle of a new 15 minute gap (gap15 in trial.mjs) instead of the 1 minute turn, and its limit
   order waits 5 hours. research/trial-fvg15.md */
export const TRIAL_GAP15 = { gap: 15, wait: 300 };
/* "Four boxes, or no trade" (strategy.trial.box with gap 15, strategy.learn.box; Jan 1 2027, from a reel the owner sent; research/weekly/README.md). Seen on side d at the closed candle h[i]:
   1 sweep = a candle dips under the last swing low and closes back above it; 2 brk = a later candle closed above the high between that swing low and the sweep, and the sweep's low still stands;
   3 gap = a fair value gap left since the sweep that is still open (only worked out with atr, one value a candle). Mirrored for shorts. null = no sweep in the last BOX.n candles. lo = the sweep's far end, where the
   stop goes behind. The fourth box, waiting for the 0.618-0.65 pullback, is left out on purpose: on old prices it missed the trades that paid. */
export const BOX = { n: 96, look: 60, side: 3, run: 300 };
export function boxes(h, i, d, atr) {
  const a = Math.max(0, i - BOX.run), n = i - a + 1, K = BOX.side, L = new Float64Array(n), H = new Float64Array(n), C = new Float64Array(n), piv = new Uint8Array(n); let s = null;
  for (let k = 0; k < n; k++) { const c = h[a + k]; L[k] = d > 0 ? c.l : -c.h; H[k] = d > 0 ? c.h : -c.l; C[k] = d * c.c; }
  for (let k = K; k < n - K; k++) { let ok = 1; for (let j = 1; j <= K; j++) if (L[k - j] <= L[k] || L[k + j] < L[k]) { ok = 0; break; } piv[k] = ok; }
  for (let k = BOX.look + K; k < n; k++) {
    if (s) { if (C[k] < s.lo) s = null; else { if (!s.brk) { s.lo = Math.min(s.lo, L[k]); if (C[k] > s.top) s.brk = k; } if (s.brk && L[k] < s.lo) s = null; } }
    let p = -1; for (let q = k - K; q > k - BOX.look; q--) if (piv[q] === 1) { p = q; break; }
    if (p >= 0 && L[k] < L[p]) { piv[p] = 2; if (C[k] > L[p]) { let top = -Infinity; for (let q = p; q <= k; q++) top = Math.max(top, H[q]); s = { k, lo: L[k], top, brk: 0 }; } }
  }
  if (!s || n - 1 - s.k > BOX.n) return null; let gap = false;
  if (atr) for (let k = s.k + 1, low; k < n && !gap; k++) if (L[k] > H[k - 2] + .08 * atr[a + k]) { low = Infinity; for (let q = k; q < n; q++) low = Math.min(low, L[q]); gap = low > H[k - 2]; }
  return { i: a + s.k, lo: d * s.lo, top: d * s.top, brk: s.brk > 0, gap };
}
export const trialRule = t => ({ ...TRIAL, ...TRIAL_FULL, ...(t.gap === 15 ? { ...TRIAL_GAP15, box: !!t.box } : {}), ...(t.trail ? { exit: 'trail', trail: TRIAL_CHASE[t.chase || 0] || TRIAL_TRAIL } : {}), losses: t.losses || TRIAL.losses, maxOpen: t.maxOpen || TRIAL.maxOpen, often: t.often || 0, month: !!t.month, minStop: +Math.max(0.0025, Math.min(TRIAL.maxStop, t.usd / (t.margin * t.lev) - TRIAL.fee)).toFixed(5) });
/* The one-month try at +100% (strategy.goal): Bot 1's rule with one position at a time, its own money and its own record. Each trade risks what one win
   at 4 times the stop still needs, at most a third of the money (a quarter for the first trade), and never past the floor. State is saved as "<coin>:GO".
   About half of the tries doubled without a floor, a third with a floor at 50% (research/month-attempt.mjs and month-beside-results.md). */
export const GOAL = { suffix: ':GO', tag: ' \u00b7 Agresif', days: 30, times: 2, part: 1 / 3, lev: 50, fee: 0.001 };
export const goalSpec = () => normSpec({ ...applyPreset({}, 'ny'), name: 'Patronos +100%' });
/* trades: [{why, opened, pnl}] of the bot, opened in ms. left = money of this try now; done: 'hit' | 'floor' | 'time' | null. */
export function goalState(g, trades, now) {
  const mine = trades.filter(t => String(t.why || '').endsWith(GOAL.tag) && t.opened >= g.start), left = +(g.usd + mine.reduce((a, t) => a + (+t.pnl || 0), 0)).toFixed(2), end = g.start + GOAL.days * 864e5;
  return { left, n: mine.length, won: mine.filter(t => +t.pnl > 0).length, end, done: left >= g.usd * GOAL.times * 0.98 ? 'hit' : left <= g.usd * (g.floor / 100 + 0.02) ? 'floor' : now >= end ? 'time' : null };
}
/* Dollars lost at the stop for the next trade of the try (fees come on top and are kept inside the floor). */
export function goalRisk(g, left, entry, sl) {
  const d = Math.abs(entry - sl) / entry, c = GOAL.fee / d, rr = DEFAULT_SPEC.brk.rr;
  return +Math.max(0, Math.min(GOAL.part * Math.max(g.usd, left), (left - g.usd * g.floor / 100) / (1 + c), (g.usd * GOAL.times - left) / Math.max(0.5, rr - c), GOAL.lev * left * d)).toFixed(4);
}
/* 'ny' | 'any' when the strategy trades exactly like that button, else null. */
export function presetOf(s) {
  if (!s) return null; s = normSpec(s);
  for (const id in PRESETS) { const p = applyPreset(s, id); if (JSON.stringify({ ...p, name: '' }) === JSON.stringify({ ...s, name: '' })) return id; }
  return null;
}
export function hoursText(s) {
  if (s.hours === 'any') return '24h'; if (s.hours === 'ny') return 'NY open only';
  const b = s.sessions.map(k => SESSIONS[k].label.split(' (')[0]);
  if (s.custom.on) { const f = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); b.push(`${f(s.custom.from)}-${f(s.custom.to)} UTC`); }
  return b.length ? b.join(' + ') : 'no hours chosen';
}
/* One line a person can read, for lists, notes and Telegram. */
export function describeSpec(s) {
  s = normSpec(s); const x = s.exit, bits = [ENTRY_TYPES[s.entry.type].label, s.tf];
  if (s.entry.type === 'breakout30') return [ENTRY_TYPES.breakout30.label, s.vol.on ? 'only in lively markets' : '', s.brk.look === 20 ? '' : `range ${s.brk.look} candles`, s.brk.stopAtr === 3 ? '' : `stop ${s.brk.stopAtr} ATR`, `target ${s.brk.rr}R`, s.mng.part ? `${s.mng.pct}% off at ${s.mng.part}R` : '', s.mng.be ? `break-even at ${s.mng.be}R` : '', s.mng.run ? 'half runs on' : '', s.side === 'both' ? '' : s.side + ' only', hoursText(s), s.days === 'week' ? 'Mon-Fri' : '', s.px.on ? '+ Day Trade' : '', s.trend.on ? '+ slow 4h trend' : '', s.goal.on ? '+ one-month try' : '', s.trial.on ? '+ Day Trade Trial' : '', s.gold.on ? '+ gold' : ''].filter(Boolean).join(' · ');
  if (s.regime.on) bits.push(`trend filter ADX ${s.regime.adx}+ / EMA ${s.regime.ema}`);
  if (s.mtf.on) bits.push('with the 4H trend');
  bits.push(x.rr ? `target ${x.rr}R` : 'no fixed target');
  if (x.partial.on) bits.push(`${x.partial.pct}% off at ${x.partial.at}R`);
  if (x.trail.on) bits.push(`trail ${x.trail.atr} ATR`);
  if (x.runner.on) bits.push(`${100 - x.runner.pct}% runner on swing points`);
  if (s.btc.on) bits.push('with the BTC trend');
  if (s.size.conf.on) bits.push(`size ${s.size.conf.min}–${s.size.conf.max}x by confidence`);
  bits.push(hoursText(s));
  if (s.gold.on) bits.push('+ gold');
  return bits.join(' · ');
}

/* ---------- indicators ---------- */
export function emaSeries(cs, n) { const out = new Array(cs.length), k = 2 / (n + 1); let e = null;
  for (let i = 0; i < cs.length; i++) { e = e == null ? cs[i].c : cs[i].c * k + e * (1 - k); out[i] = i >= n - 1 ? e : null; } return out; }
/* Wilder ADX(n) for every bar (null until it is ready). */
export function adxSeries(cs, n = 14) {
  const out = new Array(cs.length).fill(null); if (cs.length < 2 * n + 2) return out;
  let tr = 0, pdm = 0, ndm = 0, adx = null; const dxs = [];
  for (let i = 1; i < cs.length; i++) {
    const a = cs[i], b = cs[i - 1], up = a.h - b.h, dn = b.l - a.l;
    const t = Math.max(a.h - a.l, Math.abs(a.h - b.c), Math.abs(a.l - b.c)), p = up > dn && up > 0 ? up : 0, m = dn > up && dn > 0 ? dn : 0;
    if (i <= n) { tr += t; pdm += p; ndm += m; if (i < n) continue; } else { tr = tr - tr / n + t; pdm = pdm - pdm / n + p; ndm = ndm - ndm / n + m; }
    const pdi = tr ? 100 * pdm / tr : 0, ndi = tr ? 100 * ndm / tr : 0, dx = pdi + ndi ? 100 * Math.abs(pdi - ndi) / (pdi + ndi) : 0;
    if (adx == null) { dxs.push(dx); if (dxs.length === n) adx = dxs.reduce((s, v) => s + v, 0) / n; else continue; } else adx = (adx * (n - 1) + dx) / n;
    out[i] = { adx, pdi, ndi };
  }
  return out;
}
/* Higher-timeframe candles from lower ones (e.g. 4h from 1h), only complete buckets. */
export function aggregateTf(cs, fromMs, toMs) {
  const out = [], need = Math.round(toMs / fromMs); let cur = null;
  for (const c of cs) { const b = Math.floor(c.t / toMs) * toMs;
    if (!cur || cur.t !== b) { if (cur && cur.n === need) out.push(cur); cur = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v, tb: c.tb || 0, n: 1 }; }
    else { cur.h = Math.max(cur.h, c.h); cur.l = Math.min(cur.l, c.l); cur.c = c.c; cur.v += c.v; cur.tb += c.tb || 0; cur.n++; } }
  if (cur && cur.n === need) out.push(cur);
  return out;
}
/* Everything the filters need, computed once per call: 1h EMA + ADX, 4h candles + EMA. */
export function prepContext(h, spec, htfMs = 36e5) {
  const s4 = aggregateTf(h, htfMs, 144e5);
  return { h, emaH: emaSeries(h, spec.regime.ema), adxH: adxSeries(h, 14), h4: s4, ema4: emaSeries(s4, spec.mtf.ema), htfMs };
}
const lastIdx = (arr, t, len) => { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].t + len <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };

/* Trend regime on the 1h chart at time t (only fully closed candles). dir = +1 long / -1 short. */
export function regimeAt(cx, t, dir, spec) { // on the context chart (1h, or 15m for 1m entries)
  const i = lastIdx(cx.h, t, cx.htfMs); if (i < 0) return { ok: false, adx: null, why: 'no 1h data' };
  const a = cx.adxH[i], e = cx.emaH[i]; if (!a || e == null) return { ok: false, adx: a ? a.adx : null, why: 'trend filter warming up' };
  const side = (cx.h[i].c - e) * dir > 0, strong = a.adx >= spec.regime.adx, di = dir > 0 ? a.pdi >= a.ndi : a.ndi >= a.pdi;
  return { ok: side && strong && di, adx: a.adx, why: !strong ? `sideways (ADX ${a.adx.toFixed(0)})` : !side ? `price on the wrong side of the 1h EMA ${spec.regime.ema}` : !di ? 'trend points the other way' : '' };
}
/* 4h trend: close on the trade's side of the 4h EMA and the EMA moving that way over the last 3 candles. */
export function mtfAt(cx, t, dir) {
  const i = lastIdx(cx.h4, t, 144e5); if (i < 3 || cx.ema4[i] == null || cx.ema4[i - 3] == null) return { ok: false, why: '4H trend warming up' };
  const ok = (cx.h4[i].c - cx.ema4[i]) * dir > 0 && (cx.ema4[i] - cx.ema4[i - 3]) * dir > 0;
  return { ok, why: ok ? '' : 'against the 4H trend' };
}

/* ---------- entries: each returns a setup {dir, entry, sl, R, key, market, beLevel?, conf?} or null ---------- */
function entrySignal(cs, e, cx, htf, spec, ser) {
  const E = spec.entry, c = cs[e], atr = ATR(cs, e, 14);
  if (E.type === 'daytrade' || E.type === 'combo') {
    const a = pxStrategy(cs, e, htf, MODES.percoco, { rr: spec.exit.rr || 4, minStop: 0.0025, anyHour: spec.hours !== 'ny' });
    if (a && a.setup && (spec.hours === 'ny' || inHours(spec, c.t))) { const s = a.setup;
      return { dir: s.dir, entry: s.entry, sl: s.sl, R: s.R, key: s.key, market: false, beLevel: s.beLevel, q: (s.conf || 0) / 4 }; }
    if (E.type === 'daytrade') return null;
  }
  if (spec.hours === 'ny') { const m = nyMinutes(c.t); if (m < 570 || m >= 810) return null; }
  else if (!inHours(spec, c.t)) return null;
  if (E.type === 'retest' || E.type === 'combo') return retestSignal(cs, e, htf, atr);
  const stop = (d, ref) => ref - d * E.stopAtr * atr;
  if (E.type === 'pullback') {
    const f = ser.fast[e], s = ser.slow[e], fp = ser.fast[e - 1]; if (f == null || s == null || fp == null) return null;
    const d = f > s ? 1 : f < s ? -1 : 0; if (!d) return null;
    const touched = d > 0 ? c.l <= f : c.h >= f, closedBack = d > 0 ? c.c > f && c.c > c.o : c.c < f && c.c < c.o, prevAway = d > 0 ? cs[e - 1].c > fp : cs[e - 1].c < fp;
    if (!(touched && closedBack && prevAway)) return null;
    let ext = c.c; for (let k = e - 5; k <= e; k++) ext = d > 0 ? Math.min(ext, cs[k].l) : Math.max(ext, cs[k].h);
    const sl = ext - d * 0.25 * atr; const R = Math.abs(c.c - sl); if (R < 0.3 * atr || R > 4 * atr) return null;
    return { dir: d, entry: c.c, sl, R, key: c.t, market: true, q: Math.min(1, Math.abs(c.c - c.o) / ((c.h - c.l) || 1e-9)) };
  }
  if (E.type === 'breakout') {
    if (e < E.look + 1) return null; let hh = -Infinity, ll = Infinity;
    for (let k = e - E.look; k < e; k++) { hh = Math.max(hh, cs[k].h); ll = Math.min(ll, cs[k].l); }
    const d = c.c > hh && cs[e - 1].c <= hh ? 1 : c.c < ll && cs[e - 1].c >= ll ? -1 : 0; if (!d) return null;
    const sl = stop(d, c.c); return { dir: d, entry: c.c, sl, R: Math.abs(c.c - sl), key: c.t, market: true, q: Math.min(1, (c.h - c.l) / (1.5 * atr)) };
  }
  if (E.type === 'reversal') {
    const r0 = RSIat(cs, e - 1, 14), r1 = RSIat(cs, e, 14);
    const d = r0 < E.rsiLo && r1 >= E.rsiLo ? 1 : r0 > E.rsiHi && r1 <= E.rsiHi ? -1 : 0; if (!d) return null;
    const sl = stop(d, c.c); return { dir: d, entry: c.c, sl, R: Math.abs(c.c - sl), key: c.t, market: true, q: d > 0 ? Math.min(1, (E.rsiLo - Math.min(r0, E.rsiLo)) / 10 + 0.3) : Math.min(1, (Math.max(r0, E.rsiHi) - E.rsiHi) / 10 + 0.3) };
  }
  return null;
}

/* Trend retest (continuation): the 1h structure trend points one way; on the entry chart a swing level breaks the same way
   with a strong candle (body >= 50% of range, range >= 0.8 ATR) that leaves a fair value gap; price has not closed back
   through the level since. Limit order at the level (+0.1 ATR): the retest of the broken level from the other side.
   Stop 1 ATR beyond the level; break-even once price closes past the high (low) of the move after the break. */
export const RETEST = { look: 36, stopAtr: 1, w: 3 };
function retestSignal(cs, e, htf, atr) {
  const d = htf.trend || 0; if (!d || e < 140) return null;
  const piv = pivots(cs, e - 140, e, RETEST.w), lv = piv.filter(p => p.t === (d > 0 ? 'H' : 'L'));
  for (let b = e; b >= e - RETEST.look; b--) {
    let L = null; for (const p of lv) if (p.k <= b - RETEST.w - 1) L = p; if (!L) return null;
    const c = cs[b], pc = cs[b - 1];
    if (!((c.c - L.p) * d > 0 && (pc.c - L.p) * d <= 0)) continue;
    const rg = c.h - c.l; if (!(rg > 0 && Math.abs(c.c - c.o) / rg >= 0.5 && rg >= 0.8 * ATR(cs, b, 14) && (c.c - c.o) * d > 0)) return null;
    let gap = false; for (let k = b; k <= Math.min(e, b + 2); k++) if (d > 0 ? cs[k].l > cs[k - 2].h : cs[k].h < cs[k - 2].l) gap = true;
    if (!gap) return null;
    let legX = c.c; for (let k = b + 1; k <= e; k++) { if ((cs[k].c - L.p) * d <= 0) return null; legX = d > 0 ? Math.max(legX, cs[k].h) : Math.min(legX, cs[k].l); }
    const entry = L.p + d * 0.1 * atr, sl = L.p - d * RETEST.stopAtr * atr, R = Math.abs(entry - sl);
    if ((cs[e].c - entry) * d <= 0 || (legX - entry) * d < 1 * R) return null;
    return { dir: d, entry, sl, R, key: c.t + 1, market: false, beLevel: legX, q: 0.5 };
  }
  return null;
}
/* BTC trend for altcoins: the structure trend (BOS/CHoCH) of BTC's last closed 1h candles at time t. */
export function btcTrend(btcH, t) {
  if (!btcH || btcH.length < 40) return 0; let i = btcH.length - 1; while (i >= 0 && btcH[i].t + 36e5 > t) i--;
  return i >= 30 ? htfContext(btcH, i).trend || 0 : 0;
}

/* Confidence 0..1 from the trend strength, 4H agreement, the entry's own quality and volume. */
export function confidence(cs, e, sig, reg, mtf) {
  const adxPart = reg && reg.adx != null ? Math.max(0, Math.min(1, (reg.adx - 15) / 25)) : 0.5;
  const mtfPart = mtf ? (mtf.ok ? 1 : 0) : 0.5;
  let v = 0, n = 0; for (let k = Math.max(0, e - 20); k < e; k++) { v += cs[k].v; n++; }
  const volPart = n && v ? Math.max(0, Math.min(1, (cs[e].v / (v / n) - 0.8) / 1.2)) : 0.5;
  const q = Math.max(0, Math.min(1, sig.q == null ? 0.5 : sig.q));
  return +(0.3 * adxPart + 0.25 * mtfPart + 0.3 * q + 0.15 * volPart).toFixed(3);
}
/* More than 2% or a dollar amount: the position is sized so that the stop costs exactly that, whatever the margin setting says. */
export const exactRisk = spec => spec.size.usd > 0 || (!spec.size.cap && spec.size.maxPct > 2);
export const sizeMult = (spec, score) => (spec.size.conf.on ? +(spec.size.conf.min + (spec.size.conf.max - spec.size.conf.min) * score).toFixed(3) : 1);

/* Dollars lost at the stop: base risk (fixed margin x leverage, or risk $) times the confidence multiplier,
   never above ctx.maxRiskUsd (2% of capital). */
export function riskDollars(ctx, entry, sl, mult = 1) {
  let base = ctx.riskUsd || 0;
  if (ctx.marginUsd > 0 && entry > 0) base = ctx.marginUsd * (ctx.lev || 5) * Math.abs(entry - sl) / entry;
  const r = base * mult; return +Math.min(r, ctx.maxRiskUsd > 0 ? ctx.maxRiskUsd : r).toFixed(4);
}

/* Dollars lost at the stop with the 30m breakout's own size setting: a set amount, exactly maxPct, or margin x leverage under its cap. */
export const mainRisk = (spec, ctx, entry, sl) => spec.size.usd || exactRisk(spec) && ctx.maxRiskUsd || riskDollars(spec.size.cap ? { ...ctx, maxRiskUsd: spec.size.cap } : spec.size.full ? { ...ctx, maxRiskUsd: 0 } : ctx, entry, sl);

/* ---------- the bot, bar by bar ----------
   cs: closed entry-timeframe candles oldest first; h: closed context candles (ctxTf: 15m for 1m entries, else 1h); st: saved state or null;
   ctx: {riskUsd | marginUsd+lev, maxRiskUsd, tradesToday:[{t,R,why}], canOpen, sym}. Returns {st, closed, events}.
   events: {k:'order'|'fill'|'partial'|'stop'|'close'|'cancel'|'halt'|'skip', t, ...} for notes, Telegram and Binance. */
export const SPEC_OPT = { fee: 0.0007, expiry: 20, warm: 140 };
/* Context (higher) timeframe for an entry timeframe: 1m entries read 15m context (like the desk's 1m · 15m preset), others 1h. */
export const ctxTf = tf => (tf === '1m' ? '15m' : '1h');
export const TF_MS = { '1m': 6e4, '5m': 3e5, '15m': 9e5, '30m': 18e5, '1h': 36e5 };
/* The context candles stepSpec needs for a whole strategy, and the engine name its saved state carries. */
export const specCtx = spec => (spec.entry.type === 'breakout30' ? '30m' : ctxTf(spec.tf));
/* Is there room for a new position on coin sym? states: {coin: saved state}. A waiting order holds its place; a paper trade that never
   reached Binance does not when the bot trades on Binance. Gold has its own size and is not counted.
   sym "<coin>:DT" asks for the Day Trade next to it: Binance keeps one position per coin, so a coin held by one strategy is closed to the other. */
export function slotFree(spec, coins, states, sym, onBinance) {
  const pos = s => !!(s && s.pos && !(onBinance && s.pos.noEx)), main = k => !!(states[k] && states[k].order) || pos(states[k]), px = k => pos(states[k + PX.suffix]);
  const goal = k => pos(states[k + GOAL.suffix]), trial = k => pos(states[k + TRIAL.suffix]) || !!states[k + TRIAL.suffix]?.lim; // lim: its limit order waits on Binance
  if (sym.endsWith(TRIAL.suffix)) { const k = sym.slice(0, -TRIAL.suffix.length); return !main(k) && !px(k) && !goal(k) && Object.keys(states).filter(x => x !== sym && x.endsWith(TRIAL.suffix) && trial(x.slice(0, -TRIAL.suffix.length))).length < (spec.trial.maxOpen || TRIAL.maxOpen); }
  if (trial(sym.split(':')[0])) return false; // a coin the trial holds is closed to the others until it closes
  // The one-month try has its own money: it holds one position over all coins and takes no place from maxOpen, but a coin it holds is closed to the others.
  if (sym.endsWith(GOAL.suffix)) { const k = sym.slice(0, -GOAL.suffix.length); return !main(k) && !px(k) && !Object.keys(states).some(x => x.endsWith(GOAL.suffix) && pos(states[x])); }
  if (goal(sym.replace(PX.suffix, ''))) return false;
  const mine = sym.endsWith(PX.suffix), coin = mine ? sym.slice(0, -PX.suffix.length) : sym;
  if (mine ? main(coin) : px(coin)) return false;
  return [...new Set([...coins, ...Object.keys(states).filter(k => k.endsWith(PX.suffix)).map(k => k.slice(0, -PX.suffix.length))])].filter(k => k !== coin && ((coins.includes(k) && main(k)) || px(k))).length < spec.limits.maxOpen;
}
/* strategy.trial.one: the trial's coins all go the same way. The sides its other coins hold (open) or wait for (wait), or null when the setting is off.
   stepTrial opens nothing against either, and takes a waiting order away once the other side is open. */
export function trialSides(spec, states, sym, onBinance) {
  if (!spec.trial.one) return null; const open = [], wait = [];
  for (const [k, s] of Object.entries(states)) if (s && k !== sym && k.endsWith(TRIAL.suffix)) { if (s.pos && !(onBinance && s.pos.noEx)) open.push(s.pos.dir); if (s.lim) wait.push(s.lim.order.dir); else if (s.order) wait.push(s.order.dir); }
  return { open, wait };
}
export const specEngine = spec => (spec.entry.type === 'breakout30' ? 'breakout' : 'spec');
export function stepSpec(cs, h, st, spec, ctx = {}, opt = SPEC_OPT) {
  spec = normSpec(spec); if (spec.entry.type === 'breakout30') return stepBreakout(cs, h, st, spec, ctx);
  const closed = [], events = [], ltfMs = TF_MS[spec.tf], htfMs = TF_MS[ctxTf(spec.tf)];
  if (!cs || cs.length < opt.warm + 10) return { st, closed, events: [{ k: 'note', text: 'not enough candles' }] };
  if (!st || !st.lastT) return { st: { lastT: cs[cs.length - 1].t, order: null, pos: null, used: [], halt: null }, closed, events: [{ k: 'note', text: 'started' }] };
  st = JSON.parse(JSON.stringify(st)); const used = new Set(st.used || []); let { order, pos } = st; let halt = st.halt || null;
  const cx = prepContext(h, spec, htfMs), feeP = opt.fee ?? 0.0007, history = [...(ctx.tradesToday || [])], X = spec.exit;
  const ser = spec.entry.type === 'pullback' ? { fast: emaSeries(cs, spec.entry.fast), slow: emaSeries(cs, spec.entry.slow) } : null;
  const ev = (k, c, o) => events.push(Object.assign({ k, t: c.t, sym: ctx.sym }, o));
  const fin = (p, px, c, why) => {
    const gross = p.realR + p.size * (px - p.entry) * p.dir / p.R, R = gross - feeP * p.entry / p.R;
    const t = { t: c.t, dir: p.dir, entry: p.entry, exit: px, sl0: p.sl0, tp: p.tp, R: +R.toFixed(4), pnl: +(R * (p.riskUsd || 0)).toFixed(2), why: p.part || p.run ? why + ' (after partial)' : why,
      opened: p.openT, conf: p.conf, mult: p.mult };
    closed.push(t); history.push({ t: c.t, R, why: t.why }); ev('close', c, { dir: p.dir, px, R: t.R, pnl: t.pnl, why: t.why }); return t; };
  let hi = 0;
  for (let e = opt.warm; e < cs.length; e++) {
    const c = cs[e]; if (c.t <= st.lastT) continue;
    while (hi < h.length && h[hi].t + cx.htfMs <= c.t) hi++;
    const htf = hi >= 30 ? htfContext(h, hi - 1) : { trend: 0, fvgs: [] };
    const bars = t0 => Math.round((c.t - t0) / ltfMs);
    // 1. pending order: market orders fill at this candle's open, limits when touched
    if (order && !pos) { const d = order.dir;
      let px = null;
      if (order.market) { px = c.o; if ((px - order.sl) * d <= 0) { ev('cancel', c, { why: 'gapped past the stop' }); order = null; } }
      else if (d > 0 ? c.l <= order.entry : c.h >= order.entry) px = order.entry;
      else if ((order.tp != null && (c.h - order.tp) * d >= 0) || (d > 0 ? c.l <= order.sl : c.h >= order.sl) || bars(order.t0) > opt.expiry) { ev('cancel', c, { why: 'setup expired' }); order = null; }
      if (order && px != null) {
        const R = Math.abs(px - order.sl), tp = X.rr ? px + d * X.rr * R : null;
        pos = { dir: d, entry: px, sl: order.sl, sl0: order.sl, R, tp, beLevel: order.beLevel, openT: c.t, be: false, part: false, size: 1, realR: 0, peak: px,
          conf: order.conf, mult: order.mult, riskUsd: riskDollars(ctx, px, order.sl, order.mult) };
        order = null; ev('fill', c, { dir: d, px, sl: pos.sl, tp: pos.tp, riskUsd: pos.riskUsd, conf: pos.conf, mult: pos.mult });
        if (d > 0 ? c.l <= pos.sl : c.h >= pos.sl) { fin(pos, pos.sl, c, 'Stop loss'); pos = null; }
      }
    } else if (pos) { const d = pos.dir;
      // 2. open position: stop first (conservative), then the partial, then the final target
      if (d > 0 ? c.l <= pos.sl : c.h >= pos.sl) { fin(pos, pos.sl, c, pos.trailed ? 'Trailing stop' : pos.be ? 'Break-even' : 'Stop loss'); pos = null; }
      else {
        const tp1 = pos.entry + d * X.partial.at * pos.R;
        if (X.partial.on && !pos.part && (d > 0 ? c.h >= tp1 : c.l <= tp1)) {
          const px = tp1, f = X.partial.pct / 100;
          pos.realR += f * X.partial.at; pos.size = +(1 - f).toFixed(4); pos.part = true;
          if (X.be) { const be = d > 0 ? pos.entry * 1.0004 : pos.entry * 0.9996; if ((be - pos.sl) * d > 0) { pos.sl = be; pos.be = true; } }
          ev('partial', c, { dir: d, px, pct: X.partial.pct, at: X.partial.at, sl: pos.sl });
        }
        if (pos.tp != null && (d > 0 ? c.h >= pos.tp : c.l <= pos.tp)) {
          if (X.runner.on && !pos.run) { const f = X.runner.pct / 100, px = pos.tp;
            pos.realR += pos.size * f * X.rr; pos.size = +(pos.size * (1 - f)).toFixed(4); pos.run = true; pos.tp = null;
            const be = d > 0 ? pos.entry * 1.0004 : pos.entry * 0.9996; if ((be - pos.sl) * d > 0) { pos.sl = be; pos.be = true; }
            ev('partial', c, { dir: d, px, pct: X.runner.pct, at: X.rr, sl: pos.sl });
          } else { fin(pos, pos.tp, c, `Take profit ${X.rr}R`); pos = null; }
        }
        else if (X.maxBars && bars(pos.openT) >= X.maxBars) { fin(pos, c.c, c, 'Time exit'); pos = null; }
      }
    }
    // 3. after the candle closes: break-even on the leg extreme (Day Trade rule) and the ATR trail
    if (pos) { const d = pos.dir, old = pos.sl;
      pos.peak = d > 0 ? Math.max(pos.peak, c.c) : Math.min(pos.peak, c.c);
      if (X.legBe && pos.beLevel != null && !pos.be && (c.c - pos.beLevel) * d > 0) { const be = d > 0 ? pos.entry * 1.0004 : pos.entry * 0.9996; if ((be - pos.sl) * d > 0) pos.sl = be; pos.be = true; }
      const armed = X.partial.on ? pos.part : (pos.peak - pos.entry) * d >= pos.R;
      if (pos.run) { // runner: stop under the last confirmed swing low (above the last swing high for shorts), never backwards
        const pv = pivots(cs, e - 40, e, 2).filter(p => p.t === (d > 0 ? 'L' : 'H')).pop();
        if (pv) { const ns = pv.p - d * 0.1 * ATR(cs, e, 14); if ((ns - pos.sl) * d > 0 && (c.c - ns) * d > 0) { pos.sl = ns; pos.trailed = true; } } }
      if (X.trail.on && armed) { const ns = pos.peak - d * X.trail.atr * ATR(cs, e, 14); if ((ns - pos.sl) * d > 0 && (c.c - ns) * d > 0) { pos.sl = ns; pos.trailed = true; } }
      if (pos.sl !== old) ev('stop', c, { dir: d, sl: pos.sl, why: pos.trailed ? 'trail' : 'break-even' });
    }
    // 4. new setup
    if (!pos && !order) {
      let sig = entrySignal(cs, e, cx, htf, spec, ser);
      // stops so tight that fees eat over a quarter of the risk are skipped (same rule as the Day Trade costMax)
      if (sig && feeP * sig.entry / sig.R > 0.25) sig = null;
      if (sig && !used.has(sig.key)) { used.add(sig.key);
        const d = sig.dir, dk = nyDay(c.t), td = history.filter(t => nyDay(t.t) === dk), dayR = td.reduce((s, t) => s + t.R, 0);
        let why = '';
        if (spec.side !== 'both' && (spec.side === 'long') !== (d > 0)) why = spec.side + ' only';
        const reg = spec.regime.on ? regimeAt(cx, c.t, d, spec) : null, mt = spec.mtf.on ? mtfAt(cx, c.t, d) : null;
        if (!why && spec.btc.on && ctx.sym !== 'BTC' && ctx.btcH) { const bt = btcTrend(ctx.btcH, c.t); if (bt === -d) why = 'against the BTC trend'; }
        if (!why && reg && !reg.ok) why = reg.why; if (!why && mt && !mt.ok) why = mt.why;
        if (!why && dayR <= -spec.limits.dayLossR) { why = 'daily loss limit'; if (halt !== dk) { halt = dk; ev('halt', c, { why: `Daily loss limit hit (${dayR.toFixed(2)}R). No new trades until tomorrow (New York day).` }); } }
        if (!why && (td.filter(t => t.R < 0 && !(spec.limits.beFree && /^Break-even/.test(t.why || ''))).length >= spec.limits.losses || td.length >= spec.limits.trades)) why = 'daily trade limit';
        if (!why && ctx.slotFree === false) why = 'max open positions';
        if (!why && ctx.canOpen === false) why = 'bot paused';
        if (why) { if (events.length < 50) ev('skip', c, { dir: d, why }); }
        else {
          const conf = confidence(cs, e, sig, reg || regimeAt(cx, c.t, d, spec), mt || mtfAt(cx, c.t, d)), mult = sizeMult(spec, conf);
          order = { dir: d, entry: sig.entry, sl: sig.sl, tp: X.rr ? sig.entry + d * X.rr * sig.R : null, beLevel: sig.beLevel, market: sig.market, t0: c.t, conf, mult };
          ev('order', c, { dir: d, px: sig.entry, sl: sig.sl, market: sig.market, conf, mult });
        }
      }
    }
    st.lastT = c.t;
  }
  return { st: { lastT: st.lastT, order, pos, used: [...used].slice(-80), halt }, closed, events };
}

/* ---------- 30m breakout (entry.type 'breakout30') ----------
   A 30m candle closes beyond the high (low) of the 20 candles before it: market entry right after that close, long and short,
   stop 3 x ATR(14) of the 30m chart, target 4R, nothing in between. Side, hours, coins and daily limits come from the spec; filters,
   exits and the confidence score do not apply, except spec.vol: skip a signal while ATR(14) is below its average of the 200 candles
   before (research/breakout-filters-results.md). Steps on 5m candles, so an entry goes out within one bot run (stepSpec reports a market
   fill only after the next candle has closed, which on 30m is too late to send to Binance). Why this rule: research/more-trades-results.md. */
export const BREAKOUT = { name: 'Patronos Breakout · 30m', look: 20, atr: 14, stopAtr: 3, rr: 4, warm: 250, norm: 200,
  fee: 0.001, maxCost: 0.25, late: 15 * 6e4 }; // fee: market in and out; skip when fees eat over 25% of the risk; late: never enter on an old signal

/* The breakout rule with the user's own range, stop and target. */
export const breakoutRule = spec => ({ ...BREAKOUT, ...spec.brk });
/* Map(time a candle closes -> {dir, stop distance, lively}) from closed 30m candles (or G.tf ones), oldest first. */
export function breakoutSignals(m30, G = BREAKOUT) {
  const out = new Map(), atr = []; let a = null, sum = 0; // sum: the last G.norm ATRs before this candle
  for (let i = 0; i < m30.length; i++) {
    const c = m30[i], p = i ? m30[i - 1].c : c.o, tr = Math.max(c.h - c.l, Math.abs(c.h - p), Math.abs(c.l - p)); a = a == null ? tr : a + (tr - a) / G.atr;
    const lively = i >= G.norm && a >= sum / G.norm; atr.push(a); sum += a - (i >= G.norm ? atr[i - G.norm] : 0);
    if (i < G.warm) continue;
    let hi = -Infinity, lo = Infinity; for (let k = i - G.look; k < i; k++) { hi = Math.max(hi, m30[k].h); lo = Math.min(lo, m30[k].l); }
    const d = c.c > hi ? 1 : c.c < lo ? -1 : 0; if (d) out.set(c.t + (G.tf || 18e5), { dir: d, stop: G.stopAtr * a, lively });
  }
  return out;
}
/* Map(time a 30m candle closes -> {1: stop for a long, '-1': stop for a short}) at each candle that confirms a swing point (3 candles on each side):
   0.1 ATR(14) beyond that low (high), only when the candle closed on the right side of it. */
export function swingStops(m30, G = BREAKOUT, w = 3) {
  const out = new Map(); let a = null;
  for (let i = 0; i < m30.length; i++) {
    const c = m30[i], p = i ? m30[i - 1].c : c.o, tr = Math.max(c.h - c.l, Math.abs(c.h - p), Math.abs(c.l - p)), k = i - w; a = a == null ? tr : a + (tr - a) / G.atr; if (k < w) continue;
    let lo = true, hi = true; for (let j = k - w; j <= i; j++) if (j !== k) { if (m30[j].l <= m30[k].l) lo = false; if (m30[j].h >= m30[k].h) hi = false; }
    const s = {}; if (lo && m30[k].l < c.c) s[1] = m30[k].l - 0.1 * a; if (hi && m30[k].h > c.c) s[-1] = m30[k].h + 0.1 * a; if (1 in s || -1 in s) out.set(c.t + (G.tf || 18e5), s);
  }
  return out;
}
/* Hours are judged at the entry (the 30m close). 'ny' = entries at 9:30, 10:00, 10:30 and 11:00 New York, Monday to Friday, as tested over 4 years. */
export function breakoutHours(spec, t) {
  if (!inHours(spec, t)) return false;
  if (spec.hours !== 'ny' && spec.days !== 'week') return true;
  const day = new Date(t).getUTCDay(); return day > 0 && day < 6; // the New York open is on the same date in UTC
}
/* m5: closed 5m candles, m30: closed 30m candles; st: saved state or null; ctx as in stepSpec, plus now? (ms). */
export function stepBreakout(m5, m30, st, spec, ctx = {}, G = null) {
  spec = normSpec(spec); G = G || breakoutRule(spec);
  const closed = [], events = [], note = text => ({ st, closed, events: [{ k: 'note', text }] });
  if (!m5 || !m5.length || !m30 || m30.length <= G.warm) return note('not enough candles');
  if (!st || st.engine !== 'breakout' || !st.lastT) { st = { engine: 'breakout', lastT: m5[m5.length - 1].t, pos: null }; return note('started'); }
  let pos = st.pos ? { ...st.pos } : null, lastT = st.lastT; const signals = breakoutSignals(m30, G), swings = spec.mng.run || (pos && pos.mng && pos.mng.run) ? swingStops(m30, G) : null, history = [...(ctx.tradesToday || [])];
  const ev = (k, c, o) => events.push({ k, t: c.t, sym: ctx.sym, ...o });
  for (const c of m5) {
    if (c.t <= lastT) continue; lastT = c.t;
    if (pos) {
      const d = pos.dir, M = pos.mng || {}; let px = null, why = pos.ran ? 'Trailing stop' : pos.be ? 'Break-even' : 'Stop loss';
      if ((c.o - pos.sl) * d <= 0) px = c.o; // opened past the stop
      else if (d > 0 ? c.l <= pos.sl : c.h >= pos.sl) px = pos.sl;
      else if (M.run) { // half closes at the target and the stop goes to the entry price; from then on the stop follows the swing points, never backwards
        if (!pos.ran && (d > 0 ? c.h >= pos.tp : c.l <= pos.tp)) { pos.ran = true; pos.took = { pct: 50, at: +(Math.abs(pos.tp - pos.entry) / pos.R).toFixed(4) }; pos.sl = pos.entry; ev('partial', c, { dir: d, px: pos.tp, pct: 50, at: +pos.took.at.toFixed(1), sl: pos.sl, run: true }); }
        const s = pos.ran && (swings.get(c.t + 3e5) || {})[d]; if (s && (s - pos.sl) * d > 0) { pos.sl = s; ev('stop', c, { dir: d, sl: s, why: 'trailing' }); }
      }
      else if (d > 0 ? c.h >= pos.tp : c.l <= pos.tp) { px = pos.tp; why = `Take profit ${+(Math.abs(pos.tp - pos.entry) / pos.R).toFixed(1)}R`; } // the target it was opened with
      else { // still open: part of the profit, then the stop to the entry price (fees included), from the next candle on
        const at = r => (d > 0 ? c.h >= pos.entry + r * pos.R : c.l <= pos.entry - r * pos.R);
        const toBe = M.be && !pos.be && at(M.be); if (toBe) { pos.be = true; pos.sl = pos.entry + d * G.fee * pos.entry; }
        if (M.part && !pos.took && at(M.part)) { pos.took = { pct: M.pct, at: M.part }; ev('partial', c, { dir: d, px: pos.entry + d * M.part * pos.R, pct: M.pct, at: M.part, sl: pos.sl }); }
        if (toBe) ev('stop', c, { dir: d, sl: pos.sl, why: 'break-even' });
      }
      if (px != null) {
        const p = pos.took ? pos.took.pct / 100 : 0, R = +((p * (pos.took ? pos.took.at * pos.R : 0) + (1 - p) * (px - pos.entry) * d - G.fee * pos.entry) / pos.R).toFixed(4) + 0, pnl = +(R * pos.riskUsd).toFixed(2);
        closed.push({ t: c.t, dir: d, entry: pos.entry, exit: px, sl0: pos.sl0, tp: pos.tp, R, pnl, why, opened: pos.openT, conf: 0.5, mult: 1 }); history.push({ t: c.t, R, why });
        ev('close', c, { dir: d, px, R, pnl, why }); pos = null;
      }
    }
    const s = signals.get(c.t + 3e5);
    if (pos || !s || ctx.canOpen === false || (ctx.now && ctx.now - c.t - 3e5 > G.late) || G.fee * c.c / s.stop > G.maxCost) continue;
    if ((spec.side !== 'both' && (spec.side === 'long') !== (s.dir > 0)) || !breakoutHours(spec, c.t + 3e5)) continue;
    if (spec.vol.on && !s.lively) { ev('skip', c, { dir: s.dir, why: 'market too quiet' }); continue; }
    const day = nyDay(c.t), td = history.filter(t => nyDay(t.t) === day), lost = td.filter(t => t.R < 0).length;
    if (lost >= spec.limits.losses || td.length >= spec.limits.trades || td.reduce((a, t) => a + t.R, 0) <= -spec.limits.dayLossR) { ev('skip', c, { dir: s.dir, why: 'daily trade limit' }); continue; }
    if (ctx.slotFree === false) { ev('skip', c, { dir: s.dir, why: 'max open positions' }); continue; }
    const d = s.dir, sl = c.c - d * s.stop;
    pos = { dir: d, entry: c.c, sl, sl0: sl, R: s.stop, tp: c.c + d * G.rr * s.stop, openT: c.t, ...(spec.mng.be || spec.mng.part || spec.mng.run ? { mng: spec.mng } : {}), riskUsd: ctx.riskOf ? ctx.riskOf(c.c, sl) : mainRisk(spec, ctx, c.c, sl) };
    ev('fill', c, { dir: d, px: pos.entry, sl, tp: pos.tp, riskUsd: pos.riskUsd, conf: 0.5, mult: 1, ...(spec.mng.run ? { tpPart: 50 } : {}) });
  }
  return { st: { engine: 'breakout', lastT, pos }, closed, events };
}

/* Whole-history backtest of one coin: the same stepper, started at the warm-up bar. */
export function backtestSpec(cs, h, spec, ctx = { riskUsd: 100 }) {
  if (!cs || cs.length < SPEC_OPT.warm + 20) return [];
  if (normSpec(spec).entry.type === 'breakout30') return stepBreakout(cs, aggregateTf(cs, 3e5, 18e5), { engine: 'breakout', lastT: cs[0].t, pos: null }, spec, ctx).closed;
  const st0 = { lastT: cs[SPEC_OPT.warm].t, order: null, pos: null, used: [], halt: null };
  return stepSpec(cs, h, st0, spec, ctx).closed;
}

/* ---------- reports ---------- */
/* trades: [{t, R, pnl, sym}] -> win rate, R, P&L, max drawdown (R), best/worst coin, profit factor. */
export function summarize(trades) {
  const n = trades.length, w = trades.filter(t => t.R > 0).length, R = trades.reduce((s, t) => s + t.R, 0), pnl = trades.reduce((s, t) => s + (+t.pnl || 0), 0);
  let eq = 0, pk = 0, dd = 0; [...trades].sort((a, b) => a.t - b.t).forEach(t => { eq += t.R; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); });
  const gw = trades.filter(t => t.R > 0).reduce((s, t) => s + t.R, 0), gl = -trades.filter(t => t.R < 0).reduce((s, t) => s + t.R, 0);
  const by = {}; trades.forEach(t => { const k = t.sym || '?'; (by[k] = by[k] || { sym: k, n: 0, R: 0 }); by[k].n++; by[k].R += t.R; });
  const coins = Object.values(by).sort((a, b) => b.R - a.R).map(c => ({ ...c, R: +c.R.toFixed(2) }));
  return { n, wins: w, win: n ? w / n : 0, R: +R.toFixed(2), avgR: n ? +(R / n).toFixed(3) : 0, pnl: +pnl.toFixed(2), maxDD: +dd.toFixed(2), pf: gl ? +(gw / gl).toFixed(2) : gw ? Infinity : 0,
    best: coins[0] || null, worst: coins.length > 1 ? coins[coins.length - 1] : null, coins };
}
export function weeklyText(trades, now, label = 'Patronos weekly report') {
  const since = now - 7 * 864e5, wk = trades.filter(t => t.t >= since && t.t <= now), s = summarize(wk);
  const f = v => (v >= 0 ? '+' : '') + v.toFixed(2);
  const lines = [`${label} · ${new Date(since).toISOString().slice(0, 10)} → ${new Date(now).toISOString().slice(0, 10)}`];
  if (!s.n) { lines.push('No closed trades this week.'); return lines.join('\n'); }
  lines.push(`Trades: ${s.n} · Win rate: ${(s.win * 100).toFixed(0)}% (${s.wins}/${s.n})`, `Total: ${f(s.R)}R · P&L: ${s.pnl >= 0 ? '+' : '-'}$${Math.abs(s.pnl).toFixed(2)}`,
    `Max drawdown: ${s.maxDD.toFixed(2)}R · Profit factor: ${s.pf === Infinity ? '∞' : s.pf}`);
  if (s.best) lines.push(`Best coin: ${s.best.sym} ${f(s.best.R)}R (${s.best.n})`);
  if (s.worst) lines.push(`Worst coin: ${s.worst.sym} ${f(s.worst.R)}R (${s.worst.n})`);
  return lines.join('\n');
}
/* Telegram text for one bot event. */
export function eventText(ev, spec, mode = 'Paper') {
  const side = ev.dir > 0 ? 'LONG' : 'SHORT', p = v => (v == null ? '—' : (+v).toPrecision(6).replace(/\.?0+$/, ''));
  const head = `Patronos bot · ${mode} · ${ev.sym || ''}`;
  if (ev.k === 'fill') return `${head}\nOPEN ${side} @ ${p(ev.px)}\nSL ${p(ev.sl)}${ev.tp != null ? ' · TP ' + p(ev.tp) : ''}\nRisk $${(+ev.riskUsd || 0).toFixed(2)} · confidence ${Math.round((ev.conf || 0) * 100)}% (${ev.mult}x)\n${spec ? spec.name : ''}`;
  if (ev.k === 'partial') return `${head}\nTP1: ${ev.pct}% closed at ${ev.at}R (${p(ev.px)}). Stop now ${p(ev.sl)}.`;
  if (ev.k === 'close') return `${head}\n${ev.R > 0 ? 'WIN' : ev.R < 0 ? 'LOSS' : 'FLAT'} ${side} closed @ ${p(ev.px)} · ${ev.R >= 0 ? '+' : ''}${(+ev.R).toFixed(2)}R ($${(+ev.pnl || 0).toFixed(2)})\n${ev.why}`;
  if (ev.k === 'halt') return `${head}\nKILL SWITCH: ${ev.why}`;
  return null;
}

/* ---------- walk-forward ----------
   runs: {variantId: [{t, R, sym}...]} each variant's trades over the whole period (from backtestSpec).
   Rolling: choose the best variant on `train` ms of history (by total R, at least minTrades), then take only its trades in the
   next `test` ms. Out-of-sample result = all the test slices joined. */
export function walkForward(runs, start, end, train, test, minTrades = 8) {
  const folds = [], oos = [];
  for (let t0 = start; t0 + train + test <= end + 1; t0 += test) {
    const tr = [t0, t0 + train], te = [t0 + train, t0 + train + test];
    let best = null;
    for (const [id, ts] of Object.entries(runs)) { const a = ts.filter(x => x.t >= tr[0] && x.t < tr[1]); if (a.length < minTrades) continue;
      const R = a.reduce((s, x) => s + x.R, 0); if (!best || R > best.R) best = { id, R, n: a.length }; }
    const got = best ? runs[best.id].filter(x => x.t >= te[0] && x.t < te[1]) : [];
    oos.push(...got); folds.push({ train: tr, test: te, pick: best && best.id, trainR: best ? +best.R.toFixed(2) : null, trainN: best ? best.n : 0, testR: +got.reduce((s, x) => s + x.R, 0).toFixed(2), testN: got.length });
  }
  return { folds, oos, sum: summarize(oos) };
}
