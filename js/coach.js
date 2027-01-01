// Works out what to do next from what has been logged. Pure functions, covered by the tests.
import { LADDERS, LADDER_KEYS, ALL_KEYS, rangeOf, stepIndex, nextBand, SETS, CHECKS } from './plan.js';

/** Where you are on a ladder: {step, i, band}. Everyone starts on the first step. */
export function current(log, key) {
  const at = log.steps[key], i = at ? stepIndex(key, at.s) : 0, step = LADDERS[key].steps[i];
  return { i, step, band: step.band ? at?.b ?? step.band : null };
}
/** The ladder to train away from the bar and rings: the same one if it needs neither, otherwise its stand-in. */
export const awayKey = (log, key) => { const l = LADDERS[key]; return l.away && (l.home || current(log, key).step.home) ? l.away : key; };
/** Whether a day falls inside the holiday dates, {from, to}. */
export const isAway = (away, day) => !!away && day >= away.from && day <= away.to;
export const live = log => Object.entries(log.sessions).filter(([, s]) => !s.x).map(([id, s]) => ({ id, ...s })).sort((a, b) => b.d.localeCompare(a.d) || b.t0 - a.t0);

const sameBand = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Earlier goes at this exact step and band, newest first. */
export function history(log, key, stepId, band) {
  return live(log).filter(s => s.ex?.[key]?.s === stepId && (band === undefined || sameBand(s.ex[key].b, band))).map(s => ({ d: s.d, r: s.ex[key].r, f: s.ex[key].f }));
}

/** What to aim for in each set: last time, plus one rep (or 5 seconds) on the weakest set.
 *  If last time felt easy every set goes up, and if it was very hard nothing does. */
