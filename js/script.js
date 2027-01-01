// Turns a session into a list of timed parts with things to say. Pure functions, covered by the tests.
//
// A part is {id, kind, secs, name, line, fig, flip, cues: [{t, say}]}. Kinds: ready, work, switch, rest.
// A work part may carry `reps` and `pace` (seconds a rep), and `set` {key, i, n}: what to log when it ends.
import { LADDERS, WARMUP, STRETCHES, COOLDOWN, MINIS, bandName, stepIndex, rangeOf, blocksOf, extraOf } from './plan.js';
import { MOVES } from './moves.js';
import { current, awayKey } from './coach.js';

/* Everything the instructor says has a recording, one per sentence. After changing any words here or in plan.js, record the new lines: see tools/. */
export const PHRASES = { best: 'New best.', over: 'That’s everything. Well done. Pick up your phone when you’re ready, and save your workout.', mini: 'Done. Nice work.', swap: 'Switch sides.', last: 'That’s all of them. Well done.', pulses: 'Ten small pulses.', more: 'Ten more pulses.', first: 'First side.', breathe: 'Breathe slowly.',
  sample: 'Squat. Set 2 of 3. 6 reps. Push your knees out in line with your toes. 3. 2. 1. Go.' };
export const holdFor = secs => `Hold for ${secs} seconds.`;
/** Splits what's said into the sentences that were recorded. */
export const sentences = text => (text.match(/[^.!?]+/g) ?? []).map(s => s.trim()).filter(Boolean);

/** About how long a sentence takes to say. */
export const talk = text => text.split(/\s+/).length / 2.4 + 1;
/** One rep takes as long as it does in the animation, so the count and the trainer stay together. */
export const repSecs = (id, pace = 1) => Math.round(Math.max(2.4, MOVES[id].go.reduce((n, g) => n + g[1], 0)) * pace * 10) / 10;
export const length = parts => parts.reduce((n, p) => n + p.secs, 0);

const lower = s => s[0].toLowerCase() + s.slice(1), count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const into = secs => [3, 2, 1].map(n => ({ t: secs - n, say: String(n), now: true }));
/** Time to get into place: says the text, then counts in. */
function ready(p, text, least = 8, extra = []) {
  const secs = Math.ceil(Math.max(least, talk(text) + 4));
  return { kind: 'ready', ...p, secs, cues: [{ t: 0.2, say: text }, ...extra, ...into(secs)] };
}
function holding(p, secs, first = 'Hold.') {
  const cues = [{ t: 0, say: first, now: true }]; if (secs >= 20) cues.push({ t: secs / 2, say: 'Halfway.' }); cues.push(secs >= 12 ? { t: secs - 5, say: 'Five seconds.' } : { t: secs - 3, say: 'Three seconds.' });
  return { kind: 'work', ...p, secs, cues };
}
function counting(p, reps, pace) {
  const cues = [{ t: 0, say: 'Go.', now: true }];
  for (let k = 1; k <= reps; k++) cues.push({ t: Math.round((k * pace - 0.3) * 10) / 10, say: k === reps - 1 ? `${k}. One more.` : String(k), now: true });
  return { kind: 'work', ...p, reps, pace, secs: Math.round(reps * pace * 10) / 10, cues };
}
/** The work itself, both sides if it has them. */
function bout(p, step, n, pace, set) {
  const one = (side, flip) => { const q = { ...p, id: p.id + side, flip, line: side ? (flip ? 'Second side' : 'First side') : '' }; return step.hold ? holding(q, n) : counting(q, n, repSecs(step.id, pace)); };
  if (!step.side) return [{ ...one('', false), set }];
  const change = PHRASES.swap; return [one('/a', false), ready({ ...p, id: `${p.id}/s`, kind: 'switch', line: 'Switch sides', flip: true }, change, 7), { ...one('/b', true), set }];
}
const dose = (step, n, band) => `${step.hold ? count(n, 'second') : count(n, 'rep')}${step.side ? ' each side' : ''}${band ? `. With the ${bandName(band).split(' + ').join(' and ').toLowerCase()} tube${band.length > 1 ? 's' : ''}` : ''}`;

const loosen = (w, pace) => { const p = { id: `warm/${w.id}`, fig: w.id, name: w.n, sec: 'warm', warm: w.id, line: w.dose };
  const b = holding(p, Math.round(35 * pace), 'Go.'); if (w.id === 'w-wrist') b.cues[1].say = 'Halfway. Change direction.';
  return [ready({ ...p, id: `${p.id}/r`, warm: null, line: 'Get ready' }, `${w.n}. ${w.c}`), b]; };
