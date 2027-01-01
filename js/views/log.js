import { state, settings, record, remove, newId } from '../store.js';
import { LADDERS, STRETCHES, CHECKS, KINDS, MINIS, extraOf } from '../plan.js';
import { live, fromIso, iso, weekStreak } from '../coach.js';
import { h, icon, toast, dialog, plural, dayText, bandText, ring } from '../ui.js';
import { chart } from '../chart.js';
import { bestsCard, effort } from './more.js';

const nameOf = (key, e) => LADDERS[key].steps.find(s => s.id === e.s) ?? { n: e.s };
const extraName = s => extraOf(s.m)?.n ?? 'Extra', kindOf = s => s.k === 'extra' ? extraName(s).toLowerCase() : s.away ? 'bands-only strength' : s.k === 'mini' ? 'mini session' : KINDS[s.k].toLowerCase(), miniName = s => MINIS.find(m => m.id === s.m)?.n ?? 'Mini session';
const summary = s => s.k === 'mini' ? miniName(s) : s.ex ? `${plural(Object.values(s.ex).reduce((n, e) => n + e.r.filter(r => r != null).length, 0), 'set')}, ${plural(Object.keys(s.ex).length, 'exercise')}` : plural(s.st.length, 'stretch', 'stretches');
const minutes = s => plural(Math.max(1, Math.round((s.t1 - s.t0) / 60000)), 'minute');
const readings = () => Object.entries(state.log.checks).filter(([, c]) => !c.x).map(([id, c]) => ({ id, ...c })).sort((a, b) => a.d.localeCompare(b.d) || a.u - b.u);

function checkCard(c) {
  const all = readings().filter(r => r.v[c.id] != null), first = all[0]?.v[c.id], last = all.at(-1)?.v[c.id];
  if (!all.length) return h('div', h('h3', c.n), h('p.quiet', 'Not measured yet.'));
  const ys = all.map(r => r.v[c.id]), lo = Math.floor(Math.min(...ys) - 1), hi = Math.ceil(Math.max(...ys) + 1), change = Math.round((last - first) * 10) / 10 * (c.up ? 1 : -1);
  return h('div', h('h3', c.n), h('p', h('b', `${last} ${c.unit}`), all.length > 1 && h('span.quiet', change > 0 ? ` ${change} ${c.unit} better since you started` : change < 0 ? ` ${-change} ${c.unit} tighter than when you started` : ' Same as when you started')),
    all.length > 1 && chart(all.map(r => ({ d: r.d, y: c.up ? r.v[c.id] : -r.v[c.id], label: `${r.v[c.id]} ${c.unit}` })), { min: c.up ? lo : -hi, max: c.up ? hi : -lo, lines: [lo, hi].map(v => [c.up ? v : -v, String(v)]), title: `${c.n} over time, higher is more flexible` }));
}
async function measure() {
  const inputs = CHECKS.map(c => h('input', { type: 'number', step: '0.5', min: '-100', max: '100', name: c.id, 'aria-label': `${c.n} in ${c.unit}` }));
  const ok = await dialog('Flexibility check', h('div.stack', h('p', 'Warm up first, and measure the same way each time. Leave any blank.'), CHECKS.map((c, i) => h('label.field', `${c.n} (${c.unit})`, h('span.quiet', c.how), inputs[i]))), [['', 'Cancel', '.plain'], ['ok', 'Save']]);
  const v = Object.fromEntries(CHECKS.map((c, i) => [c.id, inputs[i].value === '' ? null : Number(inputs[i].value)]).filter(([, x]) => x != null && Number.isFinite(x)));
  if (ok === 'ok' && Object.keys(v).length) { await record('checks', newId(), { d: iso(new Date()), v }); toast('Check saved.'); }
}

