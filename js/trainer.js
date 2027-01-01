// The trainer: a smooth 3D body built around the joints from body.js, lit and shadowed with WebGL.
// Everything is made here from profiles, so there are no model files to download.
import { add, sub, dot, len, unit, mix, mix3 } from './body.js';

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const square = (v, axis) => unit(sub(v, axis.map(n => n * dot(v, axis)))); // v, made perpendicular to axis
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;

/* ---------- mesh ---------- */
const MAX = 40000;
const V = new Float32Array(MAX * 10), I = new Uint16Array(MAX * 6); let nv = 0, ni = 0, solid = 0, clear = 1; // position, normal, colour, shine
const px = new Float32Array(3 * 4096), ox = new Float32Array(3 * 4096), cx = new Float32Array(4 * 4096); // the grid being built: points, a point inside, colour and shine
const put = (at, x, y, z, o, k, s) => { const q = at * 3, c = at * 4; px[q] = x; px[q + 1] = y; px[q + 2] = z; ox[q] = o[0]; ox[q + 1] = o[1]; ox[q + 2] = o[2]; cx[c] = k[0]; cx[c + 1] = k[1]; cx[c + 2] = k[2]; cx[c + 3] = s ?? .12; };
/** Turns the points put() into a surface, working out which way each part faces. */
function weave(rows, cols, closed = true) {
  if (nv + rows * cols > MAX) return; const base = nv;
  for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) {
    const q = i * cols + k, e = q * 3, a = ((i ? i - 1 : 0) * cols + k) * 3, b = (Math.min(rows - 1, i + 1) * cols + k) * 3, l = (i * cols + (closed ? (k + cols - 1) % cols : Math.max(0, k - 1))) * 3, r = (i * cols + (closed ? (k + 1) % cols : Math.min(cols - 1, k + 1))) * 3;
    const ax = px[b] - px[a], ay = px[b + 1] - px[a + 1], az = px[b + 2] - px[a + 2], bx = px[r] - px[l], by = px[r + 1] - px[l + 1], bz = px[r + 2] - px[l + 2], dx = px[e] - ox[e], dy = px[e + 1] - ox[e + 1], dz = px[e + 2] - ox[e + 2];
    let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, n = Math.hypot(x, y, z);
    if (n < 1e-4) { x = dx; y = dy; z = dz; n = Math.hypot(x, y, z) || 1; } if (x * dx + y * dy + z * dz < 0) n = -n;
    const v = nv++ * 10, c = q * 4; V[v] = px[e]; V[v + 1] = px[e + 1]; V[v + 2] = px[e + 2]; V[v + 3] = x / n; V[v + 4] = y / n; V[v + 5] = z / n; V[v + 6] = cx[c]; V[v + 7] = cx[c + 1]; V[v + 8] = cx[c + 2]; V[v + 9] = cx[c + 3];
  }
  for (let i = 0; i < rows - 1; i++) for (let k = 0; k < (closed ? cols : cols - 1); k++) { const a = base + i * cols + k, b = base + i * cols + (k + 1) % cols; I[ni++] = a; I[ni++] = b; I[ni++] = a + cols; I[ni++] = b; I[ni++] = b + cols; I[ni++] = a + cols; }
}
function grid(rows, cols, at, closed = true) { for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) { const q = at(i, k); put(i * cols + k, q.p[0], q.p[1], q.p[2], q.o, q.c, q.s); } weave(rows, cols, closed); }
const turns = {}, around = n => turns[n] ??= Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU), Math.sin(i / n * TAU)]);
/** A surface through a row of oval rings. Each ring: centre c, across r, front f, half-widths w and d (db behind), colour k. */
function sweep(rings, cols, shine) {
  const ring = around(cols); rings.forEach(({ c, r, f, w, d, db = d, k, s = shine, e = 1 }, i) => { for (let n = 0; n < cols; n++) { let [x, y] = ring[n]; if (e !== 1) { x = Math.sign(x) * Math.abs(x) ** e; y = Math.sign(y) * Math.abs(y) ** e; } x *= w; y *= y < 0 ? db : d; put(i * cols + n, c[0] + r[0] * x + f[0] * y, c[1] + r[1] * x + f[1] * y, c[2] + r[2] * x + f[2] * y, c, k, s); } }); weave(rings.length, cols);
}
const domes = {}; // each ball shape is worked out once and then only moved
function ball(c, r, f, u, [sx, sy, sz], k, cols = 14, shine, shape, name = '') {
  const rows = Math.ceil(cols * .7), dome = domes[name + cols] ??= Array.from({ length: rows * cols }, (_, q) => { const t = Math.floor(q / cols) / (rows - 1) * Math.PI, a = q % cols / cols * TAU, v = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)]; return shape ? shape(v) : v; });
  for (let q = 0; q < dome.length; q++) { const x = dome[q][0] * sx, y = dome[q][1] * sy, z = dome[q][2] * sz; put(q, c[0] + r[0] * x + u[0] * y + f[0] * z, c[1] + r[1] * x + u[1] * y + f[1] * z, c[2] + r[2] * x + u[2] * y + f[2] * z, c, k, shine); } weave(rows, cols);
}
/** Smoothly read a profile: [[where, ...numbers], ...]. */
function profile(list, t) { let i = 0; while (i < list.length - 2 && t > list[i + 1][0]) i++; const a = list[i], b = list[i + 1], z = list[i - 1], y = list[i + 2], h = b[0] - a[0], u = Math.max(0, Math.min(1, (t - a[0]) / h)), u2 = u * u, u3 = u2 * u;
  const slope = (d0, d1) => d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1);
  return a.slice(1).map((n, j) => { const k = j + 1, d = (b[k] - n) / h, m0 = z ? slope((n - z[k]) / (a[0] - z[0]), d) : d, m1 = y ? slope(d, (y[k] - b[k]) / (y[0] - b[0])) : d; return (2 * u3 - 3 * u2 + 1) * n + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * m1; });
}
function tube(pts, radius, k, cols = 8, shine = .2, loop = false) {
  const rings = pts.map((p, i) => { const plane = loop && unit(cross(sub(pts[0], pts[pts.length >> 1]), sub(pts[pts.length >> 2], pts[pts.length >> 1]))), t = unit(sub(pts[loop ? (i + 1) % pts.length : Math.min(pts.length - 1, i + 1)], pts[loop ? (i + pts.length - 1) % pts.length : Math.max(0, i - 1)])), r = loop ? plane : square(Math.abs(t[1]) > .9 ? [1, .1, 0] : [0, 1, .1], t); const w = radius.length ? radius[i] : radius; return { c: p, r, f: cross(t, r), w, d: w, k, t }; });
  if (loop) rings.push(rings[0]); else { const cap = (q, way) => [[.55, .84], [.88, .48], [1, .01]].map(([out, size]) => ({ ...q, c: add(q.c, q.t, way * out * q.w), w: q.w * size, d: q.w * size })); rings.unshift(...cap(rings[0], -1).reverse()); rings.push(...cap(rings.at(-1), 1)); }
  sweep(rings, cols, shine);
}

