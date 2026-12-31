// The octopus of the logo, alive: eight arms, drawn on a plain canvas so it also runs on a phone that saves battery.
// Six arms belong to the six scouts and hold the coin their scout named; two are free. It only draws.
function octopus(cv, stage) {
  const g = cv.getContext('2d'), N = 26, still = matchMedia('(prefers-reduced-motion: reduce)'), S = { w: 0, h: 0, x: 0, y: 0, r: 40, arms: [], sel: -1, look: [0, 0], blink: 0, on: false, raf: 0, t: 0, last: 0 };
  for (let i = 0; i < 8; i++) S.arms.push({ to: null, ext: 0, lit: 0, seed: i * 1.7, tip: null, rest: 0 });
  function size() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; const F = window.__cnFx, d = F ? F.dpr(w, h, Math.min(devicePixelRatio || 1, 2)) : Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(w * d); cv.height = Math.round(h * d); g.setTransform(d, 0, 0, d, 0, 0); S.w = w; S.h = h; }
  const B = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
  function path(a, i, t) {
    const ang = a.rest, R = S.r, bx = S.x + Math.cos(ang) * R * .55, by = S.y + Math.sin(ang) * R * .62, idle = [S.x + Math.cos(ang) * R * 2.05, S.y + Math.sin(ang) * R * 1.95], e = a.ext * a.ext * (3 - 2 * a.ext);
    const T = a.to || idle, tx = idle[0] + (T[0] - idle[0]) * e, ty = idle[1] + (T[1] - idle[1]) * e, L = Math.hypot(tx - bx, ty - by) || 1, sw = still.matches ? 0 : 1, wob = Math.sin(t * .9 + a.seed) * sw, nx = -(ty - by) / L, ny = (tx - bx) / L, side = i % 2 ? 1 : -1, bend = Math.min(46, L * .26) * side * (1 + .3 * wob);
    const c1 = [bx + Math.cos(ang) * L * .36, by + Math.sin(ang) * L * .36], c2 = [bx + (tx - bx) * .66 + nx * bend, by + (ty - by) * .66 + ny * bend], P = [];
    // a free arm runs out and rolls up at its end
    const free = []; let fx = bx, fy = by, h = ang; for (let k = 0; k <= N; k++) { free.push([fx, fy]); const u = k / N; h += side * (.015 + .42 * u ** 3.2 + .02 * Math.sin(t * 1.1 + a.seed + u * 4) * sw); const st = R * .092 * (1.25 - u * .7); fx += Math.cos(h) * st; fy += Math.sin(h) * st; }
    for (let k = 0; k <= N; k++) { const u = k / N, w = Math.sin(u * 7 - t * 1.6 + a.seed) * 3.2 * u * (1 - u * u) * sw, f = free[k]; let x = B(bx, c1[0], c2[0], tx, u) + nx * w, y = B(by, c1[1], c2[1], ty, u) + ny * w; x = f[0] + (x - f[0]) * e; y = f[1] + (y - f[1]) * e; P.push([x, y]); }
    a.tip = P[N]; return P;
  }
  function skin(P, base, a) {
    const l = [], r = []; for (let k = 0; k <= N; k++) { const p = P[Math.max(0, k - 1)], q = P[Math.min(N, k + 1)], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, w = base * (1 - k / N) ** .8 + 1.4, nx = -(q[1] - p[1]) / d, ny = (q[0] - p[0]) / d; l.push([P[k][0] + nx * w, P[k][1] + ny * w]); r.push([P[k][0] - nx * w, P[k][1] - ny * w]); }
    const poly = (dx, dy) => { g.beginPath(); l.forEach((p, i) => i ? g.lineTo(p[0] + dx, p[1] + dy) : g.moveTo(p[0] + dx, p[1] + dy)); g.arc(P[N][0] + dx, P[N][1] + dy, 2, 0, 7); for (let i = N; i >= 0; i--) g.lineTo(r[i][0] + dx, r[i][1] + dy); g.closePath(); };
    g.fillStyle = 'rgba(0,0,0,.34)'; poly(5, 9); g.fill(); const c = g.createLinearGradient(P[0][0], P[0][1], P[N][0], P[N][1]), L = a.lit; c.addColorStop(0, '#17120d'); c.addColorStop(.45, mix('#3a2c1d', '#8a571c', L)); c.addColorStop(1, mix('#5d472e', '#E9A34A', L)); g.fillStyle = c; poly(0, 0); g.fill();
    // the light comes from the upper left; suckers sit on the shaded side
    const up = l[8][1] < r[8][1] ? l : r, dn = up === l ? r : l; g.strokeStyle = `rgba(255,214,158,${.3 + .5 * L})`; g.lineWidth = 1.1; g.beginPath(); up.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
    g.fillStyle = `rgba(228,190,140,${.34 + .4 * L})`; for (let k = 3; k < N - 1; k += 1) { const w = base * (1 - k / N) ** .8 + 2, s = Math.max(.8, w * .26); g.beginPath(); g.arc(P[k][0] * .42 + dn[k][0] * .58, P[k][1] * .42 + dn[k][1] * .58, s, 0, 7); g.fill(); }
  }
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), mix = (a, b, t) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };
  function body(t) {
    const R = S.r, y = S.y + (still.matches ? 0 : Math.sin(t * 1.1) * 2.5), x = S.x; g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x + 7, y + 13, R * 1.03, R, 0, 0, 7); g.fill();
    const c = g.createRadialGradient(x - R * .42, y - R * .5, R * .06, x, y, R * 1.05); c.addColorStop(0, '#8b6a45'); c.addColorStop(.3, '#3d2d1e'); c.addColorStop(.75, '#17110c'); c.addColorStop(1, '#0a0705'); g.fillStyle = c; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
    g.strokeStyle = 'rgba(233,163,74,.75)'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, R - 1, Math.PI * .95, Math.PI * 1.72); g.stroke(); g.strokeStyle = 'rgba(233,163,74,.18)'; g.beginPath(); g.arc(x, y, R - 1, .2, 1.5); g.stroke();
    const open = S.blink > 0 ? Math.abs(S.blink - .5) * 2 : 1, ex = x + S.look[0] * R * .26, ey = y + S.look[1] * R * .24; g.fillStyle = '#F6EFE2';
    for (const d of [-1, 1]) { g.save(); g.translate(ex + d * R * .2, ey); g.rotate(-.2); const h = Math.max(1.4, R * .24 * open), w = R * .085; g.beginPath(); g.roundRect(-w, -h, w * 2, h * 2, w); g.fill(); g.restore(); }
  }
  function draw(t) { g.clearRect(0, 0, S.w, S.h); const o = S.arms.map((a, i) => i).sort((a, b) => S.arms[a].lit - S.arms[b].lit); for (const i of o) skin(path(S.arms[i], i, t), S.r * .24, S.arms[i]); body(t); }
  function step(now) { S.raf = 0; const dt = Math.min(.05, (now - S.last) / 1e3 || .016); S.last = now; S.t += dt;
    let lx = Math.sin(S.t * .4) * .3, ly = 0; const s = S.arms[S.sel]; if (s && s.to) { const d = Math.hypot(s.to[0] - S.x, s.to[1] - S.y) || 1; lx = (s.to[0] - S.x) / d; ly = (s.to[1] - S.y) / d; } S.look[0] += (lx - S.look[0]) * dt * 5; S.look[1] += (ly - S.look[1]) * dt * 5;
    S.blink = S.blink > 0 ? Math.max(0, S.blink - dt * 6) : Math.random() < dt * .22 ? 1 : 0; S.arms.forEach((a, i) => { a.ext += ((a.to ? 1 : 0) - a.ext) * dt * 2.6; a.lit += ((i === S.sel ? 1 : 0) - a.lit) * dt * 6; }); draw(S.t); go(); }
  function flat() { S.arms.forEach((a, i) => { a.ext = a.to ? 1 : 0; a.lit = i === S.sel ? 1 : 0; }); const s = S.arms[S.sel]; if (s && s.to) { const d = Math.hypot(s.to[0] - S.x, s.to[1] - S.y) || 1; S.look = [(s.to[0] - S.x) / d, (s.to[1] - S.y) / d]; } draw(1); }
  function go() { if (!S.on || document.hidden || S.raf) return; if (still.matches) flat(); else S.raf = requestAnimationFrame(step); }
  document.addEventListener('visibilitychange', go);
  return { size, set(on) { S.on = on; if (!on) { cancelAnimationFrame(S.raf); S.raf = 0; } else { S.last = 0; go(); } }, place(x, y, r) { S.x = x; S.y = y; S.r = r; S.arms.forEach((a, i) => { if (!a.to) a.rest = -Math.PI / 2 + (i + .5) * Math.PI / 4; }); go(); },
    hold(i, to) { const a = S.arms[i]; a.to = to; if (to) a.rest = Math.atan2(to[1] - S.y, to[0] - S.x); go(); }, free(list) { list.forEach(([i, ang]) => { S.arms[i].to = null; S.arms[i].rest = ang; }); go(); }, pick(i) { S.sel = i; go(); } };
}
