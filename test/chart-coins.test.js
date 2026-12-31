const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs');
test('every coin of the slow trend can be shown on the top chart, and none of them joins the engine coins', async () => {
  const { TREND } = await import('../bot/spec.mjs'), h = fs.readFileSync(__dirname + '/../public/index.html', 'utf8');
  const list = re => h.match(re)[1].replace(/'/g, '').split(',');
  const x = list(/const XCOINS=\[([^\]]+)\]/), syms = list(/const SYMS=\[([^\]]+)\]/);
  assert.deepEqual([...x].sort(), [...TREND.coins].sort());
  assert.ok(!x.some(s => syms.includes(s)));
});

test('the coins the learning breakout watches get a chart too, apart from the engine coins, and a tiny price keeps its digits', () => {
  const h = fs.readFileSync(__dirname + '/../public/index.html', 'utf8'), at = (a, z) => h.slice(h.indexOf(a), h.indexOf(z, h.indexOf(a))), kept = {};
  const r = new Function('store', 'document', `const $=()=>({}), M={}; const SYMS=['BTC','ETH','SOL','XRP']; SYMS.forEach(s=>M[s]={}); let xsel='', sel='BTC', tabsKey=''; const cSym=()=>xsel||sel, window={}, TREE={}; let POS=[]; const exLivePos=()=>POS, chartPick=s=>{ xsel=s; };
    ${at('const XCOINS=', 'let feed=')} ${at('const openCoins=', '$(\'#symTabs\').addEventListener')} ${at('const fmt=', '\n')}
    ${at('const pfmt=', '\n')}
    return { XM, M, tabList, chartable, pfmt, set: window.__chartCoins, one: window.__chartCoin, pos: p => { POS = p; tabsPaint(); } };`.replace('const TREE={}', ''))({ get: (k, d) => d, set: (k, v) => { kept[k] = v; } }, {});
  const n = r.tabList().length; r.set(['BTC', 'ZEC', 'PEPE', '<b>']); assert.deepEqual(kept.botCoins, ['BTC', 'ZEC', 'PEPE']); assert.deepEqual(r.tabList().slice(0, 6), ['BTC', 'ETH', 'SOL', 'XRP', 'ZEC', 'PEPE']); assert.equal(r.tabList().length, n + 2);
  assert.ok(r.chartable('ZEC') && r.XM.ZEC && !r.M.ZEC && !r.XM.BTC); r.pos([{ symbol: 'ONDOUSDT' }, { symbol: 'ETHUSDT', spot: true }]); assert.equal(r.tabList()[4], 'ONDO'); assert.ok(r.chartable('ONDO'));
  r.one('WIF'); assert.ok(r.tabList().includes('WIF')); assert.equal(r.one('a"b'), false); assert.deepEqual([r.pfmt(0.0000042123), r.pfmt(0.1417), r.pfmt(1063.9)], ['0.000004212', '0.1417', '1,063.9']);
});