/* ---------- limbs ---------- */
/** Rings down a limb that bends once. Radii come from a profile over 0–1 (first bone) and 1–2 (second bone): [t, across, front, back]. */
function limbRings(A, B, C, side, shape, marks, rows, soft) {
  const d1 = unit(sub(B, A)), d2 = unit(sub(C, B)), l1 = len(sub(B, A)), l2 = len(sub(C, B)), ts = [];
  for (let i = 0; i <= rows; i++) ts.push(shape[0][0] + (shape.at(-1)[0] - shape[0][0]) * i / rows);
  for (let i = -3; i <= 3; i++) ts.push(1 + i * .035);
  const cuts = marks.slice(1).map(m => m[0]); for (const c of cuts) ts.push(c - 1e-4, c + 1e-4);
  return ts.sort((a, b) => a - b).map(t => {
    const s = t < 1 ? (t - 1) * l1 : (t - 1) * l2; let c, T;
    if (Math.abs(s) >= soft) { T = s < 0 ? d1 : d2; c = add(B, T, s); } else { const u = (s + soft) / (2 * soft), a = add(B, d1, -soft), b = add(B, d2, soft); c = mix3(mix3(a, B, u), mix3(B, b, u), u); T = unit(mix3(d1, d2, u)); }
    const f = square(side, T), [w, df, db] = profile(shape, t); let m = marks[0]; for (const x of marks) if (t >= x[0]) m = x;
    return { c, r: cross(T, f), f, w: w + (m[2] ?? 0), d: df + (m[2] ?? 0), db: db + (m[2] ?? 0), k: m[1], s: m[3] };
  });
}
const LEG = [[-.2, .1, .1, .1], [-.185, 4, 4, 4], [-.14, 6.6, 6.4, 6.6], [-.06, 8.3, 7.8, 8.6], [.05, 8.9, 8.5, 9.4], [.3, 8.2, 8.5, 7.9], [.6, 6.7, 7.2, 6.3], [.85, 5.5, 5.8, 5.2], [1, 5.2, 5.5, 4.7], [1.12, 5, 4.7, 5], [1.3, 5.3, 4.1, 6.5], [1.5, 4.6, 3.8, 5.5], [1.72, 3.3, 3.2, 3.6], [1.9, 2.9, 2.8, 3.1], [2, 3, 2.9, 3.1]];
const ARM = [[-.17, .1, .1, .1], [-.165, 1.6, 1.6, 1.6], [-.145, 3, 3, 3], [-.1, 4.3, 4.3, 4.3], [0, 5.3, 5.2, 5.3], [.2, 5.1, 5, 5.1], [.5, 4.1, 4.3, 4.5], [.8, 3.6, 3.7, 3.6], [1, 3.5, 3.2, 3.5], [1.16, 3.9, 3.5, 3.5], [1.45, 3.2, 2.9, 2.9], [1.72, 2.4, 2, 2], [1.8, 2.3, 1.8, 1.8]];