export function logView() {
  const all = live(state.log), goal = settings().week.filter(k => k === 'strength').length, streak = goal ? weekStreak(state.log, goal) : 0, checks = readings(), last = checks.at(-1);
  const months = new Map(); for (const s of all) { const m = s.d.slice(0, 7); months.set(m, [...(months.get(m) ?? []), s]); }
  return h('main.page', h('h1', { tabindex: '-1' }, 'Log'),
    all.length ? h('dl.stats', [[all.filter(s => s.k === 'strength').length, 'strength sessions'], [all.filter(s => s.k === 'stretch').length, 'stretch sessions'], [streak, streak === 1 ? 'full week in a row' : 'full weeks in a row']].map(([n, t]) => h('div', h('dt', t), h('dd', String(n))))) : h('p', 'Your finished sessions will appear here.'),
    [...months].map(([m, list]) => h('section', h('div.row', h('h2', dayText(fromIso(`${m}-01`), { month: 'long', year: 'numeric' })), h('a', { href: `#/month/${m}`, 'aria-label': `Look back at ${dayText(fromIso(`${m}-01`), { month: 'long' })}` }, 'Look back')), h('ul.entries', list.map(s => h('li', h('a', { href: `#/log/${s.id}` }, h('b', `${`${dayText(fromIso(s.d), { weekday: 'short' })} ${fromIso(s.d).getDate()}`}, ${kindOf(s)}`), h('span.quiet', `${summary(s)}, ${minutes(s)}`), s.note && h('span.note', s.note))))))),
    bestsCard(),
    h('section.card', h('h2', 'Flexibility check'), h('p', 'Three quick measurements, about once a month, to see your range change.', last && ` Last done ${dayText(fromIso(last.d), { day: 'numeric', month: 'long' })}.`), checks.length > 0 && h('div.checkgrid', CHECKS.map(checkCard)),
      h('div.actions', h('button.plain', { type: 'button', onclick: measure }, 'Add a check'), last && h('button.link', { type: 'button', onclick: async () => { const { id, u, ...old } = last; await remove('checks', id); toast('Last check removed.', { ms: 7000, action: ['Undo', () => record('checks', id, old)] }); } }, 'Remove the last one'))));
}

export function sessionView(id) {
  const s = state.log.sessions[id];
  if (!s || s.x) return logView();
  const { u, ...keep } = structuredClone(s);
  const save = async () => { await record('sessions', id, structuredClone(keep)); toast('Saved.'); };
  const note = h('textarea', { rows: 3, name: 'note', onchange: async e => { const t = e.target.value.trim(); if (t) keep.note = t; else delete keep.note; await save(); } }); note.value = s.note ?? '';
  return h('main.page', h('a.back', { href: '#/log' }, icon('back'), 'Log'), h('header', h('h1', { tabindex: '-1' }, dayText(fromIso(s.d), { weekday: 'long', day: 'numeric', month: 'long' })), h('p.quiet', `${s.k === 'mini' ? miniName(s) : s.k === 'extra' ? `${extraName(s)}, extra session` : s.away ? 'Strength, bands only' : KINDS[s.k]}, ${minutes(s)}`)),
    s.ex && h('section', h('p.quiet', 'Change a number to correct it.'), h('ul.edit', Object.entries(keep.ex).map(([key, e]) => { const step = nameOf(key, e); return h('li', h('div', h('b', step.n), h('span.quiet', [step.hold ? 'seconds' : 'reps', e.b && bandText(e.b)].filter(Boolean).join(', '))), h('div.nums', e.r.map((r, i) => { const box = h('input', { type: 'number', min: '0', max: '600', inputmode: 'numeric', 'aria-label': `${step.n}, set ${i + 1}`, onchange: async x => { e.r[i] = x.target.value === '' ? null : Math.max(0, Math.round(Number(x.target.value))); await save(); } }); box.value = r ?? ''; return box; })), effort(e, step.n.toLowerCase(), save)); }))),
    s.st?.length > 0 && h('section', h('h2', 'Stretches'), h('ul.cues', s.st.map(x => h('li', STRETCHES.find(t => t.id === x)?.n ?? x)))),
    h('div.fields', h('label.field', 'Date', h('input', { type: 'date', value: s.d, max: iso(new Date()), onchange: async e => { if (e.target.value) { keep.d = e.target.value; await save(); } } })), h('label.field', 'Note', note)),
    h('div.actions', h('button.danger', { type: 'button', onclick: async () => { const old = structuredClone(keep); await remove('sessions', id); location.hash = '#/log'; toast('Session deleted.', { ms: 7000, action: ['Undo', () => record('sessions', id, old)] }); } }, 'Delete session')));
}
