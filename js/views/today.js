import { state, settings, saveDraft, setLocal, newId } from '../store.js';
import { LADDER_KEYS, BLOCKS, KINDS, SETS, SHORT_SETS, MIN_SETS, extraOf } from '../plan.js';
import { current, targets, live, iso, monday, addDays, weekday, weekStreak, habits, awayKey, isAway, fromIso } from '../coach.js';
import { h, icon, dialog, plural, dayText, bandText, ring } from '../ui.js';
import { habitCard } from './habits.js';
import { miniCard } from './guided.js';
import { challengeCard, lookBackCard } from './more.js';
import { moreCard } from './bands.js';
import { wake } from '../timer.js';

/** What to log for one exercise today: the step, the band, and a target for each set. */
export function freshExercise(key, sets) {
  const { step, band } = current(state.log, key);
  return { s: step.id, ...(band && { b: band }), r: Array(sets).fill(null), t: targets(state.log, key, sets) };
}
export async function start(kind, { sets = SETS, area = 'all', away = false, extra = null } = {}) {
  wake();
  if (state.draft && await dialog('Replace the unfinished session?', h('p', 'You have a session in progress. Starting a new one throws away what you logged in it.'), [['', 'Keep it', '.plain'], ['ok', 'Start new', '.danger']]) !== 'ok') return;
  const train = kind !== 'stretch', keys = extra ? extraOf(extra).keys : away ? LADDER_KEYS.map(k => awayKey(state.log, k)) : LADDER_KEYS, base = { id: newId(), k: kind, d: iso(new Date()), t0: Date.now() };
  await saveDraft(train
    ? { ...base, ...(extra && { m: extra }), ...(away && { away: 1 }), sec: 0, guided: state.local.guide, warm: [], cool: [], note: '', ex: Object.fromEntries(keys.map(k => [k, freshExercise(k, sets)])) }
    : { ...base, area, st: [], at: 0 });
  location.hash = train ? '#/workout' : '#/stretch';
}

