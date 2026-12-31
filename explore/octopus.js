/* The stage of the Radar: the Patronos octopus itself (cine/orb.js, mode "swarm"), the six named coins on slabs around it, and one spark per Binance coin.
   A finger is followed by the arms, the eyes and the sparks; a tap sends a shock through the figure. Without 3D the logo stands still and the slabs stay. */
function octopus(st, open) {
  const O = window.__orb, slabs = qa('.xp-sl', st), tag = q('.xp-tag', st); let coins = [], aim = null, hold = null, moved = 0, t0 = 0, x0 = 0, y0 = 0;
  const shape = (w, h) => w > 700 ? { x: .5, y: .47, r: Math.min(h * .335, w * .2) } : { x: .5, y: .45, r: Math.min(w * .335, h * .29) };
  const at = i => { const b = slabs[i]; return [b.offsetLeft + b.offsetWidth / 2, b.offsetTop + b.offsetHeight / 2]; }, here = () => O && O.get('host') === st;
  const reach = () => { if (!here()) return; if (hold) O.pull(hold[0], hold[1], 1); else if (aim != null) O.pull(...at(aim), .62); else O.pull(0, 0, 0); };
  // called after every picture: slabs close to the lens move more than those far away, and the name follows its spark
  const after = s => { const t = s.t; slabs.forEach((b, i) => { const d = [1, .7, .45, 1.15, .8, .55][i]; b.style.transform = `translate3d(${(s.ex * -34 * d + Math.sin(t * .7 + i * 1.9) * 3).toFixed(1)}px,${(s.ey * -22 * d + Math.sin(t * .9 + i * 2.6) * 5 - s.scr * 60 * d).toFixed(1)}px,0) rotateY(${(s.ex * 22 + (i % 2 ? -7 : 7)).toFixed(1)}deg) rotateX(${(s.ey * -14).toFixed(1)}deg)`; });
    const n = hold && s.near; if (!n) { tag.hidden = true; return; } const c = coins[n[0]]; if (!c) return; tag.hidden = false; if (tag.dataset.c !== c.c) { tag.dataset.c = c.c; tag.className = 'xp-tag ' + (c.ch < 0 ? 'dn' : 'up'); tag.innerHTML = `<b>${esc(c.c)}</b> ${pct(c.ch)}`; } const w = st.clientWidth; tag.style.transform = `translate(${Math.max(8, Math.min(w - tag.offsetWidth - 8, n[1] - tag.offsetWidth / 2)).toFixed(0)}px,${Math.max(8, n[2] - 58).toFixed(0)}px)`; };
  const xy = e => { const r = st.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  st.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; hold = xy(e); [x0, y0] = hold; moved = 0; t0 = performance.now(); reach(); }, { passive: true });
  st.addEventListener('pointermove', e => { if (e.target.closest('button') && !hold) return; const p = xy(e); if (hold) moved = Math.max(moved, Math.hypot(p[0] - x0, p[1] - y0)); if (hold || e.pointerType === 'mouse') { hold = p; reach(); } }, { passive: true });
  const let_go = e => { if (!hold) return; const p = hold, tap = e.type === 'pointerup' && moved < 10 && performance.now() - t0 < 450; hold = null; if (tap && here()) O.hit(p[0], p[1]); reach(); };
  st.addEventListener('pointerup', let_go); st.addEventListener('pointercancel', let_go); st.addEventListener('pointerleave', let_go);
  tag.addEventListener('click', () => open(tag.dataset.c));
  return { show() { if (!O) return; if (!here()) O.to(st, shape, 'swarm'); O.set({ names: after, ringTo: 1 }); O.swarm(coins); reach(); }, coins(l) { coins = l.slice(0, 150); if (here()) O.swarm(coins); }, pick(i) { aim = i; reach(); }, reach };
}