function foot(A, toe, K, side, C, cols) {
  const t = unit(toe), shin = unit(sub(K, A)), pointed = Math.max(0, dot(t, shin) * -1), u = square(add(shin.map(n => n * (1 - pointed * .9)), side, pointed * 1.2), t), r = cross(t, u);
  // along the foot: [from ankle, half-width, top, sole]; measured from the ankle joint, sole at -6.8
  const S = [[-6.1, .1, -3.6, -3.7], [-5.8, 1.7, -1.8, -5.8], [-4.6, 2.7, .4, -6.6], [-2, 3.3, 3.2, -6.8], [1.5, 3.4, 3.2, -6.8], [5, 3.5, -.4, -6.7], [9, 4.1, -2.6, -6.7], [12.5, 4.3, -3.9, -6.7], [15.5, 3.6, -4.7, -6.5], [17.2, 2, -5.3, -6.2], [17.8, .1, -5.7, -5.8]], rows = 20;
  grid(rows, cols, (i, n) => { const x = S[0][0] + (S.at(-1)[0] - S[0][0]) * (.5 - .5 * Math.cos(Math.PI * i / (rows - 1))), [w, top, sole] = profile(S, x), a = n / cols * TAU, cx = Math.cos(a), sy = Math.sin(a), m = (top + sole) / 2, hh = (top - sole) / 2, y = m + hh * Math.sign(sy) * Math.abs(sy) ** (sy < 0 ? .55 : .95), c = add(add(A, t, x), u, m); return { p: add(add(add(A, t, x), u, y), r, w * Math.sign(cx) * Math.abs(cx) ** .85), c: y < -5.1 ? C.sole : C.shoe, s: .15, o: c }; });
}
function hand(E, H, side, mode, palm, C, cols, k) {
  const t = unit(sub(H, E)), wrist = add(H, t, -7);
  if (mode === 'grip') { // a closed fist around whatever is held
    const r = square(side, t), f = cross(t, r); tube([add(H, t, -10), add(H, t, -6), add(H, t, -2)], [1.9, 2.1, 2.3], C.skin, cols, .12); ball(add(H, t, -.4), r, f, t, [3.5, 4.5, 3.9], C.skin, cols, .12, v => [v[0], v[1], v[2] * (1 + .08 * Math.cos(v[0] * 9))], 'fist');
    tube([add(add(H, f, 2.6 * k), t, -3.4), add(add(H, f, 3.3 * k), t, -.4), add(add(H, f, 2 * k), t, 2.6)], 1.25, C.skin, 7, .12); return;
  }
  const flat = mode === 'flat', fwd = flat ? square(palm.along, palm.up) : t, up = flat ? palm.up : square(side, t), r = cross(fwd, up), o = flat ? add(H, palm.up, palm.off) : wrist, L = flat ? 15 : 15.5, x0 = flat ? -3.6 : -1.5;
  const S = [[0, 1.6, 1.5], [.1, 2.4, 1.9], [.3, 3.5, 1.7], [.5, 3.9, 1.45], [.57, 3.5, 1.1], [.6, .1, .1]], curl = flat ? 0 : 2.6, rows = 12;
  sweep(Array.from({ length: rows }, (_, i) => { const u = i / (rows - 1) * .6, [w, d] = profile(S, u), b = curl * u * u; return { c: add(add(o, fwd, x0 + L * u), up, -b), r, f: up, w, d, k: C.skin, e: .9 }; }), cols, .12);
  [[-2.9, .9, .95], [-1, 1, 1.05], [.95, .97, 1.05], [2.8, .88, .9]].forEach(([x, l, w]) => { const q = u => add(add(add(o, fwd, x0 + L * (.5 + (u - .5) * l)), up, -curl * u * u), r, x * k * (1 + (u - .5) * (flat ? .35 : .1))); tube([.5, .65, .8, .93, 1].map(q), w, C.skin, 8, .12); });
  if (flat) tube([add(H, t, -9), add(H, t, -6), add(H, t, -3), add(H, palm.up, palm.off + .8)], [1.7, 2.1, 2.5, 2.4], C.skin, cols, .12); // heel of the hand
  const th = add(add(o, fwd, x0 + 3.5), r, 2.4 * k); tube([th, add(add(th, fwd, 3), r, 2 * k), add(add(th, fwd, 6), r, 2.2 * k)], 1.15, C.skin, 7, .12);
}

