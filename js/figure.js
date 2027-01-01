// Draws a move on a canvas, in the app's colours. Drag to look from another side.
import { MOVES } from './moves.js';
import { jointsAt, add, sub, unit, SIZE } from './body.js';
import { drawTrainer, LOOKS } from './trainer.js';
import { h, icon } from './ui.js';

const R = Math.PI / 180, still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce) ?? { matches: false }');
const css = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();
const ease = u => u < .5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2;

/** Where the loop is at a time in seconds: {u, text}. */
export function clockwork(move, secs) {
  const total = move.go.reduce((n, g) => n + g[1], 0), wrap = Array.isArray(move.pose) ? move.pose.length : 99;
  let t = secs % total, from = move.go.at(-1)[0] % wrap;
  for (const [to, d, text] of move.go) { if (t <= d) return { u: from + (to - from) * ease(t / d), text }; t -= d; from = to % wrap; }
  return { u: from, text: '' };
}
/** Poses run in a loop, so the step after the last pose is the first one again. */
const joints = (move, u) => { if (!Array.isArray(move.pose)) return jointsAt(move, u); move.loop ??= { pose: [...move.pose, move.pose[0]] }; return jointsAt(move.loop, u); };
const swap = j => { // the other side of the body
  const m = v => [v[0], v[1], -v[2]], o = {};
  for (const [k, v] of Object.entries(j)) o[k] = Array.isArray(v) ? m(v) : v?.r ? { r: m(v.l), l: m(v.r) } : v;
  return o;
};

