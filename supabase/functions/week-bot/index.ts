// Patronos Breakout as a learning bot: tries to double its money within seven days. With strategy.learn on, the server bot on and "Send to Binance" on, its orders go to
// Binance Demo through /api/signal (week-demo.mjs), which refuses them with real-money keys. Without strategy.learn it only trades on paper.
// Called every 15 minutes by pg_cron (supabase/migrations/20261231_week_bot.sql). Rules and money: bot/week.mjs. Model: bot/week-model.json, made by research/weekly/train.py.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { signals, profile, outside, usable, level, rejects, patient, RT, fakes, caught, FK, score, advance, settle, enter, equity, fresh, WB, RULES, M15 } from './week.mjs';
import { demo, look } from './week-demo.mjs';
import { normSpec, trialSolo, trialHolds, learnCoins, boxes, TRIAL } from '../bot-tick/spec.mjs';
import { pushRun, deliver } from '../bot-tick/push.mjs';
const HOST = 'https://data-api.binance.vision/api/v3/', MIN = 6e4;
const PEG = new Set('USDC BUSD TUSD USDP PAX DAI FDUSD USDS USDSB UST USTC SUSD EUR GBP AUD TRY BRL PAXG XAUT AEUR EURI USD1 BFUSD USDE XUSD WBTC WBETH BNSOL VAI RLUSD U RWUSD KGST USDSOLD MUB'.split(' '));
const SIGNAL_URL = Deno.env.get('SIGNAL_URL') || 'https://patronos-quant-bot.vercel.app/api/signal';
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
/* One message with a one-time ticket, as bot-tick does. null = no answer (the order may be there). */
const sender = (db: any, user: string) => async (msg: unknown) => { const body = JSON.stringify(msg), { data: ticket } = await db.rpc('signal_ticket_new', { u: user, h: await sha(body) }); if (!ticket) return { code: 403, body: { error: 'this account may not use the Binance keys' } };
  try { const r = await fetch(SIGNAL_URL, { method: 'POST', headers: { 'content-type': 'application/json', 'x-bot-ticket': ticket }, signal: AbortSignal.timeout(20000), body }); return { code: r.status, body: await r.json().catch(() => ({})) }; } catch (_) { return null; } };