/* ---------- torso and head ---------- */
// up the spine in cm from the hips: [where, half-width, front, back, lean forward]
const TORSO = [[-10.5, .1, .1, .1, 0], [-10, 4, 4, 4.5, 0], [-8, 9.5, 7, 8, -.3], [-4, 14, 8.3, 10.3, -.5], [1, 15.4, 8.7, 10.8, -.4], [6, 14.6, 8.7, 9.4, .2], [12, 12.7, 8.5, 7.4, .7], [18, 12, 8.4, 6.9, .8], [25, 13, 9, 7.9, .5], [32, 14.9, 10.2, 9, 0], [38, 16.1, 10.2, 9.5, -.3], [43, 15.4, 8.4, 9, -.6], [46.5, 11.6, 6.6, 7.6, -.8], [49.5, 7.2, 5.4, 6, -.6], [52, 5.4, 4.9, 5.1, -.1], [56, 4.9, 4.7, 4.9, .5], [62, 4.9, 4.7, 4.9, 1]];
function torso(j, C, cols, breath) {
  const chestUp = j.up, neckUp = unit(sub(j.head, j.neck)), shrug = dot(sub(mix3(j.sh.r, j.sh.l, .5), j.neck), chestUp) + 3, rows = 46, ts = Array.from({ length: rows }, (_, i) => -10.5 + 72.5 * i / (rows - 1));
  for (const c of [3.5, 4.9, 49.2]) ts.push(c - .001, c + .001); ts.sort((a, b) => a - b);
  const P = t => t <= 14 ? add(j.pelvis, j.low, t) : t >= 50 ? add(j.neck, neckUp, t - 50) : t >= 36 ? (t > 46 ? mix3(add(j.neck, chestUp, t - 50), add(j.neck, chestUp, t - 50), .5) : add(j.neck, chestUp, t - 50)) : (() => { const u = (t - 14) / 22, a = add(j.pelvis, j.low, 14), b = add(j.neck, chestUp, -14), m = j.waist; return mix3(mix3(a, m, u), mix3(m, b, u), u); })();
  sweep(ts.map(t => {
    const u = smooth(8, 40, t), T = unit(sub(P(t + .8), P(t - .8))), r = square(mix3(j.hipRight, j.right, u), T), f = square(mix3(j.hipFront, j.front, u), T), [w, d, db, o] = profile(TORSO, t), puff = 1 + breath * smooth(20, 34, t) * smooth(48, 40, t), lift = shrug * .55 * smooth(36, 44, t) * smooth(51, 47, t);
    const cloth = t < 3.5 ? [C.shorts, .25] : t < 4.9 ? [C.trim, .45] : t < 49.2 ? [C.top, .45] : [C.skin, 0];
    return { c: add(add(P(t), f, o), T, lift), r, f, w: w + cloth[1], d: d * puff + cloth[1], db: db + cloth[1], k: cloth[0], e: t > 50 ? 1 : .93 };
  }), cols, .08);
  for (const s of ['r', 'l']) { // from the base of the neck to each shoulder
    const a = add(add(j.neck, chestUp, -6.5 + shrug * .5), sub(j.sh[s], j.neck), .1), b = j.sh[s], T = unit(sub(b, a)), up = square(chestUp, T), f = cross(T, up);
    sweep([[-.1, 6.4, 7.4], [.2, 6.3, 7.4], [.45, 5.9, 6.9], [.7, 5.5, 6.2], [.9, 5.1, 5.6], [1, 4.8, 5.1], [1.12, 4, 4.2], [1.22, 2.6, 2.7], [1.28, .1, .1]].map(([u, h, d]) => ({ c: mix3(a, b, u), r: up, f, w: h, d, k: C.top })), cols, .08);
  }
}
const SKULL = v => { const y = v[1], low = Math.max(0, -y), jaw = 1 - .3 * low ** 1.7, z = v[2]; return [v[0] * jaw * (1 - .04 * Math.max(0, y)), y * (y < 0 ? 1.02 : .97), z * (z > 0 ? 1 - .07 * low + .05 * smooth(.55, .95, low) : 1 - .3 * low ** 1.5) + (z > 0 ? .1 * low ** 2 : 0)]; };
function head(j, C, cols, blink) {
  const u = unit(sub(j.head, j.neck)), f = square(j.face, u), r = cross(u, f), c = add(add(j.head, u, .2), f, .9), size = [8.7, 11.7, 10.1], at = (x, y, z) => add(add(add(c, r, x), u, y), f, z);
  const on = (x, y, out = 0) => { const Y = y / size[1], low = Math.max(0, -Y), X = x / size[0] / (1 - .3 * low ** 1.7), v = SKULL([X, Y, Math.sqrt(Math.max(0, 1 - X * X - Y * Y))]); return at(v[0] * size[0], v[1] * size[1], v[2] * size[2] + out); };
  const fine = cols > 14 ? 48 : 26; ball(c, r, f, u, size, C.skin, fine, .12, SKULL, 'skull');
  // hair: the same skull a little larger, dipping under the skin in front of the hairline
  ball(c, r, f, u, size, C.hair, fine, .3, v => { const s = SKULL(v), line = v[2] * .8 - (v[1] - .42) * 1.5 - Math.abs(v[0]) * .42 + (v[1] < -.15 ? (-.15 - v[1]) * 1.6 : 0), g = 1.08 - .2 * smooth(-.14, .3, line); return s.map(n => n * g); }, 'hair');
  const bun = at(0, 9.9, -7.9), back = unit(sub(bun, c)), br = r, bf = cross(br, back); ball(bun, br, bf, back, [4.3, 3.9, 4.3], C.hair, 14, .3, v => v.map(n => n * (1 + .03 * Math.sin(Math.atan2(v[2], v[0]) * 5 + v[1] * 4))), 'bun'); ball(add(bun, back, -3.1), br, bf, back, [3.3, 1, 3.3], C.trim, 14, .1);
  for (const k of [1, -1]) {
    ball(at(8.2 * k, -1.3, -.8), r, f, u, [1.1, 2.3, 1.6], C.skin, 9, .1);
    const e = on(3.3 * k, -.5, .02), er = square(sub(on(4.2 * k, -.5), on(2.4 * k, -.5)), u), ef = cross(er, u); ball(e, er, ef, u, [1.22, 1.5 * blink + .1, .34], C.eye, 10, .9);
    if (blink > .5) ball(add(add(add(e, u, .6), er, .35), f, .33), r, f, u, [.36, .4, .12], C.glint, 6, 0);
    tube([0, 1, 2, 3, 4, 5, 6].map(i => on((1.9 + i * .52) * k, 2.45 + .75 * Math.sin((i + .6) / 6.9 * Math.PI), .08)), .27, C.hair, 6, .1);
  }
  ball(on(0, -2.7, -.1), r, f, u, [.95, 1.35, 1.3], C.skin, 9, .12); // nose
  tube([-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => on(i * .56, -6.25 + (i / 4) ** 2 * .85, .04)), .26, C.lip, 6, .1);
}

