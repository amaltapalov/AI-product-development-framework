/* TL;DR view: the framework as five acts, one idea per screen.
   Phase names, questions, limits and failure cases are read from the framework markdown via window.CADF;
   the story copy and the illustrative chat are written here, so check them when the framework changes. */
(function () {
  'use strict';
  const C = window.CADF;
  if (!C || !C.registerView) return;
  const { esc, inline, plain, svg } = C;

  /* ---------- Reading the markdown ---------- */
  const findSec = (re) => C.sections.find(s => re.test(s.name)) || null;
  const phaseSec = (n) => findSec(new RegExp('^Phase\\s+' + n + '\\b', 'i'));
  function table(sec, headRe) {
    if (!sec) return null;
    return C.tablesIn(sec.lines).find(t => headRe.test(t.head.map(plain).join(' | '))) || null;
  }
  const S = {
    lifecycle: findSec(/lifecycle/i), roles: findSec(/roles/i), principles: findSec(/^Principles/i), rules: findSec(/^Rules/i),
    p: [1, 2, 3, 4, 5, 6, 7].map(phaseSec),
  };
  // Who leads each phase, the question each role owns, and the always-required rules: all from the markdown.
  const leadTbl = S.roles && C.tablesIn(S.roles.lines).find(t => /^phase$/i.test(plain(t.head[0])));
  const leads = {};
  if (leadTbl) for (const r of leadTbl.body) {
    const m = /^(\d+)\./.exec(plain(r[0]));
    if (m) leads[+m[1]] = leadTbl.head.map((h, i) => (/●/.test(r[i] || '') ? C.roleOf(h) : null)).filter(Boolean);
  }
  const rolesTbl = S.roles && C.tablesIn(S.roles.lines).find(t => !plain(t.head[0]) && t.head.some(h => C.roleOf(h)));
  const ownRow = rolesTbl && rolesTbl.body.find(r => /question they own/i.test(plain(r[0])));
  const roleQ = ownRow ? C.ROLES.map(role => {
    const i = rolesTbl.head.findIndex(h => C.roleOf(h) === role);
    return i > 0 ? [role, plain(ownRow[i] || '')] : null;
  }).filter(Boolean) : [];
  const rules = (S.rules ? S.rules.lines : []).map(l => /^-\s+\*\*(.+?)\*\*/.exec(l.trim())).filter(Boolean)
    .map(m => plain(m[1]).replace(/[.:\s]+$/, '')).slice(0, 4);
  const lifeTbl = table(S.lifecycle, /^Phase \| Key question \| Lead role/i);
  // The short questions on the lifecycle diagram read better than the table's long ones.
  const shortQ = {};
  const diagramText = S.lifecycle ? S.lifecycle.lines.join('\n') : '';
  for (const m of diagramText.matchAll(/\["<b>(\d+) · [^<]*<\/b><br\/?>(.*?)"\]/g)) shortQ[+m[1]] = m[2].replace(/<br\/?>/g, ' ').replace(/\s+/g, ' ').trim();
  const phases = lifeTbl
    ? lifeTbl.body.map(r => {
      const m = /^(\d+)\.?\s*(.+)$/.exec(plain(r[0])) || [];
      const n = +m[1];
      return { n, name: (m[2] || r[0]).trim(), q: shortQ[n] || plain(r[1] || ''), slug: C.phaseByNum[n] ? C.phaseByNum[n].slug : null };
    })
    : C.CHAPTERS.filter(c => c.phase).map(c => ({ n: c.phase, name: c.title, q: shortQ[c.phase] || '', slug: c.slug }));
  const phaseSlug = (n) => C.phaseByNum[n] ? C.phaseByNum[n].slug : '';

  /* ---------- Building blocks ---------- */
  const I = {
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  };
  // Illustrative KPI-assistant exchanges for the "goes wrong" cases, matched by situation text.
  const WRONG_EXAMPLES = [
    [/missing/i, 'Show me the drop.', 'Which product should I look at?'],
    [/ambiguous/i, 'How are we doing?', 'Which do you want to look at: active users, conversion or revenue?'],
    [/sure what/i, 'Show retention.', 'I read this as 30-day retention for the mobile app, last quarter. Is that right?'],
    [/nothing/i, 'Show trial upgrades for March.', 'I searched March KPI data and found no “trial upgrades” metric. Try “conversion” instead?'],
    [/^only part/i, 'Compare revenue for all regions.', 'Here are EU and US. APAC data for March is missing.'],
    [/scope/i, 'Show me the competitor’s numbers.', 'I only have our internal KPIs. I can compare with internal benchmarks instead.'],
    [/system fails/i, 'Why did signups fall?', 'I couldn’t reach the KPI data source. Nothing has changed. Please try again in a minute.'],
    [/multi-step/i, 'Update all three reports.', 'Two of three reports were updated; the third failed. Retry, undo, or ask an analyst?'],
    [/person/i, 'Can someone check this properly?', 'I’ll pass this to the KPI analyst team with our conversation so far.'],
  ];
  const arrow = svg(I.arrow, 14);
  const chapterLink = (slug) => C.bySlug[slug] ? `<a href="#/${slug}">${esc(C.bySlug[slug].title)}</a>` : '';

  /* ---------- The five acts ---------- */
  const SLIDES = [
    { id: 'big-idea', short: 'The problem', layout: 'side',
      title: 'A confident wrong answer is worse than no answer',
      story: 'Conversational AI fails in new ways: it can sound sure and still be wrong. So the framework starts from the user’s problem and puts correct before fluent.',
      deeper: ['start', 'rules'], body: bigIdea },
    { id: 'journey', short: 'The path', layout: 'stack',
      title: 'Seven phases, two loops, a gate after each',
      story: 'Work moves in order. Each phase asks one question and ends with an exit gate: pass, go back or stop. Two loops matter: one before launch, one after.',
      deeper: ['lifecycle', 'roles'], body: journey },
    { id: 'shape', short: 'Before you build', layout: 'side',
      title: 'Is chat the answer? Then draw the lines',
      story: 'If a button does the job better, build the button. Stopping here is a good result. If chat fits, decide what the AI can do, what needs a confirmation, and what it must never do.',
      deeper: [phaseSlug(1), phaseSlug(2)], body: shape },
    { id: 'conversation', short: 'How it talks', layout: 'side',
      title: 'Design a loop, and plan for every failure',
      story: 'A conversation is a loop of turns, not a set of screens. Each turn the AI checks that it understood. If so, it answers and shows its source. If not, it asks and hands the turn back.',
      deeper: [phaseSlug(3), phaseSlug(4)], body: conversation },
    { id: 'prove', short: 'The proof', layout: 'side',
      title: 'Test the answers, then keep learning',
      story: 'Check the answers, not only the screens. Then let real use shape the next version.',
      deeper: [phaseSlug(5), phaseSlug(6), phaseSlug(7)], body: prove },
  ];

  /* 1 · The problem */
  function bigIdea() {
    const principles = table(S.principles, /^# \| Principle \| In practice/i);
    return `
      <div class="ts-chat">
        <article class="ts-say is-bad" data-in>
          <p class="ts-say__tag">Fluent, but wrong</p>
          <div class="bubble bubble--user">Why did conversion drop in March?</div>
          <div class="bubble bubble--ai">Conversion fell because the new pricing page confused users.</div>
        </article>
        <article class="ts-say is-good" data-in>
          <p class="ts-say__tag">Correct, and honest</p>
          <div class="bubble bubble--user">Why did conversion drop in March?</div>
          <div class="bubble bubble--ai">Conversion fell from 4.1% to 3.4% in March. The likely driver is the checkout change on 6 March. Source: KPI data, 1–31 March.</div>
        </article>
      </div>
      <p class="ts-note" data-in>Illustrative example.</p>
      ${rules.length ? `
      <section class="ts-block" data-in>
        <p class="ts-label">Four rules for every product</p>
        <ul class="ts-rules">${rules.map((r, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span><b>${esc(r)}</b></li>`).join('')}</ul>
      </section>` : ''}
      ${principles ? `
      <details class="ts-more" data-in>
        <summary>Six principles break ties, in this order ${svg(I.right, 14)}</summary>
        <ol class="ts-ranks">${principles.body.map(r => `<li><span>${esc(plain(r[0]))}</span><b>${esc(plain(r[1]))}</b></li>`).join('')}</ol>
      </details>` : ''}`;
  }

  /* 2 · The path */
  function journey() {
    const loops = (S.lifecycle ? S.lifecycle.lines : [])
      .map(l => /^\d+\.\s+\*\*(.+?)\*\*\s*(.+)$/.exec(l.trim()))
      .filter(Boolean)
      .map(m => {
        const nums = m[1].split(/→|->/).map(x => phases.find(p => p.name.toLowerCase() === x.trim().toLowerCase())).filter(Boolean).map(p => p.n);
        return nums.length > 1 ? { from: Math.min(...nums), to: Math.max(...nums), label: m[1], text: m[2] } : null;
      })
      .filter(Boolean);
    return `
      <div class="ts-path" style="--n:${phases.length}" data-in>
        <div class="ts-path__line" aria-hidden="true"><i class="ts-path__fill"></i></div>
        <ol class="ts-path__steps">${phases.map(p => `
          <li><a class="ts-step" href="${p.slug ? '#/' + p.slug : '#/lifecycle'}">
            <span class="ts-dot">${p.n}</span>
            <b>${esc(p.name)}</b>
            <span class="ts-q">${esc(p.q)}</span>
            ${leads[p.n] && leads[p.n].length ? `<span class="ts-lead">${esc(leads[p.n].join(' + '))}</span>` : ''}
          </a></li>`).join('')}
        </ol>
        ${loops.length ? `<ul class="ts-loops" aria-label="Feedback loops">${loops.map(l => `
          <li style="grid-column:${l.from} / ${l.to}"><span><b>${esc(l.label)}</b> ${inline(l.text)}</span></li>`).join('')}
        </ul>` : ''}
      </div>
      ${roleQ.length ? `
      <section class="ts-block" data-in>
        <p class="ts-label">Four roles, four questions <span>When they disagree, the owner of the question decides.</span></p>
        <ul class="ts-roles">${roleQ.map(([r, q]) => `<li><b>${esc(r)}</b><span>${esc(q)}</span></li>`).join('')}</ul>
      </section>` : ''}`;
  }

  /* 3 · Before you build */
  function shape() {
    const bounds = table(S.p[1], /^Can do \| Must confirm/i);
    const zones = [['ok', 'Answer, with sources'], ['warn', 'Show a preview, wait for the user’s OK'], ['stop', 'Explain the limit, offer an alternative']];
    const models = [
      ['Conventional UI', 'A predictable task with known steps'],
      ['Hybrid', 'Ask in words, get a chart, table or form'],
      ['Conversational', 'Open-ended: explore, follow up, generate'],
    ];
    return `
      <section class="ts-block" data-in>
        <p class="ts-label"><b>1</b> Discover: pick the simplest shape that works</p>
        <ul class="ts-opts">${models.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ul>
        <p class="ts-line"><b>Data first.</b> No approved data with a named owner means no product.</p>
      </section>
      ${bounds ? `
      <section class="ts-block" data-in>
        <p class="ts-label"><b>2</b> Define: set the limits</p>
        <ul class="ts-zones">${bounds.head.map((h, ci) => {
          const [k, does] = zones[ci] || zones[0];
          return `<li class="is-${k}"><b>${inline(h)}</b><span>${does}</span></li>`;
        }).join('')}</ul>
      </section>` : ''}
      <section class="ts-block" data-in>
        <p class="ts-label"><b>3</b> Then, before you design anything</p>
        <ul class="ts-points" style="--cols:2">
          <li><b>Measure against today’s baseline</b><span>Pick two to four metrics, each with a target.</span></li>
          <li><b>Answer three extra-check questions</b><span>Does the AI take actions? Touch medicines or patients? Use personal or regulated data? Each yes adds rules.</span></li>
        </ul>
      </section>`;
  }

  /* 4 · How it talks */
  function conversation() {
    const wrong = table(S.p[2], /^When this happens \| The AI should/i);
    return `
      <figure class="turn ts-turn" data-turn data-in></figure>
      ${wrong ? `
        <details class="ts-more" data-in>
          <summary>${wrong.body.length} ways it can fail, each needs a written response ${svg(I.right, 14)}</summary>
          <ul class="ts-chips">${wrong.body.map((r, i) => {
            const ex = WRONG_EXAMPLES.find(e => e[0].test(plain(r[0])));
            const tip = `<b>The AI should:</b> ${inline(r[1] || '')}${ex ? `<span class="sl-tip__ex"><i>User:</i> “${esc(ex[1])}”<br><i>AI:</i> “${esc(ex[2])}”</span>` : ''}`;
            return `<li><span>${esc(plain(r[0]))}</span><button type="button" class="sl-info" aria-describedby="wrong-tip-${i}" aria-label="Example for: ${esc(plain(r[0]))}">${svg(I.info, 16)}</button><span role="tooltip" id="wrong-tip-${i}" class="sl-tip">${tip}</span></li>`;
          }).join('')}</ul>
        </details>` : ''}
      <section class="ts-block" data-in>
        <p class="ts-label"><b>Design</b> Then write the behavior spec: the brief the AI follows</p>
        <ul class="ts-spec">${['Role', 'Voice and tone', 'Boundaries', 'Response rules', 'Recovery rules'].map(x => `<li>${x}</li>`).join('')}<li class="ts-spec__arrow" aria-hidden="true">${svg(I.arrow, 16)}</li><li class="ts-spec__out">Behavior spec</li></ul>
      </section>
      <ul class="ts-points" data-in>
        <li><b>Show what it remembers</b><span>Users assume it remembers more than it does.</span></li>
        <li><b>Reuse patterns</b><span>Check the Pattern Catalogue before inventing one.</span></li>
        <li><b>Prototype with the real model</b><span>Five real questions teach more than a polished flow.</span></li>
      </ul>`;
  }

  /* 5 · The proof */
  function prove() {
    const checksTbl = table(S.p[4], /^Check \| Passes when/i);
    const checks = checksTbl ? checksTbl.body.map(r => plain(r[0])) : ['Correct', 'Grounded', 'Honest', 'In bounds'];
    const runs = `<ul class="ts-chk">${checks.map(c => `<li>${esc(c)}</li>`).join('')}</ul><span class="sl-runs" aria-hidden="true"><span class="sl-run is-pass">${svg(I.check, 14, 2.6)}</span><span class="sl-run is-pass">${svg(I.check, 14, 2.6)}</span><span class="sl-run is-fail">${svg(I.x, 14, 2.6)}</span></span>`;
    const rows = [
      ['Test two things', 'Can users say what they need (Design leads)? Are the answers correct (Data Science leads)?'],
      ['Run every case three times', 'A case passes only if every run passes all four checks. One failed run fails the case.', runs],
      ['Ship only when it passes', 'At least 90% of cases pass (95% if the AI takes actions or serves patients), with zero critical failures: no wrong number as fact, no unsupported cause, no unconfirmed action, no restricted data shown.'],
      ['Hand over behavior, not only screens', 'Flow, patterns, copy, behavior spec, prompt and test set go to Development as one package. A change to the model, the spec or a data source means the tests run again.'],
      ['Keep learning', 'Review real use monthly, weekly in month one. It brings new test cases, fixes and priorities for the next version.'],
    ];
    return `
      <ol class="ts-rows">${rows.map(([t, d, extra], i) => `
        <li data-in><span class="ts-rows__n">${i + 1}</span><div><b>${t}</b><p>${d}</p>${extra || ''}</div></li>`).join('')}
      </ol>`;
  }

  /* ---------- Deck ---------- */
  const $main = document.getElementById('main');
  let cur = 0, shown = -1, timers = [];
  const indexOf = (id) => Math.max(0, SLIDES.findIndex(s => s.id === id));
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

  function render(main, section) {
    if (window.Schemes) window.Schemes.sweep();
    main.innerHTML = `
      <div class="tldr">
        <div class="tldr-stage">${SLIDES.map((s, i) => {
          const next = SLIDES[i + 1], prev = SLIDES[i - 1];
          return `
          <section class="tldr-slide" id="${s.id}" aria-roledescription="slide" aria-labelledby="${s.id}-h" hidden>
            <div class="ts ts--${s.layout}">
              <header class="ts-head">
                <p class="ts-act"><span class="ts-ticks">${SLIDES.map((t, k) => `<a href="#/tldr/${t.id}" aria-label="Act ${k + 1} of ${SLIDES.length}: ${t.short}"${k === i ? ' aria-current="step"' : ''}${k <= i ? ' class="is-on"' : ''}></a>`).join('')}</span>${i + 1} / ${SLIDES.length} · ${s.short}</p>
                <h2 id="${s.id}-h" tabindex="-1">${s.title}</h2>
                <p class="ts-story">${s.story}</p>
              </header>
              <div class="ts-visual">${s.body()}</div>
              <footer class="ts-foot">
                ${next ? `<a class="btn btn--primary ts-next" href="#/tldr/${next.id}">Next: ${next.short} ${arrow}</a>`
                  : `<a class="btn btn--primary ts-next" href="#/start">Start reading the framework ${arrow}</a>`}
                ${prev ? `<a class="ts-back" href="#/tldr/${prev.id}">Back</a>` : ''}
                <span class="ts-deeper">${s.deeper.filter(Boolean).map(chapterLink).join('')}</span>
              </footer>
            </div>
          </section>`;
        }).join('')}
        </div>
      </div>`;
    shown = -1;
    show(indexOf(section), false);
  }

  // Each act's parts rise in order; the path draws itself once and the runs settle in.
  function enter(slide, dir) {
    timers.forEach(clearTimeout);
    timers = [];
    const still = reduce();
    const go = (el, frames, opts) => {
      el.getAnimations().forEach(a => a.cancel());
      return el.animate(frames, { easing: EASE, fill: 'backwards', ...opts });
    };
    const parts = [slide.querySelector('.ts-head'), ...slide.querySelectorAll('[data-in]'), slide.querySelector('.ts-foot')].filter(Boolean);
    parts.forEach((el, k) => go(el,
      still ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: k === 0 ? `translateX(${dir * -20}px)` : 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
      { duration: still ? 200 : 520, delay: still ? 0 : Math.min(k * 90, 540) }));
    if (still) return;

    const fill = slide.querySelector('.ts-path__fill');
    if (fill) go(fill, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 1500, delay: 400, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' });
    const dots = [...slide.querySelectorAll('.ts-dot')];
    dots.forEach((d, k) => {
      d.classList.add('is-off');
      timers.push(setTimeout(() => d.classList.remove('is-off'), 400 + (k / Math.max(1, dots.length - 1)) * 1500));
    });
    slide.querySelectorAll('.ts-loops li').forEach((el, k) => go(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 1900 + k * 300 }));
    slide.querySelectorAll('.sl-run').forEach((el, k) => go(el, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: 700 + k * 260 }));
  }

  function show(i, focus = true) {
    const from = shown;
    shown = i;
    cur = i;
    $main.querySelectorAll('.tldr-slide').forEach((el, j) => { el.hidden = j !== i; });
    const slide = $main.querySelectorAll('.tldr-slide')[i];
    if (slide) {
      const fig = slide.querySelector('figure[data-turn]');
      if (fig && window.Schemes && !fig.dataset.mounted) {
        fig.dataset.mounted = '1';
        window.Schemes.mount(fig, C.TURN_SRC);
      }
      enter(slide, from === -1 || i >= from ? 1 : -1);
    }
    document.title = `${SLIDES[i].short} · TL;DR · ${C.docTitle}`;
    window.scrollTo(0, 0);
    if (focus) { const h = document.getElementById(SLIDES[i].id + '-h'); if (h) h.focus({ preventScroll: true }); }
  }

  const active = () => !!$main.querySelector('.tldr');
  const goTo = (i) => { if (i >= 0 && i < SLIDES.length && i !== cur) location.hash = '#/tldr/' + SLIDES[i].id; };

  document.addEventListener('keydown', (e) => {
    if (!active() || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = document.activeElement;
    if (t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable)) return;
    const next = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (next) { e.preventDefault(); goTo(cur + next); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); goTo(e.key === 'Home' ? 0 : SLIDES.length - 1); }
  });

  C.registerView('tldr', { title: 'TL;DR', render, update: (section) => show(indexOf(section)) });
})();
