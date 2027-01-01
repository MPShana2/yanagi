import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyLog, merge, encode, decode, canon } from '../js/merge.js';
import * as c from '../js/coach.js';
import { calendar } from '../js/calendar.js';
import { MOVES } from '../js/moves.js';
import { jointsAt } from '../js/body.js';
import * as p from '../js/plan.js';
import { scene, clockwork } from '../js/figure.js';
import { shapeOf } from '../js/trainer.js';

const log = (sessions = [], steps = {}) => ({ ...emptyLog(), steps, sessions: Object.fromEntries(sessions.map((s, i) => [`a${i}`, { k: 'strength', t0: i, u: i + 1, ...s }])) });

test('merge keeps both devices, newest change wins, and order does not matter', () => {
  const a = log([{ d: '2027-01-04' }]), b = emptyLog();
  b.sessions.b1 = { d: '2027-01-06', u: 5 }; b.sessions.a0 = { x: 1, u: 9 };
  const m = merge(a, b);
  assert.equal(Object.keys(m.sessions).length, 2); assert.equal(m.sessions.a0.x, 1);
  assert.equal(canon(m), canon(merge(b, a))); assert.equal(canon(merge(m, a)), canon(m));
  assert.equal(c.live(m).length, 1);
});
test('a tie settles the same way from both sides', () => {
  const a = emptyLog(), b = emptyLog(); a.steps.pull = { s: 'scap', u: 3 }; b.steps.pull = { s: 'arch', u: 3 };
  assert.equal(canon(merge(a, b)), canon(merge(b, a)));
});
test('encode and decode round trip, and refuse other files', () => {
  const a = log([{ d: '2027-01-04', note: 'café “quoted”\n' }]);
  assert.equal(canon(decode(encode(a))), canon(a));
  assert.equal(encode(decode(encode(emptyLog()))), encode(emptyLog()));
  assert.throws(() => decode('{"app":"ishigame"}')); assert.throws(() => decode('nope'));
});
test('targets add one rep to the weakest set and stop at the top', () => {
  assert.deepEqual(c.targets(log(), 'pull'), [5, 5, 5]);
  const ex = r => ({ d: '2027-01-04', ex: { pull: { s: 'scap', r } } });
  assert.deepEqual(c.targets(log([ex([6, 6, 5])]), 'pull'), [6, 6, 6]);
  assert.deepEqual(c.targets(log([ex([8, 8, 8])]), 'pull'), [8, 8, 8]);
  assert.deepEqual(c.targets(log([ex([6, 5])]), 'pull'), [6, 6, 5]);
  assert.deepEqual(c.targets(log([ex([7, null, null])]), 'pull'), [8, 7, 7]);
  assert.deepEqual(c.targets(log([], {}), 'core1'), [10, 10, 10]);
});
test('moving up needs three full sets at the top', () => {
  const up = r => c.advice(log(), { pull: { s: 'scap', r } }).up;
  assert.equal(up([8, 8, 8])[0].to.s, 'arch'); assert.equal(up([8, 8, 7]).length, 0); assert.equal(up([8, 8]).length, 0);
  assert.equal(c.advice(log(), { squat: { s: 'shrimp3', r: [8, 8, 8] } }).up.length, 0);
});
test('bands go up 10 lb at a time, then to the next step', () => {
  assert.deepEqual(p.nextBand([10]), [20]); assert.deepEqual(p.nextBand([50]).reduce((a, b) => a + b), 60);
  assert.equal(p.nextBand([10, 20, 30, 40, 50]), null);
  const step = p.LADDERS.hinge.steps[0];
  assert.deepEqual(c.nextUp('hinge', step, [30]), { s: 'rdl', b: [40] }); assert.equal(c.nextUp('hinge', step, [10, 50]).s, 'sldl');
  assert.deepEqual(c.nextUp('core2', p.LADDERS.core2.steps[0], [50]).b.reduce((a, b) => a + b), 60);
});
test('suggests easier only after two weak sessions', () => {
  const weak = { pull: { s: 'pullneg', r: [3, 2, 2] } };
  assert.equal(c.advice(log(), weak).down.length, 0);
  assert.equal(c.advice(log([{ d: '2027-01-04', ex: weak }]), weak).down[0].to.s, 'arch');
});
test('streak counts full weeks and does not punish the current one', () => {
  const s = ['2026-12-21', '2026-12-23', '2026-12-25', '2026-12-28', '2026-12-30', '2027-01-01', '2027-01-04'].map(d => ({ d }));
  assert.equal(c.weekStreak(log(s), 3, new Date(2027, 0, 5)), 2); assert.equal(c.weekStreak(log(), 3, new Date(2027, 0, 5)), 0);
});
test('climb always rises with the step', () => {
  assert.ok(c.climb('pull', { s: 'scap', r: [8, 8, 8] }) < c.climb('pull', { s: 'arch', r: [10] }));
});
test('the plan is well formed', () => {
  const ids = [...Object.values(p.LADDERS).flatMap(l => l.steps), ...p.STRETCHES, ...p.WARMUP].map(s => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const k of p.BLOCKS.flatMap(b => b.keys)) assert.ok(p.LADDERS[k]);
  for (const w of p.WARMUP) if (w.from) assert.ok(p.LADDERS[w.from[0]].steps.some(s => s.id === w.from[1]));
  for (const id of p.COOLDOWN) assert.ok(p.STRETCHES.some(s => s.id === id));
});
test('reads a log from before habits', () => { const l = decode('{"app":"yanagi","v":1,"settings":{"values":{},"u":0},"steps":{},"checks":{},"sessions":{}}'); assert.deepEqual(l.habits, {}); assert.equal(c.habits(l).length, 0); });
test('habit ticks from two devices are both kept, and an untick wins if later', () => {
  const a = emptyLog(), b = emptyLog(); a.ticks['2027-01-04/x'] = { v: 1, u: 1 }; b.ticks['2027-01-03/x'] = { v: 1, u: 1 };
  const m = merge(a, b), now = new Date(2027, 0, 4); assert.equal(c.habitCount(m, 'x', now, 7), 2); assert.equal(c.habitCount(m, 'x', now, 1), 1);
  assert.equal(c.habitCount(merge(m, { ...emptyLog(), ticks: { '2027-01-04/x': { x: 1, u: 2 } } }), 'x', now, 7), 1);
});
test('calendar starts on the next training day and repeats weekly', () => {
  const t = calendar(p.DEFAULT_WEEK, '07:30', new Date(2027, 0, 7));
  assert.match(t, /DTSTART:20270108T073000\r\n/); assert.match(t, /BYDAY=MO,WE,FR/); assert.match(t, /DTSTART:20270109T073000/); assert.match(t, /BYDAY=TU,SA/);
  assert.doesNotMatch(calendar(Array(7).fill('rest'), '07:30'), /VEVENT/);
});
test('every exercise, warm-up and stretch has a figure that reaches what it holds and stays above the floor', () => {
  for (const { id } of [...Object.values(p.LADDERS).flatMap(l => l.steps), ...p.WARMUP, ...p.STRETCHES]) {
    const m = MOVES[id]; assert.ok(m, id); const list = Array.isArray(m.pose), n = list ? m.pose.length : 1, loop = list ? { pose: [...m.pose, m.pose[0]] } : m;
    for (let u = 0; u <= n; u += 0.05) { const j = jointsAt(loop, Math.min(u, n)); assert.ok(j.miss < 1.5, `${id} misses by ${j.miss} at ${u}`); for (const k of ['elbow', 'hand', 'knee', 'foot', 'toe']) for (const s of ['r', 'l']) assert.ok(j[k][s][1] > -1, `${id} ${k} under the floor at ${u}`); }
  }
});
test('the trainer has a sound body in every exercise, on both sides and at both sizes', () => {
  for (const [id, m] of Object.entries(MOVES)) for (const flip of [false, true]) for (const small of [false, true]) for (const secs of [0, 1.3, 2.9]) {
    const { shapes, j } = scene(m, clockwork(m, secs).u, flip), { points, corners } = shapeOf(m, shapes, j, secs, small);
    assert.ok(points.length > 50000 && points.length < 400000, `${id} has ${points.length / 10} points`); assert.ok(points.every(Number.isFinite), `${id} has a broken point`);
    let top = 0; for (const c of corners) top = Math.max(top, c); assert.ok(top < points.length / 10, `${id} uses a missing point`);
  }
});
