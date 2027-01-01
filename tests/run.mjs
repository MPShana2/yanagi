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
import { workoutScript, miniScript, length, talk } from '../js/script.js';
import { runner } from '../js/runner.js';
import { readFileSync, readdirSync } from 'node:fs';
import { sentences } from '../js/script.js';
import { everyLine } from '../tools/lines.mjs';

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
const fresh = (l, n, keys = p.LADDER_KEYS) => Object.fromEntries(keys.map(k => { const { step, band } = c.current(l, k); return [k, { s: step.id, ...(band && { b: band }), r: Array(n).fill(null), t: c.targets(l, k, n) }]; }));
test('the instructor covers every set once, and finishes talking before the count', () => {
  const top = Object.fromEntries(p.LADDER_KEYS.map(k => [k, { s: p.LADDERS[k].steps.at(-1).id, u: 1 }]));
  for (const steps of [{}, top]) for (const n of [1, 2, 3]) for (const rest of [45, 90]) {
    const l = log([], steps), parts = workoutScript({ ex: fresh(l, n) }, { rest, restCore: 45 }), sets = parts.filter(q => q.set).map(q => `${q.set.key}/${q.set.i}`);
    assert.equal(sets.length, n * 9); assert.equal(new Set(sets).size, n * 9); assert.equal(new Set(parts.map(q => q.id)).size, parts.length, 'ids are unique');
    for (const q of parts) { assert.ok(MOVES[q.fig], q.fig); for (let i = 1; i < q.cues.length; i++) assert.ok(q.cues[i].t >= q.cues[i - 1].t, `${q.id} cues in order`); assert.ok(q.cues.every(x => x.t < q.secs && !/undefined|NaN/.test(x.say)), q.id);
      if (q.kind !== 'work') { const count = q.cues.find(x => x.say === '3'); assert.ok(q.cues[0].t + talk(q.cues[0].say) <= count.t, `${q.id} talks over the count`); } else if (q.pace) assert.equal(q.cues.length, q.reps + 1); }
  }
});
test('away from home, nothing needs the bar or rings, and steps that travel are kept', () => {
  const top = Object.fromEntries(p.ALL_KEYS.map(k => [k, { s: p.LADDERS[k].steps.at(-1).id, u: 1 }]));
  for (const steps of [{}, top, ...[1, 2, 3, 4].map(i => Object.fromEntries(p.LADDER_KEYS.map(k => [k, { s: p.LADDERS[k].steps[Math.min(i, p.LADDERS[k].steps.length - 1)].id, u: 1 }])))]) {
    const l = log([], steps), keys = p.LADDER_KEYS.map(k => c.awayKey(l, k)), ex = fresh(l, 3, keys); assert.equal(new Set(keys).size, 9);
    for (const k of keys) { const { step } = c.current(l, k), rings = m => (m.props ?? []).some(q => q.rings || q.bar || q.post && k !== 'core2'); assert.ok(!step.home && !p.LADDERS[k].home && !rings(MOVES[step.id]), step.id); assert.ok(!/\bring|\bbar\b/i.test(step.c.join(' ').replace('chair or low rack bar', 'chair')), step.id); }
    assert.deepEqual(p.blocksOf({ ex }).flatMap(b => b.keys), keys);
    const parts = workoutScript({ ex }); assert.equal(parts.filter(q => q.set).length, 27); for (const q of parts) assert.ok(!['w-arch', 'w-sup'].includes(q.fig));
    for (const m of p.MINIS.filter(x => !x.home)) for (const q of miniScript(m, l, { away: true })) assert.ok(!(MOVES[q.fig].props ?? []).some(x => x.rings || x.bar), `${m.id} ${q.fig}`);
  }
  assert.equal(c.awayKey(log(), 'pull'), 'b-pull'); assert.equal(c.awayKey(log(), 'push'), 'push'); assert.equal(c.awayKey(log([], { squat: { s: 'squat', u: 1 } }), 'squat'), 'squat');
  const a = { from: '2027-01-10', to: '2027-01-17' }; assert.deepEqual(['2027-01-09', '2027-01-10', '2027-01-17', '2027-01-18'].map(d => c.isAway(a, d)), [false, true, true, false]); assert.equal(c.isAway(null, '2027-01-10'), false);
});
test('extra sessions run on their own, move up by band, and do not count as strength', () => {
  for (const x of p.EXTRAS) for (const n of [2, 3]) { const ex = fresh(log(), n, x.keys), parts = workoutScript({ ex, m: x.id }, { rest: 90, restCore: 60 }), mins = length(parts) / 60; assert.equal(parts.filter(q => q.set).length, n * x.keys.length); assert.ok(!parts.some(q => q.sec === 'cool')); assert.ok(mins > 5 && mins < 25, `${x.id} takes ${mins}`); assert.deepEqual(p.sectionsOf({ ex, m: x.id }).map(s => s.id), ['warm', 'extra', 'end']); }
  assert.deepEqual(c.advice(log(), { 'x-curl': { s: 'xcurl', b: [20], r: [15, 15, 15] } }).up[0].to, { s: 'xcurl', b: [30] }); assert.deepEqual(c.advice(log(), { 'b-pull': { s: 'pulldown', b: [50, 10], r: [12, 12, 12] } }).up[0].to, { s: 'pulldown1', b: [30] });
  const l = log([{ d: '2027-01-04', k: 'extra', m: 'arms', t1: 60000, ex: { 'x-curl': { s: 'xcurl', b: [20], r: [10, 11] } } }]), m = c.lookBack(l, '2027-01'); assert.deepEqual([m.strength, m.extra, m.sets], [0, 1, 2]); assert.equal(c.allBests(l)[0].n, 11);
});
test('minis are short and never use a harder step than yours', () => {
  const l = log([], { pull: { s: 'pullup', u: 1 }, push: { s: 'pushup', u: 1 } });
  for (const m of p.MINIS) { const parts = miniScript(m, l), mins = length(parts) / 60; assert.ok(mins > 0.8 && mins < 6, `${m.id} takes ${mins}`); assert.ok(!parts.some(q => ['pullup', 'pushup'].includes(q.fig)), m.id); }
});
test('the runner speaks on time, pauses, adds time, and waits if the phone slept', () => {
  let t = 0; const said = [], done = [], part = (id, secs, cues) => ({ id, secs, cues: cues.map(([x, say]) => ({ t: x, say })) });
  const r = runner([part('a', 20, [[0, 'hi'], [10, 'ten'], [17, '3']]), part('b', 5, [[0, 'go']])], { say: q => said.push(`${t / 1000}:${q.say}`), part: () => {}, done: q => done.push(q.id), over: () => done.push('over') }, { now: () => t });
  const pass = s => { for (let i = 0; i < s * 10; i++) { t += 100; r.tick(); } };
  pass(5); assert.deepEqual(said, []); r.play(); pass(11); assert.equal(said.length, 2); r.add(30); pass(3); assert.equal(said.length, 2, 'late cues move with the end');
  r.pause(); pass(60); r.play(); t += 600000; r.tick(); assert.deepEqual(done, [], 'sleeping logs nothing'); pass(40); assert.deepEqual(done, ['a', 'over'].slice(0, 1)); assert.ok(said.some(x => /:3$/.test(x)) && said.some(x => /:go$/.test(x))); pass(6); assert.deepEqual(done, ['a', 'b', 'over']);
});
test('effort steers the next targets', () => {
  const s = f => log([{ d: '2027-01-04', ex: { pull: { s: 'scap', r: [6, 6, 5], ...(f && { f }) } } }]);
  assert.deepEqual(c.targets(s(), 'pull'), [6, 6, 6]); assert.deepEqual(c.targets(s(1), 'pull'), [7, 7, 6]); assert.deepEqual(c.targets(s(3), 'pull'), [6, 6, 5]);
  assert.equal(c.advice(emptyLog(), { pull: { s: 'scap', r: [8, 8, 8], f: 3 } }).up[0].wait, true); assert.equal(c.advice(emptyLog(), { pull: { s: 'scap', r: [8, 8, 8] } }).up[0].wait, undefined);
});
test('bests, the monthly look back and challenges', () => {
  const ses = (d, s, r) => ({ d, t1: 600000, ex: { pull: { s, r } } }), l = log([ses('2026-12-28', 'scap', [5, 5, 5]), ses('2027-01-04', 'scap', [7, 8, 8]), ses('2027-01-06', 'arch', [12, 10, 10]), { k: 'mini', m: 'bar', d: '2027-01-07', t1: 60000 }]);
  assert.deepEqual(c.newBests(l, { pull: { s: 'scap', r: [9, 8, 8] } }), [{ key: 'pull', s: 'scap', b: undefined, n: 9, was: 8 }]); assert.deepEqual(c.newBests(l, { push: { s: 'pushwall', r: [9] } }), []);
  assert.deepEqual(c.allBests(l).map(b => [b.key, b.s, b.n]), [['pull', 'arch', 12]]);
  l.checks.a = { d: '2026-12-01', v: { toe: -10, fly: 20 }, u: 1 }; l.checks.b = { d: '2027-01-20', v: { toe: -6.5, fly: 17 }, u: 2 };
  const m = c.lookBack(l, '2027-01'); assert.deepEqual([m.strength, m.mini, m.days, m.sets], [2, 1, 3, 6]); assert.deepEqual(m.climbs, [{ key: 'pull', from: 0, to: 1 }]); assert.deepEqual(m.bests.map(b => [b.s, b.was, b.n]), [['scap', 5, 8]]); assert.deepEqual(m.flex.map(f => [f.id, f.gain]), [['toe', 3.5], ['fly', 3]]);
  const ch = id => p.CHALLENGES.find(x => x.id === id), now = new Date(2027, 0, 10);
  const minis = c.challenge(l, ch('minis'), { d: '2027-01-01' }, now); assert.deepEqual([minis.n, minis.of, minis.done, minis.over, minis.daysLeft], [1, 20, false, false, 21]);
  assert.equal(c.challenge(l, ch('minis'), { d: '2027-01-01' }, new Date(2027, 1, 5)).over, true); assert.equal(c.challenge(l, ch('toes'), { d: '2027-01-01' }, now).done, false);
  const up = c.challenge(l, ch('pullup'), { d: '2027-01-01' }, now); assert.equal(up.of, 4); assert.equal(up.done, false); l.sessions.z = { k: 'strength', d: '2027-01-09', t0: 9, t1: 10, u: 9, ex: { pull: { s: 'pullup', r: [1] } } }; assert.equal(c.challenge(l, ch('pullup'), { d: '2027-01-01' }, now).done, true);
});
test('every voice has a recording of every line, and they fit in the time there is', () => {
  const lines = everyLine(), dir = new URL('../voice/', import.meta.url), packs = readdirSync(dir).filter(f => f.endsWith('.bin')); assert.deepEqual(packs.sort(), ['emma.bin', 'heart.bin', 'michael.bin']);
  for (const f of packs) {
    const b = readFileSync(new URL(f, dir)), n = b.readUInt32LE(0), index = JSON.parse(b.subarray(4, 4 + n)).lines, data = b.subarray(4 + n);
    for (const t of lines) { assert.ok(index[t], `${f} is missing “${t}”`); const [at, size] = index[t]; assert.equal(data.toString('latin1', at, at + 4), 'OggS'); assert.ok(at + size <= data.length); }
    const secs = text => sentences(text).reduce((x, s) => x + index[s][2] / 1000 + 0.18, 0);
    for (let level = 0; level < 7; level++) for (const sets of [1, 3]) { const steps = Object.fromEntries(p.ALL_KEYS.map(k => [k, { s: p.LADDERS[k].steps[Math.min(level, p.LADDERS[k].steps.length - 1)].id, u: 1 }])), l = log([], steps);
      for (const q of [...workoutScript({ ex: fresh(l, sets) }, { rest: 45, restCore: 45 }), ...workoutScript({ ex: fresh(l, sets, p.LADDER_KEYS.map(k => c.awayKey(l, k))) }, { rest: 45, restCore: 45 }), ...p.EXTRAS.flatMap(x => workoutScript({ ex: fresh(l, sets, x.keys), m: x.id }, { rest: 45, restCore: 45 })), ...p.MINIS.flatMap(m => [...miniScript(m, l), ...miniScript(m, l, { away: true })])]) { const first = q.cues[0], next = q.cues[1]; if (q.kind !== 'work' && next) assert.ok(first.t + (q.kind === 'rest' ? index['New best'][2] / 1000 : 0) + secs(first.say) <= next.t, `${f} ${q.id}: “${first.say}” runs ${(first.t + secs(first.say) - next.t).toFixed(1)} s over`); if (q.pace) for (const c of q.cues.slice(0, -2)) assert.ok(secs(c.say) < q.pace + 0.2, `${f} ${c.say}`); } }
    for (const s of p.STRETCHES) assert.ok(secs(`${s.n}. ${s.c.join(' ')} First side.`) < Math.max(12, Math.ceil(talk(`${s.n}. ${s.c.join(' ')}`) + 1)) + 0.5, `${f} ${s.id}`);
  }
});
