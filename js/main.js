/* ═══════════════════════════════════════════════════════
   CAMÉLÉON — animations au scroll, tilt, plan jour/nuit
   ═══════════════════════════════════════════════════════ */
document.documentElement.classList.remove('no-js');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const hidden = () => document.hidden;
const rafScroll = () => { if (!hidden()) { requestAnimationFrame(rafScroll); } };

/* ─────────── NAV : cache/reveal + barre de progression ─────────── */
{
  const nav = document.getElementById('nav');
  const bar = document.getElementById('nav-progress-bar');
  let lastY = window.scrollY;
  const onScroll = () => {
    if (hidden()) return;
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
    nav.classList.toggle('is-solid', y > 40);
    if (y > lastY + 8 && y > 300) nav.classList.add('is-hidden');
    else if (y < lastY - 4) nav.classList.remove('is-hidden');
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

/* ─────────── Révélation au scroll (IntersectionObserver) ─────────── */
{
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
}

/* ─────────── Compteurs animés de la bandeau spec ─────────── */
{
  const nums = document.querySelectorAll('[data-count]');
  if (nums.length) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        const el = e.target, target = +el.dataset.count, dur = 1400, t0 = performance.now();
        const tick = (t) => {
          const p = Math.min((t - t0) / dur, 1);
          el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(tick);
        };
        reduceMotion ? (el.textContent = target) : requestAnimationFrame(tick);
      }
    }, { threshold: 0.6 });
    nums.forEach(el => io.observe(el));
  }
}

/* ─────────── Parallaxe hero ─────────── */
{
  const bg = document.querySelector('[data-parallax]');
  if (bg && !reduceMotion) {
    let ticking = false;
    addEventListener('scroll', () => {
      if (ticking || hidden()) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, innerHeight);
        bg.style.transform = `translateY(${y * 0.32}px) scale(1.06)`;
        ticking = false;
      });
    }, { passive: true });
  }
}

/* ─────────── Tilt 3D sur les cartes (souris uniquement) ─────────── */
{
  if (!reduceMotion && matchMedia('(hover:hover)').matches) {
    document.querySelectorAll('.tilt').forEach(card => {
      let raf = null;
      card.addEventListener('pointermove', (ev) => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          const px = (ev.clientX - r.left) / r.width - 0.5;
          const py = (ev.clientY - r.top) / r.height - 0.5;
          card.style.transform =
            `perspective(700px) rotateY(${px * 7}deg) rotateX(${-py * 7}deg) translateY(-3px)`;
          raf = null;
        });
      });
      card.addEventListener('pointerleave', () => {
        card.style.transition = 'transform .5s cubic-bezier(.22,1,.36,1)';
        card.style.transform = '';
        setTimeout(() => (card.style.transition = ''), 500);
      });
    });
  }
}

/* ─────────── PLAN À L'ÉCHELLE : bascule jour / nuit / vélos ─────────── */
(() => {
  const g = id => document.getElementById(id);
  const views = { jour: g('g-jour'), nuit: g('g-nuit'), velos: g('g-velos') };
  const underBed = [g('g-caissons')];
  const tabs  = { jour: g('tab-jour'), nuit: g('tab-nuit'), velos: g('tab-velos') };
  if (!tabs.jour || !tabs.nuit || !tabs.velos) return;
  const set = (view) => {
    for (const key of Object.keys(views)) {
      if (views[key]) views[key].style.display = key === view ? '' : 'none';
    }
    // de nuit, les caissons passent sous la couchette : masqués (meuble arrière conservé sous la couchette)
    underBed.forEach(el => { if (el) el.style.display = view === 'nuit' ? 'none' : ''; });
    for (const key of Object.keys(tabs)) {
      const active = key === view, rect = tabs[key] && tabs[key].querySelector('rect'), txt = g('tab-' + key + '-t');
      if (rect) {
        rect.setAttribute('fill', active ? '#7fb069' : 'none');
        rect.setAttribute('stroke', active ? 'none' : '#7fb069');
        rect.setAttribute('stroke-opacity', active ? '0' : '.6');
      }
      if (txt) { txt.setAttribute('fill', active ? '#0d0f0e' : '#ece9e2'); txt.setAttribute('font-weight', active ? '600' : '400'); }
      if (tabs[key]) tabs[key].setAttribute('aria-selected', String(active));
    }
  };
  const press = (fn) => (e) => { if (['Enter', ' ', 'ArrowLeft', 'ArrowRight'].includes(e.key)) { e.preventDefault(); fn(); } };
  for (const key of Object.keys(tabs)) {
    tabs[key].addEventListener('click', () => set(key));
    tabs[key].addEventListener('keydown', press(() => set(key)));
  }
  set('jour');
})();
