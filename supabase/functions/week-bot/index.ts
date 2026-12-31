// PATRONOS KEJAR 100: the learning breakout that tries to double its money within seven days. PAPER ONLY: it has no way to send an order.
// Called every 15 minutes by pg_cron (supabase/migrations/20261231_week_bot.sql). Rules and money: bot/week.mjs. Model: bot/week-model.json, made by research/weekly/train.py.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { signals, score, advance, settle, enter, equity, fresh, WB, RULES, M15 } from './week.mjs';
const HOST = 'https://data-api.binance.vision/api/v3/', MIN = 6e4;
const PEG = new Set('USDC BUSD TUSD USDP PAX DAI FDUSD USDS USDSB UST USTC SUSD EUR GBP AUD TRY BRL PAXG XAUT AEUR EURI USD1 BFUSD USDE XUSD WBTC WBETH BNSOL VAI RLUSD U RWUSD KGST USDSOLD MUB'.split(' '));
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
  const { data: mr } = await db.from('week_model').select('id,model').order('id', { ascending: false }).limit(1), M = mr?.[0]?.model; if (!M) return json({ error: 'no model' }, 500);
  const now = Date.now(), slot = Math.floor(now / M15) * M15, day = Math.floor(slot / 864e5), out: unknown[] = [];
  const tfs = WB.tfs.filter((f) => slot % (f * MIN) === 0), places = M.places || WB.places;
  let list = rows[0].state?.list; if (!list || list.day !== day || list.places !== places) list = { day, places, coins: await ranks(day, places) };
  const held = [...new Set(rows.flatMap((r: any) => (r.state?.pos || []).map((p: any) => p.c)))].filter((c) => !list.coins.some((x: any) => x.c === c)), late = now - slot > 6 * MIN;
  // one read per coin and time frame that has just closed; 15m is always read, it also moves the stops and gives the price
  const jobs = [...list.coins.flatMap((x: any) => tfs.map((f) => ({ ...x, f }))), ...held.map((c) => ({ c, f: 15, only: true }))], px: Record<string, number> = {}, k15: Record<string, any[]> = {}, ideas: any[] = []; let btc: any[] = [], bad = 0;
  btc = await get('klines?symbol=BTCUSDT&interval=1h&limit=26'); const bc = btc.filter((x) => x[0] < Math.floor(slot / 36e5) * 36e5).map((x) => +x[4]), ch = (n: number) => bc[bc.length - 1] / bc[bc.length - 1 - n] - 1;
  await pool(jobs, 10, async (j: any) => { try { const raw = await get(`klines?symbol=${j.c}USDT&interval=${IV[j.f]}&limit=${j.only ? 200 : 1000}`), k = raw.filter((x: any) => x[0] < slot), next = raw.find((x: any) => x[0] === slot);
    if (j.f === 15) { px[j.c] = next ? +next[1] : +k[k.length - 1]?.[4]; k15[j.c] = k.slice(-200).map((x: any) => ({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4] })); }
    if (j.only || !next || k.length < 310 || k[k.length - 1][0] !== slot - j.f * MIN) return; const b = bars(k), i = k.length - 1, z = signals(b);
    for (const r of RULES) { const dir = z.sig[r][i]; if (!dir) continue; const e = +next[1], sf = Math.max(3 * z.A[i], e * .0015) / e, f = { ...z.F(i, dir), f_m30: j.m30 == null ? null : j.m30 * dir, f_hour: slot / 36e5 % 24 | 0, f_dow: (day + 4) % 7, f_stop: sf, f_rank: j.rank, f_btc24: ch(24) * dir, f_btc4: ch(4) * dir, tf: j.f, rule: RULES.indexOf(r) }; ideas.push({ c: j.c, dir, tf: j.f, rule: r, p: score(M, f), atr: z.A[i], px: e }); }
  } catch (_) { bad++; } });
  for (const row of rows) try {
    const C = { ...WB.cfg, ...row.cfg, min: M.min }, S = row.state?.base ? row.state : fresh(Number(row.capital), slot); S.list = list; if (S.slot === slot) { out.push('already done'); continue; }
    const ev = [...advance(S, k15), ...settle(S, C, px, slot)]; if (!late) ev.push(...enter(S, C, ideas, px, slot)); // a late run looks after what is open but does not chase an old price
    const q = equity(S, px, slot); for (const p of S.pos) p.now = px[p.c] ?? p.last; S.eq = +q.toFixed(2); S.slot = slot; S.note = { ideas: ideas.length, best: ideas.length ? +Math.max(...ideas.map((x) => x.p)).toFixed(3) : null, bad, model: mr![0].id, trained: M.trained }; if (slot % 36e5 === 0) { S.curve.push([slot, Math.round(q)]); if (S.curve.length > 1500) S.curve = S.curve.slice(-1500); }
    const { error: e } = await db.from('week_bot').update({ state: S, updated_at: new Date().toISOString() }).eq('user_id', row.user_id); if (e) throw new Error(e.message);
    out.push({ eq: S.eq, open: S.pos.length, ideas: ideas.length, bad, ev: ev.map((x: any) => `${x.k} ${x.c || x.n || ''}`) });
  } catch (e) { out.push('error: ' + String((e as Error)?.message || e)); }
  console.log('week-bot', JSON.stringify(out)); return json({ ok: true, out, ms: Date.now() - now });
});
