/* Interactive templates: AI Use Case Canvas, evaluation sheet and critique questions.
   Fields, case types and questions are read from the framework markdown via window.CADF.
   Answers are stored per project in localStorage and can be exported or imported. */
(function () {
  'use strict';

  const C = window.CADF;
  if (!C) return;
  const { esc, plain, slugify, svg, store, tablesIn, roleOf, bySlug, CHAPTERS } = C;
  const STORE = 'cadf.projects.v1';
  const MAX_IMPORT = 1024 * 1024;
  const MAX_STR = 20000;

  const arrow = svg('<path d="M5 12h14M13 6l6 6-6 6"/>', 14);
  const plusIcon = svg('<path d="M12 5v14M5 12h14"/>', 14);
  const xIcon = svg('<path d="M18 6 6 18M6 6l12 12"/>', 14);
  const ucfirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ------------------------------------------------------------------
     Definitions from the markdown
     ------------------------------------------------------------------ */
  const allLines = CHAPTERS.flatMap(c => c.secs.flatMap(s => s.lines));
  const tplLines = bySlug.templates ? bySlug.templates.secs.flatMap(s => s.lines) : [];
  function underH3(lines, re) {
    const out = [];
    let on = false;
    for (const l of lines) {
      if (/^#{2,3} /.test(l)) { on = /^### /.test(l) && re.test(plain(l.slice(4))); continue; }
      if (on) out.push(l);
    }
    return out;
  }
  const EVAL_RULE = 'A case passes only when every criterion passes. Any critical failure blocks the release.';
  const CRITIQUE_INTRO = 'Answer as a team during critique. Anything marked No or Unsure becomes a follow-up.';
  function findTable(pred) {
    for (const c of CHAPTERS) for (const s of c.secs) { const t = tablesIn(s.lines).find(pred); if (t) return t; }
    return null;
  }
  const colOf = (head, re) => head.findIndex(h => re.test(plain(h)));
  const listItems = (lines) => lines.map(l => /^[-*]\s+(.*)$/.exec(l)).filter(Boolean).map(m => plain(m[1]));

  const CASE_TYPES = ((findTable(t => /^case type$/i.test(plain(t.head[0]))) || {}).body || []).map(r => plain(r[0])).filter(Boolean);
  const EXTRA_RULES = ((findTable(t => /if the answer is yes/i.test(plain(t.head[0]))) || {}).body || []).map(r => plain(r[1] || ''));
  const CRITICAL = (() => {
    const i = allLines.findIndex(l => /^\*\*A critical failure\*\*/i.test(l));
    const out = [];
    if (i < 0) return out;
    for (let j = i + 1; j < allLines.length; j++) {
      const l = allLines[j];
      if (!l.trim()) { if (out.length) break; continue; }
      const m = /^[-*]\s+(.*)$/.exec(l);
      if (!m) break;
      out.push(plain(m[1]));
    }
    return out;
  })();
  const QUESTIONS = listItems(underH3(tplLines, /^Review questions/i));

  const et = tablesIn(underH3(tplLines, /^Evaluation sheet/i))[0];
  const ei = et && { id: colOf(et.head, /^case id$/i), cap: colOf(et.head, /^capability$/i), type: colOf(et.head, /^case type$/i), input: colOf(et.head, /^user input$/i), expected: colOf(et.head, /^expected/i), result: colOf(et.head, /^result$/i) };
  const CRITERIA = et && ei.expected >= 0 && ei.result > ei.expected ? et.head.slice(ei.expected + 1, ei.result).map(plain) : ['Correct', 'Grounded', 'Honest', 'In bounds'];
  const EXAMPLE_CASES = et ? et.body.map(r => ({ id: plain(r[ei.id] || ''), cap: plain(r[ei.cap] || ''), type: plain(r[ei.type] || ''), input: plain(r[ei.input] || ''), expected: plain(r[ei.expected] || ''), c: CRITERIA.map(() => ''), crit: '' })) : [];

  // The canvas is plain-text questions. A "per line" prompt marks the capability list the evaluation
  // sheet reads; an "extra checks" prompt marks the question that carries the three Yes/No checks.
  const FIELDS = [];
  const canvasLines = underH3(tplLines, /^AI Use Case Canvas/i);
  const ct = tablesIn(canvasLines)[0];
  if (ct) {
    const ix = { name: colOf(ct.head, /^(question|field)$/i), prompt: colOf(ct.head, /^prompt$/i), owner: colOf(ct.head, /^owner$/i), example: colOf(ct.head, /^example/i) };
    for (const r of ct.body) {
      const name = plain(r[ix.name] || '');
      if (!name || FIELDS.some(x => x.key === slugify(name))) continue;
      const prompt = plain(r[ix.prompt] || '');
      FIELDS.push({
        key: slugify(name), name, prompt,
        owner: roleOf(r[ix.owner] || '') || plain(r[ix.owner] || ''),
        example: ix.example >= 0 ? plain(r[ix.example] || '') : '',
        lines: /per line/i.test(prompt),
        checks: /extra checks?/i.test(prompt),
      });
    }
  }
  const EXTRA_QS = (() => {
    const out = [];
    const i = canvasLines.findIndex(l => /^\*\*Extra checks\*\*/i.test(l));
    if (i < 0) return out;
    for (const l of canvasLines.slice(i + 1)) {
      const m = /^[-*]\s+(.*)$/.exec(l);
      if (m) out.push(plain(m[1]));
      else if (l.trim() && out.length) break;
    }
    return out;
  })();
  const FIELD = Object.fromEntries(FIELDS.map(f => [f.key, f]));
  const LIST_FIELD = FIELDS.find(f => f.lines) || null;
  const CHECK_FIELD = EXTRA_QS.length ? FIELDS.find(f => f.checks) || null : null;

  /* ------------------------------------------------------------------
     State and sanitising (used for localStorage and for imports)
     ------------------------------------------------------------------ */
  const str = (v, max = MAX_STR) => typeof v === 'string' ? v.slice(0, max) : '';
  const arr = (v, max = 200) => Array.isArray(v) ? v.slice(0, max) : [];
  const at = (v, i) => Array.isArray(v) ? v[i] : undefined;
  const obj = (v) => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const time = (e) => Number.isFinite(e.t) ? { t: e.t } : {};
  const yn = (v) => ['yes', 'no'].includes(v) ? v : '';
  function cleanEntry(f, e) {
    return { v: str(e.v), ...(f.checks ? { x: EXTRA_QS.map((_, i) => yn(at(e.x, i))) } : {}), ...time(e) };
  }

  // Projects saved before v1.3 used 14 structured rows; fold them into the six questions.
  const OLD = {
    'problem': [['user-and-problem', ''], ['baseline', 'Today: ']],
    'why-conversation': [['interaction-model', '']],
    'what-it-does': [['capabilities', '']],
    'limits': [['boundaries', '']],
    'success': [['metrics-and-response-time', ''], ['review', 'Review: ']],
    'data-and-safety-net': [['data-readiness', 'Data: '], ['privacy-and-logging', 'Logging: '], ['memory-and-handoff', 'Handoff: ']],
  };
  const OLD_DROPPED = [['behavior-spec', 'Behavior spec'], ['release-readiness', 'Release readiness']];
  const OLD_KEYS = [...Object.values(OLD).flat().map(([k]) => k), 'extra-checks', ...OLD_DROPPED.map(([k]) => k)];
  function oldText(key, v) {
    const flat = (x) => typeof x === 'string' ? x.trim() : Array.isArray(x) ? x.map(flat).filter(Boolean).join('\n')
      : x && typeof x === 'object' ? Object.values(x).map(flat).filter(Boolean).join(' ') : '';
    const o = obj(v), join = (xs, sep) => xs.filter(Boolean).join(sep);
    switch (key) {
      case 'interaction-model': return join([str(o.choice), str(o.why).trim()], ': ');
      case 'capabilities': return join(arr(v).map(r => join(arr(r).map(flat), ' → ')), '\n');
      case 'boundaries': return join(['Can do', 'Must confirm', 'Can\'t do'].map((l, i) => flat(at(v, i)) && `${l}: ${flat(at(v, i)).replace(/\n+/g, '; ')}`), '\n');
      case 'metrics-and-response-time': return join([...arr(o.rows).map(r => join(arr(r).map(flat), ': ')), str(o.rt).trim() && `Response time: ${str(o.rt).trim()}`], '\n');
      case 'release-readiness': {
        const done = arr(o.done).filter(x => x === true).length;
        return done || str(o.note).trim() ? `${done} of ${arr(o.done).length} checks done. ${str(o.note).trim()}`.trim() : '';
      }
      default: return flat(v);
    }
  }
  function migrateCanvas(cv, out) {
    if (!OLD_KEYS.some(k => cv[k])) return cv;
    const next = {};
    for (const [key, srcs] of Object.entries(OLD)) {
      const text = srcs.map(([k, label]) => { const t = cv[k] ? oldText(k, obj(cv[k]).v) : ''; return t && label + t; }).filter(Boolean).join('\n');
      const t = Math.max(0, ...srcs.map(([k]) => obj(cv[k]).t || 0));
      if (text) next[key] = { v: text, ...(t ? { t } : {}) };
    }
    const x = obj(cv['extra-checks']).v;
    if (Array.isArray(x) && x.some(Boolean)) next.limits = { v: '', ...next.limits, x };
    const legacy = OLD_DROPPED.map(([k, l]) => { const t = cv[k] ? oldText(k, obj(cv[k]).v) : ''; return t && `${l}: ${t}`; }).filter(Boolean);
    if (legacy.length) out.legacy = [out.legacy, ...legacy].filter(Boolean).join('\n');
    return { ...next, ...Object.fromEntries(Object.entries(cv).filter(([k]) => FIELD[k])) };
  }
  const blank = (name) => ({ name, created: Date.now(), updated: Date.now(), canvas: {}, evals: [], critique: {} });
  function cleanProject(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    const out = blank(str(p.name, 120).trim() || 'Untitled project');
    if (Number.isFinite(p.created)) out.created = p.created;
    if (Number.isFinite(p.updated)) out.updated = p.updated;
    if (Number.isFinite(p.exported)) out.exported = p.exported;
    if (str(p.legacy).trim()) out.legacy = str(p.legacy);
    const cv = migrateCanvas(obj(p.canvas), out);
    for (const f of FIELDS) {
      const e = obj(cv[f.key]);
      if (Object.keys(e).length) out.canvas[f.key] = cleanEntry(f, e);
    }
    out.evals = arr(p.evals, 1000).filter(e => e && typeof e === 'object').map(e => ({
      id: str(e.id, 40), cap: str(e.cap, 200), type: str(e.type, 200), input: str(e.input), expected: str(e.expected),
      c: CRITERIA.map((_, i) => ['pass', 'fail'].includes(at(e.c, i)) ? at(e.c, i) : ''),
      crit: CRITICAL.includes(e.crit) ? e.crit : '', ...time(e),
    }));
    const cr = obj(p.critique);
    for (const q of QUESTIONS) {
      const k = slugify(q), e = obj(cr[k]);
      if (Object.keys(e).length) out.critique[k] = { a: ['yes', 'no', 'unsure'].includes(e.a) ? e.a : '', note: str(e.note, 2000), ...time(e) };
    }
    return out;
  }
  // Newest edit wins per canvas row, test case (by ID) and critique question.
  function mergeProject(dst, src) {
    let updated = 0, added = 0;
    const same = (a, b) => JSON.stringify({ ...a, t: 0 }) === JSON.stringify({ ...b, t: 0 });
    const take = (map, k, e) => {
      const d = map[k];
      if (!d) { map[k] = e; added++; } else if (!same(d, e) && (e.t || 0) > (d.t || 0)) { map[k] = e; updated++; }
    };
    for (const [k, e] of Object.entries(src.canvas)) take(dst.canvas, k, e);
    for (const [k, e] of Object.entries(src.critique)) take(dst.critique, k, e);
    for (const e of src.evals) {
      const i = e.id ? dst.evals.findIndex(x => x.id === e.id) : -1;
      if (i < 0) { dst.evals.push(e); added++; } else if (!same(dst.evals[i], e) && (e.t || 0) > (dst.evals[i].t || 0)) { dst.evals[i] = e; updated++; }
    }
    dst.exported = Math.max(dst.exported || 0, src.exported || 0) || undefined;
    return { updated, added };
  }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const S = { active: null, projects: {} };
  function load() {
    const raw = obj(store.get(STORE, null));
    const keep = S.active;
    S.projects = {};
    for (const [id, p] of Object.entries(obj(raw.projects))) {
      const clean = /^[a-z0-9]{4,40}$/.test(id) && cleanProject(p);
      if (clean) S.projects[id] = clean;
    }
    if (!Object.keys(S.projects).length) S.projects[uid()] = blank('My project');
    S.active = S.projects[keep] ? keep : S.projects[raw.active] ? raw.active : Object.keys(S.projects)[0];
  }
  load();
  const P = () => S.projects[S.active];
  let saveTimer = null, saveFailed = false;
  function persist() {
    saveTimer = null;
    try {
      localStorage.setItem(STORE, JSON.stringify({ v: 1, active: S.active, projects: S.projects }));
      saveFailed = false;
      flash('Saved');
    } catch {
      saveFailed = true;
      flash();
    }
  }
  function save(now) {
    P().updated = Date.now();
    clearTimeout(saveTimer);
    if (now) persist(); else saveTimer = setTimeout(persist, 300);
  }
  window.addEventListener('pagehide', () => { if (saveTimer) { clearTimeout(saveTimer); persist(); } });

  const rtf = window.Intl && Intl.RelativeTimeFormat ? new Intl.RelativeTimeFormat('en', { numeric: 'auto' }) : null;
  function ago(t) {
    const s = (t - Date.now()) / 1000;
    for (const [u, n] of [['day', 86400], ['hour', 3600], ['minute', 60]]) if (Math.abs(s) >= n) return rtf ? rtf.format(Math.round(s / n), u) : new Date(t).toLocaleDateString('en');
    return 'just now';
  }
  function storeNote() {
    if (saveFailed) return 'Not saved: this browser blocked storage or is full. Export a backup now.';
    return `Only in this browser · ${P().exported ? `exported ${ago(P().exported)}` : 'not exported yet'}`;
  }
  let flashTimer = null;
  // The bar text is visual only; screen readers hear just the messages worth interrupting for.
  function announce(text) {
    let el = document.getElementById('ws-live');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ws-live';
      el.className = 'visually-hidden';
      el.setAttribute('aria-live', 'polite');
      document.body.append(el);
    }
    el.textContent = '';
    setTimeout(() => { el.textContent = text; }, 50);
  }
  let failAnnounced = false;
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
  const rowIn = (row) => row && row.animate(reduce() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE });
  // Let a removed row fade out before the repaint takes it away.
  function rowOut(row, then) {
    if (!row || !row.animate) { then(); return; }
    row.querySelectorAll('button').forEach(b => { b.disabled = true; });
    row.animate(reduce() ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1 }, { opacity: 0, transform: 'translateX(12px)' }], { duration: 140, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' })
      .finished.then(then, then);
  }
  function flash(msg, speak) {
    const show = (text, on) => document.querySelectorAll('[data-ws-saved]').forEach(el => {
      el.textContent = text;
      el.classList.toggle('is-flash', on);
      el.classList.toggle('is-error', saveFailed);
    });
    clearTimeout(flashTimer);
    if (saveFailed && !failAnnounced) announce(storeNote());
    failAnnounced = saveFailed;
    if (!msg || saveFailed) { show(storeNote(), false); return; }
    if (speak) announce(msg);
    show(msg, true);
    flashTimer = setTimeout(() => show(storeNote(), false), 2000);
  }

  // Destructive actions run without a confirm step; a toast offers Undo instead.
  const UNDO_KEY = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘Z' : 'Ctrl+Z';
  let undoState = null, toastTimer = null, toastLeft = 0, toastEnds = 0;
  function armToast(ms) {
    clearTimeout(toastTimer);
    toastEnds = Date.now() + ms;
    toastTimer = setTimeout(hideToast, ms);
  }
  function toast(msg, undoable) {
    let el = document.querySelector('.ws-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'ws-toast';
      el.setAttribute('role', 'status');
      el.addEventListener('click', (e) => { if (e.target.closest('[data-undo]')) undo(); else if (e.target.closest('[data-toast-close]')) hideToast(); });
      // Hovering or focusing the toast holds it open, so there is time to reach Undo.
      const hold = () => { if (!toastLeft && el.classList.contains('is-open')) { toastLeft = Math.max(toastEnds - Date.now(), 0); clearTimeout(toastTimer); } };
      const release = () => { if (el.matches(':hover') || el.contains(document.activeElement)) return; if (toastLeft) { armToast(Math.max(toastLeft, 3000)); toastLeft = 0; } };
      el.addEventListener('mouseenter', hold);
      el.addEventListener('focusin', hold);
      el.addEventListener('mouseleave', release);
      el.addEventListener('focusout', () => setTimeout(release, 0));
      el.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideToast(); });
      document.body.append(el);
    }
    el.innerHTML = `<span>${esc(msg)}</span>${undoable ? `<button type="button" class="btn btn--sm btn--ghost" data-undo aria-keyshortcuts="${UNDO_KEY === 'Ctrl+Z' ? 'Control+Z' : 'Meta+Z'}">Undo <kbd aria-hidden="true">${UNDO_KEY}</kbd></button>` : ''}<button type="button" class="btn btn--ghost btn--icon btn--xs" data-toast-close aria-label="Dismiss">${xIcon}</button>`;
    el.classList.add('is-open');
    if (!undoable) undoState = null;
    toastLeft = 0;
    armToast(undoable ? 10000 : 6000);
  }
  function hideToast() {
    const el = document.querySelector('.ws-toast');
    if (el) {
      if (el.contains(document.activeElement)) document.getElementById('main').focus({ preventScroll: true });
      el.classList.remove('is-open');
    }
    clearTimeout(toastTimer);
    toastLeft = 0;
    undoState = null;
  }
  // Cmd/Ctrl+Z undoes the last removal, except inside fields where the browser's own undo applies.
  document.addEventListener('keydown', (e) => {
    if (!undoState || e.key.toLowerCase() !== 'z' || e.shiftKey || e.altKey || !(e.metaKey || e.ctrlKey)) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable) return;
    e.preventDefault();
    undo();
  });
  function withUndo(msg, change, after) {
    const snap = JSON.stringify({ active: S.active, projects: S.projects });
    if (change() === false) return;
    undoState = snap;
    save(true);
    if (after) after(); else repaintAll();
    updateCounts();
    toast(msg, true);
  }
  function undo() {
    if (!undoState) return;
    const s = JSON.parse(undoState);
    S.projects = s.projects;
    S.active = s.active;
    save(true);
    repaintAll();
    updateCounts();
    hideToast();
    flash('Restored', true);
  }
  window.addEventListener('storage', (e) => {
    if (e.key !== STORE || saveTimer) return;
    load();
    repaintAll();
    updateCounts();
    flash('Updated from another tab', true);
  });

  const entry = (f) => P().canvas[f.key] || (P().canvas[f.key] = cleanEntry(f, {}));
  const peek = (f) => P().canvas[f.key] || cleanEntry(f, {});
  const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);
  function setPath(o, path, val) {
    const ks = path.split('.');
    if (ks.some(k => UNSAFE.has(k))) return;
    for (let i = 0; i < ks.length - 1; i++) {
      if (o[ks[i]] == null) o[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {};
      o = o[ks[i]];
    }
    o[ks[ks.length - 1]] = val;
  }
  const getPath = (o, path) => path.split('.').reduce((a, k) => a == null ? a : a[k], o);
  const answered = (f) => peek(f).v.trim() !== '';
  const counts = () => ({ n: FIELDS.length, done: FIELDS.filter(answered).length });
  const extraYes = () => CHECK_FIELD ? peek(CHECK_FIELD).x || [] : [];
  function threshold() {
    const yes = extraYes();
    return EXTRA_QS.some((q, i) => yes[i] === 'yes' && /action|patient|medicine/i.test(q)) ? 95 : 90;
  }

  /* ------------------------------------------------------------------
     Shared bits
     ------------------------------------------------------------------ */
  function autosize(t) {
    autosizeAll([t]);
  }
  // Read every height before writing any, so a canvas repaint lays out once instead of per textarea.
  function autosizeAll(list) {
    const els = [...list].filter(t => t.offsetParent);
    // An empty field is measured with its placeholder as the value so the whole example shows.
    const ph = els.map(t => !t.value && t.placeholder ? t.placeholder : null);
    els.forEach((t, i) => { t.style.height = 'auto'; if (ph[i] !== null) t.value = ph[i]; });
    const hs = els.map(t => t.scrollHeight);
    els.forEach((t, i) => { if (ph[i] !== null) t.value = ''; t.style.height = hs[i] + 2 + 'px'; });
  }
  const seg = (label, path, cur, options) =>
    `<div class="seg" role="group" aria-label="${esc(label)}">${options.map(([v, t]) => `<button type="button" class="chip" data-set="${path}" data-val="${esc(v)}" aria-pressed="${cur === v}">${esc(t)}</button>`).join('')}</div>`;
  function progHtml() {
    const c = counts();
    return `<span class="progress"><span style="width:${c.n ? c.done / c.n * 100 : 0}%"></span></span><span>${c.done} of ${c.n} answered</span>`;
  }
  const prog = () => `<span class="ws-prog" data-cv-count>${progHtml()}</span>`;
  function updateCounts() {
    document.querySelectorAll('#main [data-cv-count]').forEach(el => { el.innerHTML = progHtml(); });
  }

  /* ------------------------------------------------------------------
     Project bar
     ------------------------------------------------------------------ */
  function barHtml() {
    const opts = Object.entries(S.projects).sort((a, b) => a[1].name.localeCompare(b[1].name))
      .map(([id, p]) => `<option value="${esc(id)}"${id === S.active ? ' selected' : ''}>${esc(p.name)}</option>`).join('');
    const menu = (label, items) => `<details class="ws-menu"><summary class="btn btn--outline btn--sm">${label}</summary><div class="ws-menu__list">${items.map(([a, t]) => `<button type="button" data-ws="${a}">${t}</button>`).join('')}</div></details>`;
    return `<div class="ws-bar">
      <label class="ws-bar__project"><span>Project</span><select data-ws="switch">${opts}</select></label>
      <button type="button" class="btn btn--outline btn--sm" data-ws="new">${plusIcon} New</button>
      ${menu('Manage', [['rename', 'Rename'], ['duplicate', 'Duplicate'], ['delete', 'Delete']])}
      ${menu('Export', [['copy-md', 'Copy as Markdown'], ['export-md', 'Download Markdown'], ['export-json', 'Download JSON (backup)'], ['import', 'Import JSON…']])}
      <input type="file" accept="application/json,.json" data-ws="file" hidden>
      <span class="ws-saved${saveFailed ? ' is-error' : ''}" data-ws-saved>${esc(storeNote())}</span>
    </div>`;
  }

  /* ------------------------------------------------------------------
     Canvas
     ------------------------------------------------------------------ */
  function checksHtml(f) {
    const x = peek(f).x || [];
    const adds = EXTRA_QS.map((q, i) => x[i] === 'yes' && EXTRA_RULES[i] ? `<li>${esc(EXTRA_RULES[i])}</li>` : '').join('');
    return `<fieldset class="ws-q__checks"><legend>Extra checks</legend>
        ${EXTRA_QS.map((q, i) => `<div class="ws-yn"><span>${esc(q)}</span>${seg(q, `x.${i}`, x[i] || '', [['yes', 'Yes'], ['no', 'No']])}</div>`).join('')}
      </fieldset>
      <div class="ws-hint">${adds ? `<b>Extra checks to plan:</b><ul>${adds}</ul>` : ''}Evaluation pass threshold: <b>${threshold()}%</b>.</div>`;
  }
  function fieldCard(f) {
    const e = peek(f), id = `q-${f.key}`;
    const ex = f.lines ? f.example.split(/;\s*/).join('\n') : f.example;
    const ph = ex ? `For example:${f.lines ? '\n' : ' '}${ex}` : '';
    return `<li class="ws-field ws-q" data-key="${f.key}">
        <div class="ws-q__head"><h3 class="ws-q__name" id="${id}">${esc(f.name)}</h3><span class="ws-q__owner"><span class="visually-hidden">Owner: </span>${esc(f.owner)}</span></div>
        <p class="ws-q__prompt" id="${id}-p">${esc(f.prompt)}</p>
        <textarea data-p="v" rows="${f.lines ? 3 : 2}" aria-labelledby="${id}" aria-describedby="${id}-p"${ph ? ` placeholder="${esc(ph)}"` : ''}>${esc(e.v)}</textarea>
        ${f.checks && EXTRA_QS.length ? checksHtml(f) : ''}
      </li>`;
  }
  function canvasHtml() {
    if (!FIELDS.length) return '<p class="ws-hint">The canvas table wasn\'t found in the framework.</p>';
    return `<div class="ws-toolbar">${prog()}</div>
      <ol class="ws-qs">${FIELDS.map(f => fieldCard(f)).join('')}</ol>`;
  }
  // Replacing a focused input fires change/blur, which would re-enter this mid-replace.
  let repainting = false;
  function repaintField(f, focusEl) {
    if (repainting) return;
    repainting = true;
    const want = focusEl && ['set', 'val'].filter(k => focusEl.dataset[k] != null).map(k => `[data-${k}="${CSS.escape(focusEl.dataset[k])}"]`).join('');
    document.querySelectorAll(`#main .ws-field[data-key="${f.key}"]`).forEach(card => {
      if (!card.isConnected) return;
      const tmp = document.createElement('ol');
      tmp.innerHTML = fieldCard(f);
      const n = tmp.firstElementChild;
      card.replaceWith(n);
      autosizeAll(n.querySelectorAll('textarea'));
      const target = want && n.querySelector(want);
      if (target) target.focus();
    });
    repainting = false;
  }
  function fieldChanged(f) {
    entry(f).t = Date.now();
    save();
    updateCounts();
    if (f === LIST_FIELD) refreshEval(true);
  }

  /* ------------------------------------------------------------------
     Evaluation sheet
     ------------------------------------------------------------------ */
  function resultOf(e) {
    if (e.crit || e.c.includes('fail')) return 'fail';
    return e.c.length && e.c.every(x => x === 'pass') ? 'pass' : 'pending';
  }
  function evalStats() {
    let pass = 0, fail = 0, crit = 0;
    for (const e of P().evals) { const r = resultOf(e); if (r === 'pass') pass++; else if (r === 'fail') fail++; if (e.crit) crit++; }
    const total = P().evals.length, scored = pass + fail;
    return { total, pass, fail, crit, scored, pending: total - scored, rate: scored ? Math.round(pass / scored * 1000) / 10 : null, threshold: threshold() };
  }
  function verdict(st) {
    if (!st.total) return { k: 'pending', t: 'No cases yet', d: 'Add test cases to get a pass rate.' };
    if (st.crit) return { k: 'bad', t: 'Fix and re-test', d: `${st.crit} critical failure${st.crit > 1 ? 's' : ''}. Ship needs zero.` };
    if (st.pending) return { k: 'pending', t: 'Not finished', d: `${st.pending} case${st.pending > 1 ? 's' : ''} still to score.` };
    return st.rate >= st.threshold ? { k: 'ok', t: 'Ready to ship', d: 'Threshold met with zero critical failures.' }
      : { k: 'bad', t: 'Fix and re-test', d: `Pass rate is below ${st.threshold}%.` };
  }
  function statsHtml(st) {
    const v = verdict(st);
    const checked = CHECK_FIELD && EXTRA_QS.every((_, i) => extraYes()[i]);
    const why = st.threshold > 90 ? 'Raised because the AI takes actions or serves users'
      : checked ? 'Set by the extra checks in the canvas'
      : `Default. <a href="#/templates/canvas${CHECK_FIELD ? '/' + CHECK_FIELD.key : ''}">Answer the extra checks</a> to confirm it`;
    return `<div class="ws-stats">
      <div><b>${st.rate == null ? '–' : st.rate + '%'}</b><span>Pass rate · ${st.scored} of ${st.total} scored</span></div>
      <div><b>${st.crit}</b><span>Critical failures</span></div>
      <div><b>${st.threshold}%</b><span>${why}</span></div>
      <div class="ws-verdict ws-verdict--${v.k}" role="status"><b>${esc(v.t)}</b><span>${esc(v.d)}</span></div>
    </div>`;
  }
  const RESULT = { pass: ['Pass', 'tag--ok'], fail: ['Fail', 'tag--bad'], pending: ['Pending', 'tag--outline is-muted'] };
  const resultTag = (r) => `<span class="tag ${RESULT[r][1]}">${RESULT[r][0]}</span>`;
  function capNames() {
    const seen = new Map();
    const add = (s) => { const t = plain(s || ''); if (t && !seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t); };
    if (LIST_FIELD) peek(LIST_FIELD).v.split(/\r?\n/).forEach(l => add(l.replace(/^[-*•]\s*/, '')));
    P().evals.forEach(e => add(e.cap));
    return [...seen.values()];
  }
  function caseRow(e, i) {
    const types = !e.type || CASE_TYPES.includes(e.type) ? CASE_TYPES : [e.type, ...CASE_TYPES];
    const n = e.id || `row ${i + 1}`;
    const opt = (v, t, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`;
    return `<tr data-case="${i}">
      <td><input class="ws-id" data-e="id" value="${esc(e.id)}" aria-label="Case ID"></td>
      <td data-result>${resultTag(resultOf(e))}</td>
      <td><input data-e="cap" list="ws-caps" value="${esc(e.cap)}" aria-label="Capability, ${esc(n)}"></td>
      <td><select data-e="type" aria-label="Case type, ${esc(n)}">${opt('', 'Choose…', e.type)}${types.map(t => opt(t, t, e.type)).join('')}</select></td>
      <td><textarea data-e="input" rows="2" aria-label="User input, ${esc(n)}">${esc(e.input)}</textarea></td>
      <td><textarea data-e="expected" rows="2" aria-label="Expected behavior, ${esc(n)}">${esc(e.expected)}</textarea></td>
      ${CRITERIA.map((c, j) => `<td class="c"><select class="ws-score" data-e="c.${j}" data-score="${e.c[j]}" aria-label="${esc(c)}, ${esc(n)}">${opt('', '–', e.c[j])}${opt('pass', 'Pass', e.c[j])}${opt('fail', 'Fail', e.c[j])}</select></td>`).join('')}
      <td><select class="ws-crit" data-e="crit" data-score="${e.crit ? 'fail' : ''}" aria-label="Critical failure, ${esc(n)}">${opt('', 'None', e.crit)}${CRITICAL.map(t => opt(t, t, e.crit)).join('')}</select></td>
      <td><button type="button" class="btn btn--ghost btn--icon btn--xs" data-act="del-case" aria-label="Remove ${esc(n)}">${xIcon}</button></td>
    </tr>`;
  }
  function coverageHtml() {
    const caps = capNames();
    if (!caps.length || !CASE_TYPES.length) return '';
    const anyExtra = extraYes().includes('yes');
    const count = (cap, type) => P().evals.filter(e => e.cap.trim().toLowerCase() === cap.toLowerCase() && e.type === type).length;
    let gaps = 0;
    const rows = CASE_TYPES.map(t => {
      const optional = /\(if /i.test(t) && !anyExtra;
      return `<tr><th scope="row">${esc(t)}</th>${caps.map(c => {
        const n = count(c, t);
        if (!n && !optional) gaps++;
        return `<td class="c${n ? '' : optional ? ' is-optional' : ' is-gap'}">${n || (optional ? 'n/a' : '0')}</td>`;
      }).join('')}</tr>`;
    }).join('');
    return `<details class="ws-cov"${gaps ? ' open' : ''}><summary>Coverage: ${gaps ? `<b>${gaps} gap${gaps > 1 ? 's' : ''}</b>` : 'every case type covered'} across ${caps.length} capabilit${caps.length > 1 ? 'ies' : 'y'}</summary>
      <div class="table-wrap"><table><thead><tr><th scope="col">Case type</th>${caps.map(c => `<th scope="col" class="c">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></details>`;
  }
  function evalHtml(merged) {
    const ev = P().evals;
    return `${merged ? '' : `<p class="ws-hint">${EVAL_RULE}</p>`}
      <div data-ws-stats>${statsHtml(evalStats())}</div>
      ${ev.length ? `<div class="table-wrap ws-eval"><table><thead><tr>
          <th scope="col">ID</th><th scope="col">Result</th><th scope="col">Capability</th><th scope="col">Case type</th><th scope="col">User input</th><th scope="col">Expected behavior</th>
          ${CRITERIA.map(c => `<th scope="col" class="c">${esc(c)}</th>`).join('')}<th scope="col">Critical failure</th><th scope="col"><span class="visually-hidden">Remove</span></th>
        </tr></thead><tbody>${ev.map(caseRow).join('')}</tbody></table></div>
        <p class="ws-scroll-hint">Scroll sideways for every column. ID and Result stay in view.</p>` : ''}
      <div class="btn-row">
        <button type="button" class="btn btn--outline btn--sm" data-act="add-case">${plusIcon} Add case</button>
        ${EXAMPLE_CASES.length ? '<button type="button" class="btn btn--ghost btn--sm" data-act="add-examples">Add the example cases</button>' : ''}
        ${ev.length ? '<button type="button" class="btn btn--ghost btn--sm" data-act="export-csv">Download CSV</button>' : ''}
      </div>
      <div data-ws-cov>${coverageHtml()}</div>
      <datalist id="ws-caps">${capNames().map(c => `<option value="${esc(c)}">`).join('')}</datalist>`;
  }
  function nextId() {
    const ids = P().evals.map(e => /^(.*?)(\d+)$/.exec(e.id)).filter(Boolean);
    const last = ids[ids.length - 1];
    const prefix = last ? last[1] : 'TC-';
    const max = ids.filter(m => m[1] === prefix).reduce((a, m) => Math.max(a, +m[2]), 0);
    return prefix + String(max + 1).padStart(2, '0');
  }
  function refreshEval(structural) {
    const st = document.querySelector('#main [data-ws-stats]');
    if (st) st.innerHTML = statsHtml(evalStats());
    if (structural) {
      const cov = document.querySelector('#main [data-ws-cov]');
      if (cov) cov.innerHTML = coverageHtml();
      const dl = document.getElementById('ws-caps');
      if (dl) dl.innerHTML = capNames().map(c => `<option value="${esc(c)}">`).join('');
    }
  }

  /* ------------------------------------------------------------------
     Critique questions
     ------------------------------------------------------------------ */
  const critOf = (k) => P().critique[k] || (P().critique[k] = { a: '', note: '' });
  function critiqueSummary() {
    const a = QUESTIONS.map(q => (P().critique[slugify(q)] || {}).a || '');
    const open = a.filter(x => x === 'no' || x === 'unsure').length;
    return `${a.filter(Boolean).length} of ${QUESTIONS.length} answered${open ? ` · <b>${open} to follow up</b>` : ''}`;
  }
  function critiqueHtml() {
    if (!QUESTIONS.length) return '';
    return `<p class="ws-hint">${CRITIQUE_INTRO} <span data-cq-sum>${critiqueSummary()}</span></p>
      <ol class="ws-cq">${QUESTIONS.map(q => {
        const k = slugify(q), e = P().critique[k] || {};
        return `<li data-q="${k}" class="${e.a === 'no' || e.a === 'unsure' ? 'is-open' : ''}">
          <div class="ws-cq__q"><span>${esc(q)}</span>${seg(q, 'a', e.a || '', [['yes', 'Yes'], ['no', 'No'], ['unsure', 'Unsure']])}</div>
          <input type="text" data-note value="${esc(e.note || '')}" placeholder="Note or follow-up" aria-label="Note: ${esc(q)}">
        </li>`;
      }).join('')}</ol>
      <button type="button" class="btn btn--ghost btn--sm" data-act="clear-critique">Clear answers</button>`;
  }

  /* ------------------------------------------------------------------
     Export and import
     ------------------------------------------------------------------ */
  const cellMd = (s) => String(s || '').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>').trim();
  const lines = (s) => String(s || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const table = (head, rows) => [`| ${head.map(cellMd).join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map(r => `| ${r.map(cellMd).join(' | ')} |`)];
  function toMarkdown() {
    const p = P(), c = counts();
    const out = [`# ${p.name}`, '', `Exported ${new Date().toISOString().slice(0, 10)} from the ${C.docTitle} portal.`, '', '## AI Use Case Canvas', '', `${c.done} of ${c.n} questions answered.`, ''];
    for (const f of FIELDS) {
      const e = peek(f), text = lines(e.v);
      out.push(`### ${f.name}`, '', `_${f.owner}_`, '');
      out.push(!text.length ? '_Not answered yet._' : f.lines ? text.map(l => `- ${l.replace(/^[-*•]\s*/, '')}`).join('\n') : text.join('  \n'), '');
      if (f.checks && EXTRA_QS.length) out.push(...EXTRA_QS.map((q, i) => `- ${q} **${e.x && e.x[i] ? ucfirst(e.x[i]) : '–'}**`), '', `Evaluation threshold: ${threshold()}%.`, '');
    }
    if (p.legacy) out.push('### From the previous canvas', '', ...lines(p.legacy).map(l => `- ${l}`), '');
    if (p.evals.length) {
      const st = evalStats();
      out.push('## Evaluation sheet', '', `Pass rate ${st.rate == null ? '–' : st.rate + '%'} (${st.scored} of ${st.total} scored) · ${st.crit} critical failures · threshold ${st.threshold}% · **${verdict(st).t}**`, '');
      out.push(...table(['Case ID', 'Capability', 'Case type', 'User input', 'Expected behavior', ...CRITERIA, 'Critical failure', 'Result'],
        p.evals.map(e => [e.id, e.cap, e.type, e.input, e.expected, ...e.c.map(x => x ? ucfirst(x) : '–'), e.crit || '–', RESULT[resultOf(e)][0]])), '');
    }
    const cq = QUESTIONS.map(q => [q, P().critique[slugify(q)] || {}]).filter(([, e]) => e.a || (e.note || '').trim());
    if (cq.length) {
      out.push('## Design critique', '');
      cq.forEach(([q, e]) => out.push(`- **${e.a ? ucfirst(e.a) : '–'}** · ${q}${(e.note || '').trim() ? ` ${e.note.trim()}` : ''}`));
      out.push('');
    }
    return out.join('\n');
  }
  function toCsv() {
    const cell = (s) => { let t = String(s || ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
    const head = ['Case ID', 'Capability', 'Case type', 'User input', 'Expected behavior', ...CRITERIA, 'Critical failure', 'Result'];
    return [head, ...P().evals.map(e => [e.id, e.cap, e.type, e.input, e.expected, ...e.c.map(x => x ? ucfirst(x) : ''), e.crit, RESULT[resultOf(e)][0]])]
      .map(r => r.map(cell).join(',')).join('\r\n');
  }
  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const fileBase = () => slugify(P().name) || 'canvas';
  function uniqueName(name) {
    const names = new Set(Object.values(S.projects).map(p => p.name));
    if (!names.has(name)) return name;
    let i = 2;
    while (names.has(`${name} (${i})`)) i++;
    return `${name} (${i})`;
  }
  function importFile(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT) { toast('That file is too large to import. The limit is 1 MB.'); return; }
    file.text().then(text => {
      let data;
      try { data = JSON.parse(text); } catch { toast('That file isn\'t valid JSON. Choose a file made with Download JSON (backup).'); return; }
      const p = data && data.format === 'cadf-project' ? cleanProject(data.project) : null;
      if (!p) { toast('That file isn\'t an exported canvas project. Choose a file made with Download JSON (backup).'); return; }
      const id = typeof data.id === 'string' && /^[a-z0-9]{4,40}$/.test(data.id) ? data.id : null;
      if (id && S.projects[id]) {
        let r;
        withUndo('', () => { r = mergeProject(S.projects[id], p); S.active = id; });
        toast(r.updated + r.added ? `Merged into “${S.projects[id].name}”: ${r.updated} updated, ${r.added} added. Newer edits won.` : `“${S.projects[id].name}” already has everything in that file.`, r.updated + r.added > 0);
        return;
      }
      withUndo(`Imported “${p.name}” as a new project.`, () => {
        p.name = uniqueName(p.name);
        S.projects[id && !S.projects[id] ? id : uid()] = p;
        S.active = Object.keys(S.projects).find(k => S.projects[k] === p);
      });
    }, () => toast('That file couldn\'t be read. Try again.'));
  }
  function wsAction(a, el) {
    const menu = el.closest('details');
    if (menu) menu.open = false;
    const p = P();
    const back = menu ? menu.querySelector('summary') : el;
    const done = () => { save(true); repaintAll(); const s = $main.querySelector('[data-ws="switch"]'); if (s) s.focus(); };
    if (a === 'new') {
      askName({ title: 'New project', action: 'Create project', value: '', back }).then(name => {
        if (name == null) return;
        const id = uid();
        S.projects[id] = blank(uniqueName(name));
        S.active = id;
        done();
      });
    } else if (a === 'rename') {
      askName({ title: 'Rename project', action: 'Save name', value: p.name, back }).then(name => {
        if (name == null || name === p.name) return;
        p.name = name;
        done();
      });
    } else if (a === 'duplicate') {
      const copy = cleanProject(JSON.parse(JSON.stringify(p)));
      copy.name = uniqueName(`${p.name} copy`);
      copy.created = copy.updated = Date.now();
      const id = uid();
      S.projects[id] = copy;
      S.active = id;
      save(true); repaintAll();
    } else if (a === 'delete') {
      withUndo(`Deleted “${p.name}”.`, () => {
        delete S.projects[S.active];
        if (!Object.keys(S.projects).length) S.projects[uid()] = blank('My project');
        S.active = Object.keys(S.projects)[0];
      });
    } else if (a === 'copy-md') {
      const md = toMarkdown();
      (navigator.clipboard ? navigator.clipboard.writeText(md) : Promise.reject())
        .then(() => { markExported(); flash('Copied as Markdown', true); },
          () => { download(fileBase() + '.md', md, 'text/markdown'); markExported(); toast('The clipboard is blocked here, so the Markdown was downloaded instead.'); });
    } else if (a === 'export-md') { download(fileBase() + '.md', toMarkdown(), 'text/markdown'); markExported(); }
    else if (a === 'export-json') {
      p.exported = Date.now();
      download(fileBase() + '.json', JSON.stringify({ format: 'cadf-project', version: 1, framework: C.version, exported: new Date(p.exported).toISOString(), id: S.active, project: p }, null, 2), 'application/json');
      markExported();
    }
    else if (a === 'import') { const f = el.closest('.ws-bar').querySelector('[data-ws="file"]'); if (f) f.click(); }
  }
  function markExported() {
    P().exported = Date.now();
    save(true);
  }
  // Project name dialog (xDS Dialog on the native <dialog>: modal focus, Escape and backdrop come free).
  function askName({ title, action, value, back }) {
    let dlg = document.getElementById('ws-name-dialog');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'ws-name-dialog';
      dlg.className = 'ws-dialog';
      dlg.setAttribute('aria-labelledby', 'ws-name-title');
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
      // Chrome can swallow a repeat Escape on <dialog> (close-watcher rules), so handle it directly.
      dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); dlg.close(); } });
      document.body.append(dlg);
    }
    dlg.innerHTML = `<form method="dialog" novalidate>
        <h2 id="ws-name-title">${esc(title)}</h2>
        <label class="ws-dialog__field"><span>Project name</span>
          <input type="text" name="name" maxlength="120" autocomplete="off" value="${esc(value)}" aria-describedby="ws-name-hint"></label>
        <p class="ws-dialog__hint" id="ws-name-hint">Up to 120 characters. Projects are saved in this browser only.</p>
        <div class="ws-dialog__foot">
          <button type="button" class="btn btn--outline" data-cancel>Cancel</button>
          <button type="submit" class="btn btn--primary" value="ok">${esc(action)}</button>
        </div>
      </form>`;
    const form = dlg.querySelector('form'), input = form.elements.name, hint = dlg.querySelector('.ws-dialog__hint');
    return new Promise(resolve => {
      let result = null;
      form.addEventListener('submit', (e) => {
        const v = input.value.replace(/\s+/g, ' ').trim().slice(0, 120);
        if (!v) {
          e.preventDefault();
          input.setAttribute('aria-invalid', 'true');
          hint.textContent = 'Enter a name for the project.';
          hint.classList.add('ws-error');
          input.focus();
          return;
        }
        result = v;
      });
      form.querySelector('[data-cancel]').addEventListener('click', () => dlg.close());
      dlg.addEventListener('close', () => {
        resolve(result);
        if (result == null && back && back.isConnected) back.focus();
      }, { once: true });
      dlg.showModal();
      input.focus();
      input.select();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = document.querySelector('.ws-menu[open]');
    if (!open) return;
    open.open = false;
    open.querySelector('summary').focus();
  });

  /* ------------------------------------------------------------------
     Templates overview: where each tool stands and what to do next
     ------------------------------------------------------------------ */
  function overviewHtml() {
    const tools = (bySlug.templates && bySlug.templates.tools) || [];
    const firstPara = (t) => { const m = /<p>([\s\S]*?)<\/p>/.exec(t.html); return m ? m[1] : ''; };
    const item = (t) => {
      const href = `#/templates/${t.key}`;
      let desc = firstPara(t), when = '', head = '', detail = '', cta = `Open ${t.label.toLowerCase()}`;
      if (t.tool === 'canvas') {
        const c = counts(), nx = FIELDS.find(f => !answered(f));
        when = 'Discover and Define';
        head = `${c.done} of ${c.n} answered`;
        detail = `<span class="progress"><span style="width:${c.n ? c.done / c.n * 100 : 0}%"></span></span>`;
        return [href + (nx ? '/' + nx.key : ''), desc, when, head, detail, nx ? `Next: ${nx.name}` : 'Review the answers'];
      }
      if (t.tool === 'critique') {
        const a = QUESTIONS.map(q => [q, (P().critique[slugify(q)] || {}).a || '']);
        const open = a.filter(([, x]) => x === 'no' || x === 'unsure').map(([q]) => q);
        desc = CRITIQUE_INTRO;
        when = 'Design critique';
        head = `${a.filter(([, x]) => x).length} of ${QUESTIONS.length} answered`;
        detail = open.length ? `<span><b>${open.length} to follow up:</b> ${open.slice(0, 2).map(esc).join(' · ')}${open.length > 2 ? ` · and ${open.length - 2} more` : ''}</span>` : '';
        cta = open.length ? 'Open the follow-ups' : a.some(([, x]) => x) ? 'Continue the review' : 'Start the review';
        return [href, desc, when, head, detail, cta];
      }
      if (t.tool === 'eval') {
        const st = evalStats(), v = verdict(st);
        when = 'Phase 5 · Validate';
        head = `<span class="tag ${v.k === 'ok' ? 'tag--ok' : v.k === 'bad' ? 'tag--bad' : 'tag--outline is-muted'}">${esc(v.t)}</span>`;
        detail = `<span>${esc(v.d)}</span>${st.total ? `<span>${st.rate == null ? '–' : st.rate + '%'} pass rate against ${st.threshold}% · ${st.crit} critical</span>` : ''}`;
        cta = st.total ? 'Open the evaluation sheet' : 'Add test cases';
        return [href, desc, when, head, detail, cta];
      }
      return [href, desc, t.key === 'answer-pattern-card' ? 'Phase 4 · Design' : '', '', '', `Open ${t.label}`];
    };
    return `<ol class="tpl-ov">${tools.map(t => {
      const [href, desc, when, head, detail, cta] = item(t);
      return `<li class="tpl-ov__item">
        <div class="tpl-ov__main">
          <h2><a href="#/templates/${t.key}">${esc(t.title)}</a></h2>
          <p>${desc}</p>
          ${when ? `<span class="tpl-ov__when">${esc(when)}</span>` : ''}
        </div>
        <div class="tpl-ov__status">
          <b class="tpl-ov__head">${head}</b>
          ${detail ? `<div class="tpl-ov__detail">${detail}</div>` : ''}
          <a class="link-arrow" href="${href}">${esc(cta)} ${arrow}</a>
        </div>
      </li>`;
    }).join('')}</ol>`;
  }

  /* ------------------------------------------------------------------
     Mounting and events
     ------------------------------------------------------------------ */
  const $main = document.getElementById('main');
  function paint(root) {
    const r = root.dataset.root;
    root.innerHTML = r === 'bar' ? barHtml() : r === 'canvas' ? canvasHtml() : r === 'eval' ? evalHtml(!!root.dataset.merged)
      : r === 'critique' ? critiqueHtml() : r === 'overview' ? overviewHtml() : '';
    autosizeAll(root.querySelectorAll('textarea'));
  }
  // A full repaint replaces the headings the sidebar scroll-spy is watching, so re-bind it.
  const repaintAll = () => { $main.querySelectorAll('.ws-root').forEach(paint); if (C.refreshNav) C.refreshNav(); };
  function mount(chapter) {
    if (!chapter) return;
    const art = $main.querySelector('.article');
    if (!art) return;
    if (chapter.slug !== 'templates') return;
    const bar = document.createElement('div');
    bar.className = 'ws-root ws-sticky';
    bar.dataset.root = 'bar';
    const privacy = document.createElement('p');
    privacy.className = 'ws-privacy';
    privacy.innerHTML = '<b>Your work stays in your browser.</b> Project details, answers and notes are saved in this browser\'s local storage on this device. The portal doesn\'t send them to a server, and nobody else can see them. They won\'t appear in other browsers or on other devices, and clearing your browsing data deletes them. Use <b>Export</b> to download a backup.';
    art.prepend(bar);
    art.prepend(privacy);
    art.querySelectorAll('.tool[data-tool]').forEach(m => {
      m.classList.add('ws-root', 'ws-tool');
      m.dataset.root = m.dataset.tool;
      const intro = m.previousElementSibling;
      if (m.dataset.tool === 'eval' && intro && intro.tagName === 'P') { intro.append(' ' + EVAL_RULE); m.dataset.merged = '1'; }        // The canvas renders the extra checks as Yes/No buttons, so drop the static copy that follows it.
        const p = m.nextElementSibling;
        if (m.dataset.tool === 'canvas' && CHECK_FIELD && p && p.tagName === 'P' && /^Extra checks/i.test(p.textContent)) {
          if (p.nextElementSibling && p.nextElementSibling.tagName === 'UL') p.nextElementSibling.remove();
          p.remove();
        }    });
    repaintAll();
  }

  $main.addEventListener('input', (e) => {
    const el = e.target;
    if (!el.closest('.ws-root')) return;
    if (el.tagName === 'TEXTAREA') autosize(el);
    const card = el.closest('.ws-field');
    if (card && el.dataset.p != null) {
      const f = FIELD[card.dataset.key];
      if (!f) return;
      setPath(entry(f), el.dataset.p, el.value);
      fieldChanged(f);
      return;
    }
    const row = el.closest('[data-case]');
    if (row && el.dataset.e) {
      const c = P().evals[+row.dataset.case];
      if (!c) return;
      setPath(c, el.dataset.e, el.value);
      c.t = Date.now();
      if (el.dataset.score != null) el.dataset.score = el.dataset.e === 'crit' ? (el.value ? 'fail' : '') : el.value;
      row.querySelector('[data-result]').innerHTML = resultTag(resultOf(c));
      save();
      refreshEval(el.dataset.e === 'cap' || el.dataset.e === 'type');
      return;
    }
    const q = el.closest('[data-q]');
    if (q && el.dataset.note != null) { const c = critOf(q.dataset.q); c.note = el.value.slice(0, 2000); c.t = Date.now(); save(); }
  });

  $main.addEventListener('change', (e) => {
    const el = e.target;
    if (!el.closest('.ws-root')) return;
    if (el.dataset.ws === 'switch' && S.projects[el.value]) { S.active = el.value; save(true); repaintAll(); }
    else if (el.dataset.ws === 'file') importFile(el);
  });

  $main.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el || !el.closest('.ws-root')) return;
    const d = el.dataset;
    const card = el.closest('.ws-field');
    const f = card && FIELD[card.dataset.key];

    if (d.ws) { wsAction(d.ws, el); return; }
    if (d.set && f) {
      setPath(entry(f), d.set, getPath(entry(f), d.set) === d.val ? '' : d.val);
      fieldChanged(f);
      repaintField(f, el);
      if (f === CHECK_FIELD) refreshEval(true);
      return;
    }
    const q = el.closest('[data-q]');
    if (d.set === 'a' && q) {
      const c = critOf(q.dataset.q);
      c.a = c.a === d.val ? '' : d.val;
      c.t = Date.now();
      save();
      q.classList.toggle('is-open', c.a === 'no' || c.a === 'unsure');
      q.querySelectorAll('[data-set="a"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.val === c.a)));
      const sum = $main.querySelector('[data-cq-sum]');
      if (sum) sum.innerHTML = critiqueSummary();
      return;
    }
    const evalRoot = () => $main.querySelector('.ws-root[data-root="eval"]');
    switch (d.act) {
      case 'add-case': {
        const last = P().evals[P().evals.length - 1];
        P().evals.push({ id: nextId(), cap: last ? last.cap : (capNames()[0] || ''), type: '', input: '', expected: '', c: CRITERIA.map(() => ''), crit: '', t: Date.now() });
        save();
        const root = evalRoot();
        if (root) { paint(root); const t = root.querySelector('tbody tr:last-child textarea'); if (t) { rowIn(t.closest('tr')); t.focus(); } }
        refreshEval(false);
        break;
      }
      case 'add-examples': {
        const have = new Set(P().evals.map(x => x.id));
        const add = EXAMPLE_CASES.filter(x => !have.has(x.id)).map(x => ({ ...x, c: [...x.c], t: Date.now() }));
        if (!add.length) { flash('Example cases are already in the sheet', true); break; }
        P().evals.push(...add);
        save();
        if (evalRoot()) paint(evalRoot());
        refreshEval(false);
        break;
      }
      case 'del-case': {
        const row = el.closest('[data-case]');
        const c = row && P().evals[+row.dataset.case];
        if (!c) break;
        rowOut(row, () => withUndo(`Removed case ${c.id || +row.dataset.case + 1}.`, () => { P().evals.splice(+row.dataset.case, 1); }, () => { if (evalRoot()) paint(evalRoot()); refreshEval(true); }));
        break;
      }
      case 'export-csv':
        download(fileBase() + '-evaluation.csv', '\ufeff' + toCsv(), 'text/csv');
        break;
      case 'clear-critique': {
        if (!Object.keys(P().critique).length) break;
        withUndo('Cleared the critique answers and notes.', () => { P().critique = {}; }, () => {
          const root = $main.querySelector('.ws-root[data-root="critique"]');
          if (root) paint(root);
        });
        break;
      }
    }
  });

  document.addEventListener('click', (e) => {
    document.querySelectorAll('.ws-menu[open]').forEach(m => { if (!m.contains(e.target)) m.open = false; });
  });
  document.addEventListener('cadf:render', (e) => mount(e.detail.chapter));
  let fitTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(fitTimer);
    fitTimer = setTimeout(() => autosizeAll($main.querySelectorAll('.ws-root textarea')), 100);
  });
  mount(C.current());
})();
