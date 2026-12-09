/* Schemes: draws the framework's ```mermaid blocks natively (HTML nodes, SVG lines, a pulse that runs the flow),
   with a hand-set layout per diagram and an automatic one for anything new. Also the Home lifecycle loop.
   No dependencies; text stays real text, colours come from the page tokens, so themes need no redraw. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const svgEl = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.append(e);
    return e;
  };
  const PAUSE = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path class="i-pause" d="M4 3h3v10H4zM9 3h3v10H9z"/><path class="i-play" d="M5 3l8 5-8 5z"/></svg>';

  /* ------------------------------------------------------------ parse */
  function parse(src) {
    const lines = src.replace(/^---[\s\S]*?\n---\s*\n/, '').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('%%'));
    const head = lines.shift() || '';
    if (/^sequenceDiagram/.test(head)) return parseSeq(lines);
    const m = /^(?:flowchart|graph)\s+(LR|RL|TB|TD|BT)/.exec(head);
    if (!m) return null;
    const g = { type: 'flow', dir: /LR|RL/.test(m[1]) ? 'LR' : 'TB', nodes: new Map(), edges: [], groups: [] };
    const NODE = /^([A-Za-z][\w]*)\s*(\(\("([^"]*)"\)\)|\(\["([^"]*)"\]\)|\["([^"]*)"\]|\{"([^"]*)"\}|\("([^"]*)"\))?/;
    const EDGE = /^(-\.\s*"([^"]*)"\s*\.->|--\s*"([^"]*)"\s*-->|--\s+([^">-][^>]*?)\s+-->|-\.->|-->|---)/;
    let group = null;
    for (const raw of lines) {
      const sg = /^subgraph\s+(\w+)(?:\s*\["([^"]*)"\])?/.exec(raw);
      if (sg) { group = { id: sg[1], label: sg[2] || sg[1], members: [] }; g.groups.push(group); continue; }
      if (raw === 'end') { group = null; continue; }
      if (/^(classDef|class|style|linkStyle|direction|click)\b/.test(raw)) continue;
      let s = raw, prev = null, pending = null;
      while (s.length) {
        const n = NODE.exec(s);
        if (!n) break;
        const id = n[1];
        let node = g.nodes.get(id);
        if (!node) { node = { id, label: id, shape: 'rect' }; g.nodes.set(id, node); }
        if (n[2]) {
          node.shape = n[3] != null ? 'circle' : n[4] != null ? 'pill' : n[6] != null ? 'decision' : 'rect';
          node.label = [n[3], n[4], n[5], n[6], n[7]].find(x => x != null);
        }
        if (group && !group.members.includes(id)) group.members.push(id);
        if (prev && pending) g.edges.push({ from: prev, to: id, ...pending });
        s = s.slice(n[0].length).trim();
        const e = EDGE.exec(s);
        if (!e) break;
        pending = { label: e[2] ?? e[3] ?? (e[4] ? e[4].trim() : ''), dotted: e[1].startsWith('-.'), arrow: e[1] !== '---' };
        prev = id;
        s = s.slice(e[0].length).trim();
      }
    }
    return g;
  }
  function parseSeq(lines) {
    const g = { type: 'seq', parts: [], rows: [] };
    for (const l of lines) {
      let m;
      if ((m = /^participant\s+(\w+)(?:\s+as\s+(.+))?$/.exec(l))) g.parts.push({ id: m[1], label: (m[2] || m[1]).trim() });
      else if ((m = /^Note over\s+[\w,\s]+:\s*(.+)$/.exec(l))) g.rows.push({ note: m[1] });
      else if ((m = /^(\w+)\s*--?>>?\s*(\w+)\s*:\s*(.+)$/.exec(l))) g.rows.push({ from: m[1], to: m[2], label: m[3] });
    }
    return g;
  }

  // Mermaid labels break lines for width; rebuild them as title, tag and sentences.
  const JOIN_NEXT = /^(and|or|with|to|for|of|the|a|an|in|on|plus|what)\b/;
  function label(raw) {
    let segs = String(raw).split(/<br\s*\/?>/i).map(s => s.trim()).filter(Boolean);
    let title = '', tag = '';
    const b = /^<b>(.*?)<\/b>\s*(.*)$/.exec(segs[0] || '');
    if (b) { title = b[1]; tag = b[2].replace(/^·\s*/, ''); segs = segs.slice(1); }
    else if (segs.length > 1) {
      const f = segs[0], nx = segs[1];
      const joins = /,$/.test(f) || /\b(and|or|to|of|the|a|with|for)$/.test(f) || JOIN_NEXT.test(nx) || !/\s/.test(nx);
      if (/:$/.test(f) || /^\d\s*·/.test(f) || (!joins && f.split(/\s+/).length <= 3 && /^[a-z]/.test(nx))) { title = f.replace(/:$/, ''); segs = segs.slice(1); }
    }
    const sub = [];
    for (const s of segs) {
      const last = sub.length - 1;
      if (last >= 0 && !/^[A-Z0-9'"‘“]/.test(s)) sub[last] += (sub[last].includes('·') && !/[,.]$/.test(sub[last]) ? ' · ' : ' ') + s;
      else sub.push(s);
    }
    if (!title && sub.length) title = sub.shift();
    if (!b && !sub.length) {
      const c = /^([A-Z][\w-]*(?: [\w-]+)?):\s+(.+)$/.exec(title);
      if (c) { title = c[1]; sub.push(c[2]); }
    }
    let num = '';
    const n = /^(\d+)\s*·\s*(.+)$/.exec(title);
    if (n) { num = n[1]; title = n[2]; }
    const clean = (s) => s.replace(/<[^>]+>/g, '');
    return { num, title: clean(title), tag: clean(tag), sub: sub.map(clean) };
  }

  /* ------------------------------------------------------------ layouts */
  // [col, row, colSpan, rowSpan]; route hints: 'below' | 'above' | two sides ('bl' = leave bottom, enter left).
  const LAYOUTS = {
    'D,DF,M,DS,V,DL,L': { pos: { D: [0, 0], DF: [1, 0], M: [2, 0], DS: [3, 0], V: [4, 0], DL: [5, 0], L: [6, 0] }, route: { 'V>M': 'below', 'L>DF': 'below' }, cls: 'sch--phases', minCol: 104, gaps: [28, 20] },
    'P,PO,DE,DV,DSC': { pos: { PO: [0, 0], DE: [0, 1], P: [1, 0, 1, 2], DV: [2, 0], DSC: [2, 1] }, cols: 'minmax(0,1fr) 168px minmax(0,1fr)', narrow: 'row' },
    'S,Q1,Q2,Q3,A1,A2,A3': { pos: { S: [0, 0, 1, 3], Q1: [1, 0], Q2: [1, 1], Q3: [1, 2], A1: [2, 0], A2: [2, 1], A3: [2, 2] }, narrow: 'row' },
    'Q0,FIX,Q1,UI,Q2,HY,CO': { pos: { Q0: [0, 0], FIX: [1, 0], Q1: [0, 1], UI: [1, 1], Q2: [0, 2], HY: [1, 2], CO: [1, 3] }, route: { 'Q2>CO': 'bl' }, narrow: 'row', max: 760 },
    'I,A,T,R,F': { pos: { I: [0, 0], A: [1, 0], T: [2, 0], R: [3, 0], F: [4, 0] } },
    'REQ,Z,C,MC,N': { pos: { REQ: [1, 0], Z: [1, 1], C: [0, 2], MC: [1, 2], N: [2, 2] }, route: { 'Z>C': 'bt', 'Z>MC': 'bt', 'Z>N': 'bt' }, narrow: 'row', max: 820 },
    'A,B,C,R,D,E,F,G,X': { pos: { A: [0, 0], B: [1, 0], C: [2, 0], D: [3, 0], E: [4, 0], R: [2, 1], F: [4, 1], X: [3, 2], G: [4, 2] }, route: { 'R>A': 'lb', 'G>A': 'below' }, order: ['A', 'B', 'C', 'R', 'D', 'E', 'F', 'G', 'X'], max: 1000, minCol: 108, gaps: [112, 96, 80] },
    'T,S,RS': { pos: { T: [0, 0], S: [1, 1], RS: [2, 2] }, max: 820 },
    'IN,RE,FU,AC,TR,RC': { pos: { IN: [0, 0], RE: [1, 0], FU: [2, 0], AC: [3, 0], RC: [0, 1], TR: [1, 1, 3, 1] }, narrow: 'row' },
    'R1,BS,R2,R3,R4,R5,AI': { pos: { R1: [0, 0], R2: [0, 1], R3: [0, 2], R4: [0, 3], R5: [0, 4], BS: [1, 0, 1, 5], AI: [2, 0, 1, 5] } },
    'P,TA,TBQ,FD,PR,G,BK,DL': { pos: { P: [1, 0], TA: [0, 1], TBQ: [2, 1], FD: [0, 2], PR: [2, 2], G: [1, 3], BK: [0, 4], DL: [2, 4] }, narrow: 'row' },
    'C,R1,R2,R3,CK,OK,NO': { pos: { C: [0, 0, 1, 3], R1: [1, 0], R2: [1, 1], R3: [1, 2], CK: [2, 0, 1, 3], OK: [3, 0], NO: [3, 2] } },
    'PR,Q1,BK,Q2,SHIP': { pos: { PR: [0, 0], Q1: [1, 0], Q2: [2, 0], SHIP: [3, 0], BK: [1, 1, 2, 1] }, narrow: 'row' },
    'P1,D1,D2,D3,D4,S1,S2,PKG,DEV,REL': { pos: { P1: [0, 1], D1: [0, 3], D2: [0, 4], D3: [0, 5], D4: [0, 6], S1: [0, 8], S2: [0, 9], PKG: [1, 0, 1, 10], DEV: [2, 0, 1, 10], REL: [3, 0, 1, 10] }, groups: { POg: [0, 0], DEg: [0, 2], DSg: [0, 7] } },
    'U,RV,E,B,PC,FW,RE': { pos: { U: [0, 0, 1, 4], RV: [1, 0, 1, 4], E: [2, 0], B: [2, 1], PC: [2, 2], FW: [2, 3], RE: [3, 0, 1, 2] }, route: { 'RE>U': 'above' } },
    'A1,A2,A3,A4,A5': { pos: { A1: [0, 0], A2: [1, 0], A3: [2, 0], A4: [3, 0], A5: [4, 0] }, cls: 'sch--phases' },
    'U,R,C,A,RC': { pos: { U: [0, 0], R: [1, 0], C: [2, 0], RC: [1, 1], A: [2, 1] }, route: { 'C>RC': 'bt', 'RC>U': 'lb' }, order: ['U', 'R', 'C', 'A', 'RC'], narrow: 'row', max: 900, cls: 'sch--turn', gaps: [112, 88, 64], minCol: 150 },
  };

  // Depth of each node along forward edges; edges into an ancestor are "back" (feedback loops).
  function analyse(g) {
    const ids = [...g.nodes.keys()];
    const out = new Map(ids.map(id => [id, []]));
    g.edges.forEach(e => out.get(e.from).push(e));
    const state = new Map(), back = new Set();
    const visit = (id) => {
      state.set(id, 1);
      for (const e of out.get(id)) {
        if (state.get(e.to) === 1) back.add(e);
        else if (!state.get(e.to)) visit(e.to);
      }
      state.set(id, 2);
    };
    const hasIn = new Set(g.edges.map(e => e.to));
    ids.filter(id => !hasIn.has(id)).forEach(id => { if (!state.get(id)) visit(id); });
    ids.forEach(id => { if (!state.get(id)) visit(id); });
    const level = new Map(ids.map(id => [id, 0]));
    for (let k = 0; k < ids.length; k++) {
      g.edges.forEach(e => { if (!back.has(e)) level.set(e.to, Math.max(level.get(e.to), level.get(e.from) + 1)); });
    }
    return { back, level };
  }

  function autoLayout(g, info) {
    const byRank = new Map();
    for (const id of g.nodes.keys()) {
      const r = info.level.get(id);
      if (!byRank.has(r)) byRank.set(r, []);
      byRank.get(r).push(id);
    }
    const pos = {};
    byRank.forEach((list, r) => list.forEach((id, i) => { pos[id] = g.dir === 'LR' ? [r, i] : [i, r]; }));
    return { pos };
  }

  /* ------------------------------------------------------------ player */
  // One clock per diagram: comets run along lines, nodes light as the pulse reaches them.
  function player(root, T) {
    const tracks = [], hits = [];
    let raf = 0, t0 = 0, lastT = 0, visible = false, paused = false, still = reduce();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sch-pause';
    btn.setAttribute('aria-label', 'Pause animation');
    btn.innerHTML = PAUSE;
    btn.addEventListener('click', () => {
      paused = !paused;
      btn.classList.toggle('is-paused', paused);
      btn.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
      sync();
    });
    if (!still) root.append(btn);
    const frame = (now) => {
      raf = 0;
      if (!t0) t0 = now;
      const t = ((now - t0) / 1000) % T;
      if (t < lastT) { // a full cycle just ended
        lastT = t;
        if (api.onWrap) api.onWrap(); // may restart the clock
        raf = requestAnimationFrame(frame);
        return;
      }
      lastT = t;
      for (const k of tracks) {
        if (k.off) { k.comet.style.opacity = '0'; if (k.base) k.base.classList.remove('is-lit'); continue; }
        const p = Math.max(0, Math.min(1, (t - k.start) / k.dur));
        const L = k.L || 0, c = Math.min(22, L * 0.3), e = k.ring ? p : p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        k.comet.style.strokeDasharray = `${c} ${Math.max(L + c, k.full || 0)}`;
        k.comet.style.strokeDashoffset = String(c - e * (L + c));
        k.comet.style.opacity = p > 0.04 && p < 0.96 ? '.55' : '0';
        if (k.base) k.base.classList.toggle('is-lit', t >= k.start + k.dur && t < T - 0.6);
      }
      for (const h of hits) h.el.classList.toggle('is-hit', !h.off && t >= h.at && t < (h.until ?? T - 0.6));
      if (api.onFrame) api.onFrame(t);
      raf = requestAnimationFrame(frame);
    };
    const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    const sync = () => { if (visible && !paused && !still) { if (!raf) raf = requestAnimationFrame(frame); } else stop(); };
    const io = new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; sync(); }, { rootMargin: '80px 0px' });
    io.observe(root);
    const api = {
      tracks, hits, onFrame: null, onWrap: null,
      restart() { t0 = 0; lastT = 0; },
      measure() { tracks.forEach(k => { try { k.L = k.comet.getTotalLength(); } catch { k.L = 0; } }); },
      destroy() { stop(); io.disconnect(); btn.remove(); },
    };
    return api;
  }

  /* ------------------------------------------------------------ flowchart */
  const STEP = 1.9, DUR = 2.0, LANE = 42;
  const SIDE_H = { l: 1, r: 1 };

  function pathD(raw, r = 10) {
    let pts = raw.filter((p, i) => i === 0 || Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]) > 0.5);
    pts = pts.filter((p, i) => i === 0 || i === pts.length - 1
      || !((Math.abs(pts[i - 1][0] - p[0]) < 0.5 && Math.abs(p[0] - pts[i + 1][0]) < 0.5) || (Math.abs(pts[i - 1][1] - p[1]) < 0.5 && Math.abs(p[1] - pts[i + 1][1]) < 0.5)));
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      const d1 = Math.hypot(x1 - x0, y1 - y0), d2 = Math.hypot(x2 - x1, y2 - y1);
      const rr = Math.min(r, d1 / 2, d2 / 2);
      d += ` L${(x1 + (x0 - x1) / d1 * rr).toFixed(1)},${(y1 + (y0 - y1) / d1 * rr).toFixed(1)} Q${x1.toFixed(1)},${y1.toFixed(1)} ${(x1 + (x2 - x1) / d2 * rr).toFixed(1)},${(y1 + (y2 - y1) / d2 * rr).toFixed(1)}`;
    }
    const l = pts[pts.length - 1];
    return { d: d + ` L${l[0].toFixed(1)},${l[1].toFixed(1)}`, pts };
  }

  function flow(fig, g, opts) {
    const info = analyse(g);
    const sig = [...g.nodes.keys()].join(',');
    const lay = LAYOUTS[sig] || autoLayout(g, info);
    const pos = lay.pos;
    const ids = [...g.nodes.keys()].filter(id => pos[id]);
    const cols = Math.max(...ids.map(id => pos[id][0] + (pos[id][2] || 1)));
    const groupOf = new Map();
    g.groups.forEach(gr => gr.members.forEach(m => groupOf.set(m, gr)));

    fig.classList.add('sch');
    if (lay.cls) fig.classList.add(lay.cls);
    fig.innerHTML = '';
    fig.setAttribute('role', 'group');
    const stage = document.createElement('div');
    stage.className = 'sch-stage';
    if (lay.max) stage.style.maxWidth = lay.max + 'px';
    const lines = svgEl('svg', { class: 'sch-lines', 'aria-hidden': 'true' }, stage);
    const defs = svgEl('defs', {}, lines);
    const mk = svgEl('marker', { id: `sch-a-${++uid}`, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse', markerUnits: 'userSpaceOnUse' }, defs);
    svgEl('path', { d: 'M1,1.5 L9,5 L1,8.5', class: 'sch-mk' }, mk);
    const grid = document.createElement('div');
    grid.className = 'sch-grid';
    stage.append(grid);
    const labels = document.createElement('div');
    labels.className = 'sch-elabels';
    stage.append(labels);
    fig.append(stage);

    const els = new Map();
    for (const id of ids) {
      const n = g.nodes.get(id), lb = label(n.label);
      const href = lb.num && opts.link ? opts.link(lb.num, lb.title) : null;
      const el = document.createElement(href ? 'a' : 'div');
      if (href) el.href = href;
      el.className = `sch-node sch-node--${n.shape}`;
      el.dataset.id = id;
      el.innerHTML = (lb.num ? `<span class="sch-num">${esc(lb.num.padStart(2, '0'))}</span>` : '')
        + `<span class="sch-t">${esc(lb.title)}${lb.tag ? ` <span class="sch-tag">${esc(lb.tag)}</span>` : ''}</span>`
        + lb.sub.map(s => `<span class="sch-s">${esc(s)}</span>`).join('');
      grid.append(el);
      els.set(id, el);
    }
    const glabels = new Map();
    g.groups.forEach(gr => {
      const el = document.createElement('span');
      el.className = 'sch-glabel';
      el.textContent = gr.label;
      grid.append(el);
      glabels.set(gr.id, el);
    });

    const edges = g.edges.filter(e => els.has(e.from) && els.has(e.to)).map(e => {
      const base = svgEl('path', { class: 'sch-e' + (e.dotted ? ' is-dotted' : '') + (info.back.has(e) ? ' is-back' : '') }, lines);
      if (e.arrow) base.setAttribute('marker-end', `url(#${mk.id})`);
      const comet = svgEl('path', { class: 'sch-c' }, lines);
      let lab = null;
      if (e.label) {
        lab = document.createElement('span');
        lab.className = 'sch-elabel';
        lab.textContent = e.label;
        labels.append(lab);
      }
      return { ...e, back: info.back.has(e), hint: (lay.route || {})[`${e.from}>${e.to}`], base, comet, lab };
    });
    const boxes = g.groups.map(gr => ({ gr, rect: svgEl('rect', { class: 'sch-group', rx: 14 }, lines) }));
    lines.prepend(defs);
    boxes.forEach(b => defs.after(b.rect));

    // Timing: forward edges by depth, feedback loops after the forward pass.
    const maxLevel = Math.max(0, ...ids.map(id => info.level.get(id)));
    let loopAt = (maxLevel + 1) * STEP;
    edges.forEach(e => {
      if (e.back) { e.start = loopAt; loopAt += STEP + 0.3; } else e.start = info.level.get(e.from) * STEP;
    });
    const real = player(fig, Math.max(loopAt, (maxLevel + 1) * STEP) + 5);
    edges.forEach(e => real.tracks.push({ comet: e.comet, base: e.base, start: e.start, dur: DUR }));
    ids.forEach(id => {
      const ins = edges.filter(e => e.to === id && !e.back);
      const at = ins.length ? Math.min(...ins.map(e => e.start + DUR)) : 0;
      real.hits.push({ el: els.get(id), at, until: at + 3, node: id });
    });
    edges.filter(e => e.back).forEach(e => real.hits.push({ el: els.get(e.to), at: e.start + DUR, until: e.start + DUR + 2.4, edge: e }));

    // Hover: light every line through a node.
    const focus = (id) => {
      fig.classList.toggle('has-focus', !!id);
      els.forEach((el, k) => el.classList.toggle('is-focus', k === id || edges.some(e => (e.from === id && e.to === k) || (e.to === id && e.from === k))));
      edges.forEach(e => e.base.classList.toggle('is-focus', !!id && (e.from === id || e.to === id)));
    };
    els.forEach((el, id) => {
      el.addEventListener('pointerenter', () => focus(id));
      el.addEventListener('pointerleave', () => focus(null));
      if (el.tagName === 'A') { el.addEventListener('focus', () => focus(id)); el.addEventListener('blur', () => focus(null)); }
    });

    let mode = '';
    const order = (() => {
      const items = [...ids.map(id => ({ id, p: pos[id] })), ...Object.entries(lay.groups || {}).map(([gid, p]) => ({ gid, p }))];
      if (lay.order) return lay.order.map(id => items.find(it => it.id === id)).filter(Boolean);
      const byRow = (lay.narrow || (g.dir === 'LR' ? 'col' : 'row')) === 'row';
      return items.sort((a, b) => byRow ? (a.p[1] - b.p[1] || a.p[0] - b.p[0]) : (a.p[0] - b.p[0] || a.p[1] - b.p[1]));
    })();
    // Fan-in and fan-out sides are drawn as one bus (see planWide), so no node needs to grow taller for its lines.
    const labeled = edges.some(e => e.lab);

    function place(narrow) {
      grid.style.gridTemplateColumns = narrow ? '1fr' : (lay.cols || `repeat(${cols}, minmax(0, 1fr))`);
      order.forEach((it, i) => {
        const el = it.id ? els.get(it.id) : glabels.get(it.gid);
        if (!el) return;
        const p = it.p;
        el.style.gridColumn = narrow ? '1' : `${p[0] + 1} / span ${p[2] || 1}`;
        el.style.gridRow = narrow ? String(i + 1) : `${p[1] + 1} / span ${p[3] || 1}`;
      });
      els.forEach(el => { el.style.minHeight = ''; el.classList.remove('is-tall'); });
      glabels.forEach((el, gid) => { if (!lay.groups || !lay.groups[gid]) el.hidden = true; });
    }

    // Wide layout: each side of a box that several lines meet gets one port per line, and the lines
    // turn at their own distance from that side, so no two lines share a stretch or an arrowhead.
    function planWide(edges, R, below, above) {
      const horiz = (x) => x === 'l' || x === 'r';
      const overlap = (a, b, v) => v ? Math.min(a.b, b.b) - Math.max(a.t, b.t) : Math.min(a.r, b.r) - Math.max(a.l, b.l);
      edges.forEach(e => {
        const S = R.get(e.from), Tn = R.get(e.to);
        e.S = S; e.Tn = Tn; e.r0 = e.r1 = -1;
        if (e.lane === 'below') { e.s0 = 'b'; e.s1 = 'b'; }
        else if (e.lane === 'above') { e.s0 = 't'; e.s1 = 't'; }
        else if (e.hint && e.hint.length === 2) { e.s0 = e.hint[0]; e.s1 = e.hint[1]; }
        else {
          const vOver = overlap(S, Tn, true);
          const right = Tn.l >= S.r - 1, left = Tn.r <= S.l + 1, down = Tn.t >= S.b - 1, up = Tn.b <= S.t + 1;
          const sides = right && (vOver > 8 || g.dir === 'LR' || !down) ? ['r', 'l']
            : left && (vOver > 8 || g.dir === 'LR' || !down) ? ['l', 'r']
            : down ? ['b', 't'] : up ? ['t', 'b'] : right ? ['r', 'l'] : ['l', 'r'];
          [e.s0, e.s1] = sides;
        }
      });
      const bundles = new Map();
      edges.forEach(e => [[e.from, e.s0, 0], [e.to, e.s1, 1]].forEach(([id, side, end]) => {
        const key = id + ':' + side;
        if (!bundles.has(key)) bundles.set(key, []);
        bundles.get(key).push({ e, end, side, own: end ? e.Tn : e.S, far: end ? e.S : e.Tn });
      }));
      const portAt = (side, own, c) => side === 'r' ? [own.r, c] : side === 'l' ? [own.l, c] : side === 'b' ? [c, own.b] : [c, own.t];
      bundles.forEach(list => {
        const { side, own } = list[0], axis = horiz(side) ? 'cy' : 'cx';
        // Several lines on one side share one port and one bus: a single arrowhead, no lines side by side.
        if (list.length > 1 && !list.some(m => m.e.lane)) {
          list.forEach(m => { m.e['p' + m.end] = portAt(side, own, own[axis]); m.e['bus' + m.end] = true; });
          return;
        }
        if (list.length === 1) {
          const m = list[0], e = m.e;
          const v = horiz(side), ov = overlap(e.S, e.Tn, v);
          const mid = ov > 8 && !e.lane ? (v ? (Math.max(e.S.t, e.Tn.t) + Math.min(e.S.b, e.Tn.b)) / 2 : (Math.max(e.S.l, e.Tn.l) + Math.min(e.S.r, e.Tn.r)) / 2) : own[axis];
          e['p' + m.end] = portAt(side, own, mid);
          return;
        }
        // Lines that run out to a lane leave the other lines' ports on the side they bend towards.
        const lean = list.filter(m => !m.e.lane).reduce((a, m) => a + Math.sign(m.far[axis] - own[axis]), 0);
        const key = (m) => m.e.lane ? (lean > 0 ? -1e9 : 1e9) : m.far[axis];
        list.sort((a, b) => key(a) - key(b));
        const lo = horiz(side) ? own.t : own.l, hi = horiz(side) ? own.b : own.r;
        const pad = Math.min(14, (hi - lo) * 0.18);
        list.forEach((m, i) => { m.e['p' + m.end] = portAt(side, own, lo + pad + (i + 0.5) * (hi - lo - 2 * pad) / list.length); m.e['b' + m.end] = true; });
      });
      // A line that meets a shared side from a box of its own lines up with its port when it can, so it runs straight.
      edges.forEach(e => [0, 1].forEach(end => {
        if (e['b' + end] || !e['b' + (1 - end)] || e.lane) return;
        const side = end ? e.s1 : e.s0, far = end ? e.s0 : e.s1;
        if (horiz(side) !== horiz(far)) return;
        const own = end ? e.Tn : e.S, v = horiz(side) ? 1 : 0;
        const lo = (v ? own.t : own.l) + 8, hi = (v ? own.b : own.r) - 8;
        e['p' + end] = portAt(side, own, Math.min(hi, Math.max(lo, e['p' + (1 - end)][v])));
      }));
      // The line with the longest run to its far port turns closest to the shared side; nested, they never cross.
      bundles.forEach(list => {
        if (list.length < 2) return;
        const v = horiz(list[0].side) ? 1 : 0;
        [-1, 1].forEach(sign => {
          list.filter(m => !m.e.lane && Math.sign(m.e['p' + (1 - m.end)][v] - m.e['p' + m.end][v]) === sign)
            .sort((a, b) => Math.abs(b.e['p' + (1 - b.end)][v] - b.e['p' + b.end][v]) - Math.abs(a.e['p' + (1 - a.end)][v] - a.e['p' + a.end][v]))
            .forEach((m, i) => { m.e['r' + m.end] = i; });
        });
      });
      edges.forEach(e => {
        const { S, Tn, s0, s1, p0, p1 } = e, TURN = 24, STEP_T = 10, BUS = 36;
        if (e.lane) {
          const y = e.lane === 'below' ? below + 22 + e.k * LANE : above - 22 - e.k * LANE;
          e.pts = [p0, [p0[0], y], [p1[0], y], p1];
        } else if (horiz(s0) && horiz(s1)) {
          let x;
          if (s0 === s1) x = s0 === 'r' ? Math.max(p0[0], p1[0]) + 26 : Math.min(p0[0], p1[0]) - 26;
          else if (e.bus0 && e.bus1) x = (p0[0] + p1[0]) / 2;
          else if (e.bus1) x = s1 === 'l' ? Tn.l - BUS : Tn.r + BUS;
          else if (e.bus0) x = s0 === 'r' ? S.r + BUS : S.l - BUS;
          else if (e.r1 >= 0) x = s1 === 'l' ? Tn.l - TURN - e.r1 * STEP_T : Tn.r + TURN + e.r1 * STEP_T;
          else if (e.r0 >= 0) x = s0 === 'r' ? S.r + TURN + e.r0 * STEP_T : S.l - TURN - e.r0 * STEP_T;
          else x = (p0[0] + p1[0]) / 2;
          e.pts = [p0, [x, p0[1]], [x, p1[1]], p1];
        } else if (!horiz(s0) && !horiz(s1)) {
          let y;
          if (s0 === s1) y = s0 === 'b' ? Math.max(p0[1], p1[1]) + 26 : Math.min(p0[1], p1[1]) - 26;
          else if (e.bus0 && e.bus1) y = (p0[1] + p1[1]) / 2;
          else if (e.bus1) y = s1 === 't' ? Tn.t - BUS : Tn.b + BUS;
          else if (e.bus0) y = s0 === 'b' ? S.b + BUS : S.t - BUS;
          else if (e.r1 >= 0) y = s1 === 't' ? Tn.t - TURN - e.r1 * STEP_T : Tn.b + TURN + e.r1 * STEP_T;
          else if (e.r0 >= 0) y = s0 === 'b' ? S.b + TURN + e.r0 * STEP_T : S.t - TURN - e.r0 * STEP_T;
          else y = (p0[1] + p1[1]) / 2;
          e.pts = [p0, [p0[0], y], [p1[0], y], p1];
        } else if (horiz(s0)) e.pts = [p0, [p1[0], p0[1]], p1];
        else e.pts = [p0, [p0[0], p1[1]], p1];
      });
    }

    // The pill sits on a straight run long enough to hold it clear of both boxes; else beside a vertical run, else above the longest.
    const POS = ['is-beside', 'is-above', 'is-lane', 'is-lane-r', 'is-lane-l'];
    function placeLabel(e, clean) {
      const lab = e.lab;
      lab.classList.remove(...POS);
      lab.style.maxWidth = '';
      const need = lab.offsetWidth + 18;
      const segs = clean.slice(1).map((b, i) => { const a = clean[i]; return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]), h: Math.abs(a[1] - b[1]) < 1, v: Math.abs(a[0] - b[0]) < 1 }; });
      const longest = (f) => segs.filter(f).reduce((m, x) => (!m || x.len >= m.len ? x : m), null);
      let seg = longest(x => x.h && x.len >= need), how = 'on';
      if (!seg) seg = longest(x => x.v && x.len >= 46);
      if (!seg) { seg = longest(x => x.v && x.len >= 30); how = 'beside'; }
      if (!seg) { seg = longest(() => true); how = 'above'; }
      if (!seg) return;
      if (how !== 'on') lab.classList.add('is-' + how);
      // On a vertical run the pill rides clear of the shared bus: later after a fan-out, earlier before a fan-in.
      const f = how === 'on' && seg.v ? (e.bus0 ? 0.62 : e.bus1 ? 0.38 : 0.5) : 0.5;
      lab.style.left = (seg.a[0] + (seg.b[0] - seg.a[0]) * f) + 'px';
      lab.style.top = (seg.a[1] + (seg.b[1] - seg.a[1]) * f) + 'px';
    }

    // Narrow stack: a pill for a line that runs down the gutter sits level, in the gap between two boxes, with the line ending in it.
    // It never turns on its side and keeps clear of the arrows that run down the middle.
    function placeLaneLabel(e, laneX, seq, idx, R, used) {
      const lab = e.lab, a = idx.get(e.from), b = idx.get(e.to), lo = Math.min(a, b), hi = Math.max(a, b);
      const mid = (lo + hi - 1) / 2, gaps = [];
      for (let j = lo; j < hi; j++) gaps.push(j);
      gaps.sort((p, q) => (used.get(p) || 0) - (used.get(q) || 0) || Math.abs(p - mid) - Math.abs(q - mid));
      const j = gaps[0];
      used.set(j, (used.get(j) || 0) + 1);
      const A = R.get(seq[j]), B = R.get(seq[j + 1]), cx = A.cx, right = e.lane === 'right';
      const edge = right ? laneX + 10 : laneX - 10;
      const room = right ? edge - (cx + 14) : (cx - 14) - edge;
      lab.classList.remove(...POS);
      lab.classList.add('is-lane', right ? 'is-lane-r' : 'is-lane-l');
      lab.style.maxWidth = Math.max(96, room) + 'px';
      lab.style.left = edge + 'px';
      lab.style.top = ((A.b + B.t) / 2) + 'px';
    }

    function draw() {
      const W = stage.clientWidth;
      if (!W) return;   // hidden (a slide that is not showing): nothing to measure, drawn again when it shows
      const minCol = lay.minCol || 120;
      const gaps = lay.gaps || (lay.cls ? [32] : labeled ? [144, 120, 96] : [88, 72, 56]);
      const gx = gaps.find(x => W >= cols * minCol + (cols - 1) * x);
      const narrow = gx == null || W < 420;
      grid.style.setProperty('--gx', (gx || 28) + 'px');
      grid.style.setProperty('--gy', (narrow ? (labeled ? 68 : 36) : labeled ? 96 : 56) + 'px');
      const m = narrow ? 'narrow' : 'wide';
      if (m !== mode) { mode = m; fig.classList.toggle('is-narrow', narrow); place(narrow); }
      const o = stage.getBoundingClientRect();
      const R = new Map([...els].map(([id, el]) => {
        const r = el.getBoundingClientRect();
        const b = { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top };
        b.cx = (b.l + b.r) / 2; b.cy = (b.t + b.b) / 2;
        return [id, b];
      }));
      const seq = order.filter(x => x.id).map(x => x.id);
      const idx = new Map(seq.map((id, i) => [id, i]));
      const usedGaps = new Map();
      const lanes = { below: 0, above: 0, left: 0, right: 0 };
      const gutter = { l: 0, r: 0 };
      if (narrow) {
        edges.forEach(e => {
          const a = idx.get(e.from), b = idx.get(e.to);
          const adjacent = b === a + 1;
          e.lane = adjacent ? null : (b > a ? 'left' : 'right');
          if (e.lane) e.k = lanes[e.lane]++;
        });
        gutter.l = lanes.left ? 40 + lanes.left * 16 : 0;
        gutter.r = lanes.right ? 40 + lanes.right * 16 : 0;
      } else edges.forEach(e => { e.lane = e.hint === 'below' || e.hint === 'above' ? e.hint : null; if (e.lane) e.k = lanes[e.lane]++; });
      stage.style.paddingLeft = gutter.l + 'px';
      stage.style.paddingRight = gutter.r + 'px';
      stage.style.paddingBottom = lanes.below ? `${30 + lanes.below * LANE}px` : '';
      stage.style.paddingTop = lanes.above ? `${30 + lanes.above * LANE}px` : '';
      // Padding moved the nodes: measure again.
      const o2 = stage.getBoundingClientRect();
      els.forEach((el, id) => {
        const r = el.getBoundingClientRect();
        const b = { l: r.left - o2.left, r: r.right - o2.left, t: r.top - o2.top, b: r.bottom - o2.top };
        b.cx = (b.l + b.r) / 2; b.cy = (b.t + b.b) / 2;
        R.set(id, b);
      });
      const H = stage.clientHeight, Wf = stage.clientWidth;
      lines.setAttribute('width', Wf);
      lines.setAttribute('height', H);
      lines.setAttribute('viewBox', `0 0 ${Wf} ${H}`);

      boxes.forEach(({ gr, rect }) => {
        const members = gr.members.map(id => R.get(id)).filter(Boolean);
        const lab = glabels.get(gr.id);
        if (narrow || !members.length || !lab || lab.hidden) { rect.setAttribute('width', 0); return; }
        const lr = lab.getBoundingClientRect();
        const all = [...members, { l: lr.left - o2.left, r: lr.right - o2.left, t: lr.top - o2.top, b: lr.bottom - o2.top }];
        const x = Math.min(...all.map(b => b.l)) - 8, y = Math.min(...all.map(b => b.t)) - 6;
        rect.setAttribute('x', x); rect.setAttribute('y', y);
        rect.setAttribute('width', Math.max(...all.map(b => b.r)) + 8 - x);
        rect.setAttribute('height', Math.max(...all.map(b => b.b)) + 8 - y);
      });

      const below = Math.max(...[...R.values()].map(b => b.b)), above = Math.min(...[...R.values()].map(b => b.t));
      if (!narrow) planWide(edges, R, below, above);
      edges.forEach(e => {
        const S = R.get(e.from), Tn = R.get(e.to);
        let pts, laneX = 0;
        if (!narrow) pts = e.pts;
        else if (!e.lane) pts = [[S.cx, S.b], [Tn.cx, Tn.t]];
        else if (e.lane === 'left') { laneX = gutter.l - 22 - e.k * 16; pts = [[S.l, S.cy], [laneX, S.cy], [laneX, Tn.cy], [Tn.l, Tn.cy]]; }
        else { laneX = Wf - gutter.r + 22 + e.k * 16; pts = [[S.r, S.cy], [laneX, S.cy], [laneX, Tn.cy], [Tn.r, Tn.cy]]; }
        const { d, pts: clean } = pathD(pts);
        e.base.setAttribute('d', d);
        e.comet.setAttribute('d', d);
        if (e.lab) { if (narrow && e.lane) placeLaneLabel(e, laneX, seq, idx, R, usedGaps); else placeLabel(e, clean); }
      });
      real.measure();
    }

    // A route (node ids) keeps its lines and boxes lit and dims the rest; the pulse restarts along it.
    function setRoute(route) {
      const on = route ? new Set(route) : null;
      edges.forEach((e, i) => {
        e.off = !!on && !(on.has(e.from) && on.has(e.to));
        real.tracks[i].off = e.off;
        e.base.classList.toggle('is-off', e.off);
      });
      real.hits.forEach(h => { h.off = h.edge ? h.edge.off : !!on && !on.has(h.node); });
      real.restart();
    }
    // Cycle through routes, switching only when a full pulse has finished.
    function cycle(routes) {
      let i = 0;
      setRoute(routes[0]);
      real.onWrap = () => { i = (i + 1) % routes.length; setRoute(routes[i]); };
    }
    const ro = new ResizeObserver(() => draw());
    ro.observe(stage);
    ro.observe(grid);
    fig.setAttribute('aria-label', 'Diagram: ' + ids.map(id => label(g.nodes.get(id).label).title).join(', '));
    return { setRoute, cycle, destroy() { ro.disconnect(); real.destroy(); } };
  }
  let uid = 0;

  /* ------------------------------------------------------------ sequence */
  function seq(fig, g) {
    const n = g.parts.length;
    const col = new Map(g.parts.map((p, i) => [p.id, i]));
    fig.classList.add('sch', 'sch--seq');
    fig.setAttribute('role', 'group');
    fig.setAttribute('aria-label', 'Diagram: who hands what to whom, phase by phase');
    fig.innerHTML = `<div class="sq" style="--n:${n}">
      <div class="sq-head">${g.parts.map(p => `<span class="sq-part">${esc(p.label)}</span>`).join('')}</div>
      <div class="sq-body">
        ${g.parts.map((_, i) => `<span class="sq-life" style="--i:${i}" aria-hidden="true"></span>`).join('')}
        <ol class="sq-rows">${g.rows.map(r => {
          if (r.note) return `<li class="sq-note">${esc(r.note).replace(/(\d)\s*·\s*/g, (_, d) => `<span class="sch-num">${d.padStart(2, '0')}</span> `)}</li>`;
          const a = col.get(r.from), b = col.get(r.to);
          if (a == null || b == null) return '';
          const lo = Math.min(a, b), hi = Math.max(a, b);
          const self = a === b;
          return `<li class="sq-msg${self ? ' is-self' : ''}" style="--a:${a};--b:${b};--lo:${lo};--hi:${hi}">
            <span class="sq-who" aria-hidden="true"><b>${esc(r.from)}</b>${self ? '' : ` → <b>${esc(r.to)}</b>`}</span>
            <span class="sq-label"><span class="visually-hidden">${esc(g.parts[a].label)}${self ? '' : ' to ' + esc(g.parts[b].label)}: </span>${esc(r.label)}</span>
            ${self ? '' : `<svg class="sq-arrow" aria-hidden="true"><line class="sch-e" /><line class="sch-c" /></svg>`}
          </li>`;
        }).join('')}</ol>
      </div></div>`;
    const rows = [...fig.querySelectorAll('.sq-rows > li')];
    const STEPQ = 1.4;
    const pl = player(fig, rows.length * STEPQ + 4);
    rows.forEach((li, i) => {
      pl.hits.push({ el: li, at: i * STEPQ, until: i * STEPQ + (li.classList.contains('sq-note') ? 3 : 2.4) });
      const c = li.querySelector('.sch-c');
      if (c) pl.tracks.push({ comet: c, base: li.querySelector('.sch-e'), start: i * STEPQ, dur: 1.5 });
    });
    const draw = () => {
      fig.querySelectorAll('.sq-msg:not(.is-self)').forEach(li => {
        const s = li.querySelector('svg'), w = li.clientWidth;
        const a = +li.style.getPropertyValue('--a'), b = +li.style.getPropertyValue('--b');
        const x1 = (a + 0.5) / n * w, x2 = (b + 0.5) / n * w, dir = Math.sign(x2 - x1);
        s.setAttribute('width', w);
        s.setAttribute('viewBox', `0 0 ${w} 12`);
        s.querySelectorAll('line').forEach(l => { l.setAttribute('x1', x1 + dir * 4); l.setAttribute('x2', x2 - dir * 6); l.setAttribute('y1', 6); l.setAttribute('y2', 6); });
        let mkr = s.querySelector('path');
        if (!mkr) mkr = svgEl('path', { class: 'sq-tip' }, s);
        mkr.setAttribute('d', `M${x2 - dir * 11},2 L${x2 - dir * 5},6 L${x2 - dir * 11},10`);
      });
      pl.measure();
    };
    const ro = new ResizeObserver(draw);
    ro.observe(fig);
    return { destroy() { ro.disconnect(); pl.destroy(); } };
  }

  /* ------------------------------------------------------------ public: diagrams */
  const live = new Set();
  function mount(fig, src, opts = {}) {
    let g = null;
    try { g = parse(src); } catch { g = null; }
    if (!g || (g.type === 'flow' && !g.nodes.size) || (g.type === 'seq' && !g.rows.length)) {
      fig.innerHTML = `<pre><code>${esc(src)}</code></pre>`;
      return null;
    }
    const inst = g.type === 'seq' ? seq(fig, g) : flow(fig, g, opts);
    inst.fig = fig;
    live.add(inst);
    return inst;
  }
  function sweep() { live.forEach(i => { if (!i.fig.isConnected) { i.destroy(); live.delete(i); } }); }

  /* ------------------------------------------------------------ public: Home lifecycle loop */
  // phases: [{ num, title, question, href }]; loops: [[fromNum, toNum, label]]
  function loop(el, phases, loops) {
    const n = phases.length, C = 280, R = 196;
    const ang = (i) => -Math.PI / 2 + i * 2 * Math.PI / n;
    const at = (i, r = R) => [C + r * Math.cos(ang(i)), C + r * Math.sin(ang(i))];
    const idx = (num) => phases.findIndex(p => String(p.num) === String(num));
    const chords = loops.map(([a, b, text]) => {
      const i = idx(a), j = idx(b);
      if (i < 0 || j < 0) return null;
      const [x1, y1] = at(i, R - 14), [x2, y2] = at(j, R - 14);
      const mid = (ang(i) + ang(j)) / 2, k = R * 0.28;
      return { i, j, text, d: `M${x1.toFixed(1)},${y1.toFixed(1)} Q${(C + k * Math.cos(mid)).toFixed(1)},${(C + k * Math.sin(mid)).toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}` };
    }).filter(Boolean);
    const ringD = `M${C},${C - R} A${R},${R} 0 1 1 ${C - 0.01},${C - R} Z`;
    el.classList.add('hl');
    el.innerHTML = `
      <svg class="hl-svg" viewBox="0 0 560 560" aria-hidden="true">
        <circle class="hl-ticks" cx="${C}" cy="${C}" r="${R + 34}" />
        <path class="hl-ring" d="${ringD}" />
        ${chords.map((c, k) => `<path id="hl-ch-${k}" class="hl-chord" d="${c.d}" /><path class="hl-chord-c" d="${c.d}" />`).join('')}
        <path class="hl-comet" d="${ringD}" />
        ${phases.map((_, i) => { const [x, y] = at(i); return `<g class="hl-dot" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle class="hl-halo" r="15" /><circle class="hl-pt" r="6.5" /></g>`; }).join('')}
      </svg>
      <ol class="hl-labels">${phases.map((p, i) => {
        const [x, y] = at(i, R + 30), c = Math.cos(ang(i));
        const side = c > 0.25 ? 'r' : c < -0.25 ? 'l' : (Math.sin(ang(i)) < 0 ? 't' : 'b');
        return `<li class="hl-label" data-side="${side}" style="left:${(x / 5.6).toFixed(2)}%;top:${(y / 5.6).toFixed(2)}%"><a href="${esc(p.href)}"><span class="hl-n">${String(p.num).padStart(2, '0')}</span>${esc(p.title)}</a></li>`;
      }).join('')}</ol>
      <div class="hl-core" aria-hidden="true">
        <span class="hl-core-n">0${n}</span>
        <span class="hl-core-t">phases</span>
        <span class="hl-core-q">${loops.length ? `${loops.length} feedback loops` : ''}</span>
      </div>`;
    const ring = el.querySelector('.hl-comet'), dots = [...el.querySelectorAll('.hl-dot')], labs = [...el.querySelectorAll('.hl-label')];
    const chordEls = [...el.querySelectorAll('.hl-chord-c')], chordBase = [...el.querySelectorAll('.hl-chord')];
    const coreN = el.querySelector('.hl-core-n'), coreT = el.querySelector('.hl-core-t'), coreQ = el.querySelector('.hl-core-q');
    if (reduce()) { el.classList.add('is-still'); return null; }
    const HOP = 1.5, circ = 2 * Math.PI * R;
    const chordAt = chords.map(c => (c.i + 0.1) * HOP + 0.2);
    const T = (n - 1) * HOP + 4;
    const pl = player(el, T);
    pl.tracks.push({ comet: ring, start: 0, dur: (n - 1) * HOP, ring: true });
    chords.forEach((c, k) => pl.tracks.push({ comet: chordEls[k], base: chordBase[k], start: chordAt[k], dur: 1.9 }));
    dots.forEach((d, i) => pl.hits.push({ el: d, at: i * HOP }));
    labs.forEach((d, i) => pl.hits.push({ el: d, at: i * HOP, until: (i + 1) * HOP }));
    // The ring comet runs only the arc from the first phase to the last, so override its length.
    pl.measure();
    pl.tracks[0].L = circ * (n - 1) / n;
    pl.tracks[0].full = circ;
    let shown = -1;
    pl.onFrame = () => {
      const cur = labs.findIndex(l => l.classList.contains('is-hit'));
      if (cur === shown || cur < 0) return;
      shown = cur;
      coreN.textContent = String(phases[cur].num).padStart(2, '0');
      coreT.textContent = phases[cur].title;
      coreQ.textContent = phases[cur].question || '';
    };
    const inst = { fig: el, destroy() { pl.destroy(); } };
    live.add(inst);
    return inst;
  }

  window.Schemes = { mount, sweep, loop, parse, label };
})();
