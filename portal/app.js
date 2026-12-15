/* Conversational AI Design Framework portal.
   Content comes from window.FRAMEWORK_MD (inlined by build.py from the framework .md file).
   No build-time dependencies. Diagrams are drawn natively by schemes.js. */
(function () {
  'use strict';

  const MD = window.FRAMEWORK_MD || '';
  const STORE_CHECKS = 'cadf.checks.v1';
  const STORE_THEME = 'cadf.theme.v1';
  const ROLES = ['Product owner', 'Design', 'Development', 'Data Science'];

  /* ------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------ */
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function inline(s) {
    s = esc(s);
    s = s.replace(/\\\*/g, '&#42;');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) =>
      `<a href="${u}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`);
    return s;
  }
  const plain = (s) => String(s).replace(/\*\*/g, '').replace(/(^|[^*])\*([^*]+)\*/g, '$1$2')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/`/g, '').replace(/\\\*/g, '*').trim();
  const slugify = (s) => plain(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'section';
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const stripNum = (s) => s.replace(/^\d+\.\s*/, '').trim();
  const roleOf = (t) => { const p = plain(t); return ROLES.find(r => r.toLowerCase() === p.toLowerCase()) || null; };
  const ucfirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ------------------------------------------------------------------
     Split the markdown
     ------------------------------------------------------------------ */
  const lines = MD.replace(/\r\n/g, '\n').split('\n');
  const docTitle = (lines.find(l => l.startsWith('# ')) || '# Conversational AI Design Framework').slice(2).trim();
  const version = (docTitle.match(/v[\d.]+/) || [''])[0];
  const docName = docTitle.replace(/\s*v[\d.]+$/, '');
  const byline = (lines.slice(1, 6).find(l => l.includes('·')) || '').trim();

  const preamble = [];
  const sections = [];
  let cur = null;
  for (const line of lines) {
    const m = /^## (.+)$/.exec(line);
    if (m) { cur = { name: stripNum(m[1]), raw: m[1].trim(), lines: [] }; sections.push(cur); continue; }
    (cur ? cur.lines : preamble).push(line);
  }
  const oneSentence = (() => {
    const l = preamble.find(x => /^>\s*\*\*In one sentence:?\*\*/i.test(x));
    return l ? plain(l.replace(/^>\s*\*\*In one sentence:?\*\*\s*:?\s*/i, '')) : '';
  })();

  /* ------------------------------------------------------------------
     Chapter map. Phases are found automatically; other H2s are matched
     by name. Anything unmatched lands in "About this version".
     ------------------------------------------------------------------ */
  const DEF = [
    { slug: 'start', group: 'Foundations', title: 'Start here', match: [/^How to use/i, /^Principles/i],
      summary: 'How to use the framework, and the six principles that settle trade-offs.' },
    { slug: 'lifecycle', group: 'Foundations', title: 'The lifecycle', match: [/lifecycle/i],
      summary: 'Seven phases, two loops, and the key question each phase answers.' },
    { slug: 'roles', group: 'Foundations', title: 'The four roles', match: [/roles/i],
      summary: 'Product owner, Design, Development and Data Science: who owns which question.' },
    { slug: 'rules', group: 'Foundations', title: 'Rules and extra checks', match: [/^Rules/i, /^Risk tiers/i, /^What each tier/i],
      summary: 'Four rules every product follows, plus three questions that add checks only where needed.' },
    { slug: 'phases' },
    { slug: 'templates', group: 'Running it', title: 'Templates', match: [/^Templates/i],
      summary: 'The AI Use Case Canvas, the answer pattern card, the evaluation sheet and design critique questions.' },
    { slug: 'adoption', group: 'Running it', title: 'Adoption', match: [/^Adoption/i],
      summary: 'Align, pilot, review, refine, scale, and how we judge the framework itself.' },
    { slug: 'about', group: 'Running it', title: 'About this version', hidden: true, match: [/^Open questions/i, /^What changed/i, /^Sources/i],
      summary: 'Open questions for the team, what changed in this version, and sources.' },
  ];
  const CHAPTERS = [];
  const used = new Set();
  const phaseRe = /^Phase\s+(\d)\s*[·:\-–]\s*(.+)$/i;
  for (const d of DEF) {
    if (d.slug === 'phases') {
      for (const s of sections) {
        const m = phaseRe.exec(s.name);
        if (!m) continue;
        used.add(s);
        CHAPTERS.push({ slug: slugify(m[2]), group: 'The seven phases', title: m[2].trim(), phase: +m[1], secs: [s] });
      }
      continue;
    }
    const secs = sections.filter(s => !used.has(s) && d.match.some(re => re.test(s.name)));
    secs.forEach(s => used.add(s));
    if (secs.length) CHAPTERS.push({ ...d, secs });
  }
  const leftovers = sections.filter(s => !used.has(s));
  if (leftovers.length) {
    let about = CHAPTERS.find(c => c.slug === 'about');
    if (!about) { about = { ...DEF.find(d => d.slug === 'about'), secs: [] }; CHAPTERS.push(about); }
    about.secs.push(...leftovers);
  }
  let n = 0;
  CHAPTERS.forEach((c, i) => { c.index = i; c.num = c.phase ? 'P' + c.phase : String(++n).padStart(2, '0'); });
  const bySlug = Object.fromEntries(CHAPTERS.map(c => [c.slug, c]));
  const LISTED = CHAPTERS.filter(c => !c.hidden); // hidden chapters stay reachable by URL only
  const phaseByNum = Object.fromEntries(CHAPTERS.filter(c => c.phase).map(c => [c.phase, c]));
  // Full-width pages that aren't chapters (e.g. TL;DR), registered by other scripts.
  const VIEWS = {};

  /* ------------------------------------------------------------------
     Icons (lucide-style outlines)
     ------------------------------------------------------------------ */
  const svg = (body, size = 16, sw = 2) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const arrow = svg('<path d="M5 12h14M13 6l6 6-6 6"/>');
  const checkIcon = svg('<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>', 18);
  const tick = svg('<path d="M20 6 9 17l-5-5"/>', 20, 2.4);
  const chevron = svg('<path d="m9 18 6-6-6-6"/>', 14);
  const ICONS = {
    start: '<path d="M12 3 6 13h12z"/><rect x="3" y="15" width="7" height="6" rx="1"/><circle cx="17.5" cy="18" r="3"/>',
    lifecycle: '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/>',
    roles: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.8 0 4.5 2 4.5 5"/>',
    rules: '<path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    templates: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
    adoption: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  };
  const icon = (slug) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[slug] || ICONS.about}</svg>`;
  const ROLE_ICONS = {
    'Product owner': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".5"/>',
    'Design': '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    'Development': '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    'Data Science': '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  };

  /* ------------------------------------------------------------------
     Tables
     ------------------------------------------------------------------ */
  function splitRow(line) {
    let t = line.trim();
    if (t.startsWith('|')) t = t.slice(1);
    if (t.endsWith('|')) t = t.slice(0, -1);
    return t.split('|').map(c => c.trim());
  }
  function parseTable(rows) {
    const head = splitRow(rows[0]);
    const align = rows[1] ? splitRow(rows[1]).map(c => /^:-+:$/.test(c) ? 'c' : '') : [];
    return { head, align, body: rows.slice(2).map(splitRow) };
  }
  const SYMBOLS = { '●': ['lead', 'Leads'], '◐': ['contrib', 'Contributes'], '○': ['review', 'Reviews'] };
  const DOT = {
    lead: '<circle cx="8" cy="8" r="5.5" class="fill"/>',
    contrib: '<circle cx="8" cy="8" r="5" class="ring"/><path d="M8 3a5 5 0 0 1 0 10z" class="fill"/>',
    review: '<circle cx="8" cy="8" r="5" class="ring"/>',
  };
  const roleDot = (kind) => `<svg class="rd" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">${DOT[kind]}</svg>`;
  function cellHtml(c) {
    const t = c.trim();
    if (SYMBOLS[t]) return `<span class="rl rl--${SYMBOLS[t][0]}" title="${SYMBOLS[t][1]}">${roleDot(SYMBOLS[t][0])}<span class="visually-hidden">${SYMBOLS[t][1]}</span></span>`;
    if (t === 'Required') return '<span class="tag tag--neutral">Required</span>';
    return inline(t);
  }
  // A phase-by-role table of ●◐○ becomes a matrix; hovering a row or a column lights it.
  function matrixHtml({ head, body }) {
    const cols = head.map(roleOf);
    return `<div class="matrix" role="table" aria-label="Who leads, contributes and reviews in each phase" style="--cols:${cols.filter(Boolean).length}">
      <div class="matrix__row matrix__row--head" role="row"><span role="columnheader" class="matrix__corner">${inline(head[0])}</span>${head.map((h, i) => cols[i] ? `<span role="columnheader" data-c="${i}">${esc(cols[i])}</span>` : '').join('')}</div>
      ${body.map(r => {
        const m = /^(\d)\.\s*(.+)$/.exec(plain(r[0]));
        const c = m && phaseByNum[m[1]];
        const name = m ? `<span class="matrix__n">${m[1].padStart(2, '0')}</span>${esc(m[2])}` : inline(r[0]);
        return `<div class="matrix__row" role="row"><span role="rowheader">${c ? `<a href="#/${c.slug}">${name}</a>` : name}</span>${r.map((v, i) => cols[i] ? `<span role="cell" data-c="${i}">${cellHtml(v)}</span>` : '').join('')}</div>`;
      }).join('')}
      <p class="matrix__key">${Object.values(SYMBOLS).map(([k, l]) => `<span>${roleDot(k)}${l}</span>`).join('')}</p>
    </div>`;
  }
  const isMatrix = ({ head, body }) => head.filter(roleOf).length >= 3 && body.length > 2
    && body.every(r => r.some(v => SYMBOLS[v.trim()])) && body.every(r => /^\d\./.test(plain(r[0])));

  /* Answer patterns (Phase 4): tables with these headers become visuals; the md stays a plain table. */
  const PARTS = { fixed: 'Fixed', templated: 'Templated', sourced: 'Sourced', generated: 'Generated' };
  const headIs = (head, re) => re.test(head.map(plain).join(' | '));
  const isKinds = ({ head }) => headIs(head, /^Answer kind \| Format \| User asks \| Example reply$/i);
  const isDoDont = ({ head }) => headIs(head, /^Practice \| Don't \| Do$/i);
  const slots = (s) => inline(s).replace(/\{([^}]+)\}/g, '<span class="ap-slot">$1</span>');
  const keyTag = (k) => `<span class="ap-key ap-key--${k}">${PARTS[k]}</span>`;
  const isKindTable = ({ head, body }) => /^kind$/i.test(plain(head[0])) && body.length >= 3 && body.every(r => PARTS[plain(r[0]).toLowerCase()]);
  const isPartsTable = ({ head }) => headIs(head, /^# \| Part \| Shows \| Text \| What it holds$/i);

  // An example reply: <br> starts a new line, "• " a bullet, [Label] a button (alone or after text on the line).
  const btnsHtml = (s, fmt) => `<span class="ap-btns">${[...s.matchAll(/\[([^\]]+)\]/g)].map(m => `<span class="ap-btn">${fmt(m[1])}</span>`).join('')}</span>`;
  const replyHtml = (raw, fmt = inline) => raw.split(/<br\s*\/?>/i).map(l => l.trim()).filter(Boolean).map(l => {
    if (/^(\[[^\]]+\]\s*)+$/.test(l)) return btnsHtml(l, fmt);
    if (/^•\s*/.test(l)) return `<span class="ap-li">${fmt(l.replace(/^•\s*/, ''))}</span>`;
    const m = /^(.*?\S)\s+((?:\[[^\]]+\]\s*)+)$/.exec(l);
    return m ? `<span class="ap-ln ap-ln--btns">${fmt(m[1])}${btnsHtml(m[2], fmt)}</span>` : `<span class="ap-ln">${fmt(l)}</span>`;
  }).join('');

  function kindsHtml({ head, body }) {
    return `<ul class="ap-kinds">${body.map(r => `<li class="ap-kind">
      <h5>${inline(r[0])}<span><span class="visually-hidden">${inline(head[1])}: </span>${inline(r[1] || '')}</span></h5>
      <div class="bubble bubble--user"><span class="visually-hidden">${inline(head[2])}: </span>${inline(r[2] || '')}</div>
      <div class="bubble bubble--ai"><span class="visually-hidden">${inline(head[3])}: </span>${replyHtml(r[3] || '')}</div>
    </li>`).join('')}</ul>`;
  }

  const xIcon = svg('<path d="M18 6 6 18M6 6l12 12"/>', 14, 2.4);
  const okIcon = svg('<path d="M20 6 9 17l-5-5"/>', 14, 2.4);
  function doDontHtml({ head, body }) {
    return `<ul class="ap-dd">${body.map(r => `<li>
      <h5>${inline(r[0])}</h5>
      <div class="ap-dd__pair">
        <div class="ap-dd__side ap-dd__side--dont"><span class="ap-dd__tag">${xIcon}${inline(head[1])}</span><p>${inline(r[1] || '')}</p></div>
        <div class="ap-dd__side ap-dd__side--do"><span class="ap-dd__tag">${okIcon}${inline(head[2])}</span><p>${inline(r[2] || '')}</p></div>
      </div>
    </li>`).join('')}</ul>`;
  }

  // ```answer block: one reply, each line labelled by who writes its wording.
  function answerHtml(src) {
    const rows = src.split('\n').map(l => /^(\w+):\s*(.*)$/.exec(l.trim())).filter(Boolean).map(m => ({ k: m[1].toLowerCase(), t: m[2] }));
    const user = rows.filter(r => r.k === 'user').map(r => `<div class="bubble bubble--user">${inline(r.t)}</div>`).join('');
    const body = rows.filter(r => PARTS[r.k]).map(r => `<div class="ap-row ap-row--${r.k}"><span class="ap-row__text">${slots(r.t)}</span>${keyTag(r.k)}</div>`).join('');
    return `<figure class="ap-ana">${user}<div class="bubble bubble--ai ap-ana__reply">${body}</div></figure>`;
  }

  // ```examples block: one annotated answer per tab. Answer lines read "Part | Pattern | kind: text".
  const ANSWER_PARTS = ['basis label', 'lead', 'body', 'applies to', 'sources', 'next steps', 'disclaimer', 'feedback'];
  let exSeq = 0;
  function examplesHtml(src) {
    const tabs = [];
    for (const l of src.split('\n').map(s => s.trim()).filter(Boolean)) {
      let m;
      if ((m = /^tab:\s*(.+)$/i.exec(l))) tabs.push({ name: m[1], pattern: '', note: '', user: '', rows: [] });
      else if (!tabs.length) continue;
      else if ((m = /^(pattern|note|user):\s*(.*)$/i.exec(l))) tabs[tabs.length - 1][m[1].toLowerCase()] = m[2];
      else if ((m = /^([^|]+)\|([^|]+)\|\s*(\w+):\s?(.*)$/.exec(l)) && PARTS[m[3].toLowerCase()])
        tabs[tabs.length - 1].rows.push({ part: m[1].trim(), pat: m[2].trim(), k: m[3].toLowerCase(), t: m[4] });
    }
    const id = 'ex' + (++exSeq);
    // The answer reads as a finished chat reply; slots show filled, marked only by a dotted underline.
    const filled = (s) => inline(s).replace(/\{([^}]+)\}/g, '<span class="cx-slot">$1</span>');
    const partNum = (r) => ANSWER_PARTS.indexOf(r.part.toLowerCase()) + 1;
    const part = (r, j) => `<div class="cx__part cx__part--${slugify(r.part)}" data-i="${j}" data-n="${partNum(r) || ''}">${replyHtml(r.t, filled)}</div>`;
    // Notes are placed level with their parts by layoutCx(); leaders are drawn in the SVG.
    const note = (r, j) => `<div class="cx__note" data-i="${j}">
        <span class="cx__head"><span class="cx__num">${partNum(r) || '•'}</span>${esc(r.part)}</span>
        <span class="cx__meta"><span class="cx__kind cx__kind--${r.k}">${PARTS[r.k]}</span> · ${esc(r.pat)}</span></div>`;
    const reply = (rows, ask) => `<div class="cx" role="group" aria-label="Example reply with notes">
        ${ask ? `<div class="bubble bubble--user cx__ask">${inline(ask)}</div>` : ''}
        <div class="cx__reply">${rows.map(part).join('')}</div>
        <div class="cx__notes">${rows.map(note).join('')}</div>
        <svg class="cx__lines" aria-hidden="true"></svg></div>`;
    const list = tabs.map((t, i) => `<button type="button" role="tab" class="chip" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${esc(t.name)}</button>`).join('');
    const panels = tabs.map((t, i) => {
      const gen = t.rows.filter(r => r.k === 'generated').length;
      return `<div class="ap-ex__panel" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}"${i ? ' hidden' : ''}>
        <p class="ap-ex__note">${t.pattern ? `<span class="ap-ex__pat">${esc(t.pattern)}</span>` : ''}${inline(t.note)}</p>
        ${reply(t.rows, t.user)}
        <p class="ap-ex__count">${gen ? `The model writes ${gen} of ${t.rows.length} parts.` : 'The model writes none of this answer.'}</p>
      </div>`;
    }).join('');
    return `<figure class="ap-ana ap-ex"><div class="chat-demo__tabs ap-ex__tabs" role="tablist" aria-label="Example answers">${list}</div>${panels}</figure>`;
  }

  function tableHtml({ head, align = [], body }) {
    if (isMatrix({ head, body })) return matrixHtml({ head, body });
    if (isKinds({ head })) return kindsHtml({ head, body });
    if (isDoDont({ head })) return doDontHtml({ head, body });
    const parts = isPartsTable({ head });
    const keyCol = isKindTable({ head, body }) ? 0 : parts ? 3 : -1;
    const colRole = head.map(roleOf);
    const rowRoles = body.map(r => roleOf(r[0] || ''));
    const hasRows = rowRoles.some(Boolean);
    const cls = [hasRows && 'has-role-rows', parts && 'ap-parts'].filter(Boolean).join(' ');
    let h = `<div class="table-wrap"><table${cls ? ` class="${cls}"` : ''}><thead><tr>`;
    head.forEach((c, i) => { h += `<th scope="col"${align[i] ? ` class="${align[i]}"` : ''}${colRole[i] ? ` data-col-role="${colRole[i]}"` : ''}>${inline(c)}</th>`; });
    h += '</tr></thead><tbody>';
    body.forEach((r, ri) => {
      h += `<tr${rowRoles[ri] ? ` data-row-role="${rowRoles[ri]}"` : ''}>`;
      head.forEach((_, i) => { h += `<td${align[i] ? ` class="${align[i]}"` : ''}${colRole[i] ? ` data-col-role="${colRole[i]}"` : ''}>${i === keyCol && PARTS[plain(r[i] || '').toLowerCase()] ? keyTag(plain(r[i]).toLowerCase()) : cellHtml(r[i] || '')}</td>`; });
      h += '</tr>';
    });
    return h + '</tbody></table></div>';
  }
  function tablesIn(src) {
    const out = [];
    for (let i = 0; i < src.length; i++) {
      if (src[i].trim().startsWith('|')) {
        const rows = [];
        while (i < src.length && src[i].trim().startsWith('|')) rows.push(src[i++]);
        out.push(parseTable(rows));
      }
    }
    return out;
  }

  /* ------------------------------------------------------------------
     Markdown → HTML
     ------------------------------------------------------------------ */
  const DIAGRAMS = [];
  function listHtml(items, chapterSlug, checks) {
    const ordered = /^\d+\./.test(items[0].marker);
    const isTask = items.every(it => /^\[[ xX]\]\s/.test(it.text));
    const tag = !isTask && ordered ? 'ol' : 'ul';
    let h = `<${tag}${isTask ? ' class="tasks"' : ''}>`;
    for (const it of items) {
      let body;
      if (isTask) {
        const text = it.text.replace(/^\[[ xX]\]\s+/, '');
        const key = chapterSlug + ':' + hash(plain(text));
        checks.push(key);
        body = `<label class="check"><input type="checkbox" data-check="${key}"><span>${inline(text)}</span></label>`;
      } else body = inline(it.text);
      if (it.children.length) body += listHtml(it.children, chapterSlug, checks);
      h += `<li>${body}</li>`;
    }
    return h + `</${tag}>`;
  }

  // Templates whose static table or list is replaced by an interactive tool (portal/workspace.js).
  const TOOLS = [[/^AI Use Case Canvas/i, 'canvas'], [/^Evaluation sheet/i, 'eval'], [/^Review questions/i, 'critique']];
  function render(mdLines, chapterSlug, opts = {}) {
    const out = [], checks = [], toc = [], ids = {};
    let goal = null, openCallout = false, depth = 2, tool = null;
    const uid = (s) => { let id = slugify(s); if (ids[id]) id += '-' + (++ids[id]); else ids[id] = 1; return id; };
    const close = () => { if (openCallout) { out.push('</div>'); openCallout = false; } };
    const heading = (level, text, inToc = true) => {
      if (level <= 3) close();
      const t = plain(text).replace(/:$/, '');
      if (level <= 3) tool = chapterSlug === 'templates' && level === 3 ? ((TOOLS.find(([re]) => re.test(t)) || [])[1] || null) : null;
      const id = uid(t);
      let kind = null;
      if (level === 3 && /^(Example\b|Running example$)/i.test(t)) kind = 'example';
      else if (level === 3 && /^Exit gate/i.test(t)) kind = 'gate';
      const label = kind === 'example' ? (t.replace(/^(Running )?Example:?\s*/i, '') || 'KPI investigation assistant') : t;
      if (inToc) toc.push({ id, text: kind === 'example' ? 'Example' : t, level });
      if (kind) {
        out.push(`<div class="callout callout--${kind}">`);
        openCallout = true;
        out.push(`<h${level} id="${id}">${kind === 'gate' ? checkIcon : ''}${esc(label)}</h${level}>`);
        if (kind === 'gate') out.push('<div class="gate-progress"><div class="progress"><span></span></div><span class="gate-count"></span><button type="button" class="btn btn--ghost btn--sm" data-reset-gate>Reset</button></div>');
      } else {
        out.push(`<h${level} id="${id}">${inline(text.replace(/:$/, ''))}</h${level}>`);
      }
      depth = level;
    };

    let i = 0;
    while (i < mdLines.length) {
      const line = mdLines[i];
      if (!line.trim() || /^-{3,}\s*$/.test(line)) { i++; continue; }

      if (line.startsWith('```')) {
        const lang = line.slice(3).trim();
        const code = [];
        i++;
        while (i < mdLines.length && !mdLines[i].startsWith('```')) code.push(mdLines[i++]);
        i++;
        const txt = code.join('\n');
        if (lang === 'mermaid') {
          const idx = DIAGRAMS.push(txt) - 1;
          out.push(`<figure class="diagram" data-diagram="${idx}"></figure>`);
        } else if (lang === 'answer') out.push(answerHtml(txt));
        else if (lang === 'examples') out.push(examplesHtml(txt));
        else out.push(`<pre><code>${esc(txt)}</code></pre>`);
        continue;
      }
      let m;
      if ((m = /^## (.+)$/.exec(line))) { if (!opts.skipH2) heading(2, stripNum(m[1])); i++; continue; }
      if ((m = /^### (.+)$/.exec(line))) { heading(3, m[1]); i++; continue; }
      if ((m = /^#### (.+)$/.exec(line))) { heading(4, m[1], false); i++; continue; }
      if ((m = /^\*\*([^*]+)\*\*\s*$/.exec(line))) {
        const lvl = depth >= 3 || openCallout ? 4 : 3;
        heading(lvl, m[1], lvl === 3); i++; continue;
      }

      if (line.startsWith('>')) {
        const q = [];
        while (i < mdLines.length && mdLines[i].startsWith('>')) q.push(mdLines[i++].replace(/^>\s?/, ''));
        const text = q.join(' ');
        if (!/^\*\*About the diagrams/i.test(text)) out.push(`<div class="note"><p>${inline(text)}</p></div>`);
        continue;
      }

      if (line.trim().startsWith('|')) {
        const rows = [];
        while (i < mdLines.length && mdLines[i].trim().startsWith('|')) rows.push(mdLines[i++]);
        if (tool) { out.push(`<div class="tool" data-tool="${tool}"></div>`); tool = null; continue; }
        out.push(tableHtml(parseTable(rows)));
        continue;
      }

      if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
        const items = [];
        while (i < mdLines.length) {
          const lm = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(mdLines[i]);
          if (!lm) break;
          const item = { marker: lm[2], text: lm[3], children: [] };
          if (lm[1].length >= 2 && items.length) items[items.length - 1].children.push(item);
          else items.push(item);
          i++;
        }
        if (tool) { out.push(`<div class="tool" data-tool="${tool}"></div>`); tool = null; continue; }
        out.push(listHtml(items, chapterSlug, checks));
        continue;
      }

      // Paragraph. A new line that starts with "**Label**" begins its own paragraph.
      const para = [];
      while (i < mdLines.length && mdLines[i].trim() && !/^(#{2,4} |\||```|>|\s*([-*]|\d+\.)\s|-{3,}\s*$)/.test(mdLines[i]) && !/^\*\*[^*]+\*\*\s*$/.test(mdLines[i])) {
        para.push(mdLines[i++].trim());
        if (/^\*\*[^*]+\*\*/.test(mdLines[i] || '')) break;
      }
      if (!para.length) para.push(mdLines[i++].trim());
      const text = para.join(' ');
      if (/^\*\*Goal:\*\*/.test(text)) {
        const g = ucfirst(text.replace(/^\*\*Goal:\*\*\s*/, ''));
        if (opts.extractGoal) goal = g; else out.push(`<p class="goal">${inline(g)}</p>`);
      } else if (/^\*\*Running example:\*\*/.test(text)) {
        close();
        out.push(`<div class="callout callout--example"><h3>KPI investigation assistant</h3><p>${inline(text.replace(/^\*\*Running example:\*\*\s*/, ''))}</p></div>`);
      } else out.push(`<p>${inline(text)}</p>`);
    }
    close();
    return { html: out.join('\n'), checks, toc, goal };
  }

  /* ------------------------------------------------------------------
     Data from tables
     ------------------------------------------------------------------ */
  const lifeSec = bySlug.lifecycle && bySlug.lifecycle.secs[0];
  const lifeTable = lifeSec && tablesIn(lifeSec.lines).find(t => /phase/i.test(t.head[0]));
  const phaseFacts = {};
  if (lifeTable) for (const r of lifeTable.body) {
    const m = /^(\d)\./.exec(r[0]);
    if (m) phaseFacts[m[1]] = lifeTable.head.slice(1).map((h, i) => ({ label: plain(h), value: r[i + 1] || '' }));
  }
  const rolesSec = bySlug.roles && bySlug.roles.secs[0];
  const rolesTables = rolesSec ? tablesIn(rolesSec.lines) : [];
  const leadTable = rolesTables.find(t => /phase/i.test(t.head[0]) && t.head.some(roleOf));
  const phaseLeads = {};
  if (leadTable) for (const r of leadTable.body) {
    const m = /^(\d)\./.exec(r[0]);
    if (m) phaseLeads[m[1]] = Object.fromEntries(leadTable.head.map((h, i) => [roleOf(h), r[i]]).filter(([k]) => k));
  }
  const profileTable = rolesTables.find(t => t.head.slice(1).some(roleOf) && !/phase/i.test(t.head[0]));
  const roleProfile = {};
  if (profileTable) profileTable.head.forEach((h, i) => {
    const r = roleOf(h);
    if (r) roleProfile[r] = Object.fromEntries(profileTable.body.map(row => [plain(row[0]), row[i] || '']));
  });

  for (const c of CHAPTERS) {
    const multi = c.secs.length > 1;
    const src = [];
    for (const s of c.secs) { if (multi) src.push('## ' + s.raw); src.push(...s.lines, ''); }
    Object.assign(c, render(src, c.slug, { skipH2: !multi, extractGoal: !!c.phase }));
    if (c.phase) {
      c.facts = phaseFacts[c.phase] || [];
      c.question = (c.facts.find(f => /question/i.test(f.label)) || {}).value || '';
      c.lead = (c.facts.find(f => /lead/i.test(f.label)) || {}).value || '';
      c.summary = c.goal ? plain(c.goal) : c.question;
      const who = tablesIn(c.secs[0].lines).find(t => /^role$/i.test(plain(t.head[0])));
      c.who = {};
      if (who) for (const r of who.body) {
        const ro = roleOf(r[0]);
        if (ro) c.who[ro] = Object.fromEntries(who.head.slice(1).map((h, i) => [plain(h), r[i + 1] || '']));
      }
    }
  }

  // Each Templates tool gets its own route (#/templates/<key>), in lifecycle order.
  const TPL_KEYS = { canvas: ['canvas', 'Canvas'], critique: ['review', 'Review questions'], eval: ['evaluation', 'Evaluation sheet'] };
  const TPL_ORDER = ['canvas', 'answer-pattern-card', 'review', 'evaluation'];
  const tplChapter = bySlug.templates || null;
  if (tplChapter) {
    const chunks = tplChapter.html.split(/(?=<h3 id=")/);
    tplChapter.intro = /^<h3 /.test(chunks[0]) ? '' : chunks.shift();
    tplChapter.tools = chunks.map(h => {
      const m = /^<h3 id="([^"]+)">([\s\S]*?)<\/h3>/.exec(h);
      if (!m) return null;
      const tool = (/data-tool="(\w+)"/.exec(h) || [])[1];
      const title = m[2].replace(/<[^>]+>/g, '');
      const [key, label] = TPL_KEYS[tool] || [m[1], title];
      return { key, label, tool, id: m[1], title, html: h.replace(m[0], `<h2 id="${m[1]}">${m[2]}</h2>`) };
    }).filter(Boolean).sort((a, b) => (TPL_ORDER.indexOf(a.key) + 1 || 99) - (TPL_ORDER.indexOf(b.key) + 1 || 99));
  }
  // Old in-page anchors (#/templates/evaluation-sheet) resolve to the matching tool route.
  function tplResolve(section) {
    if (!section || !tplChapter) return { key: '', moved: !!section };
    const t = tplChapter.tools.find(x => x.key === section || x.id === section);
    return t ? { key: t.key, moved: t.key !== section } : { key: '', moved: true };
  }

  /* ------------------------------------------------------------------
     State
     ------------------------------------------------------------------ */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };
  let checked = store.get(STORE_CHECKS, {});
  const progressOf = (c) => {
    const total = c.checks.length, done = c.checks.filter(k => checked[k]).length;
    return { total, done, pct: total ? Math.round(done / total * 100) : 0 };
  };

  /* ------------------------------------------------------------------
     Views
     ------------------------------------------------------------------ */
  const $main = document.getElementById('main');
  const $sidebar = document.getElementById('sidebar');

  function card(c, withIcon) {
    return `<a class="card" href="#/${c.slug}">
      ${withIcon ? icon(c.slug) : ''}
      ${c.phase ? `<span><span class="tag">Phase ${c.phase}</span></span>` : ''}
      <h3>${esc(c.title)}</h3>
      <p>${c.phase ? inline(c.question) : esc(c.summary)}</p>
      ${c.phase && c.lead ? `<p class="card__lead">Lead: <b>${esc(plain(c.lead))}</b></p>` : ''}
    </a>`;
  }

  function roleCards() {
    return ROLES.filter(r => roleProfile[r]).map(r => {
      const p = roleProfile[r];
      return `<div class="card role-card">
        <span class="role-mark">${svg(ROLE_ICONS[r], 18)}</span>
        <h3>${esc(r)}</h3>
        <p class="q">${inline(p['Question they own'] || '')}</p>
        <p class="owns">${inline(p['Owns'] || '')}</p>
      </div>`;
    }).join('');
  }

  function howToItems() {
    const s = bySlug.start && bySlug.start.secs.find(x => /^How to use/i.test(x.name));
    if (!s) return [];
    return s.lines.map(l => /^(?:-|\d+\.)\s+\*\*([^*]+)\*\*\s*(.*)$/.exec(l)).filter(Boolean)
      .map(m => ({ title: m[1].replace(/\.$/, ''), text: m[2] }));
  }

  const DEMO = [
    { label: 'Ambiguous', route: 'recover', user: 'How are we doing?', ai: 'Which do you want to look at: active users, conversion or revenue?', note: 'Recovery: offer two or three clear options' },
    { label: 'Not sure', route: 'recover', user: 'Show retention', ai: 'I read this as 30-day retention for the mobile app, last quarter. Is that right?', note: 'Recovery: say what it understood and ask to confirm' },
    { label: 'Out of scope', route: 'recover', user: "Show me the competitor's numbers", ai: 'I only have our internal KPIs. I can compare your product with internal benchmarks instead.', note: 'Recovery: explain the limit, offer an alternative' },
    { label: 'Passing answer', route: 'answer', user: 'Why did conversion drop in March?', ai: 'Conversion fell from 4.1% to 3.4% in March. The likely driver is the checkout change on 6 March: the drop starts that day and only affects mobile.', note: 'Source: KPI data source, 1–31 March. Cause called “likely”, with evidence. (Illustrative numbers)' },
  ];
  const NUMBER_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];

  // One turn of the conversation: the check decides between an answer and a recovery that hands the turn back.
  const TURN_SRC = `flowchart LR
    U["<b>Asks</b><br>a request in plain words"] --> R["<b>Reads</b><br>what it understood"]
    R --> C{"Is it clear, in scope and backed by data?"}
    C -- Yes --> A["<b>Answers</b><br>with source and uncertainty"]
    C -- No --> RC["<b>Recovers</b><br>asks, confirms or states the limit"]
    RC -.-> U`;
  const TURN_CHAPTERS = new Set(['model', 'design']);
  const TURN_ROUTE = { answer: ['U', 'R', 'C', 'A'], recover: ['U', 'R', 'C', 'RC'] };
  const mountTurns = (root) => root.querySelectorAll('figure[data-turn]').forEach(f => window.Schemes.mount(f, TURN_SRC));

  // A diagram host: motion.js mounts the spec; the name list shows if it never does.
  const dgHost = (spec, names) => `<div class="dg" data-dg-spec="${esc(JSON.stringify(spec))}" role="img" aria-label="${esc(spec.alt)}"><ul class="dg-fallback">${names.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>`;

  // Feedback loops come from the lifecycle diagram's dotted back edges, so the Home loop follows the markdown.
  function lifecycleLoops() {
    if (!window.Schemes) return [];
    for (const src of DIAGRAMS) {
      const g = window.Schemes.parse(src);
      if (!g || g.type !== 'flow') continue;
      const num = (id) => window.Schemes.label(g.nodes.get(id).label).num;
      if (![...g.nodes.keys()].filter(id => num(id)).length || [...g.nodes.keys()].filter(id => num(id)).length !== CHAPTERS.filter(c => c.phase).length) continue;
      return g.edges.filter(e => e.dotted && num(e.from) && num(e.to)).map(e => [num(e.from), num(e.to), e.label]);
    }
    return [];
  }

  function renderHome() {
    document.dispatchEvent(new CustomEvent('cadf:leave'));
    document.title = docTitle;
    const items = howToItems();
    const startLines = bySlug.start ? bySlug.start.secs[0].lines : [];
    const lede = oneSentence || plain(startLines.find(l => l.trim() && !/^[-\d>]/.test(l)) || '');
    const exampleLine = plain(startLines.find(l => /running example/i.test(l)) || '')
      .replace(/^A running example follows one (product|case) through every phase:\s*(a\s+)?/i, '');
    const found = CHAPTERS.filter(c => c.group === 'Foundations');
    const hasRoles = Object.keys(roleProfile).length > 0;
    const phases = CHAPTERS.filter(c => c.phase);
    const roleNames = ROLES.filter(r => roleProfile[r]);
    const roleHub = hasRoles && roleNames.length >= 3 ? dgHost({
      layout: 'hub', alt: `${roleNames.join(', ')} all work on one product.`,
      center: { label: 'One product' }, spokes: roleNames.map(r => ({ label: r })),
    }, roleNames) : '';

    $main.innerHTML = `
      <section class="home-hero">
        <div class="wrap hero-grid">
          <div class="hero-copy">
            <p class="eyebrow">Guidebook ${esc(version)}${hasRoles ? ` · For ${esc(roleNames.join(', ').replace(/, ([^,]+)$/, ' and $1'))}` : ''}</p>
            <h1><span class="nb">${esc(docName.replace(/ Design Framework$/, ''))}</span><br>Design Framework</h1>
            <p class="lede">${esc(ucfirst(lede))}</p>
            <div class="btn-row">
              <a class="btn btn--primary" href="#/start">Start reading ${arrow}</a>
              <a class="btn btn--outline" href="#/lifecycle">See the lifecycle</a>
            </div>
            <p class="meta">${inline(byline)}</p>
          </div>
          <div class="hero-visual" data-loop></div>
        </div>
        ${items.length ? `<div class="rules-band"><div class="wrap wrap--block"><div class="rules-strip">
          <p class="eyebrow">${NUMBER_WORDS[items.length] || items.length} rules for working with this framework</p>
          <ol style="--n:${items.length}">${items.map((r, i) => `<li><span class="rs-n">${String(i + 1).padStart(2, '0')}</span><b>${inline(r.title)}</b><span>${inline(r.text)}</span></li>`).join('')}</ol>
        </div></div></div>` : ''}
      </section>

      <section class="band" aria-labelledby="g-found">
        <div class="wrap">
          <h2 id="g-found">Foundations</h2>
          <p class="sub">Read these first. They explain the lifecycle, who owns what, and the rules every product follows.</p>
          <div class="joined joined--${found.length}">
            ${found.map(c => `<a href="#/${c.slug}">${icon(c.slug)}<h3>${esc(c.title)}</h3><p>${esc(c.summary)}</p><span class="link-arrow">Explore ${arrow}</span></a>`).join('')}
          </div>
        </div>
      </section>

      ${hasRoles ? `
      <section class="home-section" aria-labelledby="g-roles">
        <div class="wrap">
          <div class="section-head"><div><h2 id="g-roles">Four roles, one product</h2>
            <p>Each role owns a different question. Every phase shows who leads, who contributes and who reviews.</p></div>
            <a class="btn btn--outline" href="#/roles">How roles work together</a></div>
          ${roleHub ? `<div class="roles-split"><div class="card panel dg-panel">${roleHub}</div><div class="grid grid--2">${roleCards()}</div></div>`
            : `<div class="grid grid--4">${roleCards()}</div>`}
        </div>
      </section>` : ''}

      <section class="home-section home-section--alt pd" data-moment="path-draws" aria-labelledby="g-phases">
        <div class="wrap">
          <div class="section-head"><div><h2 id="g-phases">The seven phases</h2>
            <p>Each phase answers one key question and ends with an exit gate. Tick the checks as your team passes them; progress is saved in this browser.</p></div>
            <a class="btn btn--outline" href="#/lifecycle">See the lifecycle</a></div>
          <ol class="pd-steps" style="--n:${phases.length}">
            ${phases.map(c => `<li class="pd-step"><a href="#/${c.slug}"><span class="pd-dot" aria-hidden="true">${c.phase}</span><span class="pd-body">
              <span class="pd-name"><span class="visually-hidden">Phase ${c.phase}: </span>${esc(c.title)}</span>
              <span class="pd-q">${inline(c.question)}</span>
              ${c.lead ? `<span class="pd-lead">Lead: <b>${esc(plain(c.lead))}</b></span>` : ''}</span></a></li>`).join('')}
          </ol>
          <div>
            ${bySlug.templates ? `<a class="card pd-canvas" href="#/templates">
              <span class="tag tag--neutral">Template</span>
              <h3>AI Use Case Canvas</h3>
              <p>The team's single working document. Each phase fills its own rows.</p>
            </a>` : ''}
          </div>
        </div>
      </section>

      <section class="home-section example" aria-labelledby="ex-h">
        <div class="wrap example__grid">
          <div><p class="eyebrow">Running example</p><h2 id="ex-h">KPI investigation assistant</h2>
            <p>${esc(ucfirst(exampleLine.replace(/^KPI investigation assistant that /i, 'an assistant that ')) || 'One product follows you through every phase.')}</p>
            <a class="link-arrow" href="#/${bySlug.model ? 'model' : 'start'}">See how it's modeled ${arrow}</a></div>
          <div class="chat-demo" aria-live="polite">
            <div class="chat-demo__tabs" role="group" aria-label="Example situations">${DEMO.map((d, i) => `<button type="button" class="chip" data-demo="${i}" aria-pressed="${i === 0}">${d.label}</button>`).join('')}</div>
            <div data-demo-body></div>
          </div>
          <figure class="turn" data-turn></figure>
        </div>
      </section>

      <section class="home-section" style="padding-top:0" aria-labelledby="g-run">
        <div class="wrap">
          <div class="section-head"><div><h2 id="g-run">Running it</h2>
            <p>Copy-ready templates, the pilot plan, open questions and the change log.</p></div></div>
          <div class="grid ${LISTED.filter(c => c.group === 'Running it').length === 2 ? 'grid--2' : 'grid--3'}">${LISTED.filter(c => c.group === 'Running it').map(c => card(c, true)).join('')}</div>
        </div>
      </section>`;

    const body = $main.querySelector('[data-demo-body]');
    const turnEl = $main.querySelector('figure[data-turn]');
    const turn = turnEl && window.Schemes ? window.Schemes.mount(turnEl, TURN_SRC) : null;
    const show = (i) => {
      const d = DEMO[i];
      body.innerHTML = `<div style="display:grid;gap:12px"><div class="bubble bubble--user">${esc(d.user)}</div><div class="bubble bubble--ai">${esc(d.ai)}<small>${esc(d.note)}</small></div></div>`;
      $main.querySelectorAll('[data-demo]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.demo === i)));
    };
    $main.querySelectorAll('[data-demo]').forEach(b => b.addEventListener('click', () => show(+b.dataset.demo)));
    show(0);
    // The 'No' route first, then 'Yes', repeating; each switch happens after a full pulse.
    if (turn) turn.cycle([TURN_ROUTE.recover, TURN_ROUTE.answer]);
    const loopEl = $main.querySelector('[data-loop]');
    if (loopEl && window.Schemes) {
      window.Schemes.sweep();
      window.Schemes.loop(loopEl, phases.map(c => ({ num: c.phase, title: c.title, question: plain(c.question), href: '#/' + c.slug })), lifecycleLoops());
    }
    document.dispatchEvent(new CustomEvent('cadf:render', { detail: { chapter: null } }));
  }

  function rolePanel(c) {
    const leads = phaseLeads[c.phase];
    if (!leads && !Object.keys(c.who || {}).length) return '';
    const strip = ROLES.map(r => {
      const sym = ((leads && leads[r]) || '').trim();
      return `<div class="${SYMBOLS[sym] ? 'is-' + SYMBOLS[sym][0] : ''}"><b>${esc(r)}</b><small>${SYMBOLS[sym] ? `${cellHtml(sym)} ${SYMBOLS[sym][1]}` : '&nbsp;'}</small></div>`;
    }).join('');
    return `<section class="card role-panel" aria-label="Roles in this phase">
      <div class="role-panel__head"><h3>Who does what in this phase</h3><a href="#/roles">All phases</a></div>
      <div class="role-strip">${strip}</div></section>`;
  }

  function renderChapter(c, sectionId, tplKey) {
    document.dispatchEvent(new CustomEvent('cadf:leave'));
    const isTpl = c === tplChapter && c.tools.length > 0;
    const tool = isTpl ? c.tools.find(t => t.key === tplKey) || null : null;
    document.title = `${tool ? tool.label + ' · ' : ''}${c.title} · ${docTitle}`;
    const lede = c.phase ? inline(c.goal || '') : esc(c.summary || '');
    const facts = c.phase && c.facts.length
      ? `<dl class="hero-meta">${c.facts.map(f => `<div><dt>${esc(f.label)}</dt><dd>${inline(f.value)}</dd></div>`).join('')}</dl>` : '';
    const phaseCount = CHAPTERS.filter(x => x.phase).length;
    const rail = c.phase ? `<nav class="rail" aria-label="Lifecycle"><ol>${CHAPTERS.filter(x => x.phase).map(x => {
      const st = x.phase === c.phase ? 'is-cur' : x.phase < c.phase ? 'is-past' : '';
      return `<li class="${st}"><a href="#/${x.slug}"${st === 'is-cur' ? ' aria-current="step"' : ''} title="${esc(x.title)}"><span class="visually-hidden">Phase ${x.phase}: ${esc(x.title)}</span></a></li>`;
    }).join('')}</ol><span class="rail__label">Phase ${String(c.phase).padStart(2, '0')} / ${String(phaseCount).padStart(2, '0')}</span></nav>` : '';
    const chap = (x) => x && { href: '#/' + x.slug, title: x.title };
    let prev = chap(LISTED[LISTED.indexOf(c) - 1]), next = chap(LISTED[LISTED.indexOf(c) + 1]);
    let crumb = `<span aria-current="page">${esc(c.title)}</span>`, tabs = '', body = c.html;
    if (isTpl) {
      const seq = [{ key: '', label: 'Overview' }, ...c.tools];
      const i = seq.findIndex(t => t.key === (tool ? tool.key : ''));
      const at = (t) => t && { href: '#/templates' + (t.key ? '/' + t.key : ''), title: t.key ? t.label : 'Templates overview' };
      if (i > 0) prev = at(seq[i - 1]);
      if (i < seq.length - 1) next = at(seq[i + 1]);
      if (tool) crumb = `<a href="#/templates">${esc(c.title)}</a>${chevron}<span aria-current="page">${esc(tool.label)}</span>`;
      tabs = `<nav class="tpl-tabs" aria-label="Templates">${seq.map(t => {
        const on = t === (tool || seq[0]);
        return `<a href="${at(t).href}"${on ? ' aria-current="page"' : ''}>${esc(t.label)}</a>`;
      }).join('')}</nav>`;
      body = tool ? tool.html : `${c.intro}<div class="tool" data-tool="overview"></div>`;
    }

    $main.innerHTML = `
      <section class="chapter-hero${isTpl ? ' chapter-hero--tabs' : ''}">
        <div class="chapter-hero__inner">
          <nav class="breadcrumb" aria-label="Breadcrumb"><a href="#/">Chapters</a>${chevron}<span>${esc(c.group)}</span>${chevron}${crumb}</nav>
          ${rail || `<p class="eyebrow">${esc(c.group)}</p>`}
          <h1>${c.phase ? `<span class="ch-num">${String(c.phase).padStart(2, '0')}</span> ` : ''}${esc(c.title)}</h1>
          ${tool ? '' : `<p class="lede">${lede}</p>`}
          ${facts}
          ${tabs}
        </div>
      </section>
      <article class="article${tool && tool.key === 'evaluation' ? ' article--wide' : ''}">
        ${c.phase ? rolePanel(c) : ''}
        ${TURN_CHAPTERS.has(c.slug) ? '<figure class="turn" data-turn></figure>' : ''}
        ${body}
      </article>
      <nav class="pager" aria-label="Chapter navigation">
        ${prev ? `<a class="prev" href="${prev.href}"><small>Previous</small><strong>${esc(prev.title)}</strong></a>` : '<span></span>'}
        ${next ? `<a class="next" href="${next.href}"><small>Next</small><strong>${esc(next.title)}</strong></a>` : ''}
      </nav>`;

    document.dispatchEvent(new CustomEvent('cadf:render', { detail: { chapter: c } }));
    wireChecks();
    renderSidebar(c);
    renderDiagrams();
    watchScroll();
    if (sectionId) {
      const el = document.getElementById(sectionId);
      if (el) { requestAnimationFrame(() => el.scrollIntoView()); return; }
    }
    window.scrollTo(0, 0);
  }

  function renderSidebar(current) {
    const groups = [...new Set(LISTED.map(c => c.group))];
    const here = currentRoute().slug;
    const views = Object.entries(VIEWS);
    $sidebar.innerHTML = (views.length ? `
      <div class="sidebar__group"><p class="sidebar__group-title">Overview</p><ol>
        ${views.map(([slug, v]) => `<li class="${here === slug ? 'is-current' : ''}"><a href="#/${slug}"${here === slug ? ' aria-current="page"' : ''}><span class="num">•</span><span>${esc(v.title)}</span></a></li>`).join('')}
      </ol></div>` : '') + groups.map(g => `
      <div class="sidebar__group"><p class="sidebar__group-title">${esc(g)}</p><ol>
        ${LISTED.filter(c => c.group === g).map(c => {
          const p = progressOf(c);
          const isCur = current && c.slug === current.slug;
          const toc = isCur && c === tplChapter && c.tools.length ? tplToc(c)
            : isCur && c.toc.length ? `<ul class="toc">${c.toc.map(t => `<li><a href="#/${c.slug}/${t.id}" data-toc="${t.id}"${t.level === 3 && c.secs.length > 1 ? ' style="padding-left:18px"' : ''}>${esc(t.text)}</a></li>`).join('')}</ul>` : '';
          const done = p.total && p.done === p.total ? `<span class="done" title="All checks done">${svg('<path d="M20 6 9 17l-5-5"/>', 14)}</span>` : '';
          return `<li class="${isCur ? 'is-current' : ''}"><a href="#/${c.slug}"${isCur ? ' aria-current="page"' : ''}><span class="num">${c.num}</span><span>${esc(c.title)}</span>${done}</a>${toc}</li>`;
        }).join('')}
      </ol></div>`).join('');
  }
  function tplToc(c) {
    const key = tplResolve(currentRoute().section).key;
    const items = [{ key: '', label: 'Overview' }, ...c.tools];
    return `<ul class="toc">${items.map(t => {
      const on = t.key === key;
      return `<li><a href="#/templates${t.key ? '/' + t.key : ''}"${on ? ' class="is-active" aria-current="page"' : ''}>${esc(t.label)}</a></li>`;
    }).join('')}</ul>`;
  }

  let observer = null;
  function watchScroll() {
    if (observer) observer.disconnect();
    const heads = [...$main.querySelectorAll('.article h2[id], .article h3[id]')];
    if (!heads.length || !('IntersectionObserver' in window)) return;
    const setActive = (id) => $sidebar.querySelectorAll('[data-toc]').forEach(a => a.classList.toggle('is-active', a.dataset.toc === id));
    observer = new IntersectionObserver(() => {
      let active = heads[0].id;
      for (const h of heads) { if (h.getBoundingClientRect().top - 120 <= 0) active = h.id; else break; }
      setActive(active);
    }, { rootMargin: '0px 0px -60% 0px', threshold: [0, 1] });
    heads.forEach(h => observer.observe(h));
    setActive(heads[0].id);
  }

  /* Example answer tabs (```examples blocks): click, or arrow keys / Home / End */
  function selectTab(tab, focus) {
    tab.parentElement.querySelectorAll('[role="tab"]').forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  $main.addEventListener('click', (e) => { const t = e.target.closest('.ap-ex [role="tab"]'); if (t) selectTab(t); });
  $main.addEventListener('keydown', (e) => {
    const t = e.target.closest('.ap-ex [role="tab"]');
    if (!t) return;
    const tabs = [...t.parentElement.querySelectorAll('[role="tab"]')], i = tabs.indexOf(t);
    const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (j === undefined) return;
    e.preventDefault();
    selectTab(tabs[(j + tabs.length) % tabs.length], true);
  });
  // Pointing at a part or its note lights up both ends of the leader.
  const hotPair = (e, on) => {
    const el = e.target.closest('.cx [data-i]');
    if (el) el.closest('.cx').querySelectorAll(`[data-i="${el.dataset.i}"]`).forEach(x => x.classList.toggle('is-hot', on));
  };
  $main.addEventListener('mouseover', (e) => hotPair(e, true));
  $main.addEventListener('mouseout', (e) => hotPair(e, false));

  // Each note sits level with its part, or just below the note above it; a dotted elbow joins them.
  function layoutCx(cx) {
    const reply = cx.querySelector('.cx__reply'), col = cx.querySelector('.cx__notes'), svg = cx.querySelector('.cx__lines');
    const parts = [...reply.children], notes = [...col.children];
    if (!cx.offsetWidth) return;
    if (getComputedStyle(cx).getPropertyValue('--cx-mode').trim() === 'stack') {
      notes.forEach(n => { n.style.top = ''; });
      col.style.height = ''; svg.innerHTML = '';
      return;
    }
    const box = cx.getBoundingClientRect(), rx = reply.getBoundingClientRect().right - box.left;
    const colBox = col.getBoundingClientRect(), nx = colBox.left - box.left, ct = colBox.top - box.top;
    let next = ct, lines = '';
    notes.forEach((n, i) => {
      const y = Math.round(parts[i].getBoundingClientRect().top - box.top) + 11;
      const top = Math.max(y - 11, next);
      n.style.top = (top - ct) + 'px';
      next = top + n.offsetHeight + 8;
      // Stub out, slant to the note, stub in. Parts and notes keep one order, so leaders never cross.
      lines += `<path data-i="${i}" d="M${rx + 4} ${y}H${rx + 10}L${nx - 14} ${top + 11}H${nx - 6}"/><circle data-i="${i}" cx="${rx}" cy="${y}" r="2.5"/>`;
    });
    col.style.height = (next - ct) + 'px';
    svg.innerHTML = lines;
  }
  const cxObserver = 'ResizeObserver' in window ? new ResizeObserver(es => es.forEach(e => layoutCx(e.target))) : null;
  document.addEventListener('cadf:render', () => $main.querySelectorAll('.cx').forEach(cx => cxObserver ? cxObserver.observe(cx) : layoutCx(cx)));

  /* Gate checklists */
  function refreshAfterCheck() {
    updateGates();
    const c = bySlug[currentRoute().slug];
    if (c) { renderSidebar(c); watchScroll(); }
  }
  function wireChecks() {
    $main.querySelectorAll('input[data-check]').forEach(inp => {
      inp.checked = !!checked[inp.dataset.check];
      inp.addEventListener('change', () => {
        if (inp.checked) checked[inp.dataset.check] = true; else delete checked[inp.dataset.check];
        store.set(STORE_CHECKS, checked);
        refreshAfterCheck();
      });
    });
    $main.querySelectorAll('[data-reset-gate]').forEach(btn => btn.addEventListener('click', () => {
      btn.closest('.callout').querySelectorAll('input[data-check]').forEach(i => { i.checked = false; delete checked[i.dataset.check]; });
      store.set(STORE_CHECKS, checked);
      refreshAfterCheck();
    }));
    $main.querySelectorAll('.callout--gate').forEach(g => {
      const c = bySlug[currentRoute().slug], nx = c && c.phase && phaseByNum[c.phase + 1];
      const go = nx ? ` <a class="link-arrow" href="#/${nx.slug}">Phase ${nx.phase}: ${esc(nx.title)} ${arrow}</a>` : '';
      if (!g.querySelector('.gate-done')) g.insertAdjacentHTML('beforeend', `<div class="gate-done" role="status">${svg('<path d="M20 6 9 17l-5-5"/>')}<span>Gate passed.${nx ? '' : ' The lifecycle is complete.'}</span>${go}</div>`);
      const bar = g.querySelector('.gate-progress .progress');
      const n = g.querySelectorAll('input[data-check]').length;
      if (bar && n && !g.querySelector('.gate-ring')) bar.outerHTML = gateRing(n);
    });
    updateGates();
  }
  // n arcs round a circle with small gaps; each fills as its check is ticked.
  function gateRing(n) {
    const r = 13, C = 2 * Math.PI * r, gap = n > 1 ? Math.min(3, C / n * 0.25) : 0, seg = C / n - gap;
    return `<svg class="gate-ring" viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">${Array.from({ length: n }, (_, i) =>
      `<circle cx="18" cy="18" r="${r}" pathLength="${C.toFixed(2)}" stroke-dasharray="${seg.toFixed(2)} ${(C - seg).toFixed(2)}" stroke-dashoffset="${(-i * C / n).toFixed(2)}" />`).join('')}</svg>`;
  }
  function updateGates() {
    $main.querySelectorAll('.callout--gate').forEach(g => {
      const boxes = [...g.querySelectorAll('input[data-check]')];
      const done = boxes.filter(b => b.checked).length;
      const count = g.querySelector('.gate-count');
      if (count) count.textContent = `${done} of ${boxes.length} checks`;
      const bar = g.querySelector('.progress > span');
      if (bar) bar.style.width = (boxes.length ? done / boxes.length * 100 : 0) + '%';
      g.querySelectorAll('.gate-ring circle').forEach((s, i) => s.classList.toggle('is-on', i < done));
      g.classList.toggle('is-complete', boxes.length > 0 && done === boxes.length);
    });
  }

  /* ------------------------------------------------------------------
     Diagrams (schemes.js draws each mermaid block natively)
     ------------------------------------------------------------------ */
  const phaseLink = (num, title) => {
    const c = phaseByNum[num];
    return c && title.toLowerCase().startsWith(c.title.toLowerCase()) ? '#/' + c.slug : null;
  };
  function renderDiagrams() {
    if (!window.Schemes) return;
    window.Schemes.sweep();
    $main.querySelectorAll('figure[data-diagram]').forEach(f => window.Schemes.mount(f, DIAGRAMS[+f.dataset.diagram], { link: phaseLink }));
    mountTurns($main);
  }

  /* Theme toggle */
  const isDark = () => document.documentElement.classList.contains('dark');
  const $theme = document.querySelector('.theme-toggle');
  function syncThemeButton() {
    const d = isDark();
    $theme.setAttribute('aria-label', d ? 'Switch to light mode' : 'Switch to dark mode');
    $theme.querySelector('.i-moon').style.display = d ? 'none' : '';
    $theme.querySelector('.i-sun').style.display = d ? '' : 'none';
  }
  $theme.addEventListener('click', () => {
    document.documentElement.classList.toggle('dark');
    store.set(STORE_THEME, isDark() ? 'dark' : 'light');
    syncThemeButton();
  });
  syncThemeButton();

  /* ------------------------------------------------------------------
     Search
     ------------------------------------------------------------------ */
  const index = [];
  (function buildIndex() {
    const tmp = document.createElement('div');
    for (const c of CHAPTERS) {
      tmp.innerHTML = c.html.replace(/<div class="gate-progress">[\s\S]*?<\/button><\/div>/g, '').replace(/<\/(td|th|li|p|h3|h4|label)>/g, ' </$1>');
      let sec = { chapter: c, id: null, title: c.title, text: c.goal ? plain(c.goal) : (c.summary || '') };
      index.push(sec);
      const walk = (node) => {
        for (const el of node.children) {
          if (/^H[23]$/.test(el.tagName) && el.id) { sec = { chapter: c, id: el.id, title: el.textContent.trim(), text: '' }; index.push(sec); }
          else if (el.classList.contains('callout')) walk(el);
          else if (!el.classList.contains('diagram')) sec.text += ' ' + el.textContent;
        }
      };
      walk(tmp);
    }
    index.forEach(s => { s.text = s.text.replace(/\s+/g, ' ').trim(); s.hay = (s.title + ' ' + s.text).toLowerCase(); });
  })();

  const $search = document.getElementById('search-input');
  const $results = document.querySelector('.search__results');
  let activeResult = -1;
  function snippet(text, q) {
    const i = text.toLowerCase().indexOf(q);
    if (i < 0) return esc(text.slice(0, 110)) + (text.length > 110 ? '…' : '');
    const start = Math.max(0, i - 40);
    const s = text.slice(start, i + q.length + 70), j = i - start;
    return (start ? '…' : '') + esc(s.slice(0, j)) + '<mark>' + esc(s.slice(j, j + q.length)) + '</mark>' + esc(s.slice(j + q.length)) + '…';
  }
  function doSearch() {
    const q = $search.value.trim().toLowerCase();
    if (q.length < 2) { $results.hidden = true; return; }
    const terms = q.split(/\s+/);
    const hits = index
      .map(s => ({ s, score: terms.every(t => s.hay.includes(t)) ? (s.title.toLowerCase().includes(q) ? 10 : 0) + terms.reduce((a, t) => a + s.hay.split(t).length - 1, 0) : 0 }))
      .filter(h => h.score > 0).sort((a, b) => b.score - a.score).slice(0, 10);
    activeResult = -1;
    $results.innerHTML = hits.length
      ? hits.map(({ s }) => `<a role="option" href="#/${s.chapter.slug}${s.id ? '/' + s.id : ''}"><span class="r-chapter">${esc(s.chapter.title)}</span><span class="r-title">${esc(s.title)}</span><span class="r-snippet">${snippet(s.text || s.title, terms[0])}</span></a>`).join('')
      : `<div class="search__empty">No results for “${esc($search.value)}”.</div>`;
    $results.hidden = false;
  }
  $search.addEventListener('input', doSearch);
  $search.addEventListener('focus', doSearch);
  $search.addEventListener('keydown', (e) => {
    const items = [...$results.querySelectorAll('a')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!items.length) return;
      activeResult = (activeResult + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((a, i) => a.classList.toggle('is-active', i === activeResult));
    } else if (e.key === 'Enter' && items.length) (items[activeResult] || items[0]).click();
    else if (e.key === 'Escape') { $results.hidden = true; $search.blur(); }
  });
  $results.addEventListener('click', (e) => { if (e.target.closest('a')) { $results.hidden = true; $search.value = ''; $search.blur(); } });
  document.addEventListener('click', (e) => { if (!e.target.closest('.search')) $results.hidden = true; });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== $search && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $search.focus(); }
  });

  /* Mobile nav */
  const $toggle = document.querySelector('.nav-toggle');
  $toggle.addEventListener('click', () => {
    const open = !document.body.classList.contains('nav-open');
    document.body.classList.toggle('nav-open', open);
    $toggle.setAttribute('aria-expanded', String(open));
    if (open && document.body.classList.contains('is-home')) renderSidebar(null);
  });
  $sidebar.addEventListener('click', (e) => {
    if (e.target.closest('a')) { document.body.classList.remove('nav-open'); $toggle.setAttribute('aria-expanded', 'false'); }
  });

  /* Back to top */
  const $top = document.querySelector('.to-top');
  window.addEventListener('scroll', () => $top.classList.toggle('is-visible', window.scrollY > 600), { passive: true });
  $top.addEventListener('click', () => { window.scrollTo({ top: 0, behavior: 'smooth' }); $main.focus({ preventScroll: true }); });

  /* Footer */
  document.getElementById('footer').innerHTML = `
    <span>${esc(docTitle)} · ${inline(byline)}</span>`;

  /* ------------------------------------------------------------------
     Routing
     ------------------------------------------------------------------ */
  function currentRoute() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    return { slug: parts[0] || '', section: parts[1] || '', sub: parts[2] || '' };
  }
  let lastSlug = null, lastTpl = null;
  function route() {
    const { slug, section, sub } = currentRoute();
    const view = VIEWS[slug];
    const c = view ? null : bySlug[slug];
    document.body.classList.toggle('is-home', !c);
    document.querySelectorAll('.top-nav a').forEach(a => a.classList.toggle('is-active', a.dataset.nav === (view || c ? slug : 'home')));
    if (view) {
      if (lastSlug === slug && view.update) { view.update(section); return; }
      lastSlug = slug;
      document.title = `${view.title} · ${docTitle}`;
      if (observer) observer.disconnect();
      document.dispatchEvent(new CustomEvent('cadf:leave'));
      view.render($main, section);
      document.dispatchEvent(new CustomEvent('cadf:render', { detail: { chapter: null, view: slug } }));
      window.scrollTo(0, 0);
      $main.focus({ preventScroll: true });
      return;
    }
    if (!c) { lastSlug = null; renderHome(); window.scrollTo(0, 0); return; }
    if (c === tplChapter && c.tools.length) {
      const t = tplResolve(section);
      if (t.moved) history.replaceState(null, '', '#/templates' + (t.key ? '/' + t.key : ''));
      const target = sub && t.key && !t.moved ? 'q-' + sub : '';
      if (lastSlug === slug && lastTpl === t.key && target) {
        const el = document.getElementById(target);
        if (el) { el.scrollIntoView(); return; }
      }
      lastSlug = slug;
      lastTpl = t.key;
      renderChapter(c, target, t.key);
      $main.focus({ preventScroll: true });
      return;
    }
    if (lastSlug === slug && section) {
      const el = document.getElementById(section);
      if (el) { el.scrollIntoView(); return; }
    }
    lastSlug = slug;
    renderChapter(c, section);
    $main.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', route);

  window.CADF = {
    esc, inline, plain, slugify, svg, store, tablesIn, roleOf, bySlug, CHAPTERS, ROLES, docTitle, version,
    sections, oneSentence, phaseByNum, ROLE_ICONS, TURN_SRC,
    current: () => bySlug[currentRoute().slug] || null,
    refreshNav: watchScroll,
    registerView(slug, view) {
      VIEWS[slug] = view;
      if (currentRoute().slug === slug) { lastSlug = null; route(); }
    },
  };
  route();
})();