/** Works out how the hands are being used, from what the move holds. */
function handUse(move, H, E) {
  const held = (move.props ?? []).some(p => p.rings === 'hand' || p.bar || (p.band && /hand/.test(p.band[0]))); if (held) return { mode: 'grip' };
  const t = unit(sub(H, E));
  if (move.palm === 'wall') return { mode: 'flat', palm: { up: [-1, 0, 0], along: [0, 1, 0], off: .2 } };
  if (move.palm === 'side') return Math.abs(H[2]) > 50 ? { mode: 'flat', palm: { up: [0, 0, -Math.sign(H[2])], along: [-1, 0, 0], off: .4 } } : { mode: 'rest' };
  if ((H[1] < 9 || move.palm === 'top') && Math.abs(t[1]) > .3) return { mode: 'flat', palm: { up: [0, 1, 0], along: move.fingers ?? [1, 0, 0], off: move.palm === 'top' ? -.4 : Math.min(0, 1.7 - H[1]) } };
  return { mode: 'rest' };
}
function build(move, shapes, j, secs, C, small, Z) {
  nv = ni = 0; clear = 1; const cols = small ? 12 : 20, rows = small ? 18 : 30, cycle = secs % 4.3, blink = cycle > 4.15 ? .08 : 1;
  for (const s of ['r', 'l']) {
    sweep(limbRings(j.hip[s], j.knee[s], j.foot[s], j.kneeSide[s], LEG, [[-9, C.shorts, .35], [.66, C.trim, .55], [.7, C.skin, 0], [1.84, C.trim, .35]], rows, 5.5), cols, .12);
    foot(j.foot[s], sub(j.toe[s], j.foot[s]), j.knee[s], j.kneeSide[s], C, cols);
    sweep(limbRings(j.sh[s], j.elbow[s], j.hand[s], j.elbowSide[s], ARM, [[-9, C.top, .4], [.4, C.trim, .6], [.45, C.skin, 0]], rows, 4), cols, .12);
    const { mode, palm } = handUse(move, j.hand[s], j.elbow[s]); const reach = unit(sub(j.hand[s], j.elbow[s])), back = mode === 'rest' ? add(unit(sub(j.sh[s], j.neck)), [0, 1, 0], 1.3 * (1 - Math.abs(reach[1]))) : j.elbowSide[s]; // at rest, the back of the hand faces out and up
    hand(j.elbow[s], j.hand[s], back, mode, palm, C, small ? 9 : 13, s === 'r' ? -1 : 1);
  }
  torso(j, C, cols + 6, .012 * Math.sin(secs * 1.7)); head(j, C, cols, blink);
  for (const s of shapes) {
    if (s.kind === 'line') tube(s.pts, s.c === 'strap' ? 1 : s.w / 2, C[s.c], s.c === 'strap' ? 6 : 10, s.c === 'bar' ? .8 : s.c === 'rack' ? .5 : .3);
    else if (s.kind === 'loop') tube(s.pts, 1.65, C.wood, 9, .45, true);
    else if (s.kind === 'box') block(s.faces, C);
  }
  solid = ni; for (const s of shapes) if (s.kind === 'sheet') { slab(s.pts, C.wall); const n = cross(sub(s.pts[1], s.pts[0]), sub(s.pts[3], s.pts[0])), c = s.pts[0]; clear = dot(n, sub(j.pelvis, c)) * dot(n, Z) > 0 ? .9 : .22; } // see through a wall that is in front
}
const slab = (pts, k) => grid(2, 2, (i, n) => ({ p: i ? (n ? pts[2] : pts[3]) : n ? pts[1] : pts[0], c: k, s: 0, o: add(pts.reduce((a, p) => add(a, p, .25), [0, 0, 0]), cross(sub(pts[1], pts[0]), sub(pts[3], pts[0])), -1e-3) }), false);
function block(faces, C) { // a padded box with soft edges
  const all = faces.flat(), lo = [0, 1, 2].map(i => Math.min(...all.map(p => p[i]))), hi = [0, 1, 2].map(i => Math.max(...all.map(p => p[i]))), c = mix3(lo, hi, .5), hx = (hi[0] - lo[0]) / 2, hz = (hi[2] - lo[2]) / 2, ring = (y, in_, k) => ({ y, in_, k });
  const rows = [ring(lo[1], 99, C.box), ring(lo[1], 0, C.box), ring(hi[1] - 7.01, 0, C.box), ring(hi[1] - 7, -.6, C.pad), ring(hi[1] - 2, -.6, C.pad), ring(hi[1] - .6, .2, C.pad), ring(hi[1], 2, C.pad), ring(hi[1], 99, C.pad)], n = 32;
  grid(rows.length, n, (i, k) => { const q = rows[i], a = (k + .5) / n * TAU, e = .16, x = Math.cos(a), z = Math.sin(a), w = q.in_ > 50 ? 0 : 1; return { p: [c[0] + w * (hx - q.in_) * Math.sign(x) * Math.abs(x) ** e, q.y, c[2] + w * (hz - q.in_) * Math.sign(z) * Math.abs(z) ** e], c: q.k, s: .1, o: c }; });
}

