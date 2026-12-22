// Trimmed copy for bot-report: only the weekly report (summarize + weeklyText) from bot/spec.mjs.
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