export function todayView() {
  const now = new Date(), log = live(state.log).filter(s => KINDS[s.k]), week = settings().week, first = monday(now), today = iso(now);
  const on = d => log.filter(s => s.d === iso(d)), planned = week[weekday(now)], done = on(now);
  const strip = h('ol.week', week.map((kind, i) => {
    const d = addDays(first, i), did = on(d), isToday = iso(d) === today;
    const label = did.length ? did.map(s => KINDS[s.k]).join(' and ') : KINDS[kind];
    return h(`li${isToday ? '.today' : ''}`, { 'aria-label': `${dayText(d)}: ${label}${did.length ? ', done' : ''}` }, h('span.day', d.toLocaleDateString([], { weekday: 'short' })),
      did.length ? ring(icon('check'), 'done') : ring('', kind === 'rest' ? 'off' : isToday ? 'now' : 'wait'), h('span.kind', KINDS[did.length && !did.some(s => s.k === kind) ? did[0].k : kind]));
  }));
  const strengthPlanned = week.filter(k => k === 'strength').length, strengthDone = log.filter(s => s.k === 'strength' && s.d >= iso(first) && s.d <= today).length;
  const streak = strengthPlanned ? weekStreak(state.log, strengthPlanned) : 0;
  const yesterday = on(addDays(now, -1)).some(s => s.k === 'strength'), isDone = done.some(s => s.k === planned);

  const time = settings().time, at = text => (time ? `${text}, planned for ${new Date(2000, 0, 1, ...time.split(':').map(Number)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : text);
  const away = isAway(settings().away, today), begin = sets => start('strength', { sets, away });
  const strengthCard = () => h('section.card', h('div.row', h('h2', away ? 'Bands-only strength' : 'Full-body strength'), h('span.quiet', at('About 60 minutes'))),
    away && h('p.notice.calm', `You’re away until ${dayText(fromIso(settings().away.to), { weekday: 'long', day: 'numeric', month: 'long' })}, so bands stand in for the bar and rings. `, h('a', { href: '#/away' }, 'Change')),
    yesterday && h('p.notice', 'You did strength yesterday. A day between sessions helps you recover, so today is better for stretching.'),
    h('label.tick', h('input', { type: 'checkbox', checked: state.local.guide, onchange: e => setLocal('guide', e.target.checked) }), h('span', 'Spoken instructor', h('span.quiet', 'Talks you through it and logs each set, so the phone can stay down.'))),
    h('div.actions', h('button', { onclick: () => begin(SETS) }, 'Start workout'), h('button.plain', { onclick: () => begin(SHORT_SETS) }, 'Shorter, 2 sets'), h('button.plain', { onclick: () => begin(MIN_SETS) }, 'Minimum, 1 set')),
    h('p.quiet', 'Low on energy? Do the minimum, about 20 minutes. It still counts, and it keeps the routine going.'),
    h('ul.moves', BLOCKS.map(b => b.keys.map(k => (away ? awayKey(state.log, k) : k)).map((k, i) => {
      const { step, band } = current(state.log, k), t = targets(state.log, k);
      return h(`li${i ? '' : '.first'}`, h('a', { href: `#/plan/${k}` }, h('b', step.n), band && h('span.quiet', bandText(band))), h('span.aim', { 'aria-label': `Aim for ${t.join(', ')} ${step.hold ? 'seconds' : 'reps'}` }, `${t.join(' · ')}${step.hold ? ' s' : ''}`));
    }))));
  const stretchCard = () => h('section.card', h('div.row', h('h2', 'Full-body stretch'), h('span.quiet', at('About 30 minutes'))),
    h('p', 'Ten stretches with a guided timer. Do it after training or on its own, never cold right before strength.'),
    h('div.actions', h('button', { onclick: () => start('stretch') }, 'Start stretching'), h('button.plain', { onclick: () => start('stretch', { area: 'upper' }) }, 'Upper body only'), h('button.plain', { onclick: () => start('stretch', { area: 'lower' }) }, 'Lower body only')));
  const cards = { strength: strengthCard, stretch: stretchCard };
  const other = Object.keys(cards).filter(k => k !== planned || isDone);

  return h('main.page.today', h('header', h('h1', { tabindex: '-1' }, dayText(now, { weekday: 'long', day: 'numeric', month: 'long' })),
    h('p.quiet', [strengthPlanned ? `${strengthDone} of ${strengthPlanned} strength sessions this week` : '', streak ? `${plural(streak, 'full week')} in a row` : ''].filter(Boolean).join('. '))),
  strip,
  state.draft && h('section.card.resume', h('h2', `${state.draft.m ? extraOf(state.draft.m).n : KINDS[state.draft.k]} session in progress`), h('div.actions', h('button', { onclick: () => { wake(); location.hash = state.draft.k === 'stretch' ? '#/stretch' : '#/workout'; } }, 'Carry on'), h('button.plain', { onclick: async () => { if (await dialog('Throw this session away?', h('p', 'What you logged in it will be lost.'), [['', 'Keep it', '.plain'], ['ok', 'Throw away', '.danger']]) === 'ok') { await saveDraft(null); dispatchEvent(new Event('hashchange')); } } }, 'Throw away'))),
  habits(state.log).length > 0 && habitCard(),
  !log.length && !state.draft && h('section.card', h('h2', 'Before your first workout'), h('p', 'Every exercise starts on its easiest step. If one is clearly too easy, open it and choose “Train this step” on the hardest version you can do for 5 clean reps.'), h('a.button.plain', { href: '#/plan' }, 'Set my starting steps')),
  isDone ? h('section.card', h('h2', 'Today’s session is done'), h('p', 'Recovery is when you get stronger. See you next time.')) : planned === 'rest' ? h('section.card', h('h2', 'Rest day'), h('p', 'Nothing planned. A walk or some easy stretching is fine if you feel like moving.')) : cards[planned](),
  miniCard(), moreCard(), challengeCard(), lookBackCard(now),
  !habits(state.log).length && habitCard(),
  h('details.more', h('summary', 'Do something else'), other.map(k => cards[k]()), !challengeCard() && h('section.card', h('h2', 'Challenges'), h('p', 'Something extra to aim for, if you want it.'), h('div.actions', h('a.button.plain', { href: '#/challenges' }, 'See challenges')))));
}