/** Every shape in the scene, as 3D points. */
export function scene(move, u, flip) {
  const raw = joints(move, u), j = flip ? swap(raw) : raw, S = flip ? -1 : 1, out = [];
  const limb = (a, b, ra, rb, c, cloth) => out.push({ kind: 'limb', pts: [a, b], r: [ra, rb], c, cloth });
  for (const s of ['l', 'r']) {
    limb(j.hip[s], j.knee[s], 8, 6, 'skin', [.6, 8.6, 7.8, 'shorts']); limb(j.knee[s], j.foot[s], 6, 4, 'skin'); limb(j.foot[s], j.toe[s], 4.4, 3, 'shoe');
    limb(j.sh[s], j.elbow[s], 6, 4.6, 'skin', [.42, 6.7, 6.2, 'shirt']); limb(j.elbow[s], j.hand[s], 4.6, 3.4, 'skin'); limb(j.hand[s], j.hand[s], 4.2, 4.2, 'skin');
  }
  out.push({ kind: 'torso', pts: [j.sh.r, j.sh.l, add(j.waist, j.right, -12), j.hip.l, j.hip.r, add(j.waist, j.right, 12)], c: 'shirt' });
  limb(j.neck, j.head, 5, 5, 'skin'); out.push({ kind: 'head', pts: [j.head, add(j.head, j.face, 11), add(add(j.head, j.face, -2.6), unit(sub(j.head, j.neck)), 2.4)] });
  const points = { hand: [j.hand.r, j.hand.l], foot: [j.foot.r, j.foot.l], sole: [add(j.foot.r, [3, -5, 0]), add(j.foot.l, [3, -5, 0])] };
  for (const p of move.props ?? []) {
    if (p.bar) out.push({ kind: 'line', pts: [[p.bar[0], p.bar[1], -62], [p.bar[0], p.bar[1], 62]], w: 5, c: 'bar' }, ...[-62, 62].map(z => ({ kind: 'line', pts: [[p.bar[0], p.bar[1], z], [p.bar[0], 0, z]], w: 5, c: 'rack' })));
    if (p.post) out.push({ kind: 'line', pts: [[p.post[0], 0, p.post[1] * S], [p.post[0], 190, p.post[1] * S]], w: 6, c: 'rack' });
    if (p.pad) out.push({ kind: 'line', pts: [[p.pad[0], p.pad[1], -26], [p.pad[0], p.pad[1], 26]], w: 9, c: 'rack' });
    if (p.rings) {
      const A = p.anchor ?? move.anchor, turn = move.turn ? move.turn[0] + (move.turn[1] - move.turn[0]) * Math.min(1, u) : 0;
      points[p.rings].forEach((q, i) => {
        const k = i ? -1 : 1; if (p.only && (p.only === 'r') !== (k * S === 1)) return;
        const top = [A[0], A[1], A[2] * k], d = unit(sub(top, q)), c = add(q, d, 9), side = [Math.cos(turn * R), 0, Math.sin(turn * R) * k];
        out.push({ kind: 'line', pts: [add(q, d, 18), top], w: 2, c: 'strap' }, { kind: 'loop', pts: Array.from({ length: 24 }, (_, n) => add(add(c, d, 9.5 * Math.cos(n * 15 * R)), side, 9.5 * Math.sin(n * 15 * R))), w: 3.4, c: 'wood' });
      });
    }
    if (p.band) {
      // from hands or feet to each other or to a fixed point. R is the working side, which swaps over with the figure
      const [a, b] = p.band, R1 = flip ? 'l' : 'r', L1 = flip ? 'r' : 'l', sole = v => add(v, p.sole ?? [3, -5, 0]), line = (m, n) => out.push({ kind: 'line', pts: [m, n], w: 2.6, c: p.tube, over: true });
      const one = n => (Array.isArray(n) ? [n[0], n[1], n[2] * S] : { hands: j.hand[R1], handR: j.hand[R1], handL: j.hand[L1], footR: j.foot[R1], soleL: sole(j.foot[L1]) }[n]);
      if (points[a]) points[a].forEach((q, i) => line(q, b === 'sole' ? sole([j.foot.r, j.foot.l][i]) : points[b]?.[i] ?? one(b))); else line(one(a), one(b));
    }
    if (p.box) { const [x0, x1, y0, y1, z0, z1] = p.box, V = (x, y, z) => [x, y, z]; out.push({ kind: 'box', faces: [[V(x0, y1, z0), V(x1, y1, z0), V(x1, y1, z1), V(x0, y1, z1)], [V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1)], [V(x0, y0, z0), V(x1, y0, z0), V(x1, y1, z0), V(x0, y1, z0)], [V(x1, y0, z0), V(x1, y0, z1), V(x1, y1, z1), V(x1, y1, z0)], [V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, z1), V(x0, y1, z0)]], normals: [[0, 1, 0], [0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]] }); }
    if (p.towel) out.push({ kind: 'line', pts: [[j.foot.r[0] - 2, 1.6, 17], [j.foot.r[0] - 2, 1.6, -17]], w: 3.2, c: 'rack' });
    if (p.door) { // a door facing the figure, or beside it: [x] or [x, z]
      const [x, z] = p.door, at = z == null ? (s, y) => [x, y, s * 42] : (s, y) => [x + s * 42, y, z * S], frame = [at(-1, 0), at(-1, 200), at(1, 200), at(1, 0)];
      out.push({ kind: 'sheet', pts: [frame[0], frame[3], frame[2], frame[1]] }, ...[0, 1, 2].map(i => ({ kind: 'line', pts: [frame[i], frame[i + 1]], w: 4, c: 'rack' })));
    }
    if (p.wall) out.push({ kind: 'sheet', pts: [[p.wall, 0, -55], [p.wall, 0, 55], [p.wall, 185, 55], [p.wall, 185, -55]] });
    if (p.wallz) out.push({ kind: 'sheet', pts: [[-65, 0, p.wallz * S], [65, 0, p.wallz * S], [65, 185, p.wallz * S], [-65, 185, p.wallz * S]] });
  }
  return { shapes: out, j };
}
const eye = (yaw, pitch) => { const c = Math.cos(yaw * R), s = Math.sin(yaw * R), cp = Math.cos(pitch * R), sp = Math.sin(pitch * R); return v => { const x = v[0] * c - v[2] * s, d = v[0] * s + v[2] * c; return [x, -(v[1] * cp - d * sp), d * cp + v[1] * sp]; }; };
const allPoints = s => s.kind === 'box' ? s.faces.flat() : s.pts;

