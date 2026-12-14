/* TL;DR view: the framework as six acts, set visual-first: a large headline, one full-width live stage, a strip of facts.
   Phase names, questions, limits and failure cases are read from the framework markdown via window.CADF;
   the headlines, stories and the illustrative chat are written here, so check them when the framework changes. */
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
  // The question each role owns and the always-required rules, from the markdown.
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
  const loops = (S.lifecycle ? S.lifecycle.lines : [])
    .map(l => /^\d+\.\s+\*\*(.+?)\*\*\s*(.+)$/.exec(l.trim()))
    .filter(Boolean)
    .map(m => {
      const nums = m[1].split(/→|->/).map(x => phases.find(p => p.name.toLowerCase() === x.trim().toLowerCase())).filter(Boolean).map(p => p.n);
      return nums.length > 1 ? { from: Math.min(...nums), to: Math.max(...nums), label: m[1], text: m[2] } : null;
    })
    .filter(Boolean);

  /* ---------- Building blocks ---------- */
  const I = {
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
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
  const chapterLink = (slug) => C.bySlug[slug] ? `<a href="#/${slug}">${esc(C.bySlug[slug].title)}</a>` : '';

  const arrow = svg(I.arrow, 14);
  const loopIcon = '<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5"/>';
  // motion.js mounts .dg[data-dg-spec]; the list shows if diagram.js never loads.
  const dgHost = (spec, names) => `<div class="dg" data-dg-spec="${esc(JSON.stringify(spec))}" role="img" aria-label="${esc(spec.alt)}"><ul class="dg-fallback">${names.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>`;
  const cols = (items, n) => `<ul class="tl2-cols" style="--cols:${n || items.length}">${items.map(([t, d, k]) => `<li${k ? ` class="${k}"` : ''}><b>${t}</b>${d ? `<span>${d}</span>` : ''}</li>`).join('')}</ul>`;

  const SLIDES = [
    { id: 'big-idea', short: 'The problem',
      title: 'Correct beats fluent.',
      story: 'Conversational AI can sound sure and still be wrong. So the framework starts from the user’s problem and puts correct before fluent.',
      deeper: ['start', 'rules'], body: bigIdea },
    { id: 'journey', short: 'The path',
      title: 'Seven phases. <span class="nw">A&nbsp;gate after each.</span>',
      story: 'Each phase asks one question and ends with an exit gate: pass, go back or stop. One loop runs before launch, one after.',
      deeper: ['lifecycle', 'roles'], body: journey },
    { id: 'shape', short: 'Before you build',
      title: 'Pick the shape. <span class="nw">Then set the limits.</span>',
      story: 'If a button does the job better, build the button; stopping here is a good result. If chat fits, decide what the AI may do, confirm or never do.',
      deeper: [phaseSlug(1), phaseSlug(2)], body: shape },
    { id: 'conversation', short: 'How it talks',
      title: 'Every turn checks <span class="nw">before it answers.</span>',
      story: 'A conversation is a loop of turns, not a set of screens. If the AI understood, it answers and shows its source. If not, it asks and hands the turn back.',
      deeper: [phaseSlug(3), phaseSlug(4)], body: conversation },
    { id: 'recover', short: 'When it fails',
      title: '<span class="nw">When it can’t&nbsp;answer,</span> <span class="nw">it&nbsp;says&nbsp;so.</span>',
      story: 'Plan for these cases before you build. Each needs a written response, and none may end in a dead end.',
      deeper: [phaseSlug(3)], body: recover },
    { id: 'prove', short: 'The proof',
      title: 'Ship on proof, <span class="nw">then&nbsp;keep&nbsp;learning.</span>',
      story: 'Check the answers, not only the screens. Ship when the test set passes, then let real use shape the next version.',
      deeper: [phaseSlug(5), phaseSlug(6), phaseSlug(7)], body: prove },
  ];

  /* 1 · The problem: one question, the wrong answer struck, the right one under it; the ranked principles beside it */
  function bigIdea() {
    const principles = table(S.principles, /^# \| Principle \| In practice/i);
    const ladder = principles ? `
          <div class="tl2-ladder">
            <p class="tl2-tag">AI Conversational design principles</p>
            <ol>${principles.body.map(r => `<li><span>${esc(plain(r[0]))}</span><div><b>${esc(plain(r[1]))}</b><small>${esc(plain(r[2] || ''))}</small></div></li>`).join('')}</ol>
          </div>` : '';
    return {
      stage: `
        <div class="tl2-split">
          <div class="tl2-chat">
            <div class="bubble bubble--user">Why did conversion drop in March?</div>
            <div class="tl2-ans is-bad"><p class="tl2-tag">Fluent, but wrong</p><div class="bubble bubble--ai">Conversion fell because the new pricing page confused users.</div></div>
            <div class="tl2-ans is-good"><p class="tl2-tag">Correct, and honest</p><div class="bubble bubble--ai">Conversion fell from 4.1% to 3.4% in March. The likely driver is the checkout change on 6 March.<small>Source: KPI data, 1–31 March</small></div></div>
            <p class="tl2-note">Illustrative example</p>
          </div>${ladder}
        </div>`,
      strip: rules.length ? `<p class="tl2-label">Four rules for every product</p>${cols(rules.map((r, i) => [`<i>${String(i + 1).padStart(2, '0')}</i>${esc(r)}`]))}` : '',
    };
  }

  /* 2 · The path: the phases as a live timeline, the loops under it */
  function journey() {
    const spec = {
      layout: 'timeline', alt: `The ${phases.length} phases in order: ${phases.map(p => p.name).join(', ')}.`,
      steps: phases.map(p => ({ label: p.name, sub: p.q })),
      motion: { cycle: 6.5, rest: 0.5, stillAt: 'end' },
      cycles: 1,
    };
    return {
      stage: `
        <div class="tl2-dg tl2-dg--line">${dgHost(spec, phases.map(p => `${p.n}. ${p.name}`))}</div>
        ${loops.length ? `<ul class="tl2-loops" aria-label="Feedback loops">${loops.map(l => `<li>${svg(loopIcon, 16)}<span><b>${esc(l.label)}</b> ${inline(l.text)}</span></li>`).join('')}</ul>` : ''}`,
      strip: roleQ.length ? `
        <p class="tl2-label">Four roles, four questions <span>When they disagree, the owner of the question decides.</span></p>
        ${cols(roleQ.map(([r, q]) => [esc(r), esc(q)]))}` : '',
    };
  }

  /* 3 · Before you build: one request, three kinds of answer */
  function shape() {
    const bounds = table(S.p[1], /^Can do \| Must confirm/i);
    const does = ['Answers, with sources', 'Shows a preview, waits for an OK', 'Explains the limit, offers another way'];
    const tones = ['is-ok', 'is-warn', 'is-stop'];
    const heads = bounds ? bounds.head.map(plain) : ['Can do', 'Must confirm', 'Never does'];
    const spec = {
      layout: 'lanes', alt: `A user request reaches the AI. ${heads.map((h, i) => `${h}: ${does[i] || ''}`).join('. ')}.`,
      input: { label: 'A user request' }, core: { label: 'The AI' },
      lanes: heads.map(h => ({ label: h })),
      motion: { cycle: 8 },
    };
    return {
      stage: `
        <div class="tl2-dg tl2-dg--lanes">${dgHost(spec, heads)}</div>
        <ul class="tl2-zones">${heads.map((h, i) => `<li class="${tones[i] || ''}"><b>${esc(h)}</b><span>${does[i] || ''}</span></li>`).join('')}</ul>`,
      strip: `
        <p class="tl2-label"><b>1 Discover</b> Pick the simplest shape that works, then <b>2 Define</b> the limits above</p>
        ${cols([
          ['Conventional UI', 'A predictable task with known steps'],
          ['Hybrid', 'Ask in words, get a chart, table or form'],
          ['Conversational', 'Open-ended: explore, follow up, generate'],
          ['Data first', 'No approved data with a named owner means no product.', 'is-line'],
          ['Then set the bar', 'Two to four metrics against today’s baseline. Three extra-check questions: actions, users, regulated data.', 'is-line'],
        ])}`,
    };
  }

  /* 4 · How it talks: the turn, live */
  function conversation() {
    return {
      stage: '<figure class="turn tl2-turn" data-turn></figure>',
      strip: cols([
        ['Write the behavior spec', 'Role, voice, boundaries, answer patterns and recovery rules.'],
        ['Show what it remembers', 'Users assume it remembers more than it does.'],
        ['Reuse patterns', 'Check the Pattern Catalogue before inventing one.'],
        ['Prototype with the real model', 'Five real questions teach more than a polished flow.'],
      ]),
    };
  }

  /* 5 · When it fails: every case and its written response, in three groups */
  function recover() {
    const wrong = table(S.p[2], /^When this happens \| The AI should/i);
    const principles = table(S.principles, /^# \| Principle \| In practice/i);
    const rec = principles && principles.body.find(r => /recoverable/i.test(plain(r[1])));
    const groups = [
      ['Unclear request', /missing|ambiguous|sure what/i],
      ['Can’t fully answer', /nothing|only part|scope/i],
      ['Something breaks', /system fails|multi-step|person/i],
    ].map(([name, re]) => ({ name, re, rows: [] }));
    (wrong ? wrong.body : []).forEach((r, i) => {
      (groups.find(g => g.re.test(plain(r[0]))) || groups[groups.length - 1]).rows.push([r, i]);
    });
    const card = ([r, i]) => {
      const what = plain(r[0]);
      const ex = WRONG_EXAMPLES.find(e => e[0].test(what));
      const tip = ex ? `<button type="button" class="sl-info" aria-describedby="tl2-tip-${i}" aria-label="Example for: ${esc(what)}">${svg(I.info, 16)}</button><span role="tooltip" id="tl2-tip-${i}" class="sl-tip"><i>User:</i> “${esc(ex[1])}”<br><i>AI:</i> “${esc(ex[2])}”</span>` : '';
      return `<li class="tl2-card"><b>${esc(what)}</b><span><i>AI</i>${inline(r[1] || '')}</span>${tip}</li>`;
    };
    const model = phases[2] ? phases[2].name : 'Model';
    return {
      stage: `<div class="tl2-board">${groups.map(g => `
        <section class="tl2-group" aria-label="${esc(g.name)}"><h3>${esc(g.name)}<i>${g.rows.length}</i></h3><ul>${g.rows.map(card).join('')}</ul></section>`).join('')}
      </div>`,
      strip: cols([
        rec ? [`${esc(plain(rec[1]))}<i>Principle ${esc(plain(rec[0]))}</i>`, esc(plain(rec[2]))] : ['No dead ends', 'Every error says what happened and what to do next.'],
        ['Written before you build', `Each case needs a written response before you leave ${esc(model)}.`],
      ]),
    };
  }

  /* 5 · The proof: three runs of one case, one failed check fails it */
  function prove() {
    const checksTbl = table(S.p[4], /^Check \| Passes when/i);
    const checks = checksTbl ? checksTbl.body.map(r => plain(r[0])) : ['Correct', 'Grounded', 'Honest', 'In bounds'];
    const failAt = Math.min(1, checks.length - 1);
    const cell = (pass) => `<span class="tl2-cell ${pass ? 'is-pass' : 'is-fail'}">${svg(pass ? I.check : I.x, 14, 2.6)}</span>`;
    return {
      stage: `
        <div class="tl2-proof">
          <div class="tl2-runs" role="img" aria-label="One test case run three times: runs one and two pass all ${checks.length} checks, run three fails ${esc(checks[failAt])}, so the case fails.">
            <span></span>${[1, 2, 3].map(n => `<span class="tl2-runs__h">Run ${n}</span>`).join('')}
            ${checks.map((c, ci) => `<span class="tl2-runs__c">${esc(c)}</span>${[0, 1, 2].map(run => cell(!(run === 2 && ci === failAt))).join('')}`).join('')}
            <p class="tl2-verdict">${svg(I.x, 14, 2.6)} Case fails: one failed run fails the case</p>
          </div>
          <ul class="tl2-nums">
            <li><b>90%</b><span>of cases pass before you ship</span></li>
            <li><b>95%</b><span>if the AI takes actions or serves users</span></li>
            <li><b>0</b><span>critical failures</span></li>
          </ul>
        </div>`,
      strip: cols([
        ['Test two things', 'Can users say what they need (Design leads)? Are the answers correct (Data Science leads)?'],
        ['Run every case three times', 'Every run must pass every check.'],
        ['Critical means', 'A wrong number or unsupported cause as fact, an unconfirmed action, restricted data shown, a figure without a source, wording that plays down a safety risk.'],
        ['Hand over behavior', 'Flow, UI and answer patterns, copy, spec, prompt and test set go to Development as one package. A change reruns the tests.'],
        ['Keep learning', 'Review real use monthly, weekly in month one. It feeds new test cases and the next version.'],
      ]),
    };
  }

  /* ---------- Deck ---------- */
  const $main = document.getElementById('main');
  const HASH = '#/tldr/';
  let cur = 0, shown = -1, timers = [];
  const indexOf = (id) => Math.max(0, SLIDES.findIndex(s => s.id === id));
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

  function render(main, section) {
    if (window.Schemes) window.Schemes.sweep();
    main.innerHTML = `
      <div class="tl2">${SLIDES.map((s, i) => {
        const next = SLIDES[i + 1], prev = SLIDES[i - 1];
        const b = s.body();
        return `
        <section class="tl2-slide" id="tl2-${s.id}" aria-roledescription="slide" aria-labelledby="tl2-${s.id}-h" hidden>
          <nav class="tl2-acts" aria-label="Acts">${SLIDES.map((t, k) => `<a href="${HASH}${t.id}"${k === i ? ' aria-current="step"' : ''}${k <= i ? ' class="is-on"' : ''}><span>${String(k + 1).padStart(2, '0')}</span><em> ${t.short}</em></a>`).join('')}</nav>
          <header class="tl2-head">
            <h2 id="tl2-${s.id}-h" tabindex="-1">${s.title}</h2>
            <p class="tl2-story">${s.story}</p>
          </header>
          <div class="tl2-stage tl2-stage--${s.id}">${b.stage}</div>
          <div class="tl2-strip">${b.strip}</div>
          <footer class="tl2-foot">
            ${next ? `<a class="btn btn--primary" href="${HASH}${next.id}">Next: ${next.short} ${arrow}</a>`
              : `<a class="btn btn--primary" href="#/start">Start reading the framework ${arrow}</a>`}
            ${prev ? `<a class="tl2-back" href="${HASH}${prev.id}">Back</a>` : ''}
            <span class="tl2-deeper">${s.deeper.filter(Boolean).map(chapterLink).join('')}</span>
          </footer>
        </section>`;
      }).join('')}
      </div>`;
    shown = -1;
    show(indexOf(section), false);
  }

  function enter(slide, dir) {
    timers.forEach(clearTimeout);
    timers = [];
    const still = reduce();
    const go = (el, frames, opts) => {
      el.getAnimations().forEach(a => a.cancel());
      return el.animate(frames, { easing: EASE, fill: 'backwards', ...opts });
    };
    const parts = ['.tl2-head h2', '.tl2-story', '.tl2-stage', '.tl2-strip', '.tl2-foot'].map(q => slide.querySelector(q)).filter(Boolean);
    parts.forEach((el, k) => go(el,
      still ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: k === 0 ? `translateX(${dir * -24}px)` : 'translateY(16px)' }, { opacity: 1, transform: 'none' }],
      { duration: still ? 200 : 560, delay: still ? 0 : Math.min(k * 90, 400) }));
    if (still) return;

    // Act 1: the wrong answer arrives first, is struck, then the right one rises under it.
    const bad = slide.querySelector('.tl2-ans.is-bad'), good = slide.querySelector('.tl2-ans.is-good');
    if (bad && good) {
      bad.classList.add('is-fresh');
      go(bad, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 500 });
      timers.push(setTimeout(() => bad.classList.remove('is-fresh'), 1500));
      go(good, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 1900 });
    }
    // Act 5: the cases deal in, group by group.
    slide.querySelectorAll('.tl2-group').forEach((g, gi) => g.querySelectorAll('.tl2-card').forEach((el, k) =>
      go(el, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 600 + gi * 160 + k * 80 })));
    // Act 6: the runs fill in column by column, then the verdict.
    const cells = slide.querySelectorAll('.tl2-cell'), rows = cells.length / 3, colMs = rows * 90 + 200;
    cells.forEach((el, k) => go(el, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }],
      { duration: 360, delay: 600 + (k % 3) * colMs + Math.floor(k / 3) * 90 }));
    const verdict = slide.querySelector('.tl2-verdict');
    if (verdict) go(verdict, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 700 + 3 * colMs });
  }

  function show(i, focus = true) {
    const from = shown;
    shown = i;
    cur = i;
    const slides = $main.querySelectorAll('.tl2-slide');
    slides.forEach((el, j) => { el.hidden = j !== i; });
    const slide = slides[i];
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
    if (focus) { const h = document.getElementById(`tl2-${SLIDES[i].id}-h`); if (h) h.focus({ preventScroll: true }); }
  }

  const active = () => !!$main.querySelector('.tl2');
  const goTo = (i) => { if (i >= 0 && i < SLIDES.length && i !== cur) location.hash = HASH + SLIDES[i].id; };

  document.addEventListener('keydown', (e) => {
    if (!active() || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = document.activeElement;
    if (t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable)) return;
    const step = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (step) { e.preventDefault(); goTo(cur + step); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); goTo(e.key === 'Home' ? 0 : SLIDES.length - 1); }
  });

  C.registerView('tldr', { title: 'TL;DR', render, update: (section) => show(indexOf(section)) });
})();
