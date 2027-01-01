// A jointed figure in 3D. Sizes are centimetres for someone about 175 cm tall.
// x is the way the figure faces, y is up, z is its right-hand side. Hands and feet are placed, and elbows and knees follow.
export const SIZE = { spine: 25, arm: 29, fore: 32, thigh: 43, shin: 42, foot: 15, shoulder: 17, hip: 9 };
const R = Math.PI / 180;
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = a => Math.hypot(...a);
export const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a, b, u) => a + (b - a) * u;
export const mix3 = (a, b, u) => a.map((v, i) => mix(v, b[i], u));
const spinY = (v, a) => { const c = Math.cos(a * R), s = Math.sin(a * R); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
/** Turn v around a unit axis. */
const spin = (v, k, a) => { const c = Math.cos(a * R), s = Math.sin(a * R), d = dot(k, v) * (1 - c), x = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]]; return v.map((n, i) => n * c + x[i] * s + k[i] * d); };
/** Between two offsets by turning rather than cutting the corner. */
function swing(a, b, u) { const la = len(a), lb = len(b), x = unit(a), y = unit(b), w = Math.acos(Math.max(-1, Math.min(1, dot(x, y)))); if (w < .01 || w > 3.1) return mix3(a, b, u); const s = Math.sin(w), l = mix(la, lb, u); return x.map((v, i) => l * (v * Math.sin((1 - u) * w) + y[i] * Math.sin(u * w)) / s); }
const limb = (root, end, a, b, pole) => {
  const v = sub(end, root), d0 = len(v), d = Math.max(Math.abs(a - b) + .5, Math.min(a + b - .05, d0)), dir = unit(v), along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
  const side = unit(sub(pole, dir.map(n => n * dot(pole, dir))));
  return { mid: add(add(root, dir, along), side, out), side, end: add(root, dir, d), miss: Math.max(0, d0 - d) };
};

/**
 * A pose: p pelvis, or sh the point between the shoulders; t lean (90 is face down, -90 on the back), b extra bend in the upper back (minus arches),
 * n head tilt, s shrug, tw turn of the chest, yaw turn of everything. h and f place the hands and feet: a point for both sides, mirrored, or {r, l}.
 * hr and fr are the same, measured from the shoulder and hip. e, k point the elbows and knees. toe points the feet.
 */
const BASE = { t: 0, b: 0, n: 0, s: 0, tw: 0, yaw: 0, e: [-1, -.3, .35], k: [1, .1, .12], toe: [1, 0, .18] };
const pair = v => (Array.isArray(v) ? { r: v, l: [v[0], v[1], -v[2]] } : v);
function full(o) {
  const q = { ...BASE, ...o };
  if (!q.h && !q.hr) q.hr = [2, -59, 4];
  if (!q.f && !q.fr) q.f = [0, 7, 10];
  for (const k of ['h', 'hr', 'f', 'fr', 'e', 'k', 'toe']) if (q[k]) q[k] = pair(q[k]);
  if (!q.p && !q.sh) q.p = [0, 91, 0];
  if (!q.p) { const lo = [Math.sin(q.t * R), Math.cos(q.t * R), 0], hi = [Math.sin((q.t + q.b) * R), Math.cos((q.t + q.b) * R), 0]; q.p = add(add([q.sh[0], q.sh[1], 0], lo, -SIZE.spine), hi, -(SIZE.spine - 3 + q.s)); }
  if (q.p.length === 2) q.p = [...q.p, 0];
  return q;
}
function roots(q) {
  const lo = [Math.sin(q.t * R), Math.cos(q.t * R), 0], hi = [Math.sin((q.t + q.b) * R), Math.cos((q.t + q.b) * R), 0], hd = [Math.sin((q.t + q.b + q.n) * R), Math.cos((q.t + q.b + q.n) * R), 0], Y = v => spinY(v, q.yaw);
  const waist = add(q.p, Y(lo), SIZE.spine), up = Y(hi), neck = add(waist, up, SIZE.spine), right = spin(Y([0, 0, 1]), up, q.tw), hipR = Y([0, 0, 1]);
  const S = k => add(add(neck, up, q.s - 3), right, k * SIZE.shoulder), H = k => add(q.p, hipR, k * SIZE.hip);
  return { hipRight: hipR, hipFront: Y([Math.cos(q.t * R), -Math.sin(q.t * R), 0]), low: Y(lo), pelvis: q.p, waist, neck, up, right, front: spin(Y([Math.cos((q.t + q.b) * R), -Math.sin((q.t + q.b) * R), 0]), up, q.tw), head: add(neck, Y(hd), 19), face: Y([Math.cos((q.t + q.b + q.n) * R), -Math.sin((q.t + q.b + q.n) * R), 0]), sh: { r: S(1), l: S(-1) }, hip: { r: H(1), l: H(-1) } };
}
function solve(q) {
  const j = roots(q); j.miss = 0;
  for (const s of ['r', 'l']) {
    const hand = q.h ? q.h[s] : add(j.sh[s], q.hr[s]), foot = q.f ? q.f[s] : add(j.hip[s], q.fr[s]);
    const a = limb(j.sh[s], hand, SIZE.arm, SIZE.fore, q.e[s]), g = limb(j.hip[s], foot, SIZE.thigh, SIZE.shin, q.k[s]);
    (j.elbow ??= {})[s] = a.mid; (j.elbowSide ??= {})[s] = a.side; (j.kneeSide ??= {})[s] = g.side; (j.hand ??= {})[s] = a.end; (j.knee ??= {})[s] = g.mid; (j.foot ??= {})[s] = g.end; (j.toe ??= {})[s] = add(g.end, unit(q.toe[s]), SIZE.foot);
    j.miss = Math.max(j.miss, q.h ? a.miss : 0, q.f ? g.miss : 0);
  }
  return j;
}
function between(A, B, u) {
  const q = {}; for (const k of ['t', 'b', 'n', 's', 'tw', 'yaw']) q[k] = mix(A[k], B[k], u);
  q.p = mix3(A.p, B.p, u);
  const both = (k, fn = mix3) => ({ r: fn(A[k].r, B[k].r, u), l: fn(A[k].l, B[k].l, u) });
  for (const k of ['e', 'k', 'toe']) q[k] = both(k);
  for (const [abs, rel, root] of [['h', 'hr', 'sh'], ['f', 'fr', 'hip']]) {
    if (A[abs] && B[abs]) q[abs] = both(abs); else if (A[rel] && B[rel]) q[rel] = both(rel, swing);
    else { const at = X => X[abs] ?? (r => ({ r: add(r[root].r, X[rel].r), l: add(r[root].l, X[rel].l) }))(roots(X)), a = at(A), b = at(B); q[abs] = { r: mix3(a.r, b.r, u), l: mix3(a.l, b.l, u) }; }
  }
  return q;
}
/** Joints at position u along a move. A move is a list of poses, with whole numbers landing on each, or a function. */
export function jointsAt(move, u) {
  if (typeof move.pose === 'function') return solve(full(move.pose(u)));
  const list = move.full ??= move.pose.map(full), i = Math.min(list.length - 1, Math.floor(u)), v = u - i;
  return solve(v && list[i + 1] ? between(list[i], list[i + 1], v) : list[i]);
}