export function paint(canvas, move, secs, { yaw, flip, colours, fit }) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height, look = eye(yaw, 11), { u, text } = clockwork(move, secs), { shapes, j } = scene(move, u, flip);
  const k = fit.k * W, ox = W / 2 - fit.x * k, oy = H / 2 - fit.y * k, P = v => { const q = look(v); return [ox + q[0] * k, oy + q[1] * k, q[2]]; };
  g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
  // floor shadow under the body
  const feet = [j.pelvis, j.neck, j.foot.r, j.foot.l, j.hand.r, j.hand.l].map(v => [v[0], 0, v[2]]), mid = P([feet.reduce((n, v) => n + v[0], 0) / 6, 0, 0]), xs = feet.map(v => P(v)[0]);
  g.fillStyle = colours.floor; g.beginPath(); g.ellipse(mid[0], mid[1], Math.max(34 * k, (Math.max(...xs) - Math.min(...xs)) / 2 + 12 * k), 13 * k, 0, 0, 7); g.fill();
  const depth = s => { const q = allPoints(s).map(v => look(v)[2]); return q.reduce((a, b) => a + b, 0) / q.length + (s.over ? 8 : 0) - (s.kind === 'sheet' ? 30 : 0); };
  const path = pts => { g.beginPath(); pts.forEach((v, i) => { const q = P(v); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); };
  for (const s of shapes.map(s => [depth(s), s]).sort((a, b) => a[0] - b[0]).map(x => x[1])) {
    if (s.kind === 'limb') {
      const a = P(s.pts[0]), b = P(s.pts[1]), an = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const pill = (e, ra, rb, c, line) => { g.beginPath(); g.arc(a[0], a[1], ra * k, an + Math.PI / 2, an - Math.PI / 2); g.arc(e[0], e[1], rb * k, an - Math.PI / 2, an + Math.PI / 2); g.closePath(); if (line) { g.lineWidth = 2.2 * k; g.strokeStyle = colours.edge; g.stroke(); } g.fillStyle = colours[c]; g.fill(); };
      pill(b, ...s.r, s.c, true); if (s.cloth) { const [f, ra, rb, c] = s.cloth; pill([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], ra, rb, c); }
    } else if (s.kind === 'head') {
      const [c, nose, hair] = s.pts.map(P), dot = (q, r, colour, line) => { g.beginPath(); g.arc(q[0], q[1], r * k, 0, 7); if (line) { g.lineWidth = 2.2 * k; g.strokeStyle = colours.edge; g.stroke(); } g.fillStyle = colour; g.fill(); };
      const away = nose[2] < c[2]; dot(c, 10.5, colours.skin, true); if (away) { dot(nose, 2.2, colours.skin); dot(c, 10.5, colours.skin); dot(hair, 10.6, colours.hair); } else { dot(hair, 10.6, colours.hair); dot([c[0] + (nose[0] - c[0]) * .16, c[1] + (nose[1] - c[1]) * .16], 9.6, colours.skin); dot(nose, 2.2, colours.skin); }
    } else if (s.kind === 'torso') { path(s.pts); g.closePath(); g.lineWidth = 15.5 * k; g.strokeStyle = colours.edge; g.stroke(); g.lineWidth = 13 * k; g.strokeStyle = g.fillStyle = colours[s.c]; g.stroke(); g.fill(); }
    else if (s.kind === 'box') { s.faces.forEach((f, i) => { const n = look(s.normals[i])[2] - look([0, 0, 0])[2]; if (n <= 0) return; path(f); g.closePath(); g.fillStyle = i ? (i < 3 ? colours.box2 : colours.box3) : colours.box1; g.fill(); g.lineWidth = .8 * k; g.strokeStyle = colours.edge; g.stroke(); }); }
    else if (s.kind === 'sheet') { path(s.pts); g.closePath(); g.fillStyle = colours.floor; g.fill(); }
    else { path(s.pts); if (s.kind === 'loop') g.closePath(); g.lineWidth = (s.w + 1.6) * k; g.strokeStyle = colours.edge; g.stroke(); g.lineWidth = s.w * k; g.strokeStyle = colours[s.c]; g.stroke(); }
  }
  return text;
}
/** Scale and centre so the whole move fits, from any one angle. Returned relative to the width. */
export function framing(move, yaw, flip, ratio) {
  const look = eye(yaw, 11), total = move.go.reduce((n, g) => n + g[1], 0); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < 14; i++) for (const s of scene(move, clockwork(move, total * i / 14).u, flip).shapes) if (s.c !== 'strap' && s.c !== 'rack' && s.kind !== 'sheet') for (const v of allPoints(s)) { const q = look(v), r = s.kind === 'limb' ? Math.max(...s.r) : s.kind === 'head' ? 11 : 4; x0 = Math.min(x0, q[0] - r); x1 = Math.max(x1, q[0] + r); y0 = Math.min(y0, q[1] - r); y1 = Math.max(y1, q[1] + r); }
  return { k: .88 * Math.min(1 / (x1 - x0), ratio / (y1 - y0)), x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
}
export const coloursFrom = el => Object.fromEntries(['floor', 'edge', 'skin', 'hair', 'shirt', 'shorts', 'shoe', 'bar', 'rack', 'strap', 'wood', 'box1', 'box2', 'box3', 'yellow', 'red', 'blue'].map(n => [n, css(el, `--fig-${n}`)]));