/* Everything this run opened and closed goes out as one message per phone (push.mjs). */
const WHY: Record<string, string> = { target: 'Take profit', stop: 'Stop loss', time: 'Time exit', hand: 'By hand', goal: 'Goal', floor: 'Floor' };
async function phones(db: any, user: string, evs: any[]) {
  const items = evs.map((e) => e.k === 'open' ? { ev: { k: 'fill', t: e.t0, sym: e.c, dir: e.dir, px: e.e, sl: e.stop, tp: e.tp, by: 'Breakout' }, ex: { fut: e.unsure ? 'unsure' : 'sent' } } : e.k === 'close' ? { ev: { k: 'close', t: e.t1, sym: e.c, dir: e.dir, px: null, R: e.R, pnl: e.usd, why: WHY[e.why] || '', by: 'Breakout' }, ex: { fut: 'nothing to close' } } : e.k === 'end' ? { ev: { k: 'end', t: e.to, a: e.a, b: e.b, why: e.why, by: 'Breakout' }, ex: {} } : null).filter(Boolean);
  if (items.length) await deliver(db, user, (v: any) => pushRun(items as any, v.lang, v.ev));
}
/* Between two runs ({"look":true}, every minute): tell the phone what closed. Written only when the row is still the one that was read, so it can never undo a full run; then the next look does it. */
async function looks(db: any, rows: any[]) {
  const out: string[] = [];
  for (const row of rows) try { const S = row.state; if (S?.mode !== 'demo' || !S.pos?.length) continue; const t = Date.now(), { ev, err } = await look(S, { send: sender(db, row.user_id), t }) as any; if (err) { out.push(err); continue; } if (!ev.length) continue;
    S.eq = +equity(S, {}, t).toFixed(2); const { data, error } = await db.from('week_bot').update({ state: S, updated_at: new Date().toISOString() }).eq('user_id', row.user_id).eq('updated_at', row.updated_at).select('user_id'); if (error) throw new Error(error.message);
    if (!data?.length) { out.push('changed meanwhile'); continue; } await phones(db, row.user_id, ev); out.push(ev.map((x: any) => `${x.k} ${x.c}`).join(', '));
  } catch (e) { out.push('error: ' + String((e as Error)?.message || e)); }
  if (out.length) console.log('week-bot look', JSON.stringify(out)); return out;
}
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
async function get(path: string) { for (let i = 0; i < 3; i++) { try { const r = await fetch(HOST + path, { signal: AbortSignal.timeout(8000) }); if (r.ok) return await r.json(); if (r.status === 400) return []; } catch (_) { /* again */ } await new Promise((z) => setTimeout(z, 400 * (i + 1))); } throw new Error('Binance ' + path.slice(0, 60)); }
async function pool<T, R>(l: T[], n: number, f: (x: T) => Promise<R>) { const o: R[] = new Array(l.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < l.length) { const k = i++; o[k] = await f(l[k]); } })); return o; }
/* The most traded coins over the 30 days up to yesterday, read once a day. Tokenised stocks (names ending in B with few days of history) and pegged coins are left out. */
async function ranks(day: number, places: number) {
  const all = (await get('ticker/24hr?type=MINI')).filter((x: any) => x.symbol.endsWith('USDT') && +x.quoteVolume > 0).map((x: any) => [x.symbol.slice(0, -4), +x.quoteVolume]).filter(([c]: any) => !PEG.has(c) && !/(UP|DOWN|BULL|BEAR)$/.test(c)).sort((a: any, b: any) => b[1] - a[1]).slice(0, 110);
  const v = await pool(all, 12, async ([c]: any) => { const k = (await get(`klines?symbol=${c}USDT&interval=1d&limit=32`)).filter((x: any) => x[0] < day * 864e5).slice(-31); const l = k.slice(-30); if (l.length < 10) return null;
    if (c.endsWith('B') && !['BNB', 'SHIB', 'ARB', 'CKB', 'TRB', 'BB'].includes(c)) return null; return { c, v: l.reduce((a: number, x: any) => a + +x[7], 0) / l.length, m30: k.length === 31 ? +k[30][4] / +k[0][4] - 1 : null }; });
  return v.filter(Boolean).sort((a: any, b: any) => b.v - a.v).slice(0, places).map((x: any, i) => ({ c: x.c, rank: i + 1, m30: x.m30 }));
}
const bars = (k: any[]) => ({ t: k.map((x) => x[0]), o: k.map((x) => +x[1]), h: k.map((x) => +x[2]), l: k.map((x) => +x[3]), c: k.map((x) => +x[4]), v: k.map((x) => +x[7]), tb: k.map((x) => +x[10]) });
const IV: Record<number, string> = { 15: '15m', 30: '30m', 60: '1h', 240: '4h' };

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const given = req.headers.get('x-cron-secret') || '', { data: ok } = given ? await db.rpc('bot_cron_check', { s: given }) : { data: false };
  if (ok !== true) return json({ error: 'forbidden' }, 403);
  const { data: rows, error } = await db.from('week_bot').select('*').eq('enabled', true); if (error) return json({ error: error.message }, 500); if (!rows?.length) return json({ ok: true, bots: 0 });
  const ask = await req.json().catch(() => ({})); if (ask?.look === true) return json({ ok: true, out: await looks(db, rows) });
  const { data: bc0 } = await db.from('bot_config').select('user_id,enabled,binance,strategy').in('user_id', rows.map((r: any) => r.user_id)), own: Record<string, any> = Object.fromEntries((bc0 || []).map((b: any) => { const spec = b.strategy ? normSpec(b.strategy) : null, learn = !!spec?.learn.on; return [b.user_id, { spec, learn, coins: learn ? learnCoins(spec) : null, vp: learn && spec!.learn.vp, box: learn && spec!.learn.box, entry: learn ? spec!.learn.entry : 'now', fake: learn && spec!.learn.fake, run: !learn || (b.enabled === true && !trialSolo(spec)), demo: learn && b.binance === true }]; }));
  const { data: mr } = await db.from('week_model').select('id,model').order('id', { ascending: false }).limit(1), M = mr?.[0]?.model; if (!M) return json({ error: 'no model' }, 500);
  const now = Date.now(), slot = Math.floor(now / M15) * M15, day = Math.floor(slot / 864e5), out: unknown[] = [];
  const tfs = WB.tfs.filter((f) => slot % (f * MIN) === 0), places = M.places || WB.places;
  let list = rows[0].state?.list; if (!list || list.day !== day || list.places !== places) list = { day, places, coins: await ranks(day, places) };
  // the coins read: the daily list, or only the four when every account is limited to them (strategy.learn.coins)
  const limits = rows.map((r: any) => own[r.user_id]?.coins), four = limits.every(Boolean) ? [...new Set(limits.flat() as string[])] : null, watch = four ? four.map((c) => list.coins.find((x: any) => x.c === c) || { c, rank: places, m30: null }) : list.coins;
  const held = [...new Set(rows.flatMap((r: any) => (r.state?.pos || []).map((p: any) => p.c)))].filter((c) => !watch.some((x: any) => x.c === c)), late = now - slot > 6 * MIN;
  // fake breakouts are judged when a 4h candle closes; a run that finds its memory older than the last 4h close (the bot was off, a run failed) reads those candles once more
  const last4 = Math.floor(slot / (FK.tf * MIN)) * FK.tf * MIN, old4 = last4 !== slot && rows.some((r: any) => own[r.user_id]?.run && own[r.user_id]?.fake && (r.state?.fake?.at || 0) < last4);
  const fake4 = (c: string, b: any, A: any) => { const va = new Map(); seen4[c] = [1, -1].flatMap((dir) => fakes(b, A, dir, 0, va).map((x: any) => ({ c, dir: -dir, t: b.t[x.i] + FK.tf * MIN, lv: x.lv }))); return va; };
  // one read per coin and time frame that has just closed; 15m is always read, it also moves the stops and gives the price
  const jobs = [...watch.flatMap((x: any) => tfs.map((f) => ({ ...x, f }))), ...held.map((c) => ({ c, f: 15, only: true })), ...(old4 ? watch.map((x: any) => ({ ...x, f: FK.tf, past: true })) : [])], px: Record<string, number> = {}, k15: Record<string, any[]> = {}, ideas: any[] = [], kept: Record<string, any> = {}, seen4: Record<string, any[]> = {}; let btc: any[] = [], bad = 0;
  btc = await get('klines?symbol=BTCUSDT&interval=1h&limit=26'); const bc = btc.filter((x) => x[0] < Math.floor(slot / 36e5) * 36e5).map((x) => +x[4]), ch = (n: number) => bc[bc.length - 1] / bc[bc.length - 1 - n] - 1;
  await pool(jobs, 10, async (j: any) => { try { const raw = await get(`klines?symbol=${j.c}USDT&interval=${IV[j.f]}&limit=${j.only ? 200 : 1000}`), k = raw.filter((x: any) => x[0] < slot), next = raw.find((x: any) => x[0] === slot);
    if (j.past) { const b = bars(raw.filter((x: any) => x[0] + FK.tf * MIN <= slot)); if (b.c.length > 310) fake4(j.c, b, signals(b, 5).A); return; }
    if (j.f === 15) { px[j.c] = next ? +next[1] : +k[k.length - 1]?.[4]; k15[j.c] = k.slice(-200).map((x: any) => ({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4] })); }
    if (j.only || !next || k.length < 310 || k[k.length - 1][0] !== slot - j.f * MIN) return; const b = bars(k), i = k.length - 1, z = signals(b, 5), at = { t: b.t[i], atr: z.A[i], px: +next[1], c: j.c, tf: j.f }, cut = (x: any) => x.slice(-20), hs = k.map((x: any) => ({ h: +x[2], l: +x[3], c: +x[4] })), bx: Record<number, boolean> = {}, box = (d: number) => bx[d] ??= (w => !!w && w.brk && w.gap)(boxes(hs, i, d, z.A));
    kept[j.c + ':' + j.f] = { t: cut(b.t), o: cut(b.o), h: cut(b.h), l: cut(b.l), c: cut(b.c), A: cut(z.A) };
    if (RT.tfs.includes(j.f)) for (const dir of [1, -1]) if (rejects(b, z.A, i, dir, z.F(i, dir).f_trend)) ideas.push({ ...at, dir, rule: 'rejection', p: 0 });
    if (j.f === FK.tf) { const va = fake4(j.c, b, z.A); for (const dir of [1, -1]) { const x = fakes(b, z.A, dir, FK.wait, va).pop() as any; if (x?.i === i && z.F(i, dir).f_trend > 0) ideas.push({ ...at, dir, rule: 'fakeout', p: 0, lv: x.lv }); } }
    for (const r of RULES) { const dir = z.sig[r][i]; if (!dir) continue; const e = +next[1], sf = Math.max(3 * z.A[i], e * .0015) / e, f = { ...z.F(i, dir), f_m30: j.m30 == null ? null : j.m30 * dir, f_hour: slot / 36e5 % 24 | 0, f_dow: (day + 4) % 7, f_stop: sf, f_rank: j.rank, f_btc24: ch(24) * dir, f_btc4: ch(4) * dir, tf: j.f, rule: RULES.indexOf(r) }; ideas.push({ c: j.c, dir, tf: j.f, rule: r, p: score(M, f), atr: z.A[i], px: e, pos: profile(b, i, dir)?.pos ?? 0, out: outside(b, i, dir), box: box(dir), lv: level(b, i, dir), t: b.t[i] }); }
  } catch (_) { bad++; } });
  for (const row of rows) try {
    const o = own[row.user_id] || { run: true }; if (!o.run) { out.push('off'); continue; } const mode = o.demo ? 'demo' : 'paper';
    const C = { ...WB.cfg, ...row.cfg, ...(o.learn ? { b: o.spec.learn.risk / 100, floor: 1 - o.spec.learn.floor / 100, day: o.spec.limits.dayPct / 100 } : {}), min: M.min };
    let S = row.state?.base && (row.state.mode || 'paper') === mode ? row.state : { ...fresh(Number(row.capital), slot), mode, ...(mode === 'demo' ? { base: 0, curve: [] } : {}) }; S.list = list; if (S.slot === slot) { out.push('already done'); continue; }
    const failed4 = o.fake ? caught(S, seen4, slot) : () => false; if (!o.fake) delete S.fake; if (o.fake && old4 && watch.some((x: any) => !seen4[x.c])) S.fake!.at = 0; // not every coin was read: again next run
    const fit = usable(ideas, o.coins ?? null, o.vp || false, !!o.box), waits = o.entry === 'retest' || o.entry === 'both', plain = fit.filter((x: any) => x.rule !== 'rejection' && x.rule !== 'fakeout'), mine = [...(waits ? patient(S, fit, kept, px, slot, M.min, o.entry) : plain).filter((x: any) => !failed4(x)), ...(o.fake ? fit.filter((x: any) => x.rule === 'fakeout').map((x: any) => ({ ...x, p: M.min + 1e-6, how: 'fakeout' })) : [])]; if (!waits) S.wait = []; let ev: any[], err: string | undefined, refused: string[] | undefined;
    const save = async () => { S.slot = slot; const { error: e } = await db.from('week_bot').update({ state: S, updated_at: new Date().toISOString() }).eq('user_id', row.user_id); if (e) throw new Error(e.message); };
    if (mode === 'demo') { // one position a coin: what the Trial holds or waits for is read just before the orders; when that fails its four coins stay closed
      const q = await db.from('bot_state').select('symbol,state').eq('user_id', row.user_id).like('symbol', '%' + TRIAL.suffix), skip = q.error ? new Set(TRIAL.coins) : trialHolds(q.data as any);
      const r: any = await demo(S as any, C as any, { send: sender(db, row.user_id), ideas: mine, px, t: slot, coins: [...new Set([...watch, ...(S.pos || [])].map((x: any) => x.c))], skip, late, keep: save }); ev = r.ev; err = r.err; refused = r.refused; if (err) { out.push(err); console.log('week-bot', err); continue; } }
    else { ev = [...advance(S, k15), ...settle(S, C, px, slot)]; if (!late) ev.push(...enter(S, C, mine, px, slot)); } // a late run looks after what is open but does not chase an old price
    const q = equity(S, px, slot); for (const p of S.pos) p.now = px[p.c] ?? p.last; S.eq = +q.toFixed(2); S.slot = slot; S.note = { ideas: mine.length, all: ideas.filter((x: any) => x.rule !== 'rejection' && x.rule !== 'fakeout').length, wait: S.wait.length, best: mine.length ? +Math.max(...mine.map((x: any) => x.p)).toFixed(3) : null, bad, refused, over: mine.filter((x: any) => x.p > M.min).length, model: mr![0].id, trained: M.trained }; if (slot % 36e5 === 0) { S.curve.push([slot, Math.round(q)]); if (S.curve.length > 1500) S.curve = S.curve.slice(-1500); }
    await save(); if (mode === 'demo') await phones(db, row.user_id, ev);
    out.push({ mode, refused, eq: S.eq, open: S.pos.length, ideas: ideas.length, bad, ev: ev.map((x: any) => `${x.k} ${x.c || x.n || ''}`) });
  } catch (e) { out.push('error: ' + String((e as Error)?.message || e)); }
  console.log('week-bot', JSON.stringify(out)); return json({ ok: true, out, ms: Date.now() - now });
});
