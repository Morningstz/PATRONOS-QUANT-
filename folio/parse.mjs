// Reads a portfolio out of text (a screenshot after text recognition) or a CSV file. Pure.
// Nothing here is trusted blindly: every row goes to a review table first, and rows that could not be cross-checked are marked `check`.
export const CASH = ['USDT', 'USDC', 'FDUSD', 'BUSD', 'TUSD', 'DAI', 'USD', 'USD1', 'IDR', 'BIDR', 'IDRT'];
const RUPIAH = new Set(['IDR', 'BIDR', 'IDRT']);
const NAMES = { BITCOIN: 'BTC', ETHEREUM: 'ETH', SOLANA: 'SOL', RIPPLE: 'XRP', CARDANO: 'ADA', DOGECOIN: 'DOGE', AVALANCHE: 'AVAX', CHAINLINK: 'LINK', POLKADOT: 'DOT', TRON: 'TRX', LITECOIN: 'LTC', UNISWAP: 'UNI', TETHERUS: 'USDT', TETHER: 'USDT' };
// words on exchange screens that are also tickers
const WORDS = new Set('PNL ROI ALL COIN SPOT EARN NFT VIP ID AI USD ME NOT ACT GAS ONE FUN HOT OG IP WIN SUN TIME OPEN MOVE CITY PEOPLE HOME C S W T A G D F U HIGH LOW SIZE IN BUY SELL LONG SHORT ISO MARGIN TODAY'.split(' '));
const QUOTE = 'USDT|USDC|FDUSD|BUSD|TUSD|USD|BIDR|IDRT|IDR';
/* Which sign is the decimal one? 'id' = 1.234,56 · 'en' = 1,234.56 */
export function decimals(text) {
  const id = (text.match(/\d\.\d{3},\d|(?:^|[^\d.,])0,\d|\d,\d{4,}|\d\.\d{3}\.\d{3}/g) || []).length, en = (text.match(/\d,\d{3}\.\d|(?:^|[^\d.,])0\.\d|\d\.\d{4,}|\d,\d{3},\d{3}/g) || []).length;
  return id > en ? 'id' : 'en';
}
export function toNum(s, fmt = 'en') {
  let x = String(s).trim().replace(/\u2212|–/g, '-'); const k = /([KMB])$/i.exec(x), mul = k ? { K: 1e3, M: 1e6, B: 1e9 }[k[1].toUpperCase()] : 1; x = x.replace(/[^\d.,-]/g, ''); if (!/\d/.test(x)) return NaN;
  const neg = x.startsWith('-'); x = x.replace(/-/g, '').replace(/[.,]+$/, '');
  const d = x.lastIndexOf('.'), c = x.lastIndexOf(',');
  if (d >= 0 && c >= 0) x = d > c ? x.replace(/,/g, '') : x.replace(/\./g, '').replace(',', '.');
  else { const sep = d >= 0 ? '.' : c >= 0 ? ',' : ''; if (sep) { const parts = x.split(sep), group = parts.length > 2 || (sep === (fmt === 'id' ? '.' : ',') && parts[1].length === 3 && parts[0].length <= 3 && !/^0+$/.test(parts[0])); x = group ? parts.join('') : parts.join('.'); } }
  return (neg ? -1 : 1) * parseFloat(x) * mul;
}
/* all numbers in a line, percentages and leverage ("125x") left out */
function numbers(line, fmt) {
  const out = [], re = /(?:(Rp\.?|IDR|US\$|\$)\s*)?([+\-\u2212]?\s?(?:Rp|\$)?\s?\d[\d.,]*)\s?([KMB]\b)?(\s?%|x\b|\/\d+)?/gi; let m;
  while ((m = re.exec(line))) { const prev = line[m.index - 1]; if (prev && /[A-Za-z]/.test(prev) && /^\d/.test(m[0])) continue; const v = toNum(m[2] + (m[3] || ''), fmt); if (!isFinite(v) || m[4]) continue; const cur = (m[1] || '') + m[2]; out.push({ v: Math.abs(v), neg: v < 0, sign: /^[+\-\u2212]/.test(m[2].trim()), cur: /rp|idr/i.test(cur) ? 'IDR' : /\$/.test(cur) ? 'USD' : '' }); }
  return out;
}
const LABELS = [['ratio', /margin ?rati?o|rasio ?margin/], ['liq', /li[qg]\w*\.?(?: ?price)?|(?:harga|est\.?) ?lik\w*/], ['avg', /entry ?price|harga ?(?:masuk|entri|beli|rata[\w-]*|modal)|(?:avg|average|rata-rata)\.? ?(?:cost|price|buy|harga)?(?: ?price)?|cost ?price|biaya ?rata\S*/], ['mark', /(?:mark|last|current) ?price|harga ?(?:tanda|mark|terakhir|pasar|saat ini)/],
  ['pnl', /(?:unreali[sz]ed|today'?s?|unrealised)? ?p ?[&n]? ?l\b|laba[\w ]*rugi|roi|roe/], ['size', /\bsize\b|ukuran|\bamount\b|\bjumlah\b|quantity|\bqty\b/], ['margin', /\bmargin\b/]];
function labels(line) { const s = line.toLowerCase(), hit = []; let rest = s; for (const [k, re] of LABELS) { const m = re.exec(rest); if (m) { const tail = line.slice(m.index + m[0].length, m.index + m[0].length + 14), u = /\(\s*([A-Z0-9]{2,8})\s*\)/i.exec(tail); hit.push({ k, at: m.index, unit: u && u[1].toUpperCase() }); rest = rest.slice(0, m.index) + ' '.repeat(m[0].length) + rest.slice(m.index + m[0].length); } } return hit.sort((a, b) => a.at - b.at); }
function coinIn(line, known) {
  const pair = new RegExp(`(?:^|[^A-Z0-9])([A-Z0-9]{1,12}?)\\s?[/\\-_]?\\s?(${QUOTE})(?![A-Z0-9])`).exec(line);
  if (pair && known.has(pair[1]) && !CASH.includes(pair[1])) return { coin: pair[1], pair: true };
  for (const w of line.split(/[^A-Za-z0-9]+/)) { if (/^[A-Z0-9]{2,12}$/.test(w) && /[A-Z]/.test(w) && !WORDS.has(w) && (known.has(w) || CASH.includes(w))) return { coin: w }; }
  for (const w of line.toUpperCase().split(/[^A-Z]+/)) if (NAMES[w]) return { coin: NAMES[w], name: true };
  return null;
}
/* text -> rows. px = live USD price per coin (also the list of known coins), idr = rupiah per dollar. */
export function fromText(text, px, idr = 0) {
  const fmt = decimals(text), known = new Set(Object.keys(px)), lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean), blocks = []; let cur = null;
  for (const line of lines) {
    const lb = labels(line), c = coinIn(line.replace(/\([^)]*\)/g, ' '), known), cashLabel = c && CASH.includes(c.coin) && (lb.length || (cur && !/^[^A-Za-z]*(USDT|USDC|FDUSD|BUSD|TUSD|DAI|USD1|IDR|BIDR|IDRT)\b/.test(line)));
    if (c && !cashLabel && !(lb.length && !c.pair) && !(cur && cur.coin === c.coin && cur.lines.length < 3 && !c.pair) && !(c.name && cur && cur.lines.length < 3)) { cur = { coin: c.coin, pair: c.pair, lines: [] }; blocks.push(cur); }
    if (cur && cur.lines.length < 12) cur.lines.push(line);
  }
  const rows = [];
  for (const b of blocks) {
    const all = b.lines.join('\n'), lev = /(?:^|[^\d.])(\d{1,3})\s?[xX](?![a-z0-9])/.exec(all), fut = !!lev || /\bperp|\bliq|isolated|terisolasi/i.test(all), got = {}, free = [];
    for (let i = 0; i < b.lines.length; i++) {
      const lb = labels(b.lines[i]), here = numbers(b.lines[i].replace(new RegExp(`\\b${b.coin}\\b`, 'g'), ' '), fmt);
      if (!lb.length) { free.push(...here); continue; }
      let vals = here; if (vals.length < lb.length && b.lines[i + 1] && !labels(b.lines[i + 1]).length) { const nx = numbers(b.lines[i + 1], fmt); if (nx.length > vals.length) { vals = nx; i++; } }
      if (vals.length >= lb.length || lb.length === 1) lb.forEach((l, j) => { if (vals[j]) got[l.k] = { ...vals[j], unit: l.unit }; }); else { const v = lb.filter(l => l.k !== 'ratio' && l.k !== 'pnl'); if (v.length === vals.length) v.forEach((l, j) => { got[l.k] = { ...vals[j], unit: l.unit }; }); }
    }
    const usd = x => x && (x.cur === 'IDR' && idr ? x.v / idr : x.v), p = px[b.coin];
    if (CASH.includes(b.coin)) { const v = free.find(x => !x.sign && x.v > 0) || got.size; if (v) rows.push({ coin: b.coin, side: 'cash', qty: v.v, avg: null, check: false }); continue; }
    if (!p) continue;
    const near = (x, y) => Math.abs(x / y - 1) < .06; let qty = null, check = false;
    if (fut) {
      if (got.size) qty = got.size.unit && got.size.unit !== b.coin || near(got.size.v, (got.margin || {}).v * (lev ? +lev[1] : 1)) ? got.size.v / p : got.size.v;
      if (got.size && !got.size.unit && got.margin && near(got.size.v * p, got.margin.v * (lev ? +lev[1] : 1))) qty = got.size.v; else if (!got.size || !got.size.unit) check = true;
      if (!qty) { const v = free.find(x => !x.sign && x.v > 0); if (v) qty = v.v; check = true; }
    } else {
      const f = free.filter(x => !x.sign && x.v > 0);
      out: for (const q of f) for (const v of f) if (q !== v && !q.cur && (near(q.v * p, v.v) || (idr && near(q.v * p * idr, v.v)))) { qty = q.v; break out; }
      if (!qty) { const plain = f.find(x => !x.cur), money = f.find(x => x.cur); if (plain) qty = plain.v; else if (money) qty = usd(money) / p; else if (got.size) qty = got.size.v; check = true; }
    }
    if (!(qty > 0)) continue;
    let avg = usd(got.avg) || null; if (avg && idr && avg > p * 300) avg /= idr; if (avg && (avg > p * 50 || avg < p / 50)) { avg = null; check = true; }
    const side = fut ? (/\bshort\b|\bsell\b|\bjual\b/i.test(all) ? 'short' : 'long') : 'spot';
    rows.push({ coin: b.coin, side, qty, avg, lev: lev ? +lev[1] : fut ? 1 : null, liq: fut && got.liq ? got.liq.v : null, margin: fut && got.margin ? got.margin.v : null, check: check || (fut && !/\b(long|short|buy|sell|beli|jual)\b/i.test(all)) });
  }
  return merge(rows);
}
function merge(rows) { const out = []; for (const r of rows) { const o = out.find(x => x.coin === r.coin && x.side === r.side); if (!o) out.push({ ...r }); else if (Math.abs(o.qty / r.qty - 1) > .001) o.check = true; } return out; }
function split(line, d) { const out = []; let s = '', q = false; for (let i = 0; i < line.length; i++) { const c = line[i]; if (c === '"') { if (q && line[i + 1] === '"') { s += '"'; i++; } else q = !q; } else if (c === d && !q) { out.push(s.trim()); s = ''; } else s += c; } out.push(s.trim()); return out; }
const HEAD = { coin: [/^(coin|asset|aset|koin|token|currency|base asset)$/, /^(symbol|simbol|pair|market|pasar|instrument|contracts?|kontrak|product)$/], qty: [/^executed( qty| amount)?$/, /^(change|perubahan)$/, /^(quantity|qty|kuantitas|holdings?|units?)/, /^(total|balance|saldo|size|ukuran)( ?\(?\w*\)?)?$/, /^(amount|jumlah)/, /^(free|available|tersedia)/], avg: [/(avg|average|rata|entry|cost price|buy price|harga (beli|modal|masuk))/, /^(price|harga)/], side: [/^(side|direction|sisi|arah|type|tipe|jenis)$/], lev: [/^(leverage|lev)$/], liq: [/liq|likuid/], date: [/date|time|tanggal|waktu/] };
/* CSV of balances, open positions, or a list of trades / account changes (added up per coin). */
export function fromCsv(text, px, idr = 0) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()), known = new Set(Object.keys(px)); let col = null, d = ',', at = -1;
  for (let i = 0; i < Math.min(lines.length, 30) && at < 0; i++) for (const sep of [',', ';', '\t', '|']) {
    const h = split(lines[i], sep).map(x => x.toLowerCase().replace(/\s+/g, ' ').trim()); if (h.length < 2) continue; const c = {}; for (const k in HEAD) for (const re of HEAD[k]) { const j = h.findIndex((x, n) => re.test(x) && !Object.values(c).includes(n)); if (j >= 0) { c[k] = j; break; } }
    if (c.coin != null && c.qty != null) { col = c; col.names = h; d = sep; at = i; break; } }
  if (!col) return { rows: [], kind: null };
  const fmt = d === ';' ? 'id' : decimals(lines.slice(at + 1).map(l => split(l, d)[col.qty] || '').join(' ')), acc = {}, trades = col.date != null && col.side != null && col.avg != null && /executed|quantity|qty|amount|jumlah/.test(col.names[col.qty]), moves = /change|perubahan/.test(col.names[col.qty]), rows = []; const bad = [];
  const sym = raw => { const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, ''), m = new RegExp(`^(\\w+?)(${QUOTE})(PERP)?$`).exec(s); if (m && known.has(m[1])) return { coin: m[1], quote: m[2] }; return known.has(s) || CASH.includes(s) ? { coin: s, quote: 'USDT' } : null; };
  for (const l of lines.slice(at + 1)) { const f = split(l, d), s = sym(f[col.coin] || ''), q = toNum(f[col.qty], fmt); if (!s) { if (f[col.coin]) bad.push(f[col.coin]); continue; } if (!isFinite(q) || !q) continue;
    let avg = col.avg != null ? toNum(f[col.avg], fmt) : NaN; if (!(avg > 0)) avg = null; if (avg && RUPIAH.has(s.quote)) avg = idr ? avg / idr : null;
    const sd = col.side != null ? (f[col.side] || '') : '';
    if (trades) { const a = acc[s.coin] = acc[s.coin] || { qty: 0, cost: 0 }; if (/sell|jual/i.test(sd)) { const part = Math.min(1, Math.abs(q) / (a.qty || 1e-12)); a.cost *= 1 - part; a.qty = Math.max(0, a.qty - Math.abs(q)); } else { a.qty += Math.abs(q); a.cost += Math.abs(q) * (avg || 0); if (!avg) a.miss = true; } }
    else if (moves) { const a = acc[s.coin] = acc[s.coin] || { qty: 0, miss: true }; a.qty += q; }
    else if (CASH.includes(s.coin)) rows.push({ coin: s.coin, side: 'cash', qty: Math.abs(q), avg: null, check: false });
    else { const lev = col.lev != null ? toNum(f[col.lev]) : NaN, fut = lev > 0 || /long|short/i.test(sd) || col.liq != null; rows.push({ coin: s.coin, side: fut ? (/short|sell/i.test(sd) || q < 0 ? 'short' : 'long') : 'spot', qty: Math.abs(q), avg, lev: fut ? (lev > 0 ? lev : 1) : null, liq: col.liq != null ? toNum(f[col.liq], fmt) || null : null, margin: null, check: false }); } }
  if (trades || moves) for (const c in acc) { const a = acc[c]; if (!(a.qty * (px[c] || 1) > 1)) continue; rows.push(CASH.includes(c) ? { coin: c, side: 'cash', qty: a.qty, avg: null, check: true } : { coin: c, side: 'spot', qty: +a.qty.toPrecision(12), avg: a.miss ? null : a.cost / a.qty, check: true }); }
  return { rows: trades || moves ? rows : rows, kind: trades ? 'trades' : moves ? 'moves' : 'balance', bad: [...new Set(bad)] };
}
/* cash rows in dollars */
export const cashUsd = (rows, idr) => rows.filter(r => r.side === 'cash').reduce((s, r) => s + (RUPIAH.has(r.coin) ? (idr ? r.qty / idr : 0) : r.qty), 0);
