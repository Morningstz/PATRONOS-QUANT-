'use strict';
// botLoad and botSave run outside the panel that draws the hours, so they may only use what is defined for the whole app.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../onboard/onboard.js'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const code = cut('async function botLoad()', '/* The 24/7 server bot') + cut('async function botFresh()', 'async function acInit()');
const row = { user_id: 'u', enabled: true, symbols: ['BTC'], capital: 1, risk_pct: 1, any_hour: true, margin_usd: 200, leverage: 125,
  strategy: { hours: 'sessions', sessions: ['london', 'newyork'], custom: { on: true, from: 660, to: 870 }, fut: { margin: 'CROSSED' }, trial: { on: false, usd: 0 } } };
function app(acctLabel = () => {}) {
  const db = { row: structuredClone(row) }, S = { nyOnly: false, hoursMode: 'sessions', lev: 125, exMargin: 'CROSSED' };
  const table = t => ({ select: () => ({ maybeSingle: async () => ({ data: structuredClone(db.row) }), order: () => ({ limit: async () => ({ data: [] }) }) }), update: u => ({ eq: async () => { Object.assign(db.row, structuredClone(u)); return {}; } }) });
  const AC = { sb: { from: table }, user: { id: 'u' }, bot: structuredClone(row) };
  const f = new Function('AC', 'S', 'acctLabel', 'srvToResults', 'saveS', 'q', 'dispatchEvent', 'store', 'toast', 'T', 'console', code + '\nreturn { botLoad, botSave };')(AC, S, acctLabel, () => {}, () => {}, () => null, () => true, { get: () => true, set() {} }, () => {}, (a, b) => b, { warn() {} });
  return { ...f, db, S };
}
test('bot settings with chosen hours load and save without an error, and the hours reach the app', async () => {
  const a = app(); await a.botLoad();
  assert.deepEqual(a.S.sessions, ['london', 'newyork']); assert.deepEqual(a.S.hCustom, { on: true, from: 660, to: 870 });
  await a.botSave({ strategy: { ...row.strategy, trial: { on: true, usd: 100 } } });
  assert.deepEqual(a.db.row.strategy, { ...row.strategy, trial: { on: true, usd: 100 } });
});
test('a save that went through is not reported as failed when only the screen could not refresh', async () => {
  const a = app(() => { throw new Error('screen'); }); await a.botSave({ leverage: 50 }); assert.equal(a.db.row.leverage, 50);
});