/* ---------- drawing ---------- */
const HEAD = '#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n';
const BODY_V = HEAD + 'in vec3 p,n,c;in float s;uniform mat4 view,light;uniform float flat_;out vec3 N,C,W;out vec4 L;out float S;void main(){vec4 q=vec4(p,1.);N=n;C=c;S=s;W=p;L=light*vec4(p+n*.9,1.);gl_Position=flat_>.5?light*q:view*q;}';
const SHADE = 'uniform sampler2DShadow map;float lit(vec4 L,float wide){vec3 q=L.xyz/L.w*.5+.5;if(q.z>1.||any(lessThan(q.xy,vec2(.01)))||any(greaterThan(q.xy,vec2(.99))))return 1.;float v=0.;for(int i=0;i<16;i++){float a=float(i)*2.4,r=sqrt((float(i)+.5)/16.)*wide;v+=texture(map,vec3(q.xy+r*vec2(cos(a),sin(a)),q.z-.0016));}return v/16.;}';
const BODY_F = HEAD + SHADE + 'in vec3 N,C,W;in vec4 L;in float S;uniform vec3 sun,eye;uniform float flat_,dark,near,far,clear_;out vec4 o;void main(){if(flat_>.5){o=vec4(1.);return;}vec3 n=normalize(N),b=C*C;float d=dot(n,sun),sh=lit(L,.0045),k=smoothstep(-.25,1.,d)*mix(.35,1.,sh);vec3 sky=mix(vec3(.50,.46,.44),vec3(.78,.84,.92),n.y*.5+.5)*mix(.62,.5,dark);vec3 col=b*(sky+vec3(1.,.95,.88)*k*.86);col+=b*vec3(.20,.07,.04)*(1.-abs(d))*.5*step(C.b,C.r*.9);float rim=pow(1.-max(0.,dot(n,eye)),3.);col+=rim*mix(vec3(.10),vec3(.30,.34,.38),dark)*(n.y*.35+.65);vec3 h=normalize(sun+eye);col+=S*.42*pow(max(0.,dot(n,h)),mix(16.,70.,S))*sh;float z=(dot(W,eye)-far)/max(1.,near-far);col*=mix(.86,1.,smoothstep(0.,.6,z));o=vec4(sqrt(col),1.)*clear_;}';
const FLOOR_V = HEAD + 'in vec3 p;uniform mat4 view,light;out vec4 L;out vec2 U;uniform vec3 mid;void main(){vec3 w=vec3(p.x*260.+mid.x,0.,p.z*260.);U=p.xz;L=light*vec4(w,1.);gl_Position=view*vec4(w,1.);}';
const FLOOR_F = HEAD + SHADE + 'in vec4 L;in vec2 U;uniform float dark;out vec4 o;void main(){float a=(1.-lit(L,.02))*mix(.2,.42,dark)*smoothstep(1.,.5,length(U));o=vec4(vec3(0.),a);}';
let gl = null, surface = null, prog, vb, ib, depthTex, depthFb, failed = false; const DEPTH = 1024;
function compile(vs, fs, names) { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); } names.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader'); return new Proxy({ p }, { get: (o, k) => o[k] ??= gl.getUniformLocation(p, k) }); }
function start() {
  if (gl || failed) return !failed;
  try {
    surface = document.createElement('canvas'); gl = surface.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' }); if (!gl) throw new Error('no WebGL 2');
    surface.addEventListener('webglcontextlost', () => { gl = null; });
    prog = { body: compile(BODY_V, BODY_F, ['p', 'n', 'c', 's']), floor: compile(FLOOR_V, FLOOR_F, ['p']) };
    vb = gl.createBuffer(); ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, V.byteLength, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I.byteLength, gl.DYNAMIC_DRAW);
    depthTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, depthTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, DEPTH, DEPTH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    depthFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, depthFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  } catch (e) { console.warn('Yanagi: drawing flat figures instead.', e.message); failed = true; gl = null; return false; }
  return true;
}
const frameMatrix = (x, y, z, sx, sy, sz, o) => new Float32Array([x[0] * sx, y[0] * sy, z[0] * sz, 0, x[1] * sx, y[1] * sy, z[1] * sz, 0, x[2] * sx, y[2] * sy, z[2] * sz, 0, o[0], o[1], o[2], 1]);

