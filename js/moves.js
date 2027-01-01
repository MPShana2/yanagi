// How each exercise moves. `go` is a loop of [where to, seconds, caption]; going nowhere is a pause.
const R = Math.PI / 180, sin = a => Math.sin(a * R), cos = a => Math.cos(a * R), mix = (a, b, u) => a + (b - a) * u;
const BAR = 225, UPBAR = { bar: [0, BAR] };
const rep = (down, up, a = 1.1, b = .9) => [[1, a, down], [1, .5, down], [0, b, up], [0, .45, up]];
const slow = (down, up) => [[1, 4, down], [1, .4, down], [0, 1, up], [0, .5, up]];
const held = (into, stay, out = 'Relax') => [[1, 1.4, into], [1, 3, stay], [0, 1.2, out], [0, .6, out]];

/* ---- pull ---- */
const GRIP = [0, BAR, 24], hangE = [.25, -1, .55];
const hang = { sh: [0, BAR - 60.5], s: 6, h: GRIP, e: hangE, fr: [-3, -84, 0], toe: [.45, -1, 0] };
const over = { sh: [-9, BAR - 15], t: -10, n: 4, h: GRIP, e: hangE, fr: [-5, -83, 0], toe: [.45, -1, 0] };
const RG = [0, 215, 20], ringHang = { ...hang, sh: [0, 154.5], h: RG }, ringOver = { ...over, sh: [-9, 203], h: [0, 215, 20] };
/* ---- squat ---- */
const reach = { hr: [57, 4, -6], e: [0, -1, .3] }, hips = { hr: [4, -42, 9], e: [-.7, 0, 1] };
const low = { p: [-25, 40], t: 36, n: -25, f: [0, 7, 15], k: [1, .1, .45], toe: [1, 0, .4] };
const tall = { f: [0, 7, 15], toe: [1, 0, .4] };
const shrimp = (foot0, foot1, arms = reach, arms1 = arms) => [{ p: [0, 91], t: 3, ...arms, f: { r: [0, 7, 7], l: foot0 }, k: { r: [1, 0, 0], l: [.3, -1, 0] }, toe: { r: [1, 0, 0], l: [-.5, .5, 0] } }, { p: [-20, 41], t: 42, n: -25, ...arms1, f: { r: [0, 7, 7], l: foot1 }, k: { r: [1, 0, 0], l: [.1, -1, 0] }, toe: { r: [1, 0, 0], l: foot1[1] < 15 ? [-1, 0, 0] : [-.6, .5, 0] } }];
/* ---- dip ---- */
const ringsUp = top => ({ rings: 'hand', anchor: [0, top, 24] });
const support = (y, z = 24) => ({ sh: [0, y + 59], h: [0, y, z], e: [-1, 0, .2] });
const dipLow = y => ({ sh: [17, y + 22], t: 24, n: -12, h: [0, y, 22], e: [-1, .5, .15] });
const legsUp = { fr: [-22, -72, 0], k: [1, -.2, 0], toe: [-.3, -1, 0] };
/* ---- rows: the body turns about the heels while the rings swing from a fixed point ---- */
function row(from, heel, z = 19, wide = false) {
  const body = a => ({ up: [-sin(a), cos(a)], sh: [heel[0] - 132 * sin(a), heel[1] + 132 * cos(a)] }), A = [body(from).sh[0] + (230 - body(from).sh[1]) / Math.tan(from * R), 230], far = Math.hypot(A[0] - body(from).sh[0], A[1] - body(from).sh[1]), L = far - 59;
  const at = a => { const b = body(a), k = wide ? 4 : 17; return [b.sh[0] - b.up[0] * k + cos(a) * 9, b.sh[1] - b.up[1] * k + sin(a) * 9]; };
  let lo = from - 60, hi = from; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, h = at(m); if (Math.hypot(A[0] - h[0], A[1] - h[1]) < L) lo = m; else hi = m; }
  const end = (lo + hi) / 2, ang = h => Math.atan2(h[0] - A[0], A[1] - h[1]), a0 = ang(body(from).sh), a1 = ang(at(end));
  return { anchor: [A[0], A[1], z], pose: u => { const a = mix(from, end, u), b = body(a), g = mix(a0, a1, u); return { sh: b.sh, t: -a, n: 8, h: [A[0] + L * Math.sin(g), A[1] - L * Math.cos(g), z + (wide ? 16 * u : 0)], e: wide ? [-.3, -.2, 1] : [-.4, -1, .25], f: [heel[0], heel[1], 8], k: [cos(a), sin(a), 0], toe: [cos(a), sin(a), .1] }; } };
}
/* ---- push-ups: the body turns about the toes ---- */
function push(y, { z = 24, e = [-1, 0, .55], x, lean = 24, down = 5, foot = 14 } = {}) {
  const ank = [0, foot], hx = x ?? Math.sqrt(144.4 ** 2 - (y - ank[1]) ** 2), a = Math.atan2(y - ank[1], hx) / R;
  return { hand: [hx, y], pose: u => { const g = mix(a + lean, a + down, u); return { sh: [132 * cos(g), ank[1] + 132 * sin(g)], t: 90 - g, n: -14, h: [hx, y, z], e, f: [ank[0], ank[1], 7], k: [0, -1, 0], toe: [.35, -1, 0] }; } };
}
const wall = push(128), incline = push(48, { x: 118, lean: 26.5, down: 4 }), flat = { x: 122, lean: 26.4, down: 7.2 }, floor = push(4, flat), dia = push(4, { ...flat, z: 5, e: [-1, .25, .5] }), ringP = push(22, { x: 113.7, lean: 26.3, down: 7 }), ppp = push(4, { x: 99, z: 23, lean: 23.4, down: 7, e: [-1, .1, .3] });
/* ---- kneeling and straight-body leans ---- */
const KNEEL = { f: [-41, 7, 9], k: [.3, -1, 0], toe: [-1, 0, 0] };
const plankFrom = (a, knee = 5) => [43 * sin(a), knee + 43 * cos(a)];
/** On hands and knees. */
const four = (dx = 0) => ({ p: [dx, 47], t: 74, n: -10, h: [47, 3, 17], e: [-1, 0, .1], f: [-41 , 6, 9], k: [.2, -1, 0], toe: [-1, 0, 0] });
/** Flat on the back, head towards -x. */
const back = { p: [0, 11], t: -91, n: 6 };
const side = (r, l) => ({ r, l });
const arc = (a, z = 34, l = 59) => { const w = Math.sqrt(l * l - z * z); return [w * sin(a), -w * cos(a), z]; };
const chair = (x0, x1, y, z = 24) => ({ box: [x0, x1, 0, y, -z, z] });

