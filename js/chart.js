// One line over time, with a crosshair. The numbers behind it are always in a table or list on the same page.
import { h, svg, dayText } from './ui.js';
import { fromIso } from './coach.js';
/** points: [{d, y, label}] oldest first. lines: [[y, text]] to label on the left. */
export function chart(points, { min, max, lines, title, step = false }) {
  const W = 600, H = 190, L = 44, Rr = 14, T = 12, B = 26, t = points.map(p => +fromIso(p.d)), span = t.at(-1) - t[0] || 1;
  const X = i => L + (W - L - Rr) * (points.length === 1 ? 0.5 : (t[i] - t[0]) / span), Y = v => T + (H - T - B) * (1 - (v - min) / (max - min || 1));
  const path = points.map((p, i) => `${i ? (step ? `H${X(i)}V` : `L${X(i)},`) : `M${X(i)},`}${Y(p.y)}`).join('');
  const hair = svg('line', { y1: T, y2: H - B, class: 'hair', visibility: 'hidden' }), dot = svg('circle', { r: 5, class: 'dot', cx: X(points.length - 1), cy: Y(points.at(-1).y) }), tip = h('div.tip', { hidden: true });
  const text = (x, y, s, a) => { const el = svg('text', { x, y, 'text-anchor': a }); el.textContent = s; return el; };
  const date = d => dayText(fromIso(d), { day: 'numeric', month: 'short' });
  let at = points.length - 1;
  const show = i => { at = i; hair.setAttribute('visibility', 'visible'); for (const a of ['x1', 'x2']) hair.setAttribute(a, X(i)); dot.setAttribute('cx', X(i)); dot.setAttribute('cy', Y(points[i].y));
    tip.hidden = false; tip.replaceChildren(h('b', points[i].label), h('span', date(points[i].d))); tip.style.left = `${Math.max(14, Math.min(86, X(i) / W * 100))}%`; };
  const hide = () => { tip.hidden = true; hair.setAttribute('visibility', 'hidden'); at = points.length - 1; dot.setAttribute('cx', X(at)); dot.setAttribute('cy', Y(points[at].y)); };
  const box = h('figure.chart', { tabindex: '0', role: 'img', 'aria-label': `${title}. Latest: ${points.at(-1).label}.`, onpointermove: e => { const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W; let best = 0; for (let i = 1; i < points.length; i++) if (Math.abs(X(i) - x) < Math.abs(X(best) - x)) best = i; show(best); }, onpointerleave: hide, onblur: hide, onfocus: () => show(at),
    onkeydown: e => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); show(Math.max(0, Math.min(points.length - 1, at + by))); } } },
  svg('svg', { viewBox: `0 0 ${W} ${H}` }, lines.map(([y, s]) => svg('g', {}, svg('line', { x1: L, x2: W - Rr, y1: Y(y), y2: Y(y), class: 'grid' }), text(L - 8, Y(y) + 5, s, 'end'))), text(X(0), H - 5, date(points[0].d), points.length === 1 ? 'middle' : 'start'), points.length > 1 && text(W - Rr, H - 5, date(points.at(-1).d), 'end'), svg('path', { d: path, class: 'line' }), hair, dot), tip);
  return box;
}
