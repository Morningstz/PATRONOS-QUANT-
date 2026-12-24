"""Does picking trades the way Percoco does by eye help? Reads research/data/percoco-eye.csv (see percoco-eye.mjs).
1. His checklist: one point for each thing he points at in his videos. No fitting.
2. A learned eye: models trained only on trades that had closed before each test quarter, then used on that quarter.
Results after 0.10% cost, one position per coin."""
import csv, pathlib
import numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

here = pathlib.Path(__file__).parent
rows = list(csv.reader(open(here / 'data/percoco-eye.csv')))
col = {k: i for i, k in enumerate(rows[0])}
rows = sorted(rows[1:], key=lambda r: int(r[col['order']]))
coin = np.array([r[0] for r in rows]); V = np.array([r[1:] for r in rows], float); g = lambda k: V[:, col[k] - 1]
DAY, YEAR = 864e5, 365.25 * 864e5
order, opened, T0 = g('order'), g('open'), 1671840000000.0
LIST = ['gap', 'push', 'fib', 'line', 'place', 'room', 'stretched', 'opens', 'clean']
SAY = {'gap': 'Bigger-chart gap holds', 'push': 'Strong candle (1.5 ATR or more)', 'fib': '50-70% pullback', 'line': 'Trend line just broken', 'place': 'Good side of the day range', 'room': '4R of room to the day high/low', 'stretched': 'RSI was stretched', 'opens': 'First 2 hours of a session', 'clean': 'Clean move, no chop'}
score = sum(g(k) for k in LIST); X = V[:, col[LIST[0]] - 1:]
EXITS = {'all at 4R': ('r4', 'close4'), 'half at 2R, rest until RSI': ('r2', 'close2')}
END = opened.max(); DAYS = (END - T0) / DAY
s = lambda v, n=0: f'{v:+.{n}f}'

def book(pick, exit_):  # one position per coin
    R, close = g(EXITS[exit_][0]), g(EXITS[exit_][1]); free, out = {}, []
    for i in np.flatnonzero(pick)[np.argsort(opened[pick], kind='stable')]:
        if opened[i] >= free.get(coin[i], 0): out.append(i); free[coin[i]] = close[i]
    return np.array(out, int), R
def stats(pick, exit_, since=T0):
    i, R = book(pick, exit_); r = R[i]
    if not len(i): return None
    e = np.cumsum(r[np.argsort(g(EXITS[exit_][1])[i])]); y = np.floor((opened[i] - T0) / YEAR).clip(0, 3)
    return dict(n=len(i), day=len(i) / ((END - since) / DAY), win=100 * np.mean(r > 0), R=r.sum(), a=r.mean(), gross=(r + g('cost')[i]).sum(), dd=(np.maximum.accumulate(np.append(0, e)) - np.append(0, e)).max(), y=[r[y == k].sum() for k in range(4)])
def line(name, t, first=0): return f"| {name} | {t['day']:.2f} | {t['win']:.0f}% | {s(t['gross'])} | {s(t['R'])} | {s(t['a'], 3)} | {' / '.join(s(v) for v in t['y'][first:])} | {t['dd']:.0f} |" if t else f'| {name} | 0 | - | - | - | - | - | - |'
HD = ['| Traded | A day | Won | Before cost | Total R | Average R | Per year | Max DD |', '|---|---|---|---|---|---|---|---|']
md = ["# Percoco's eye as a score, 4 years", '', f'BTC, ETH, SOL, XRP · {len(rows)} possible entries on 1m, 5m and 15m whose cost is under 0.25R · 0.10% cost · one position per coin.', '']

for ex, (rk, _) in EXITS.items():
    R = g(rk); md += [f'## His checklist · exit {ex}', '', *HD, line('Every entry', stats(np.ones(len(R), bool), ex))]
    md += [line(f'{k} points or more', stats(score >= k, ex)) for k in range(3, 8)]
    md += [line(f'{tf}m chart, 5 points or more', stats((g('tf') == tf) & (score >= 5), ex)) for tf in (1, 5, 15)]
    md += ['', '| Reason | Entries with it | Average R with | Average R without | Better in how many of 4 years |', '|---|---|---|---|---|']
    yr = np.floor((opened - T0) / YEAR).clip(0, 3)
    for k in LIST:
        on = g(k) > 0; better = sum(R[on & (yr == y)].mean() > R[~on & (yr == y)].mean() for y in range(4))
        md.append(f'| {SAY[k]} | {100 * on.mean():.0f}% | {s(R[on].mean(), 3)} | {s(R[~on].mean(), 3)} | {better} |')
    md.append('')

def walk(rk, ck, seed=1, shuffle=False):  # predictions for years 2-4, plus the training scores that set the cut-offs
    R, close = g(rk), g(ck); y = np.clip(R, -1.5, 6); pred = np.full(len(R), np.nan); cut = {q: np.full(len(R), np.inf) for q in (.5, .2, .1, .05)}; rng = np.random.default_rng(seed)
    q = T0 + YEAR
    while q < END:
        tr = np.flatnonzero(close < q); te = (order >= q) & (order < q + YEAR / 4); hold = len(tr) * 3 // 4; yy = y[tr].copy()
        if shuffle: rng.shuffle(yy)
        def fit(idx, t):
            tree = HistGradientBoostingRegressor(max_iter=150, learning_rate=.03, max_leaf_nodes=8, min_samples_leaf=150, l2_regularization=10, random_state=seed).fit(X[idx], t)
            lin = make_pipeline(StandardScaler(), Ridge(alpha=300)).fit(X[idx], t); return lambda Z: (tree.predict(Z) + lin.predict(Z)) / 2
        late = fit(tr[:hold], yy[:hold])(X[tr[hold:]])  # cut-offs come from trades the model had not seen
        if te.any():
            pred[te] = fit(tr, yy)(X[te])
            for k in cut: cut[k][te] = np.quantile(late, 1 - k)
        q += YEAR / 4
    return pred, cut
Y1 = T0 + YEAR; ok = order >= Y1; rng = np.random.default_rng(5)
for ex, (rk, ck) in EXITS.items():
    R = g(rk); pred, cut = walk(rk, ck); has = ~np.isnan(pred); auc = roc_auc_score(R[has] > 0, pred[has])
    md += [f'## A learned eye, years 2-4 only · exit {ex}', '', f'How well the score separates winners from losers on unseen trades: AUC {auc:.3f} (0.5 = coin toss, 1 = perfect). Correlation with the result: {np.corrcoef(pred[has], R[has])[0, 1]:+.3f}.', '', *HD, line('Every entry', stats(ok, ex, Y1), 1)]
    for k in cut:
        pick = has & (pred >= cut[k]); t = stats(pick, ex, Y1); md.append(line(f'Best {k:.0%} by score', t, 1))
        if t and pick.sum():
            alt = [stats(has & np.isin(np.arange(len(R)), rng.choice(np.flatnonzero(has), pick.sum(), replace=False)), ex, Y1)['a'] for _ in range(100)]; md.append(f'|  ↳ as many entries at random, 100 tries | | | | | {s(np.mean(alt), 3)} (best {s(max(alt), 3)}) | | |')
    sh = [walk(rk, ck, z, True) for z in range(3)]; md += ['', 'Same models trained on shuffled results, best 10%: average R ' + ', '.join(s(t['a'], 3) if (t := stats(has & (p >= c[.1]), ex, Y1)) else '-' for p, c in sh) + '.', '']
text = '\n'.join(md); (here / 'percoco-eye-results.md').write_text(text); print(text)
