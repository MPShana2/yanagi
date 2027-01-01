// The extras around the log: effort, personal bests, the monthly look back and challenges.
import { state, record, remove, newId } from '../store.js';
import { LADDERS, CHALLENGES, CHECKS, stepIndex } from '../plan.js';
import { allBests, lookBack, challenge, live, fromIso, iso, addDays } from '../coach.js';
import { h, icon, plural, dayText, bandText, toast } from '../ui.js';

const stepOf = e => LADDERS[e.key].steps[stepIndex(e.key, e.s)];
const amount = (e, n = e.n) => stepOf(e).hold ? plural(n, 'second') : plural(n, 'rep');
const monthName = (m, o = { month: 'long', year: 'numeric' }) => dayText(fromIso(`${m}-01`), o);

/* ---------- how hard was it ---------- */
const FEEL = [[1, 'Easy'], [2, 'About right'], [3, 'Very hard']];
/** Three buttons. `e` is an exercise in the session, and its answer is kept in e.f. */
export function effort(e, name, changed) {
  const box = h('div.feel', { role: 'group', 'aria-label': `How hard was ${name}?` }), draw = () => box.replaceChildren(...FEEL.map(([v, t]) => h('button.plain', { type: 'button', 'aria-pressed': String(e.f === v), onclick: () => { if (e.f === v) delete e.f; else e.f = v; draw(); changed(); } }, t)));
  draw(); return box;
}

/* ---------- personal bests ---------- */
export function bestsCard() {
  const list = allBests(state.log); if (!list.length) return null;
  return h('section.card', h('h2', 'Personal bests'), h('p.quiet', 'Your best single set at the hardest step you’ve logged on each ladder.'),
    h('ul.bests', list.map(e => h('li', h('a', { href: `#/plan/${e.key}` }, h('b', stepOf(e).n), h('span.quiet', [e.b && bandText(e.b), dayText(fromIso(e.d), { day: 'numeric', month: 'short' })].filter(Boolean).join(', '))), h('span.num', h('b', String(e.n)), stepOf(e).hold ? ' s' : e.n === 1 ? ' rep' : ' reps')))));
}

/* ---------- a month in review ---------- */
export const monthsLogged = () => [...new Set(live(state.log).map(s => s.d.slice(0, 7)))];
const previous = m => iso(addDays(fromIso(`${m}-01`), -1)).slice(0, 7);
export function monthView(m) {
  if (!/^\d{4}-\d\d$/.test(m ?? '')) m = iso(new Date()).slice(0, 7);
  const r = lookBack(state.log, m), last = lookBack(state.log, previous(m)), all = r.strength + r.stretch + r.mini + r.extra, was = last.strength + last.stretch + last.mini + last.extra, now = iso(new Date()).slice(0, 7), months = monthsLogged(), older = months.find(x => x < m), newer = months.filter(x => x > m).at(-1);
  const gains = r.flex.map(f => { const c = CHECKS.find(x => x.id === f.id); return h('li', h('b', c.n), h('span.quiet', f.gain == null ? `${f.now} ${c.unit}, your first reading` : f.gain > 0 ? `${f.gain} ${c.unit} more flexible` : f.gain < 0 ? `${-f.gain} ${c.unit} tighter` : 'Same as before')); });
  return h('main.page', h('a.back', { href: '#/log' }, icon('back'), 'Log'), h('header', h('h1', { tabindex: '-1' }, monthName(m)), h('p.quiet', all ? `You trained on ${plural(r.days, 'day')}, for ${r.minutes >= 90 ? `${Math.round(r.minutes / 6) / 10} hours` : plural(r.minutes, 'minute')} in all${m === now ? ' so far' : ''}.${was && m !== now ? ` ${all > was ? `That’s ${plural(all - was, 'more session', 'more sessions')} than` : all < was ? `That’s ${plural(was - all, 'fewer session', 'fewer sessions')} than` : 'The same number of sessions as'} ${monthName(previous(m), { month: 'long' })}.` : ''}` : 'Nothing logged this month.')),
    all > 0 && h('dl.stats', [[r.strength, 'strength'], [r.stretch, 'stretch'], [r.mini, r.mini === 1 ? 'mini session' : 'mini sessions'], ...(r.extra ? [[r.extra, r.extra === 1 ? 'extra session' : 'extra sessions']] : [])].map(([n, t]) => h('div', h('dt', t), h('dd', String(n))))),
    r.climbs.length > 0 && h('section.card', h('h2', 'Steps climbed'), h('ul.bests', r.climbs.map(c => { const s = LADDERS[c.key].steps; return h('li', h('a', { href: `#/plan/${c.key}` }, h('b', s[c.to].n), h('span.quiet', `Up from ${s[c.from].n.toLowerCase()}`))); }))),
    r.bests.length > 0 && h('section.card', h('h2', 'New bests'), h('ul.bests', r.bests.map(e => h('li', h('a', { href: `#/plan/${e.key}` }, h('b', stepOf(e).n), h('span.quiet', `Up from ${amount(e, e.was)}${e.b ? ` with ${bandText(e.b)}` : ''}`)), h('span.num', h('b', String(e.n)), stepOf(e).hold ? ' s' : ' reps'))))),
    all > 0 && h('section.card', h('h2', 'Flexibility'), gains.length ? h('ul.bests.plainlist', gains) : h('p', 'No flexibility check this month. A quick one in Log gives you something to compare next time.')),
    (older || newer) && h('div.actions', older && h('a.button.plain', { href: `#/month/${older}` }, monthName(older)), newer && h('a.button.plain', { href: `#/month/${newer}` }, monthName(newer))));
}
/** In the first week of a month, a nudge to look at the last one. */
export function lookBackCard(now = new Date()) {
  const m = previous(iso(now).slice(0, 7)); if (now.getDate() > 7 || !monthsLogged().includes(m)) return null;
  return h('section.card', h('h2', `How ${monthName(m, { month: 'long' })} went`), h('div.actions', h('a.button.plain', { href: `#/month/${m}` }, 'Look back')));
}