/** The animation for an exercise, or null if there isn't one. `flip` shows the other side. */
export function figure(id, name, { flip = false, small = false } = {}) {
  const move = MOVES[id]; if (!move) return null;
  const canvas = h('canvas', { role: 'img', 'aria-label': `${name}: ${[...new Set(move.go.map(g => g[2]))].join('. ')}.` }), caption = h('figcaption', { 'aria-hidden': 'true' }), toggle = h('button.round', { type: 'button', onclick: () => { playing = !playing; before = 0; label(); wake(); } });
  const label = () => { toggle.replaceChildren(icon(playing ? 'pause' : 'play')); toggle.setAttribute('aria-label', playing ? 'Pause the animation' : 'Play the animation'); };
  const ratio = small ? 1.15 : .74; let playing = !still.matches, secs = still.matches ? move.go[0][1] : 0, before = 0, frame = 0, drawn = 0, cost = 0, seen = false, yaw = flip ? 180 - (move.view ?? 22) : move.view ?? 22, drag = null, fit = null, size = 0, colours = null, theme = '';
  function draw() {
    const w = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!w) return;
    if (w !== size) { size = canvas.width = w; canvas.height = Math.round(w * ratio); }
    if (theme !== document.documentElement.dataset.theme) { theme = document.documentElement.dataset.theme; colours = coloursFrom(canvas); }
    fit ??= framing(move, yaw, flip, ratio);
    const { u, text } = clockwork(move, secs), { shapes, j } = scene(move, u, flip), dark = theme === 'dark';
    if (!drawTrainer(canvas, move, shapes, j, secs, { yaw, colours: LOOKS[dark ? 'dark' : 'light'], fit, dark, small })) paint(canvas, move, secs, { yaw, flip, colours, fit });
    if (caption.textContent !== text) caption.textContent = text;
  }
  function step(now) { frame = 0; if (!box.isConnected || !seen) { before = 0; return; } if (playing && box.follow) { const f = box.follow(); if (f != null) { secs = f; before = 0; } }
    if (playing) { if (!drag && now - drawn < Math.max(small ? 48 : 30, cost * (small ? 6 : 2.5)) - 4) return wake(); if (before) secs += Math.min(.25, (now - before) / 1000); before = now; } drawn = now; const began = performance.now(); draw(); cost = cost * .8 + (performance.now() - began) * .2; // slower devices draw fewer frames
    if (playing) wake(); }
  const wake = () => { frame ||= requestAnimationFrame(step); };
  if (!small) canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, yaw }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; yaw = drag.yaw - (e.clientX - drag.x) * .6; fit = null; wake(); });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { drag = null; });
  const box = h(`figure.move${small ? '.small' : ''}`, canvas, !small && h('div.movebar', caption, toggle)); label();
  new IntersectionObserver(es => { seen = es.at(-1).isIntersecting; before = 0; if (seen) wake(); }).observe(box);
  return box;
}
