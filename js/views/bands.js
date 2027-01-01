// Training with only the bands: a stand-in for the main workout on holiday, and extra sessions for areas it misses.
import { state, settings, setSetting } from '../store.js';
import { LADDERS, BLOCKS, EXTRAS, SETS, SHORT_SETS } from '../plan.js';
import { addDays, awayKey, current, fromIso, isAway, iso, live, targets } from '../coach.js';
import { workoutScript, length } from '../script.js';
import { h, icon, toast, bandText, dayText, plural } from '../ui.js';
import { freshExercise, start } from './today.js';

const day = d => dayText(fromIso(d), { weekday: 'short', day: 'numeric', month: 'short' });
const minutes = draft => Math.round(length(workoutScript(draft, { rest: settings().rest, restCore: settings().restCore, pace: state.local.pace })) / 60);
const fresh = (keys, sets) => Object.fromEntries(keys.map(k => [k, freshExercise(k, sets)]));
/** Each exercise, its tubes and its targets. Opens the page with the demonstration. */
const line = (key, first, note) => { const { step, band } = current(state.log, key), t = targets(state.log, key); return h(`li${first ? '.first' : ''}`, h('a', { href: `#/plan/${key}` }, h('b', step.n), h('span.quiet', [band && bandText(band), note].filter(Boolean).join('. '))), h('span.aim', { 'aria-label': `Aim for ${t.join(', ')} ${step.hold ? 'seconds' : 'reps'}` }, `${t.join(' · ')}${step.hold ? ' s' : ''}`)); };
const doorCard = () => h('section.card', h('h2', 'Before you use a door'), h('ul.cues',
  h('li', 'Pick a solid door that opens away from you, so pulling on the tube holds it shut. If you can only use the other side, lock it.'), h('li', 'Put the anchor through the hinge side with the thick end behind the door, then shut it and lock it if you can.'), h('li', 'Tug the tube hard a few times before you start, and let other people know the door is in use.'),
  h('li', 'Check each tube and clip for nicks every time. Don’t stretch a tube past about two and a half times its length, or point it at your face.')));

export function moreCard() {
  const away = settings().away, today = iso(new Date());
  return h('section.card', h('h2', 'Just the bands'), h('p', isAway(away, today) ? `Bands-only workouts are on until ${day(away.to)}.` : away && away.from > today ? `Bands-only workouts start ${day(away.from)}.` : 'A version of your workout for holidays, and extra sessions for areas your plan misses.'),
    h('div.actions', h('a.button.plain', { href: '#/away' }, 'Going away'), h('a.button.plain', { href: '#/extras' }, 'Extra sessions')));
}

export function awayView() {
  const now = new Date(), today = iso(now), away = settings().away, set = away && away.to >= today, on = isAway(away, today), pairs = BLOCKS.map(b => b.keys.map(k => [k, awayKey(state.log, k)])), ex = n => ({ ex: fresh(pairs.flat().map(p => p[1]), n) });
  const from = h('input', { type: 'date', name: 'from', value: set ? away.from : today, min: set && away.from < today ? away.from : today }), to = h('input', { type: 'date', name: 'to', value: set ? away.to : iso(addDays(now, 7)), min: today });
  from.addEventListener('change', () => { if (from.value && to.value < from.value) to.value = iso(addDays(fromIso(from.value), 7)); });
  const save = async () => { if (!from.value || !to.value || to.value < from.value) { toast('Pick a last day that’s on or after the first.'); return; } await setSetting('away', { from: from.value, to: to.value }); toast(`Bands only from ${day(from.value)} to ${day(to.value)}.`); dispatchEvent(new Event('hashchange')); };
  return h('main.page', h('a.back', { href: '#/today' }, icon('back'), 'Today'), h('header', h('h1', { tabindex: '-1' }, 'Bands-only workout'), h('p.quiet', 'Your full-body workout without the bar or rings. Same pairs, same order, same muscles.')),
    h('section.card', h('h2', 'When are you away?'), h('p', 'On these dates your strength days switch to this workout. Your week stays the same, and everything goes back to normal afterwards.'),
      h('div.fields', h('label.field', 'First day', from), h('label.field', 'Last day', to)),
      h('div.actions', h('button', { type: 'button', onclick: save }, set ? 'Save new dates' : 'Use bands for these dates'), set && h('button.plain', { type: 'button', onclick: async () => { await setSetting('away', null); toast('Back to your usual workout.'); dispatchEvent(new Event('hashchange')); } }, on ? 'I’m back' : 'Cancel the dates'))),
    h('section.card', h('div.row', h('h2', 'The workout'), h('span.quiet', `About ${minutes(ex(SETS))} minutes`)),
      h('ul.moves', pairs.map(b => b.map(([was, key], i) => line(key, !i, was !== key ? `Instead of ${current(state.log, was).step.n.toLowerCase()}` : 'Same as at home')))),
      h('p.quiet', 'Exercises marked “same as at home” carry on counting towards your usual steps. The others keep their own progress, and your bar and ring steps wait for you.'),
      h('div.actions', h('button', { type: 'button', onclick: () => start('strength', { away: true }) }, 'Start it now'), h('button.plain', { type: 'button', onclick: () => start('strength', { away: true, sets: SHORT_SETS }) }, `2 sets, about ${minutes(ex(SHORT_SETS))} minutes`))),
    doorCard(),
    h('section.card', h('h2', 'What to pack'), h('ul.cues', h('li', 'All five tubes, two handles, the door anchor and the ankle straps.'), h('li', 'Shoes with a firm sole, for standing on the tubes.'), h('li', 'You’ll also need a sturdy chair, a small towel and a wall.'))));
}

export function extrasView() {
  const did = id => live(state.log).find(s => s.k === 'extra' && s.m === id);
  return h('main.page', h('a.back', { href: '#/today' }, icon('back'), 'Today'), h('header', h('h1', { tabindex: '-1' }, 'Extra sessions'), h('p.quiet', 'Short band sessions for areas your main plan only touches in passing. They’re optional. One or two a week is plenty, after a workout or on a day you aren’t doing strength.')),
    EXTRAS.map(x => { const last = did(x.id), m = n => minutes({ ex: fresh(x.keys, n), m: x.id }); return h('section.card', h('div.row', h('h2', x.n), last && h('span.quiet', `Last done ${day(last.d)}`)), h('p', x.why), h('ul.moves', x.keys.map((k, i) => line(k, !i, LADDERS[k].why))),
      h('div.actions', h('button', { type: 'button', onclick: () => start('extra', { extra: x.id, sets: SHORT_SETS }) }, `2 sets, ${plural(m(SHORT_SETS), 'minute')}`), h('button.plain', { type: 'button', onclick: () => start('extra', { extra: x.id }) }, `3 sets, ${plural(m(SETS), 'minute')}`))); }),
    doorCard());
}
