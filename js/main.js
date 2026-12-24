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

/* ─────────── PLAN À L'ÉCHELLE : bascule jour/nuit ─────────── */
(() => {
  const g = id => document.getElementById(id);
  const elDay = g('tab-jour'), elNight = g('tab-nuit');
  if (!elDay || !elNight) return;
  let isNight = false;
  const set = night => {
    isNight = night;
    // couchette : jour = rangée sous la banquette (côté gauche, 190×90) ;
    // nuit = déployée sur rails au-dessus des vélos (190×240)
    const r = g('lit-rect');
    if (r) {
      r.setAttribute('x', night ? 250 : 252);
      r.setAttribute('y', night ? 162 : 156);
      r.setAttribute('width', night ? 260 : 76);
      r.setAttribute('height', night ? 258 : 104);
      r.setAttribute('fill-opacity', night ? '.92' : '.75');
    }
    // la nuit, le mobilier passe sous la couchette : on l'efface
    ['g-banquette', 'g-cuisine', 'g-table-deploye', 'g-table-plie'].forEach(id => {
      const el = g(id);
      if (el) el.style.display = night ? 'none' : '';
    });
    g('lit-l1').textContent = night ? 'Couchette 140 × 180' : 'Couchette rangée';
    g('lit-l2').textContent = night ? 'sur rails · au-dessus des vélos' : 'sous la banquette';
    g('lit-l1').setAttribute('x', night ? 380 : 380);
    g('lit-l2').setAttribute('x', night ? 380 : 380);
    g('lit-l1').setAttribute('y', night ? 284 : 330);
    g('lit-l2').setAttribute('y', night ? 300 : 345);
    g('lit-fleche').style.display = night ? '' : 'none';
    // table : déployée (nuit) ou rabattue contre la cuisine (jour)
    g('g-table-plie').style.display = night ? '' : 'none';
    g('g-table-deploye').style.display = night ? 'none' : '';
    // onglets (rect + état aria)
    const rDay = elDay.querySelector('rect'), rNight = elNight.querySelector('rect');
    if (rDay)   { rDay.setAttribute('fill', night ? 'none' : '#7fb069');
                   rDay.setAttribute('stroke', night ? '#7fb069' : 'none');
                   rDay.setAttribute('stroke-opacity', night ? '.6' : '0'); }
    if (rNight) { rNight.setAttribute('fill', night ? '#7fb069' : 'none');
                  rNight.setAttribute('stroke', night ? 'none' : '#7fb069');
                  rNight.setAttribute('stroke-opacity', night ? '0' : '.6'); }
    elDay.setAttribute('aria-selected', String(!night));
    elNight.setAttribute('aria-selected', String(night));
    g('tab-jour-t').setAttribute('fill', night ? '#ece9e2' : '#0d0f0e');
    g('tab-jour-t').setAttribute('font-weight', night ? '400' : '600');
    g('tab-nuit-t').setAttribute('fill', night ? '#0d0f0e' : '#ece9e2');
    g('tab-nuit-t').setAttribute('font-weight', night ? '600' : '400');
  };
  const press = (key, fn) => (e) => { if (['Enter',' ','ArrowLeft','ArrowRight'].includes(e.key)) { e.preventDefault(); fn(); } };
  elDay.addEventListener('click', () => set(false));
  elNight.addEventListener('click', () => set(true));
  elDay.addEventListener('keydown', press('key', () => set(false)));
  elNight.addEventListener('keydown', press('key', () => set(true)));
  set(false);
})();
