/* Motion: hero entrance, reading progress, and the scroll moments / diagrams from vendor/taste.
   Nothing else moves because the page scrolled. Content is never hidden by script, so a failed load changes nothing. */
(function () {
  'use strict';
  const C = window.CADF;
  if (!C) return;
  window.__momentsManual = true; // the loader would otherwise mount once at DOMContentLoaded, before routes render
  const STAMP = ((document.currentScript && document.currentScript.src) || '').split('?')[1] || '';

  const VERSION = '3.13.0';
  const LIBS = [
    ['vendor/gsap.min.js', 'gsap.min.js', 'sha384-HOvlOYPIs/zjoIkWUGXkVmXsjr8GuZLV+Q+rcPwmJOVZVpvTSXQChiN4t9Euv9Vc'],
    ['vendor/ScrollTrigger.min.js', 'ScrollTrigger.min.js', 'sha384-P8VzCVnT9NBUkMrpcIZrJbA7EBjJvh/fJS6PmP+4nLIM284DtsImIv8D0fFjIkeh'],
  ];
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const script = (src, integrity) => new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src;
    if (integrity) { s.integrity = integrity; s.crossOrigin = 'anonymous'; }
    s.onload = ok;
    s.onerror = () => { s.remove(); fail(); };
    document.head.append(s);
  });
  const load = ([local, file, sri]) => script(local).catch(() => script(`https://cdn.jsdelivr.net/npm/gsap@${VERSION}/dist/${file}`, sri));
  const ready = load(LIBS[0]).then(() => load(LIBS[1])).then(() => {
    window.gsap.registerPlugin(window.ScrollTrigger);
    return window.gsap;
  });
  ready.catch(() => {});

  const $main = document.getElementById('main');
  const bar = document.createElement('div');
  bar.className = 'read-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.append(bar);

  let ctx = null, refreshTimer = 0;

  function scrollLinked(gsap) {
    const art = $main.querySelector('.article');
    bar.classList.toggle('is-on', !!art);
    if (art) {
      gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: 'none',
        scrollTrigger: { trigger: art, start: 'top top', end: 'bottom bottom', scrub: reduce() ? true : 0.3 } });
    }
  }

  function setup() {
    ready.then(gsap => {
      if (ctx) ctx.revert();
      ctx = gsap.context(() => scrollLinked(gsap));
    }, () => {});
  }

  /* ---------- Hero entrance: the headline's lines rise once, the rest follows ---------- */
  const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

  function splitWords(h1) {
    const words = [];
    const walk = (node) => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const o = document.createElement('span'), i = document.createElement('span');
          o.className = 'hw'; i.className = 'hw__i'; i.textContent = part;
          o.append(i); frag.append(o); words.push(i);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
    walk(h1);
    return words;
  }

  function enterHero() {
    if (reduce()) return;
    const hero = $main.querySelector('.home-hero, .chapter-hero:not(.chapter-hero--tabs)');
    const h1 = hero && hero.querySelector('h1');
    if (!h1) return;
    const original = h1.innerHTML;
    const words = splitWords(h1);
    const lineTops = [...new Set(words.map(w => w.parentElement.offsetTop))].sort((a, b) => a - b);
    const finish = [];
    words.forEach(w => {
      const line = lineTops.indexOf(w.parentElement.offsetTop);
      const a = w.animate([{ transform: 'translateY(108%)' }, { transform: 'none' }],
        { duration: 700, delay: Math.min(line * 80, 240), easing: EASE, fill: 'backwards' });
      finish.push(a.finished);
    });
    // Unwrap the words afterwards so selection, wrapping and resize behave as plain text again.
    Promise.allSettled(finish).then(() => { if (h1.isConnected) h1.innerHTML = original; });

    const rest = ['.eyebrow', '.rail', '.lede', '.btn-row', '.meta', '.hero-meta', '.rules-strip']
      .map(s => hero.querySelector(s)).filter(Boolean);
    rest.forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
      { duration: 520, delay: 160 + i * 60, easing: EASE, fill: 'backwards' }));
  }

  /* ---------- Scroll moments and diagrams (vendor/taste) ---------- */
  const taste = (path) => import(new URL('vendor/taste/' + path + (STAMP ? '?' + STAMP : ''), document.baseURI).href);
  let moments = null, dgApi = null, diagrams = [], mountRun = 0;

  async function mountTaste() {
    const run = ++mountRun;
    const hasMoments = !!$main.querySelector('[data-moment]');
    const hosts = [...$main.querySelectorAll('.dg[data-dg-spec]')];
    try {
      if (hasMoments) {
        moments = moments || await taste('moments/moments.js');
        if (run !== mountRun) return;
        await moments.mountAll($main);
      }
      if (hosts.length) {
        dgApi = dgApi || (await taste('diagrams/diagram.js')).default;
        if (run !== mountRun) return;
        diagrams = hosts.map(el => dgApi.mount(el, JSON.parse(el.dataset.dgSpec)));
      }
    } catch (e) { console.warn('motion: moments or diagrams did not load', e); }
  }

  function unmountTaste() {
    mountRun++;
    if (moments) moments.unmountAll($main);
    diagrams.forEach(d => { try { d.destroy(); } catch { /* host already gone */ } });
    diagrams = [];
  }

  // Diagrams read the ink colour once to pick their ground, so draw them again on a theme switch.
  const root = document.documentElement;
  let dark = root.classList.contains('dark');
  new MutationObserver(() => {
    const now = root.classList.contains('dark');
    if (now === dark) return;
    dark = now;
    if (dgApi) diagrams = [...$main.querySelectorAll('.dg[data-dg-spec]')].map(el => dgApi.mount(el, JSON.parse(el.dataset.dgSpec)));
  }).observe(root, { attributes: true, attributeFilter: ['class'] });

  // Workspace edits, diagrams and fonts change page height after render; keep scroll positions true.
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => { if (window.ScrollTrigger) window.ScrollTrigger.refresh(); }, 200);
    }).observe($main);
  }

  function onRender() {
    enterHero();
    mountTaste();
    // Run after the router's own scroll-to-section so the reading bar measures the final position.
    requestAnimationFrame(() => requestAnimationFrame(setup));
  }
  document.addEventListener('cadf:leave', unmountTaste);
  document.addEventListener('cadf:render', onRender);
  onRender();
})();
