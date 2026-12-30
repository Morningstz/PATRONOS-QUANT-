// The glass ball reads the account from text on the page: a wrong reading would show a losing day as a winning one.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../cine/cine.js'), 'utf8'), page = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
const pick = name => src.match(new RegExp(`var ${name}=(function[\\s\\S]*?\\n?.*?; \\};)`))[1].replace(/;$/, '');
const num = eval(`(${pick('num')})`), level = eval(`(${pick('level')})`);

test('money text is read with its sign', () => {
  for (const [t, v] of [['+$0', 0], ['$10,000', 10000], ['-$96.40', -96.4], ['−$96.40', -96.4], ['+$138.20', 138.2], ['$1.2k', 1200]]) assert.equal(num(t), v, t);
  assert.ok(Number.isNaN(num('—')));
});
test('the liquid is half full on a flat day, higher when up, lower when down, and never leaves the ball', () => {
  assert.equal(level(0, 5000), 0); assert.equal(level(NaN, 5000), 0); assert.equal(level(50, 0), 0);
  assert.ok(level(100, 5000) > 0); assert.ok(level(-100, 5000) < 0);
  assert.ok(level(1e9, 5000) < .7 && level(-1e9, 5000) > -.7);
});
test('the page carries the current cine files and they never call the server', () => {
  const slab = 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, '../cine/concrete.webp')).toString('base64');
  for (const f of ['cine.css', 'orb.js', 'worlds.js', 'check.js', 'stage.js', 'cine.js']) { const s = fs.readFileSync(path.join(__dirname, '../cine', f), 'utf8').replace('__CONCRETE__', slab); assert.ok(page.includes(s), f); assert.ok(!/\/api\/|XMLHttpRequest|\bfetch\(/.test(s), f); }
});
