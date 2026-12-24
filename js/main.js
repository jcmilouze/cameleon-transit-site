/* ═══════════════════════════════════════════════════════
   CAMÉLÉON — animations au scroll, tilt 3D, viewer Three.js
   ═══════════════════════════════════════════════════════ */
import * as THREE from '../vendor/three.module.js';
import { OrbitControls } from '../vendor/addons/controls/OrbitControls.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ─────────── NAV : cache/reveal + barre de progression ─────────── */
{
  const nav = document.getElementById('nav');
  const bar = document.getElementById('nav-progress-bar');
  let lastY = window.scrollY;
  const onScroll = () => {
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
      if (ticking) return;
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

/* ═══════════ VIEWER 3D ═══════════ */
(() => {
  const wrap = document.getElementById('viewer3d-wrap');
  const canvas = document.getElementById('gl-canvas');
  const loaderEl = document.getElementById('viewer-loader');
  if (!wrap || !canvas) return;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  const narrow3d = wrap.clientWidth / Math.max(wrap.clientHeight, 1) < 1;
  camera.position.set(3.6, 1.5, 5.0).multiplyScalar(narrow3d ? 1.55 : 1);

  /* environnement « studio » converti en PMREM : les grands reflets
     rectangulaires sur la carrosserie viennent de là (procédé repris du
     viewer Transit 3D validé) */
  function studioEnv(intensite = 1) {
    const s = new THREE.Scene();
    s.background = new THREE.Color(0x0a0a0c);
    const panel = (w, h, i, pos, rot) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide })
      );
      m.position.set(...pos); m.rotation.set(...rot); s.add(m);
    };
    panel(16, 8, 3.0 * intensite, [0, 8, -5], [Math.PI / 2.3, 0, 0]);
    panel(7, 14, 1.5 * intensite, [-10, 1, 2], [0, Math.PI / 2, 0]);
    panel(7, 14, 1.1 * intensite, [10, 1, 2], [0, -Math.PI / 2, 0]);
    panel(12, 4, 0.7 * intensite, [0, -7, 4], [-Math.PI / 2, 0, 0]);
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromScene(s, 0.04);
    pm.dispose();
    s.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    return rt.texture;
  }
  scene.environment = studioEnv(1);
  scene.environmentIntensity = 0.9;

  /* lumières d'appoint par-dessus l'environnement */
  scene.add(new THREE.HemisphereLight(0xdfe8dc, 0x1a1c1a, 0.5));
  const key = new THREE.DirectionalLight(0xfff2df, 1.6);
  key.position.set(5, 7, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fb069, 0.7);
  rim.position.set(-6, 3, -5);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xc9a86a, 0.35);
  fill.position.set(-2, 1.5, 6);
  scene.add(fill);

  /* sol : ombre douce fake */
  const shadowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
    g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 5),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  scene.add(shadow);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 3;
  controls.maxDistance = 14;
  controls.maxPolarAngle = Math.PI / 2.02;
  controls.target.set(0, 0.9, 0);
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 0.7;
  canvas.addEventListener('pointerdown', () => (controls.autoRotate = false), { once: true });

  let model = null;
  let baseScale = 1;
  let intro = 0; // 0→1 : petite intro d'apparition

  /* Vues presets (caméra + cible) par tab */
  /* Le fourgon est orienté avant vers +Z : avant = axe Z, profil = axe X */
  const VIEWS = {
    avant:   { pos: [3.4, 1.5, 6.2],  tgt: [0, 0.7, 0] },
    lateral: { pos: [9.5, 1.1, 0.2],  tgt: [0, 0.7, 0] },
    arriere: { pos: [-4.4, 1.7, -7.2], tgt: [0, 0.7, 0] },
  };
  /* Sur écran étroit, on recule la caméra pour cadrer tout le fourgon */
  const narrow = narrow3d;
  for (const v of Object.values(VIEWS)) {
    if (narrow) { v.pos = v.pos.map(c => c * 1.55); }
  }

  const gltfLoader = new GLTFLoader();
  gltfLoader.load('assets/models/transit.glb', (gltf) => {
    model = gltf.scene;
    /* centrage + mise à l'échelle */
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const s = 4.4 / Math.max(size.x, size.z, size.y);
    model.scale.setScalar(s);
    baseScale = s;
    model.position.sub(center.multiplyScalar(s));
    model.position.y -= box.min.y * s;
    model.traverse(o => { if (o.isMesh) { o.castShadow = false; } });
    scene.add(model);
    loaderEl.classList.add('is-done');
  }, undefined, () => {
    loaderEl.querySelector('p').textContent = 'Le modèle 3D n\'a pas pu se charger.';
  });

  /* tabs : transition caméra douce */
  let camAnim = null;
  let introT0 = null;
  document.querySelectorAll('.vtab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.vtab').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      const v = VIEWS[btn.dataset.view];
      if (!v) return;
      camAnim = {
        t0: null,
        auto: false, // une vue précise choisie par l'utilisateur : on ne reprend pas l'auto-rotation
        fromP: camera.position.clone(),
        toP: new THREE.Vector3(...v.pos),
        fromT: controls.target.clone(),
        toT: new THREE.Vector3(...v.tgt),
      };
    });
  });

  function resize() {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(wrap);
  resize();

  /* Ne rend que quand le viewer est visible */
  let visible = false;
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }, { threshold: 0.05 })
    .observe(wrap);

  renderer.setAnimationLoop((t) => {
    if (!visible) return;
    if (camAnim) {
      /* animation basée sur le temps réel (~1.4s), pas le nombre de frames */
      controls.autoRotate = false; // l'autoRotate écraserait la position interpolée
      if (!camAnim.t0) camAnim.t0 = t;
      const k = Math.min((t - camAnim.t0) / 1400, 1);
      const e = 1 - Math.pow(1 - k, 3);
      camera.position.lerpVectors(camAnim.fromP, camAnim.toP, e);
      controls.target.lerpVectors(camAnim.fromT, camAnim.toT, e);
      if (k >= 1) { controls.autoRotate = camAnim.auto; camAnim = null; }
    }
    if (model && intro < 1) {
      if (!introT0) introT0 = t;
      const ik = Math.min((t - introT0) / 1200, 1);
      const e = 1 - Math.pow(1 - ik, 3);
      model.scale.setScalar(baseScale * (0.92 + 0.08 * e));
      model.rotation.y = (1 - e) * 0.35;
      model.traverse(o => { if (o.isMesh && o.material) { o.material.transparent = e < 1; o.material.opacity = e; } });
      if (ik >= 1) { intro = 1; model.traverse(o => { if (o.isMesh && o.material) { o.material.transparent = false; o.material.opacity = 1; } }); }
    }
    controls.update();
    renderer.render(scene, camera);
  });
})();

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
    // onglets
    elDay.setAttribute('fill', night ? 'none' : '#7fb069');
    elDay.setAttribute('stroke', night ? '#7fb069' : 'none');
    elDay.setAttribute('stroke-opacity', '.6');
    elNight.setAttribute('fill', night ? '#7fb069' : 'none');
    elNight.setAttribute('stroke', night ? 'none' : '#7fb069');
    elNight.setAttribute('stroke-opacity', night ? 'none' : '.6');
    g('tab-jour-t').setAttribute('fill', night ? '#ece9e2' : '#0d0f0e');
    g('tab-jour-t').setAttribute('font-weight', night ? '400' : '600');
    g('tab-nuit-t').setAttribute('fill', night ? '#0d0f0e' : '#ece9e2');
    g('tab-nuit-t').setAttribute('font-weight', night ? '600' : '400');
  };
  elDay.addEventListener('click', () => set(false));
  elNight.addEventListener('click', () => set(true));
  set(false);
})();