const easeIn = (x, secs, sec, all = true) => { const p = { id: `${sec}/${x.id}`, fig: x.id, name: x.n, sec }, set = { stretch: x.id };
  const head = ready({ ...p, id: `${p.id}/r`, line: 'Get into position' }, `${x.n}. ${(all ? x.c : x.c.slice(0, 1)).join(' ')}`, 10);
  if (!x.side) return [head, { ...holding(p, secs, 'Hold, and breathe slowly.'), line: 'Hold and breathe', ...set }];
  return [head, { ...holding({ ...p, id: `${p.id}/a` }, secs, 'Hold, and breathe slowly.'), line: 'First side' }, ready({ ...p, id: `${p.id}/s`, kind: 'switch', line: 'Switch sides', flip: true }, 'Switch sides.', 8), { ...holding({ ...p, id: `${p.id}/b` }, secs, 'Hold, and breathe.'), line: 'Second side', flip: true, ...set }]; };

/** Away from home, the warm-ups that go with the bar and rings drop out with their ladders. */
export const warmups = ({ ex, m }) => WARMUP.filter(w => m ? extraOf(m).warm.includes(w.id) : !w.from || ex[w.from[0]] && stepIndex(w.from[0], ex[w.from[0]].s) >= stepIndex(w.from[0], w.from[1]));

/** A whole strength session, warm-up to cool-down. The draft is {ex: {key: {s, b, r, t}}, m: which extra session, if it is one}. */
export function workoutScript(draft, { rest = 90, restCore = 60, pace = 1 } = {}) {
  const { ex, m } = draft, blocks = blocksOf(draft), out = warmups(draft).flatMap(w => loosen(w, pace)), total = ex[blocks[0].keys[0]].r.length, sets = [];
  out[0] = { ...out[0], cues: [{ t: 0.2, say: `Let’s warm up. ${out[0].cues[0].say}` }, ...out[0].cues.slice(1).map(c => ({ ...c, t: c.t + 2 }))], secs: out[0].secs + 2 };
  for (const b of blocks) for (let i = 0; i < total; i++) for (const key of b.keys) sets.push({ b, i, key, step: LADDERS[key].steps[stepIndex(key, ex[key].s)], n: ex[key].t[i], first: i === 0 && key === b.keys[0] });
  let before = null;
  for (const q of sets) {
    const { b, i, key, step, n } = q, p = { id: `${b.id}/${i}/${key}`, fig: step.id, name: step.n, sec: b.id };
    const what = `${q.first ? `${b.name}${before ? ' next' : ''}. ` : before ? 'Next, ' : ''}${before && !q.first ? lower(step.n) : step.n}. ${total > 1 ? `Set ${i + 1} of ${total}. ` : ''}${dose(step, n, ex[key].b)}.`, tips = i === 0 ? step.c.join(' ') : step.c[i % step.c.length];
    const pause = before && { ...p, id: `${p.id}/rest`, kind: 'rest', line: `Next: ${lower(step.n)}`, after: before.set };
    if (!before) out.push(ready({ ...p, id: `${p.id}/r`, line: 'Get ready' }, `Warm-up done. ${what} ${tips}`, 20));
    else { // the next exercise is explained while you rest
      const base = before.light && b.light ? restCore : rest, text = `Rest. ${what} ${tips}`, secs = Math.ceil(Math.max(base, talk(text) + 16));
      out.push({ ...pause, secs, cues: [{ t: 0.4, say: text, best: true }, { t: secs - 10, say: 'Ten seconds.' }, ...into(secs)] });
    }
    out.push(...bout(p, step, n, pace, { key, i, n })); before = { set: { key, i, n }, light: b.light };
  }
  if (m) return out;
  const cool = COOLDOWN.flatMap(id => easeIn(STRETCHES.find(x => x.id === id), 30, 'cool'));
  cool[0] = { ...cool[0], after: before.set, secs: cool[0].secs + 6, cues: [{ t: 0.4, say: `That’s all the strength work. Now cool down. ${cool[0].cues[0].say}`, best: true }, ...into(cool[0].secs + 6)] };
  return [...out, ...cool];
}
/** A mini session: a few things in a row, with no logging and no long rests. Strength moves use the step below your own, as you aren't warm. */
export function miniScript(mini, log, { pace = 1, away = false } = {}) {
  return mini.parts.flatMap(([kind, name, secs]) => {
    const id = kind === 'ladder' && away ? awayKey(log, name) : name;
    if (kind === 'warm') return loosen(WARMUP.find(w => w.id === id), pace);
    if (kind === 'stretch') return easeIn(STRETCHES.find(x => x.id === id), secs ?? 30, 'mini', true);
    const at = current(log, id).i, easier = LADDERS[id].steps.slice(0, Math.max(1, at)).filter(x => !away || !x.home), step = easier.at(-1) ?? LADDERS[id].steps[at], band = step.band, n = step.hold ? 15 : rangeOf(id, step)[0], p = { id: `mini/${id}`, fig: step.id, name: step.n, sec: 'mini' };
    return [ready({ ...p, id: `${p.id}/r`, line: 'Get ready' }, `${step.n}. ${dose(step, n, band)}. ${step.c.join(' ')}`, 12), ...bout(p, step, n, pace, { mini: id, n })];
  });
}
export const miniOf = id => MINIS.find(m => m.id === id);