export function targets(log, key, sets = SETS) {
  const { step, band } = current(log, key), [lo, hi] = rangeOf(key, step);
  const past = history(log, key, step.id, band)[0], last = past?.r.filter(n => n > 0), more = step.hold ? 5 : 1;
  if (!last?.length) return Array(sets).fill(lo);
  const t = Array.from({ length: sets }, (_, i) => Math.min(hi, last[i] ?? last[last.length - 1]));
  if (past.f === 3) return t;
  if (past.f === 1) return t.map(n => Math.min(hi, n + more));
  const weakest = t.indexOf(Math.min(...t));
  t[weakest] = Math.min(hi, t[weakest] + more);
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
  for (const key of ALL_KEYS) {
    const e = ex[key]; if (!e) continue;
    const i = stepIndex(key, e.s), step = LADDERS[key].steps[i], reps = e.r.filter(n => n != null);
    if (!reps.length) continue;
    if (mastered(key, step, reps)) { const to = nextUp(key, step, e.b); if (to) up.push({ key, to, ...(e.f === 3 && { wait: true }) }); continue; }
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

/* ---------- personal bests ---------- */
/** The best single set so far at this exact step and band, or null before the first go. */
export function bestSet(log, key, stepId, band) {
  let top = null; for (const s of history(log, key, stepId, band)) for (const n of s.r) if (n > 0 && (!top || n >= top.n)) top = { n, d: s.d };
  return top;
}
/** Sets in this session that beat every earlier one. A first go doesn't count as a best. */
export const newBests = (log, ex) => Object.entries(ex).flatMap(([key, e]) => { const n = Math.max(0, ...e.r.map(x => x ?? 0)), was = bestSet(log, key, e.s, e.b); return was && n > was.n ? [{ key, s: e.s, b: e.b, n, was: was.n }] : []; });
/** Your best set at the hardest step you've trained on each ladder. */
export const allBests = log => ALL_KEYS.flatMap(key => { const done = live(log).filter(s => s.ex?.[key]?.r.some(n => n > 0)).map(s => s.ex[key]); if (!done.length) return [];
  const high = Math.max(...done.map(e => stepIndex(key, e.s))), top = done.filter(e => stepIndex(key, e.s) === high).sort((a, b) => load(b.b) - load(a.b))[0]; return [{ key, s: top.s, b: top.b, ...bestSet(log, key, top.s, top.b ?? null) }]; });
const load = b => (b ?? []).reduce((x, y) => x + y, 0);

/* ---------- a month in review ---------- */
/** month is 'YYYY-MM'. */
export function lookBack(log, month) {
  const all = live(log).reverse(), here = all.filter(s => s.d.startsWith(month)), before = all.filter(s => s.d < month), of = k => here.filter(s => s.k === k).length;
  const climbs = ALL_KEYS.flatMap(key => { const mine = here.filter(s => s.ex?.[key]); if (!mine.length) return []; const from = before.filter(s => s.ex?.[key]).at(-1) ?? mine[0], at = log.steps[key], a = stepIndex(key, from.ex[key].s), last = mine.at(-1).ex[key];
    const moved = at && iso(new Date(at.u)).startsWith(month) ? stepIndex(key, at.s) : -1, b = Math.max(stepIndex(key, last.s), moved); return b > a ? [{ key, from: a, to: b }] : []; });
  const seen = new Map(), bests = new Map();
  for (const s of all.filter(x => x.d < month || x.d.startsWith(month))) for (const [key, e] of Object.entries(s.ex ?? {})) { const id = JSON.stringify([key, e.s, e.b ?? null]), n = Math.max(0, ...e.r.map(x => x ?? 0)), was = seen.get(id);
    if (was && n > was && s.d.startsWith(month)) bests.set(id, { key, s: e.s, b: e.b, n, was: bests.get(id)?.was ?? was }); if (n) seen.set(id, Math.max(n, was ?? 0)); }
  const read = Object.values(log.checks).filter(c => !c.x).sort((a, b) => a.d.localeCompare(b.d) || a.u - b.u), flex = CHECKS.flatMap(c => { const has = read.filter(r => r.v[c.id] != null), now = has.filter(r => r.d.startsWith(month)), last = now.at(-1); if (!last) return [];
    const old = has.filter(r => r.d < month).at(-1) ?? (now.length > 1 ? now[0] : null); return [{ id: c.id, now: last.v[c.id], gain: old ? Math.round((last.v[c.id] - old.v[c.id]) * 10) / 10 * (c.up ? 1 : -1) : null }]; });
  return { strength: of('strength'), stretch: of('stretch'), mini: of('mini'), extra: of('extra'), days: new Set(here.map(s => s.d)).size, minutes: Math.round(here.reduce((n, s) => n + Math.max(0, Math.min(10.8e6, s.t1 - s.t0)), 0) / 60000), sets: here.reduce((n, s) => n + Object.values(s.ex ?? {}).reduce((m, e) => m + e.r.filter(r => r > 0).length, 0), 0), climbs, bests: [...bests.values()], flex };
}

/* ---------- challenges ---------- */
/** How a challenge is going. goal is {c, d: start day}. Timed ones last 30 days. */
export function challenge(log, c, goal, now = new Date()) {
  const from = goal.d, until = c.days ? iso(addDays(fromIso(from), c.days - 1)) : null, today = iso(now), daysLeft = until ? Math.max(0, Math.round((fromIso(until) - fromIso(today)) / 864e5) + 1) : null;
  let n, of = c.of;
  if (c.count) n = live(log).filter(s => s.k === c.count && s.d >= from && s.d <= until).length;
  else if (c.check) { const v = Object.values(log.checks).filter(x => !x.x && x.v[c.check] != null).map(x => x.v[c.check]); n = v.some(x => x >= c.reach) ? 1 : 0; of = 1; }
  else { const goalStep = stepIndex(c.ladder, c.step), top = Math.max(0, ...live(log).filter(s => s.ex?.[c.ladder]).flatMap(s => { const e = s.ex[c.ladder], i = stepIndex(c.ladder, e.s); return [i > goalStep || (i === goalStep && e.r.some(r => r >= c.reps)) ? goalStep + 1 : 0]; })); of = goalStep + 1; n = Math.max(top, Math.min(goalStep, current(log, c.ladder).i)); }
  return { n: Math.min(n, of), of, done: n >= of, over: until != null && today > until && n < of, daysLeft };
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
