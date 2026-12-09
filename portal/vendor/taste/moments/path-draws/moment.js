/*
  path-draws - the seven phases sit on one line that draws itself from the first to the last as the list
  crosses the screen; each phase lights when the line reaches it. Scrubbed to the scrollbar (it runs back
  when the visitor scrolls up). The list keeps its natural layout: a row on a wide screen, a column on
  a narrow one, and the line follows the dots either way.

    <section data-moment="path-draws">
      <ol class="pd-steps"><li class="pd-step"><a><span class="pd-dot">1</span> ...</a></li> ...</ol>
    </section>

  Reduced motion, no script, a failed module: the whole line drawn and every phase lit.
*/
export const phone = true;
export default function (root, opts, lib) {
  const list = root.querySelector('.pd-steps');
  const steps = [...root.querySelectorAll('.pd-step')];
  if (!list || steps.length < 2) return {};
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, parent) => {
    const e = document.createElementNS(NS, tag);
    e.setAttribute('class', cls);
    parent.append(e);
    return e;
  };
  const svg = el('svg', 'pd-svg', list);
  svg.setAttribute('aria-hidden', 'true');
  const track = el('path', 'pd-track', svg), draw = el('path', 'pd-draw', svg), head = el('circle', 'pd-head', svg);
  [track, draw].forEach(p => p.setAttribute('pathLength', '1'));
  head.setAttribute('r', '5');

  let pts = [], marks = [], flat = true, last = 0;

  const measure = () => {
    const o = list.getBoundingClientRect();
    pts = steps.map(s => {
      const r = s.querySelector('.pd-dot').getBoundingClientRect();
      return [r.left + r.width / 2 - o.left, r.top + r.height / 2 - o.top];
    });
    const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
    const total = seg.reduce((a, b) => a + b, 0) || 1;
    let run = 0;
    marks = [0, ...seg.map(d => (run += d) / total)];
    flat = Math.abs(pts[pts.length - 1][1] - pts[0][1]) < 4;
    svg.setAttribute('width', o.width);
    svg.setAttribute('height', o.height);
    svg.setAttribute('viewBox', `0 0 ${o.width} ${o.height}`);
    const d = 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join(' L');
    track.setAttribute('d', d);
    draw.setAttribute('d', d);
  };

  const at = (t) => {
    let i = marks.findIndex((m, k) => k > 0 && t <= m);
    if (i < 1) i = marks.length - 1;
    const span = marks[i] - marks[i - 1] || 1, u = lib.clamp((t - marks[i - 1]) / span);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u];
  };

  const apply = (t) => {
    last = t;
    draw.style.strokeDashoffset = String(1 - t);
    const [x, y] = at(t);
    head.setAttribute('cx', x.toFixed(1));
    head.setAttribute('cy', y.toFixed(1));
    head.style.opacity = t > 0 && t < 1 ? '1' : '0';
    steps.forEach((s, i) => s.classList.toggle('is-on', i === 0 ? t > 0 : t >= marks[i] - 0.001));
  };

  measure();
  if (lib.reduced()) { root.classList.add('is-done'); apply(1); head.style.opacity = '0'; return { destroy: () => svg.remove() }; }

  root.classList.add('is-live');
  const progress = (r) => {
    const vh = innerHeight;
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) return 1;   // page bottom: nothing further to scroll to
    return flat
      ? lib.clamp((vh * 0.8 - r.top) / (vh * 0.4))
      : lib.clamp((vh * 0.62 - (r.top + pts[0][1])) / Math.max(1, pts[pts.length - 1][1] - pts[0][1]));
  };
  const s = lib.scrub(list, (p, r) => apply(progress(r)), { mode: 'view' });
  const ro = new ResizeObserver(() => { measure(); apply(last); s.update(); });
  ro.observe(list);
  return {
    destroy() {
      s.destroy();
      ro.disconnect();
      svg.remove();
      root.classList.remove('is-live');
      steps.forEach(x => x.classList.remove('is-on'));
    },
  };
}
