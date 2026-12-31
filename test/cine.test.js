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

test('screens that slide in never make the page wider, and the opening answers the first press without 3D', () => {
  const fs = require('node:fs'), path = require('node:path'), rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  assert.match(rd('cine/cine.css'), /html:has\(body\.lite\)\{overflow-x:clip\}/);
  assert.match(rd('cine/stage.js'), /if\(calm\|\|O\.dead\)\{ setTimeout\(/);
  assert.match(rd('cine/cine.js'), /setTimeout\(O\.warm,/);
  const sw = rd('public/sw.js'); assert.match(sw, /badge: '\/icons\/badge-96\.png'/); assert.ok(fs.existsSync(path.join(__dirname, '../public/icons/badge-96.png')));
});

test('when the phone throws a 3D picture away, a still picture stays on the screen', () => {
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), orb = rd('cine/orb.js'), sw = rd('public/sw.js');
  for (const m of ['home', 'ridge', 'fort', 'orbit', 'swarm']) { assert.ok(fs.statSync(path.join(__dirname, `../public/art/${m}.webp`)).size > 3000, m); assert.ok(sw.includes(`/art/${m}.webp`), m); }
  assert.match(orb, /'webglcontextlost',function\(e\)\{[^}]*gone\('lost'\)/); assert.match(orb, /function gone\(why\)\{[^\n]*hold\(\)/); assert.match(orb, /function flat\(e\)\{[^\n]*gone\(/);
  assert.match(orb, /if\(dead\) hold\(\); else drop\(\)/); assert.match(rd('cine/cine.css'), /\.cn-snap\{position:absolute/);
});