/** Draws one frame onto a 2D canvas. Returns false if this device can't, so the flat figure can be drawn instead. */
export function drawTrainer(canvas, move, shapes, j, secs, { yaw, colours: C, fit, dark, small }) {
  if (!start()) return false;
  const W = canvas.width, H = canvas.height, R = Math.PI / 180, cy = Math.cos(yaw * R), sy = Math.sin(yaw * R), cp = Math.cos(11 * R), sp = Math.sin(11 * R);
  const X = [cy, 0, -sy], Y = [-sy * sp, cp, -cy * sp], Z = [sy * cp, sp, cy * cp]; // right, up and towards the viewer
  build(move, shapes, j, secs, C, small, Z);
  if (surface.width < W || surface.height < H) { surface.width = Math.max(surface.width, W); surface.height = Math.max(surface.height, H); }
  const k = fit.k * 2, view = frameMatrix(X, Y, Z, k, k * W / H, -1 / 600, [-fit.x * k, fit.y * k * W / H, 0]);
  const sun = unit(add(add(X.map(n => n * -.5), [0, 1, 0], 1), Z, .62)), lx = unit(cross([0, 1, 0], sun)), ly = cross(sun, lx); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], near = -1e9, far = 1e9;
  for (let i = 0; i < nv; i += 3) { const o = i * 10, v = [V[o], V[o + 1], V[o + 2]], q = [dot(v, lx), dot(v, ly), dot(v, sun)], z = dot(v, Z); for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], q[a]); hi[a] = Math.max(hi[a], q[a]); } near = Math.max(near, z); far = Math.min(far, z); }
  const half = Math.max(hi[0] - lo[0], hi[1] - lo[1]) / 2 + 8, dz = (hi[2] - lo[2]) / 2 + 60, light = frameMatrix(lx, ly, sun, 1 / half, 1 / half, -1 / dz, [-(lo[0] + hi[0]) / 2 / half, -(lo[1] + hi[1]) / 2 / half, (lo[2] + hi[2]) / 2 / dz]);
  gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, V.subarray(0, nv * 10)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, I.subarray(0, ni));
  const body = prog.body, bind = () => { [3, 3, 3, 1].reduce((o, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o * 4); return o + n; }, 0); };
  gl.useProgram(body.p); bind(); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, depthFb); gl.viewport(0, 0, DEPTH, DEPTH); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(body.light, false, light); gl.uniform1f(body.flat_, 1); gl.drawElements(gl.TRIANGLES, solid, gl.UNSIGNED_SHORT, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, depthTex); gl.viewport(0, surface.height - H, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, surface.height - H, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
  gl.uniform1f(body.flat_, 0); gl.uniformMatrix4fv(body.view, false, view); gl.uniform3fv(body.sun, sun); gl.uniform3fv(body.eye, Z); gl.uniform1f(body.dark, dark ? 1 : 0); gl.uniform1f(body.near, near); gl.uniform1f(body.far, far); gl.uniform1i(body.map, 0); gl.uniform1f(body.clear_, 1); gl.drawElements(gl.TRIANGLES, solid, gl.UNSIGNED_SHORT, 0);
  if (ni > solid) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(body.clear_, clear); gl.drawElements(gl.TRIANGLES, ni - solid, gl.UNSIGNED_SHORT, solid * 2); }
  // the floor only shows the shadow that falls on it
  const fl = prog.floor; gl.useProgram(fl.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); const quad = new Float32Array([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]); gl.bindBuffer(gl.ARRAY_BUFFER, floorBuffer(quad)); for (const i of [1, 2, 3]) gl.disableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.uniformMatrix4fv(fl.view, false, view); gl.uniformMatrix4fv(fl.light, false, light); gl.uniform3fv(fl.mid, [j.pelvis[0], 0, 0]); gl.uniform1f(fl.dark, dark ? 1 : 0); gl.uniform1i(fl.map, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true);
  const g = canvas.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(surface, 0, 0, W, H, 0, 0, W, H); return true;
}
let fb = null, fbFor = null; const floorBuffer = q => { if (fbFor !== gl) { fbFor = gl; fb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.bufferData(gl.ARRAY_BUFFER, q, gl.STATIC_DRAW); } return fb; };
/** Builds a frame without drawing it, for the tests. */
export const shapeOf = (move, shapes, j, secs, small = false) => { build(move, shapes, j, secs, LOOKS.light, small, [0, 0, 1]); return { points: V.subarray(0, nv * 10), corners: I.subarray(0, ni) }; };

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
/** The trainer's own colours, for light and dark screens. */
export const LOOKS = Object.fromEntries(Object.entries({
  light: { skin: '#e6b08c', hair: '#3a2c28', eye: '#2a211f', glint: '#ffffff', lip: '#b56a5c', top: '#7faa62', trim: '#f1f0e6', shorts: '#3c4650', shoe: '#eceae2', sole: '#c98f45', bar: '#d2303e', rack: '#8d979f', strap: '#3f474e', wood: '#dca765', box: '#8f9aa3', pad: '#c3ccd2', wall: '#e3e7ea', yellow: '#e8c412', red: '#cf2f38', blue: '#3a62b8' },
  dark: { skin: '#e3ae8b', hair: '#4a3832', eye: '#2a211f', glint: '#ffffff', lip: '#b56a5c', top: '#86b468', trim: '#f1f0e6', shorts: '#66737f', shoe: '#e6e4dc', sole: '#c98f45', bar: '#e0404e', rack: '#7b8790', strap: '#9aa5ae', wood: '#dca765', box: '#55606a', pad: '#7c8892', wall: '#333b42', yellow: '#eccb22', red: '#e24a53', blue: '#5d86da' },
}).map(([k, o]) => [k, Object.fromEntries(Object.entries(o).map(([n, c]) => [n, rgb(c)]))]));
