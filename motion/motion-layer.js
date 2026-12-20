/* ===== Patronos motion layer (preview) =====
   Visual only: it never calls the desk's trading code and never changes
   values. If GSAP fails to load, the desk still works with lighter effects. */
{
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const G = window.gsap || null;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // background light + scroll progress
  const glow = document.createElement('div'); glow.className = 'mo-glow'; document.body.prepend(glow);
  const prog = document.createElement('div'); prog.className = 'mo-prog'; document.body.append(prog);
  let sTick = false;
  const onScroll = () => {
    if (sTick) return; sTick = true;
    requestAnimationFrame(() => {
      sTick = false;
      const h = document.documentElement.scrollHeight - innerHeight;
      prog.style.transform = 'scaleX(' + (h > 0 ? scrollY / h : 0) + ')';
      document.body.classList.toggle('mo-scrolled', scrollY > 8);
    });
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // split letters
  const split = (el, delay0, step) => {
    if (!el || el.dataset.moSplit) return;
    const txt = el.textContent; el.dataset.moSplit = '1'; el.setAttribute('aria-label', txt);
    el.innerHTML = [...txt].map((c, i) => `<span class="mo-ch" aria-hidden="true" style="animation-delay:${(delay0 + i * step).toFixed(2)}s">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
    el.classList.add('mo-split');
  };
  if (!RM) split(document.querySelector('.iname'), 1.3, 0.07);
  const bh = document.querySelector('.brand h1');
  if (bh && bh.children.length === 0) split(bh, 0, 0);

  // intro: logo follows the pointer a little, feature cards tilt
  const intro = document.getElementById('intro');
  const logo = intro && intro.querySelector('.ilogo');
  if (logo && FINE && !RM) {
    intro.addEventListener('pointermove', e => {
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      logo.style.transform = `translate3d(${x * 18}px,${y * 14}px,0) rotateY(${x * 14}deg) rotateX(${-y * 12}deg)`;
    });
    logo.style.transition = 'transform .4s cubic-bezier(.2,.8,.2,1)';
  }

  // tilt cards
  const tilt = el => {
    if (!FINE || RM || el.dataset.moTilt) return; el.dataset.moTilt = '1'; el.classList.add('mo-tilt');
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      el.classList.add('live'); el.style.transform = `perspective(700px) rotateX(${-y * 8}deg) rotateY(${x * 10}deg) translateZ(0)`;
    });
    el.addEventListener('pointerleave', () => { el.classList.remove('live'); el.style.transform = ''; });
  };
  $$('.igrid>div, .plan').forEach(tilt);

  // spotlight: the panel under the pointer gets a soft light at the cursor
  if (FINE && !RM) {
    let lastP = null;
    document.addEventListener('pointermove', e => {
      const p = e.target.closest && e.target.closest('.desk .p, .plan, .igrid>div');
      if (!p) return; lastP = p;
      const r = p.getBoundingClientRect();
      p.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      p.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  // cursor follower
  if (FINE && !RM) {
    const ring = document.createElement('div'); ring.className = 'mo-cur';
    const dot = document.createElement('div'); dot.className = 'mo-dot';
    document.body.append(ring, dot);
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate3d(${mx}px,${my}px,0)`;
      ring.classList.add('on'); dot.classList.add('on');
      const t = e.target;
      const onChart = t.closest && t.closest('canvas, .cchart, iframe, input, textarea, select');
      const hot = !onChart && t.closest && t.closest('button, a, [role=tab], .chip-s, label, .lp, .opt');
      ring.classList.toggle('chart', !!onChart); dot.classList.toggle('on', !onChart);
      ring.classList.toggle('hot', !!hot);
    }, { passive: true });
    document.addEventListener('pointerleave', () => { ring.classList.remove('on'); dot.classList.remove('on'); });
    const loop = () => { rx += (mx - rx) * .2; ry += (my - ry) * .2; ring.style.transform = `translate3d(${rx}px,${ry}px,0)`; requestAnimationFrame(loop); };
    loop();
  }

  // magnetic buttons
  const magnet = el => {
    if (!FINE || RM || el.dataset.moMag) return; el.dataset.moMag = '1'; el.classList.add('mo-mag');
    const k = el.classList.contains('ibtn') ? .35 : .25;
    let qx, qy;
    if (G) { qx = G.quickTo(el, 'x', { duration: .5, ease: 'power3' }); qy = G.quickTo(el, 'y', { duration: .5, ease: 'power3' }); }
    const set = (x, y) => { if (G) { qx(x); qy(y); } else el.style.transform = `translate(${x}px,${y}px)`; };
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); set((e.clientX - r.left - r.width / 2) * k, (e.clientY - r.top - r.height / 2) * k); });
    el.addEventListener('pointerleave', () => set(0, 0));
  };
  $$('.ibtn, .btn.solid, .btn.amber, #btnView, .controls .btn').forEach(magnet);

  // ripple on every desk button
  document.addEventListener('pointerdown', e => {
    if (RM) return;
    const b = e.target.closest && e.target.closest('.btn'); if (!b || b.id === 'feedPill') return;
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height), sp = document.createElement('span');
    sp.className = 'mo-rip'; sp.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
    b.append(sp); setTimeout(() => sp.remove(), 650);
  });

  // live numbers flash green or red when their value moves
  const num = s => { const m = (s || '').replace(/[,\s$]/g, '').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; };
  const watch = el => {
    if (el.dataset.moNum) return; el.dataset.moNum = '1'; let prev = num(el.textContent);
    new MutationObserver(() => {
      const v = num(el.textContent); if (isNaN(v) || isNaN(prev) || v === prev) { prev = v; return; }
      if (RM) { prev = v; return; }
      el.classList.remove('mo-up', 'mo-dn'); void el.offsetWidth; el.classList.add(v > prev ? 'mo-up' : 'mo-dn'); prev = v;
    }).observe(el, { childList: true, characterData: true, subtree: true });
  };
  $$('.hstat b, #pnlBig, .kv b, .stat4 b, .agstats b, .foot b, .tdacctbar b').forEach(watch);

  // panels arrive with a stagger as they enter the screen (once each)
  const panels = $$('.desk .p');
  const seen = new WeakSet();
  let started = false, queue = [], qT = 0;
  const flush = () => {
    const els = queue.splice(0); qT = 0; if (!els.length) return;
    els.forEach(el => el.classList.add('mo-in'));
    if (RM) return;
    if (G) {
      G.fromTo(els, { opacity: 0, y: 34, scale: .985 }, { opacity: 1, y: 0, scale: 1, duration: .8, ease: 'expo.out', stagger: .07, clearProps: 'transform,opacity' });
      els.forEach(el => { const t = el.querySelector('h2'); if (t) G.fromTo(t, { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: .7, delay: .15, ease: 'power3.out', clearProps: 'all' }); });
    } else {
      els.forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(34px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: i * 70, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
    }
  };
  const io = new IntersectionObserver(ents => {
    ents.forEach(en => {
      if (!en.isIntersecting || seen.has(en.target)) return;
      seen.add(en.target); io.unobserve(en.target); queue.push(en.target);
    });
    if (queue.length && !qT) qT = setTimeout(flush, 30);
  }, { rootMargin: '0px 0px -6% 0px' });
  const start = () => { if (started) return; started = true; panels.forEach(p => io.observe(p)); };
  const introOpen = () => intro && !intro.classList.contains('gone') && intro.style.display !== 'none';
  if (!introOpen()) start();
  else {
    addEventListener('px:entered', start);
    if (intro) new MutationObserver(() => { if (intro.classList.contains('gone')) setTimeout(start, 350); }).observe(intro, { attributes: true, attributeFilter: ['class', 'style'] });
  }
  // panels that appear later (Full desk) also get the entrance
  const vb = document.getElementById('btnView');
  if (vb) vb.addEventListener('click', () => setTimeout(() => $$('.desk .p').forEach(p => { if (!seen.has(p)) io.observe(p); }), 60));
}