export const MOVES = {
  scap: { props: [UPBAR], pose: [hang, { ...hang, sh: [-4, BAR - 60], s: -5, t: -7 }], go: rep('Shoulder blades down, arms straight', 'Let your shoulders rise') },
  arch: { props: [UPBAR], pose: [hang, { ...hang, sh: [-17, BAR - 57.5], s: -5, t: -22, b: -24, n: -14, fr: [-16, -82, 0] }], go: held('Shoulder blades back, chest up', 'Hold the arch, arms straight') },
  pullneg: { props: [UPBAR, chair(-62, -24, 50, 22)], pose: [over, hang, { sh: [-16, BAR - 42], h: GRIP, e: hangE, f: [-34, 57, 9] }], go: [[1, 5, 'Lower as slowly as you can'], [1, .5, 'Full hang'], [2, .8, 'Step back up'], [3, .7, 'Step back up'], [3, .5, 'Chin over the bar']] },
  pullup: { props: [UPBAR], pose: [hang, over], go: rep('Drive your elbows down', 'Lower to a full hang', 1, 1.4) },
  pullring: { props: [{ rings: 'hand', anchor: [0, 262, 20] }, { bar: [0, 262] }], pose: [ringHang, ringOver], go: rep('Pull, and let the rings turn', 'Lower to a full hang', 1, 1.4) },
  pullhigh: { props: [UPBAR], pose: [hang, { ...over, sh: [-15, BAR - 3], t: -24, n: 6, e: [-.3, -1, .5], fr: [4, -83, 0] }], go: rep('Pull your chest to the bar', 'Lower under control', .9, 1.4) },

  sqassist: { props: [{ rings: 'hand', anchor: [66, 230, 14] }], pose: [{ ...tall, h: [45, 104, 14] }, { ...low, p: [-29, 41], t: 24, n: -12, h: [45, 101, 14] }], go: rep('Sit down between your heels', 'Stand up, arms helping a little', 1.5, 1.2) },
  squat: { pose: [{ ...tall, ...reach }, { ...low, ...reach }], go: rep('Knees out, hips below knees', 'Stand fully upright', 1.3, 1) },
  split: { pose: [{ p: [-4, 80], ...hips, f: side([36, 7, 9], [-45, 17, -9]), k: side([1, .2, 0], [.6, -1, 0]), toe: side([1, 0, 0], [.6, -1, 0]) }, { p: [-3, 47], ...hips, f: side([36, 7, 9], [-45, 17, -9]), k: side([1, .2, 0], [.35, -1, 0]), toe: side([1, 0, 0], [.6, -1, 0]) }], go: rep('Back knee straight down', 'Push through your front heel') },
  bulgarian: { props: [chair(-86, -50, 42)], pose: [{ p: [-4, 84], t: 6, ...hips, f: side([22, 7, 9], [-62, 48, -9]), k: side([1, .2, 0], [.5, -1, 0]), toe: side([1, 0, 0], [-1, -.05, 0]) }, { p: [-8, 46], t: 16, n: -8, ...hips, f: side([22, 7, 9], [-62, 48, -9]), k: side([1, .2, 0], [.1, -1, 0]), toe: side([1, 0, 0], [-1, -.05, 0]) }], go: rep('Lower until your thigh is level', 'Push through your front heel') },
  shrimp1: { pose: shrimp([-30, 42, -9], [-76, 8, -9]), go: rep('Back knee and toes land together', 'Lift both at once', 1.5, 1.1) },
  shrimp2: { pose: shrimp([-36, 50, -9], [-69, 35, -9]), go: rep('Only the knee touches', 'Stand, chest up', 1.6, 1.1) },
  shrimp3: { pose: shrimp([-20, 79, -12], [-38, 49, -12], { h: side([52, 128, 12], [-20, 83, -13]), e: side([0, -1, .3], [-1, 0, -.3]) }, { h: side([66, 76, 12], [-33, 55, -14]), e: side([0, -1, .3], [-1, 0, -.3]) }), go: rep('Hold your heel, knee to the floor', 'Stand, chest up', 1.7, 1.2) },

  suphalf: { props: [ringsUp(225)], pose: [{ ...support(78), sh: [2, 126], f: [26, 7, 9] }, { ...support(78), f: [18, 9, 9], toe: [.8, -.5, .1] }], go: held('Press down until your arms are straight', 'Shoulders down, toes light', 'Ease off') },
  support: { props: [ringsUp(250)], turn: [0, 35], pose: [{ ...support(112), fr: [4, -84, 0], toe: [.6, -1, 0] }, { ...support(112, 25), s: -4, fr: [6, -84, 0], toe: [.6, -1, 0] }], go: held('Push tall, rings close', 'Arms locked, shoulders down') },
  dipfeet: { props: [ringsUp(225)], pose: [{ ...support(70), f: [34, 7, 10] }, { ...dipLow(70), f: [52, 7, 10] }], go: rep('Lower, feet helping', 'Press to straight arms', 1.3, 1) },
  dipneg: { props: [ringsUp(250)], pose: [{ ...support(112), ...legsUp }, { ...dipLow(112), ...legsUp }, { sh: [12, 140], t: 8, h: [0, 112, 23], e: [-1, .2, .2], f: [12, 12, 9], toe: [.6, -.7, 0] }], go: [[1, 5, 'Lower for five seconds'], [1, .4, 'Shoulders level with elbows'], [2, .8, 'Feet down, step up'], [3, .8, 'Back to straight arms'], [3, .5, 'Steady first']] },
  dip: { props: [ringsUp(250)], pose: [{ ...support(112), ...legsUp }, { ...dipLow(112), ...legsUp }], go: rep('Elbows back, shoulders below them', 'Press to straight arms', 1.3, 1) },
  diprto: { props: [ringsUp(250)], turn: [60, 0], pose: [{ ...support(112, 29), ...legsUp }, { ...dipLow(112), ...legsUp }], go: [[1, 1.3, 'Lower under control'], [1, .3, 'Lower under control'], [0, 1.1, 'Press and turn the rings out'], [0, 1.2, 'Pause, palms forward']] },

  rdl: { props: [{ band: ['hand', 'sole'], tube: 'blue' }], pose: [{ hr: [8, -58, 1] }, { p: [-22, 87], t: 74, n: -22, hr: [-2, -56, 1], k: [1, .1, 0] }], go: rep('Push your hips back, flat back', 'Squeeze your glutes to stand', 1.5, 1) },
  sldl: { pose: [{ f: side([0, 7, 7], [-6, 12, -9]), hr: [4, -58, 2] }, { p: [-13, 88], t: 82, n: -20, hr: [-2, -58, 0], f: side([0, 7, 7], [-96, 92, -9]), k: side([1, 0, 0], [0, -1, 0]), toe: side([1, 0, 0], [0, -1, 0]) }], go: rep('Hinge, back leg rises', 'Stand tall', 1.6, 1.2) },
  ringcurl: { props: [{ rings: 'foot', anchor: [62, 225, 10] }], view: 25, pose: [{ p: [0, 27], t: -111, n: 26, h: [14, 4, 30], f: [84, 41, 10], k: [0, 1, 0], toe: [.3, 1, 0], e: [0, .3, 1] }, { p: [3, 46], t: -131, n: 46, h: [14, 4, 30], f: [42, 40, 10], k: [0, 1, 0], toe: [.3, 1, 0], e: [0, .3, 1] }], go: rep('Hips up, pull your heels in', 'Straighten slowly', 1.1, 1.8) },
  ringcurl1: { props: [{ rings: 'foot', only: 'r', anchor: [62, 225, 10] }], view: 25, pose: (() => { const a = { n: 46, h: [14, 4, 30], k: [0, 1, 0], toe: [.3, 1, 0], e: [0, .3, 1] }, f = [42, 40, 10]; return [{ ...a, p: [3, 46], t: -131, f: side(f, [42, 42, -10]) }, { ...a, p: [3, 46], t: -131, f: side(f, [40, 72, -10]) }, { ...a, p: [0, 27], t: -111, n: 26, f: side([84, 41, 10], [44, 70, -10]) }]; })(), go: [[1, .7, 'Take one heel out'], [2, 2.6, 'Straighten slowly on one leg'], [2, .3, 'Straighten slowly on one leg'], [1, .8, 'Curl back in'], [0, .7, 'Both heels in'], [0, .4, 'Both heels in']] },
  nordicneg: { props: [{ pad: [-41, 17] }], pose: u => { const a = mix(0, 74, u), d = Math.max(0, (u - .55) / .45), p = plankFrom(a), s = [p[0] + 47 * sin(a), p[1] + 47 * cos(a)]; return { p, t: a, n: -12 * u, h: [mix(s[0] + 24, 116, d), mix(s[1] - 10, 4, d), 20], e: [-.6, -.3, .8], ...KNEEL }; }, go: slow('Straight from knees to head, slowly', 'Catch, then push back up') },
  nordic: { props: [{ pad: [-41, 17] }], pose: u => { const a = mix(0, 70, u), p = plankFrom(a), s = [p[0] + 47 * sin(a), p[1] + 47 * cos(a)]; return { p, t: a, n: -12 * u, h: [s[0] + mix(20, 24, u), s[1] - mix(14, 20, u), 16], e: [-.7, -.5, .6], ...KNEEL }; }, go: [[1, 2.6, 'Lower under control'], [1, .2, 'Lower under control'], [0, 2, 'Pull up with your hamstrings'], [0, .5, 'Hips stay straight']] },

  rowup: { ...row(30, [0, 7]), props: [{ rings: 'hand' }], go: rep('Elbows back, squeeze', 'Lower to straight arms') },
  rowinc: { ...row(56, [0, 7]), props: [{ rings: 'hand' }], go: rep('Elbows back, squeeze', 'Lower to straight arms') },
  rowflat: { ...row(80, [0, 7]), props: [{ rings: 'hand' }], go: rep('Rings to your ribs, hips up', 'Lower to straight arms') },
  rowwide: { ...row(78, [0, 7], 24, true), view: 125, props: [{ rings: 'hand' }], go: rep('Elbows wide, hands to chest', 'Lower slowly', 1.1, 1.3) },
  rowfeet: { ...row(93, [0, 52]), props: [{ rings: 'hand' }, chair(-14, 24, 45)], go: rep('Rings to your ribs, body straight', 'Lower to straight arms') },

  pushwall: { ...wall, palm: 'wall', props: [{ wall: wall.hand[0] + 2 }], go: rep('Chest to the wall', 'Push until your shoulder blades spread') },
  pushinc: { ...incline, palm: 'top', props: [chair(incline.hand[0] - 14, incline.hand[0] + 26, 45, 36)], go: rep('Chest to the edge, body straight', 'Push all the way up') },
  pushup: { ...floor, go: rep('Chest just off the floor', 'Push all the way up') },
  pushdia: { ...dia, fingers: [1, 0, 0], view: 50, go: rep('Hands together, elbows close', 'Push all the way up') },
  pushring: { ...ringP, props: [{ rings: 'hand', anchor: [ringP.hand[0], 225, 24] }], view: 40, go: rep('Keep the rings close', 'Push up, turn your hands out') },
  pushppp: { ...ppp, fingers: [.3, 0, 1], go: rep('Stay leaning forward', 'Push up, still leaning') },

  plank: { pose: [{ sh: [128, 33], t: 72, n: -8, h: [161, 4, 14], e: [-1, -1, 0], f: [0, 14, 7], k: [0, -1, 0], toe: [.35, -1, 0] }, { sh: [128, 33], t: 82, n: -6, h: [161, 4, 14], e: [-1, -1, 0], f: [0, 14, 7], k: [0, -1, 0], toe: [.35, -1, 0] }], go: held('Lift your hips, tuck them under', 'One straight line', 'Rest') },
  rollknee: { props: [{ rings: 'hand', anchor: [80, 230, 15] }], pose: u => { const a = mix(8, 60, u), p = plankFrom(a); return { p, t: a, n: mix(0, -10, u), h: [mix(66, 130, u), mix(64, 72, u) - 5 * Math.sin(Math.PI * u), 15], e: [0, -1, .3], ...KNEEL }; }, go: rep('Reach forward, hips tucked', 'Pull back with your core', 1.7, 1.3) },
  rollfoot: { props: [{ rings: 'hand', anchor: [115, 250, 15] }], pose: u => { const a = mix(18, 60, u), c = [sin(a), cos(a)]; return { sh: [132 * c[0], 10 + 132 * c[1]], t: a, n: -6 * u, h: [mix(88, 168, u), mix(97, 104, u) - 9 * Math.sin(Math.PI * u), 15], e: [0, -1, .3], f: [0, 10, 8], k: [1, 0, 0], toe: [.8, -.5, 0] }; }, go: rep('Lean out in one piece', 'Pull back with your core', 1.8, 1.3) },
  pallof: { view: 55, props: [{ post: [14, -98] }, { band: ['hands', [14, 118, -98]], tube: 'yellow' }], pose: [{ p: [-3, 88], f: [0, 7, 19], h: [20, 118, 2], e: [-.4, -1, .6] }, { p: [-3, 88], f: [0, 7, 19], h: [55, 119, 2], e: [-.2, -1, .6] }], go: [[1, 1, 'Press straight out'], [1, 1.4, 'Don’t let the band turn you'], [0, 1, 'Back to your chest'], [0, .5, 'Back to your chest']] },
  archhold: { pose: [{ p: [0, 13], t: 92, n: -8, hr: [-50, -6, 12], e: [0, .4, 1], f: [-84, 8, 9], k: [0, -1, 0], toe: [-1, -.2, 0] }, { p: [0, 13], t: 84, b: -22, n: -4, hr: [-53, 4, 12], e: [0, .4, 1], f: [-81, 31, 9], k: [0, -1, 0], toe: [-1, .2, 0] }], go: held('Lift your chest and legs', 'Squeeze your glutes, look down') },
  revhyper: { palm: 'grip', props: [{ box: [3, 84, 0, 78, -30, 30] }], pose: [{ p: [-4, 90], t: 90, n: -12, h: [52, 82, 33], e: [0, .3, 1], fr: [-16, -76, 0], k: [1, 0, 0], toe: [.5, -.6, 0] }, { p: [-4, 90], t: 90, n: -12, h: [52, 82, 33], e: [0, .3, 1], fr: [-84, 3, 0], k: [0, -1, 0], toe: [-1, -.3, 0] }], go: rep('Lift until your legs are level', 'Lower slowly', 1.1, 1.5) },

  /* ---- bands instead of the bar and rings ---- */
  pulldown: { view: 35, props: [{ door: [74] }, { band: ['hand', [72, 190, 0]], tube: 'blue' }], pose: [{ p: [0, 48], t: -4, ...KNEEL, h: [32, 140, 15], e: [.1, -1, .6] }, { p: [0, 48], t: -8, n: 4, ...KNEEL, h: [16, 88, 25], e: [-.6, -1, .5] }], go: rep('Drive your elbows to your ribs', 'Let the handles rise slowly', 1.1, 1.5) },
  pulldown1: { view: 35, props: [{ door: [74] }, { band: ['handR', [72, 190, 0]], tube: 'blue' }], pose: [{ p: [0, 48], t: -4, ...KNEEL, h: side([32, 140, 13], [16, 50, -17]), e: side([.1, -1, .6], [-1, 0, -.5]) }, { p: [0, 48], t: -7, n: 4, ...KNEEL, h: side([15, 88, 25], [16, 50, -17]), e: side([-.6, -1, .5], [-1, 0, -.5]) }], go: rep('Pull your elbow to your side', 'Let it rise, chest square', 1.1, 1.5) },
  sqchair: { props: [chair(-66, -26, 42, 25)], pose: [{ ...tall, ...reach }, { ...low, p: [-38, 54], t: 38, n: -25, ...reach }], go: rep('Hips back, touch the seat', 'Stand without rocking', 1.5, 1) },
  sqband: { view: 32, props: [{ band: ['hand', 'sole'], tube: 'blue' }], pose: [{ ...tall, h: [17, 134, 24], e: [.5, -1, .35] }, { ...low, p: [-25, 42], t: 30, n: -20, h: [20, 82, 25], e: [.8, -1, .35] }], go: rep('Knees out, chest up', 'Push up against the tube', 1.4, 1.1) },
  bpress: { view: 30, props: [{ door: [-78] }, { band: ['hand', [-76, 118, 0]], tube: 'red' }], pose: [{ p: [-2, 87], t: 6, n: -4, f: side([-28, 9, 11], [20, 7, -11]), k: [1, .1, .1], toe: [1, 0, .15], h: [26, 120, 27], e: [-1, -.25, .7] }, { p: [1, 87], t: 8, n: -4, f: side([-28, 9, 11], [20, 7, -11]), k: [1, .1, .1], toe: [1, 0, .15], h: [62, 130, 8], e: [-.2, -.6, 1] }], go: rep('Press, hands together', 'Back slowly to your chest', 1, 1.4) },
  bpress1: { view: 30, props: [{ door: [-78] }, { band: ['handR', [-76, 118, 12]], tube: 'red' }], pose: [{ p: [-2, 87], t: 6, n: -4, f: side([-28, 9, 11], [20, 7, -11]), k: [1, .1, .1], toe: [1, 0, .15], h: side([26, 120, 27], [12, 92, -21]), e: side([-1, -.25, .7], [-.6, 0, -1]) }, { p: [1, 87], t: 8, n: -4, f: side([-28, 9, 11], [20, 7, -11]), k: [1, .1, .1], toe: [1, 0, .15], h: side([64, 132, 12], [14, 92, -21]), e: side([-.2, -.6, 1], [-.6, 0, -1]) }], go: rep('Press without turning', 'Come back slowly', 1, 1.4) },
  curlslide: { view: 25, props: [{ towel: true }], pose: [{ p: [5, 32], t: -118, n: 34, h: [6, 4, 30], e: [0, .3, 1], f: [41, 8, 9], k: [0, 1, 0], toe: [.8, .6, 0] }, { p: [0, 20], t: -102, n: 18, h: [6, 4, 30], e: [0, .3, 1], f: [79, 8, 9], k: [0, 1, 0], toe: [.45, 1, 0] }], go: [[1, 2, 'Slide out slowly, hips up'], [1, .3, 'Nearly straight'], [0, 1.1, 'Pull your heels back in'], [0, .5, 'Keep your hips high']] },
  browseat: { props: [{ band: ['hand', 'sole'], sole: [4, 3, 0], tube: 'blue' }], view: 30, pose: [{ p: [0, 11], t: 6, f: [80, 9, 8], k: [0, 1, 0], toe: [.15, 1, .1], h: [57, 44, 13], e: [0, -1, .5] }, { p: [0, 11], t: -3, f: [80, 9, 8], k: [0, 1, 0], toe: [.15, 1, .1], h: [17, 37, 22], e: [-1, .1, .35] }], go: rep('Handles to your ribs, squeeze', 'Straighten your arms slowly', 1, 1.4) },
  brow1: { view: 28, props: [{ band: ['handR', 'soleL'], tube: 'blue' }], pose: [{ p: [-16, 81], t: 58, n: -20, f: side([-40, 9, 11], [18, 7, -9]), k: [1, .1, .1], toe: [1, 0, .1], h: side([26, 49, 15], [12, 56, -14]), e: side([-1, 0, .2], [-.6, .3, -1]) }, { p: [-16, 81], t: 56, n: -20, f: side([-40, 9, 11], [18, 7, -9]), k: [1, .1, .1], toe: [1, 0, .1], h: side([6, 84, 24], [12, 56, -14]), e: side([-1, 1, .2], [-.6, .3, -1]) }], go: rep('Pull your elbow past your side', 'Lower slowly, back flat', 1, 1.4) },
  pushfeet: { ...push(4, { x: 126, lean: 24.9, down: 7, foot: 56 }), props: [chair(-26, 20, 42, 25)], go: rep('Chest just off the floor', 'Push all the way up') },
  planklong: { pose: [{ sh: [130, 29], t: 72, n: -8, h: [176, 4, 14], e: [-.2, -1, 0], f: [0, 14, 7], k: [0, -1, 0], toe: [.35, -1, 0] }, { sh: [130, 31], t: 82, n: -4, h: [176, 4, 14], e: [-.2, -1, 0], f: [0, 14, 7], k: [0, -1, 0], toe: [.35, -1, 0] }], go: held('Lift, elbows ahead of your shoulders', 'Hips tucked, squeeze hard', 'Rest') },

  /* ---- extra sessions ---- */
  xpress: { view: 35, props: [{ band: ['hand', 'sole'], tube: 'red' }], pose: [{ ...tall, h: [15, 136, 26], e: [.4, -1, .4] }, { ...tall, h: [9, 192, 29], e: [.3, -.3, 1], s: 3 }], go: rep('Press straight up, ribs down', 'Lower slowly to your shoulders', 1, 1.5) },
  xface: { view: 40, props: [{ door: [84] }, { band: ['hand', [82, 156, 0]], tube: 'red' }], pose: [{ p: [-4, 90], t: -2, f: side([-20, 7, 11], [14, 7, -11]), h: [52, 148, 7], e: [0, -.6, 1] }, { p: [-4, 90], t: -4, f: side([-20, 7, 11], [14, 7, -11]), h: [15, 160, 25], e: [-.5, -.1, 1] }], go: rep('Hands either side of your face', 'Straighten your arms slowly', 1, 1.5) },
  xext: { view: 60, props: [{ door: [10, -88] }, { band: ['handR', [10, 110, -86]], tube: 'yellow' }], pose: [{ h: side([27, 110, 0], [3, 94, -25]), e: side([-.6, -1, .5], [-.7, 0, -1]) }, { h: side([20, 110, 46], [3, 94, -25]), e: side([-.6, -1, .1], [-.7, 0, -1]) }], go: rep('Turn your forearm outwards', 'Come back slowly, elbow tucked', 1, 1.6) },
  xcurl: { view: 35, props: [{ band: ['hand', 'sole'], tube: 'red' }], pose: [{ ...tall, h: [7, 80, 24], e: [-1, -.2, .1] }, { ...tall, h: [25, 130, 23], e: [-.5, -1, .1] }], go: rep('Curl up, elbows still', 'Two seconds down', 1, 2) },
  xtri: { view: 35, props: [{ door: [66] }, { band: ['hand', [64, 190, 0]], tube: 'red' }], pose: [{ t: 6, n: -3, h: [33, 124, 15], e: [-1, -.6, .1] }, { t: 7, n: -3, h: [17, 80, 19], e: [-1, -.1, .1] }], go: rep('Press down until your arms are straight', 'Rise slowly, elbows pinned', 1, 1.5) },
  xabd: { view: 65, props: [{ door: [8, -78] }, { band: ['footR', [14, 12, -76]], tube: 'yellow' }], pose: [{ p: [0, 91, -2], f: side([12, 11, 9], [-2, 7, -10]), k: [1, 0, .05], h: side([2, 95, 26], [14, 122, -73]), e: side([-.7, 0, 1], [-.4, -1, -.2]) }, { p: [0, 91, -5], f: side([6, 25, 54], [-2, 7, -10]), k: [1, 0, .05], h: side([2, 95, 23], [14, 122, -73]), e: side([-.7, 0, 1], [-.4, -1, -.2]) }], go: rep('Lift out to the side, stand tall', 'Lower slowly', 1, 1.5) },
  xadd: { view: 65, props: [{ door: [8, 78] }, { band: ['footR', [14, 12, 76]], tube: 'yellow' }], pose: [{ p: [0, 91, -4], f: side([6, 17, 48], [-2, 7, -10]), k: [1, 0, .05], h: side([12, 122, 70], [2, 95, -30]), e: side([-.4, -1, .2], [-.7, 0, -1]) }, { p: [0, 91, -4], f: side([20, 14, -16], [-2, 7, -10]), k: [1, 0, .05], h: side([12, 122, 70], [2, 95, -30]), e: side([-.4, -1, .2], [-.7, 0, -1]) }], go: rep('Sweep across in front', 'Return slowly towards the door', 1, 1.5) },
  xcalf: { palm: 'wall', props: [{ wall: 52 }], pose: [{ p: [-3, 91], t: 2, h: [50, 128, 17], e: [-.2, -1, .4], f: side([0, 7, 7], [-26, 32, -10]), k: side([1, 0, .05], [.6, -1, 0]), toe: side([1, 0, 0], [-.6, -.8, 0]) }, { p: [3, 101], t: 2, h: [50, 134, 17], e: [-.2, -1, .4], f: side([4.5, 17.5, 7], [-22, 42, -10]), k: side([1, 0, .05], [.6, -1, 0]), toe: side([.7, -.72, 0], [-.6, -.8, 0]) }], go: [[1, .9, 'Rise onto the ball of your foot'], [1, .8, 'Pause at the top'], [0, 1.5, 'Lower slowly'], [0, .3, 'Lower slowly']] },
  xchop: { view: 60, props: [{ door: [8, -92] }, { band: ['hands', [10, 190, -90]], tube: 'red' }], pose: [{ p: [-2, 86], tw: 32, n: -4, f: [0, 7, 24], h: side([22, 164, -29], [20, 167, -34]), e: side([.3, -1, .3], [-.3, -1, -.5]) }, { p: [-3, 83], t: 14, tw: -32, f: [0, 7, 24], h: side([32, 82, 33], [33, 86, 28]), e: side([-.3, -.3, 1], [-.1, -.5, -1]) }], go: rep('Down and across to your far hip', 'Back up slowly', 1, 1.5) },
  xlift: { view: 60, props: [{ door: [8, -92] }, { band: ['hands', [10, 14, -90]], tube: 'yellow' }], pose: [{ p: [-6, 78], t: 20, tw: 32, n: -8, f: [0, 7, 24], h: side([30, 76, -20], [28, 80, -25]), e: side([-.1, -.6, 1], [-.3, -.4, -1]) }, { p: [-2, 88], tw: -32, n: -4, f: [0, 7, 24], h: side([38, 152, 24], [40, 149, 19]), e: side([-.3, -1, .5], [.3, -1, -.3]) }], go: rep('Up and across, over your shoulder', 'Come back slowly', 1, 1.5) },

  'w-band': { view: 50, props: [{ band: ['handR', 'handL'], tube: 'yellow' }], pose: [25, 100, 180, 235].map((a, i) => ({ hr: arc(a), e: [0, 0, 1], s: i === 2 ? 3 : 0 })), go: [[1, .7, 'Arms straight, tube wide'], [2, .9, 'Up and over'], [3, 1, 'Down behind you'], [2, 1, 'Back over'], [1, .9, 'And down'], [0, .7, 'And down']] },
  'w-sky': { view: 50, pose: [{ ...low, t: 30, h: [33, 62, 3], e: [0, -.6, 1] }, { ...low, t: 14, tw: -40, h: side([-14, 142, 20], [14, 60, -23]), e: side([-1, 0, 0], [-.4, .1, -1]) }, { ...low, t: 30, h: [33, 62, 3], e: [0, -.6, 1] }, { ...low, t: 14, tw: 40, h: side([14, 60, 23], [-14, 142, -20]), e: side([-.4, .1, 1], [-1, 0, 0]) }], go: [[1, 1, 'Reach one arm up'], [1, .6, 'Look up, heels down'], [2, .9, 'Back to the middle'], [3, 1, 'Other arm'], [3, .6, 'Look up, heels down'], [2, .9, 'Back to the middle']] },
  'w-wrist': { pose: [four(-7), four(8)], go: [[1, 1, 'Rock forward over your hands'], [1, .3, 'Rock forward over your hands'], [0, 1, 'And back'], [0, .3, 'And back']] },
  'w-bug': { view: 30, pose: (() => { const o = { ...back, k: [0, 1, 0], toe: [.6, .8, 0], e: [0, 0, 1] }, arm = [0, 59, 0], far = [-57, 12, 0], leg = [43, 41, 0], out = [83, 6, 0], start = { ...o, hr: arm, fr: leg }; return [start, { ...o, hr: side(far, arm), fr: side(leg, out) }, start, { ...o, hr: side(arm, far), fr: side(out, leg) }]; })(), go: [[1, 1.3, 'Opposite arm and leg, back flat'], [1, .3, 'Opposite arm and leg, back flat'], [2, 1.1, 'Return'], [3, 1.3, 'Other side'], [3, .3, 'Other side'], [2, 1.1, 'Return']] },

  's-back': { props: [{ band: ['handR', 'handL'], tube: 'yellow' }], pose: [{ hr: arc(172, 6), e: [0, 0, 1], s: 3 }, { t: -2, hr: arc(207, 6), e: [0, 0, 1], s: 3 }], go: held('Ease your arms back', 'Ribs down, body straight') },
  's-spine': { pose: [{ hr: [-13, 7, -7], e: [.7, 1, .15] }, { t: -3, b: -27, n: -8, hr: [-13, 1, -7], e: [.35, 1, .15] }], go: held('Lean back from your upper back', 'Lower back stays still') },
  's-clasp': { view: 215, props: [{ band: ['handR', 'handL'], tube: 'yellow' }], pose: [{ hr: side([-13, -10, -15], [-14, -36, 13]), e: side([.1, 1, .25], [0, -1, -.7]) }, { hr: side([-13, -16, -15], [-14, -28, 14]), e: side([-.1, 1, .15], [0, -1, -.6]) }], go: held('Pull your hands together', 'Gentle pull, stand tall') },
  's-cross': { view: 50, pose: [{ ...four(0) }, { ...four(0), p: [4, 46], t: 126, n: -20, tw: 48, h: side([26, 5, -46], [92, 4, -18]), e: side([1, 0, -.2], [0, .3, -1]) }], go: held('Slide one arm under', 'Let your shoulder sink') },
  's-wrist': { palm: 'side', view: 145, props: [{ wallz: 72 }], pose: [{ p: [0, 91, -4], h: side([-14, 136, 70], [2, 80, -25]), e: side([0, -1, 0], [-1, 0, -.2]) }, { p: [1, 91, 4], tw: 30, yaw: 10, h: side([-14, 136, 70], [6, 80, -18]), e: side([0, -1, 0], [-1, 0, -.2]) }], go: held('Turn your chest away', 'Arm straight, palm flat') },
  's-pike': { props: [chair(52, 92, 42)], pose: [{ p: [-6, 91], f: side([0, 7, 9], [68, 50, -9]), ...hips, toe: side([1, 0, 0], [.35, 1, 0]), k: side([1, 0, 0], [.3, 1, 0]) }, { p: [-6, 89], t: 62, n: -14, f: side([0, 7, 9], [68, 50, -9]), h: side([58, 67, -4], [56, 68, -14]), e: [0, .2, 1], toe: side([1, 0, 0], [.35, 1, 0]), k: side([1, 0, 0], [.3, 1, 0]) }], go: held('Lean from your hips, flat back', 'Front knee straight') },
  's-lunge': { pose: [{ p: [-20, 47], ...hips, f: side([34, 7, 9], [-64, 7, -9]), k: side([1, .4, 0], [.1, -1, 0]), toe: side([1, 0, 0], [-1, 0, 0]) }, { p: [2, 39], t: -4, ...hips, f: side([34, 7, 9], [-64, 7, -9]), k: side([1, .4, 0], [.1, -1, 0]), toe: side([1, 0, 0], [-1, 0, 0]) }], go: held('Tuck your hips, then lean in', 'Chest up') },
  's-pancake': { view: 50, pose: [{ p: [0, 11], t: 2, h: [30, 4, 7], e: [-1, .3, .15], f: [64, 8, 58], k: [0, 1, 0], toe: [.15, 1, .1] }, { p: [0, 11], t: 52, n: -18, h: [78, 4, 10], e: [-.3, .6, .7], f: [64, 8, 58], k: [0, 1, 0], toe: [.15, 1, .1] }], go: held('Tip forward from your hips', 'Flat back, knees up') },
  's-butterfly': { view: 55, pose: [{ p: [0, 11], t: 2, h: [33, 12, 6], e: [-.3, 0, 1], f: [33, 7, 4], k: [.2, .55, 1], toe: [1, 0, .05] }, { p: [0, 11], t: 32, n: -12, h: [33, 12, 6], e: [-.3, 0, 1], f: [33, 7, 4], k: [.2, .18, 1], toe: [1, 0, .05] }], go: held('Sit tall, lean forward', 'Let your knees sink') },
  's-calf': { pose: [{ p: [-9, 83], ...hips, f: side([30, 7, 9], [-46, 7, -9]), toe: side([1, 0, 0], [1, 0, 0]) }, { p: [6, 73], t: 9, ...hips, f: side([30, 7, 9], [-46, 7, -9]), toe: side([1, 0, 0], [1, 0, 0]) }], go: held('Push your front knee forward', 'Back heel down, leg straight') },
};
MOVES['w-arch'] = { ...MOVES.arch, go: rep('Pull into the arch', 'Relax to a hang') };
MOVES['w-sup'] = MOVES.support; MOVES['w-squat'] = MOVES.squat; MOVES['w-hinge'] = MOVES.sldl;
