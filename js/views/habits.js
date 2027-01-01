import { state, record, remove, newId } from '../store.js';
import { HABIT_IDEAS } from '../plan.js';
import { habits, ticked, tickKey, habitCount, iso, addDays } from '../coach.js';
import { h, icon, dialog, toast } from '../ui.js';

const toggle = (id, d) => ticked(state.log, id, d) ? remove('ticks', tickKey(id, d)) : record('ticks', tickKey(id, d), { v: 1 });

/** The card on Today: one big ring to tap per habit, and how the last week went. */
export function habitCard() {
  const list = habits(state.log), now = new Date(), today = iso(now);
  if (!list.length) return h('section.card', h('h2', 'Daily habits'), h('p', 'Pick one or two small things to do every day. Small and regular beats big and rare.'), h('div.actions', h('a.button.plain', { href: '#/habits' }, 'Choose habits')));
  return h('section.card', h('div.row', h('h2', 'Daily habits'), h('a', { href: '#/habits' }, 'Edit')),
    h('ul.habits', list.map(x => { const on = ticked(state.log, x.id, today), n = habitCount(state.log, x.id, now, 7);
      return h('li', h(`button.ring.${on ? 'done' : 'now'}`, { type: 'button', 'aria-pressed': String(on), 'aria-label': `${x.n}, today`, onclick: () => toggle(x.id, today) }, on && icon('check')),
        h('div', h('b', x.n), x.cue && h('span.quiet', x.cue), h('span.quiet', `${n} of the last 7 days`))); })));
}

async function edit(x) {
  const name = h('input', { type: 'text', name: 'habit', maxlength: '60', value: x?.n ?? '' }), cue = h('input', { type: 'text', name: 'cue', maxlength: '80', value: x?.cue ?? '', placeholder: 'After my morning coffee' });
  const ok = await dialog(x?.id ? 'Edit habit' : 'New habit', h('div.stack', h('label.field', 'What you’ll do', name), h('label.field', 'When you’ll do it', h('span.quiet', 'Tie it to something you already do every day, so you don’t have to remember.'), cue)), [['', 'Cancel', '.plain'], ['ok', 'Save']]);
  if (ok !== 'ok' || !name.value.trim()) return;
  await record('habits', x?.id ?? newId(), { n: name.value.trim(), cue: cue.value.trim(), t: x?.t ?? Date.now() });
}

export function habitsView() {
  const list = habits(state.log), now = new Date(), days = Array.from({ length: 28 }, (_, i) => addDays(now, i - 27)), have = new Set(list.map(x => x.n)), ideas = HABIT_IDEAS.filter(x => !have.has(x.n));
  return h('main.page', h('a.back', { href: '#/today' }, icon('back'), 'Today'), h('header', h('h1', { tabindex: '-1' }, 'Daily habits'), h('p.quiet', 'Start with one or two, and add another once they feel automatic. Missing a day is normal. Just try not to miss two in a row.')),
    list.map(x => h('section.card', h('div.row', h('h2', x.n), h('span.quiet', `${habitCount(state.log, x.id, now, 28)} of the last 28 days`)), x.cue && h('p', x.cue),
      h('div.month', days.map(d => { const k = iso(d), on = ticked(state.log, x.id, k); return h(`button${on ? '.on' : ''}`, { type: 'button', 'aria-pressed': String(on), 'aria-label': `${x.n}, ${d.toLocaleDateString([], { day: 'numeric', month: 'long' })}`, onclick: () => toggle(x.id, k) }, String(d.getDate())); })),
      h('div.actions', h('button.plain', { type: 'button', onclick: () => edit(x) }, 'Edit'), h('button.link', { type: 'button', onclick: async () => { const { id, u, ...old } = x; await remove('habits', id); toast('Habit removed.', { ms: 7000, action: ['Undo', () => record('habits', id, old)] }); } }, 'Remove')))),
    h('section', h('h2', list.length ? 'Add another' : 'Ideas to start with'), h('ul.entries', ideas.map(x => h('li', h('button.idea', { type: 'button', onclick: () => edit(x) }, h('b', x.n), h('span.quiet', x.cue))))), h('div.actions', h('button.plain', { type: 'button', onclick: () => edit() }, 'Write my own'))));
}
