/* Scroll motion: reveals, reading progress and hero parallax (GSAP + ScrollTrigger).
   Content is never hidden unless it is below the fold when this runs, so a failed load changes nothing. */
(function () {
  'use strict';
  const C = window.CADF;
  if (!C) return;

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

  // Each kind gets its own material so sections don't all enter the same way.
  const KINDS = [
    { sel: '.section-head, .band .wrap > h2, .band .sub, .article > h2', from: { opacity: 0, y: 16 } },
    { sel: '.home-section .grid > .card, .pager a', from: { opacity: 0, y: 28 }, stagger: 0.06 },
    { sel: '.joined > a', from: { opacity: 0, y: 20, filter: 'blur(6px)' }, to: { filter: 'blur(0px)' }, stagger: 0.08 },
    { sel: '.article > .callout, .article > .table-wrap, .article > .diagram, .article > .role-panel, .example .wrap > .card',
      from: { opacity: 0, y: 12, clipPath: 'inset(0% 0% 40% 0%)' }, to: { clipPath: 'inset(0% 0% 0% 0%)' } },
  ];
  const CLEAR = 'opacity,transform,filter,clipPath';

  let ctx = null, io = null, refreshTimer = 0;

  function reveals(gsap) {
    const fold = window.innerHeight * 0.92;
    const kindOf = new Map();
    for (const k of KINDS) {
      $main.querySelectorAll(k.sel).forEach(el => {
        if (!kindOf.has(el) && el.getBoundingClientRect().top > fold) kindOf.set(el, k);
      });
    }
    if (!kindOf.size) return;
    const still = reduce();
    kindOf.forEach((k, el) => gsap.set(el, still ? { opacity: 0 } : k.from));
    io = new IntersectionObserver((entries) => {
      const byKind = new Map();
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        const k = kindOf.get(e.target);
        if (!byKind.has(k)) byKind.set(k, []);
        byKind.get(k).push(e.target);
      });
      byKind.forEach((els, k) => {
        const stagger = k.stagger ? Math.min(k.stagger, 0.3 / Math.max(1, els.length - 1)) : 0;
        gsap.to(els, still
          ? { opacity: 1, duration: 0.3, ease: 'power1.out', stagger, clearProps: CLEAR }
          : { opacity: 1, y: 0, ...k.to, duration: 0.75, ease: 'expo.out', stagger, clearProps: CLEAR });
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    kindOf.forEach((_, el) => io.observe(el));
  }

  function scrollLinked(gsap) {
    const art = $main.querySelector('.article');
    bar.classList.toggle('is-on', !!art);
    if (art) {
      gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: 'none',
        scrollTrigger: { trigger: art, start: 'top top', end: 'bottom bottom', scrub: reduce() ? true : 0.3 } });
    }
    const hero = $main.querySelector('.chapter-hero, .home-hero');
    if (hero && !reduce()) {
      gsap.fromTo(hero, { '--hero-shift': '0px' }, { '--hero-shift': '24px', ease: 'none',
        scrollTrigger: { trigger: hero, start: 0, end: () => hero.offsetTop + hero.offsetHeight, scrub: true } });
    }
  }

  function setup() {
    ready.then(gsap => {
      if (ctx) ctx.revert();
      if (io) io.disconnect();
      ctx = gsap.context(() => { reveals(gsap); scrollLinked(gsap); });
    }, () => {});
  }

  // Workspace edits, diagrams and fonts change page height after render; keep scroll positions true.
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => { if (window.ScrollTrigger) window.ScrollTrigger.refresh(); }, 200);
    }).observe($main);
  }

  // Run after the router's own scroll-to-section so "below the fold" means the final position.
  document.addEventListener('cadf:render', () => requestAnimationFrame(() => requestAnimationFrame(setup)));
  setup();
})();