/* ---------- challenges ---------- */
const goals = () => Object.entries(state.log.goals).filter(([, g]) => !g.x).map(([id, g]) => ({ id, ...g, c: CHALLENGES.find(c => c.id === g.c) })).filter(g => g.c);
const words = (c, p) => p.done ? 'Done. Well earned.' : c.unit === 'check' ? 'Not there yet' : c.unit === 'steps' ? `Step ${Math.min(p.n + 1, p.of)} of ${p.of}` : `${p.n} of ${p.of} ${c.unit}${p.over ? ', and the 30 days are up' : `, ${plural(p.daysLeft, 'day')} left`}`;
const bar = p => h('span.meter', { role: 'img', 'aria-label': `${p.n} of ${p.of}` }, h('i', { style: { '--part': p.n / p.of } }));
/** On Today, only what you've joined. */
export function challengeCard() {
  const list = goals(); if (!list.length) return null;
  return h('section.card', h('div.row', h('h2', list.length === 1 ? 'Your challenge' : 'Your challenges'), h('a', { href: '#/challenges' }, 'Edit')), list.map(g => { const p = challenge(state.log, g.c, g); return h('div.goal', h('b', g.c.n), h('span.quiet', words(g.c, p)), g.c.unit !== 'check' && bar(p)); }));
}
export function challengesView() {
  const list = goals(), today = iso(new Date()), join = c => record('goals', newId(), { c: c.id, d: today });
  const leave = async g => { await remove('goals', g.id); toast('Challenge removed.', { ms: 7000, action: ['Undo', () => record('goals', g.id, { c: g.c.id, d: g.d })] }); };
  return h('main.page', h('a.back', { href: '#/today' }, icon('back'), 'Today'), h('header', h('h1', { tabindex: '-1' }, 'Challenges'), h('p.quiet', 'Entirely optional. Pick one that sounds fun, and leave it whenever you like. Your plan stays the same.')),
    list.map(g => { const p = challenge(state.log, g.c, g); return h('section.card', h('h2', g.c.n), h('p', g.c.why), h('p', h('b', words(g.c, p))), g.c.unit !== 'check' && bar(p), h('div.actions', p.over && h('button', { type: 'button', onclick: () => record('goals', g.id, { c: g.c.id, d: today }) }, 'Start again'), h('button.link', { type: 'button', onclick: () => leave(g) }, p.done ? 'Clear it' : 'Leave this challenge'))); }),
    h('section', h('h2', list.length ? 'Others to try' : 'Pick one'), h('ul.entries', CHALLENGES.filter(c => !list.some(g => g.c === c)).map(c => h('li', h('button.idea', { type: 'button', onclick: () => join(c) }, h('b', c.n), h('span.quiet', c.why)))))));
}
