// Works out what to do next from what has been logged. Pure functions, covered by the tests.
import { LADDERS, LADDER_KEYS, rangeOf, stepIndex, nextBand, SETS } from './plan.js';

/** Where you are on a ladder: {step, i, band}. Everyone starts on the first step. */
export function current(log, key) {
  const at = log.steps[key], i = at ? stepIndex(key, at.s) : 0, step = LADDERS[key].steps[i];
  return { i, step, band: step.band ? at?.b ?? step.band : null };
}
export const live = log => Object.entries(log.sessions).filter(([, s]) => !s.x).map(([id, s]) => ({ id, ...s })).sort((a, b) => b.d.localeCompare(a.d) || b.t0 - a.t0);

const sameBand = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Earlier goes at this exact step and band, newest first. */
export function history(log, key, stepId, band) {
  return live(log).filter(s => s.ex?.[key]?.s === stepId && (band === undefined || sameBand(s.ex[key].b, band))).map(s => ({ d: s.d, r: s.ex[key].r }));
}

/** What to aim for in each set: last time, plus one rep (or 5 seconds) on the weakest set. */
export function targets(log, key, sets = SETS) {
  const { step, band } = current(log, key), [lo, hi] = rangeOf(key, step);
  const last = history(log, key, step.id, band)[0]?.r.filter(n => n > 0);
  if (!last?.length) return Array(sets).fill(lo);
  const t = Array.from({ length: sets }, (_, i) => Math.min(hi, last[i] ?? last[last.length - 1]));
  const weakest = t.indexOf(Math.min(...t));
  t[weakest] = Math.min(hi, t[weakest] + (step.hold ? 5 : 1));
  return t;
}

/** The next thing up: a heavier band, or the next step. Null at the top of the ladder. */
export function nextUp(key, step, band) {
  const ladder = LADDERS[key], i = stepIndex(key, step.id), next = ladder.steps[i + 1];
  if (step.band && (!next || (band ?? step.band).reduce((a, b) => a + b, 0) < 60)) { const b = nextBand(band ?? step.band); if (b) return { s: step.id, b }; }
  return next ? { s: next.id, ...(next.band && { b: next.band }) } : null;
}
/** Every one of three full sets reached the top of the range. */
export const mastered = (key, step, reps) => reps.length >= SETS && reps.every(n => n >= rangeOf(key, step)[1]);

/** After a session: which ladders are ready to move, and which look too hard. */
export function advice(log, ex) {
  const up = [], down = [];
  for (const key of LADDER_KEYS) {
    const e = ex[key]; if (!e) continue;
    const i = stepIndex(key, e.s), step = LADDERS[key].steps[i], reps = e.r.filter(n => n != null);
    if (!reps.length) continue;
    if (mastered(key, step, reps)) { const to = nextUp(key, step, e.b); if (to) up.push({ key, to }); continue; }
    const lo = rangeOf(key, step)[0], weak = r => r.filter(n => n != null).every(n => n < lo);
    const before = history(log, key, e.s, e.b)[0];
    if (i > 0 && weak(reps) && before && weak(before.r)) down.push({ key, to: { s: LADDERS[key].steps[i - 1].id } });
  }
  return { up, down };
}

/** Height on a ladder as one number: whole steps, plus how far through the rep range. */
export function climb(key, e) {
  const i = stepIndex(key, e.s), step = LADDERS[key].steps[i], [lo, hi] = rangeOf(key, step), r = e.r.filter(n => n != null);
  const avg = r.reduce((a, b) => a + b, 0) / (r.length || 1);
  return i + Math.max(0, Math.min(0.9, 0.9 * (avg - lo + 1) / (hi - lo + 1)));
}

/* ---------- days and weeks ---------- */
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const weekday = d => (d.getDay() + 6) % 7;
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const monday = d => addDays(d, -weekday(d));

/** Weeks in a row with at least `goal` strength sessions. This week only counts once it's done. */
export function weekStreak(log, goal, now = new Date()) {
  const n = {};
  for (const s of live(log)) if (s.k === 'strength') { const w = iso(monday(fromIso(s.d))); n[w] = (n[w] ?? 0) + 1; }
  let w = monday(now), count = (n[iso(w)] ?? 0) >= goal ? 1 : 0;
  for (w = addDays(w, -7); (n[iso(w)] ?? 0) >= goal; w = addDays(w, -7)) count++;
  return count;
}

/* ---------- habits ---------- */
export const habits = log => Object.entries(log.habits).filter(([, x]) => !x.x).map(([id, x]) => ({ id, ...x })).sort((a, b) => a.t - b.t);
export const tickKey = (id, day) => `${day}/${id}`;
export const ticked = (log, id, day) => !!log.ticks[tickKey(id, day)]?.v;
/** Days done out of the last `days`, today included. */
export const habitCount = (log, id, now, days) => Array.from({ length: days }, (_, i) => iso(addDays(now, -i))).filter(d => ticked(log, id, d)).length;
