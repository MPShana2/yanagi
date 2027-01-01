import { state, settings, setSetting, record } from '../store.js';
import { LADDERS, LADDER_KEYS, BLOCKS, STRETCHES, KINDS, rangeOf } from '../plan.js';
import { current, live, climb, fromIso } from '../coach.js';
import { h, icon, cues, video, doseText, bandText, toast, dayText } from '../ui.js';
import { calendar } from '../calendar.js';
import { figure } from '../figure.js';
import { chart } from '../chart.js';
import { chooseStep } from './workout.js';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export function planView() {
  const week = settings().week, clash = () => settings().week.some((k, i, w) => k === 'strength' && w[(i + 1) % 7] === 'strength');
  const warn = h('p.notice', { hidden: !clash() }, 'Two strength days are back to back. Try to leave a day between them.');
  return h('main.page', h('h1', { tabindex: '-1' }, 'Plan'),
    h('section', h('h2', 'Progressions'), h('p.quiet', 'Nine ladders, trained in pairs every strength day. Open one to see every step or change yours.'),
      h('div.ladders', BLOCKS.map(b => h('div', h('h3', b.name), h('ul', b.keys.map(k => { const { step, i, band } = current(state.log, k), n = LADDERS[k].steps.length;
        return h('li', h('a.ladder', { href: `#/plan/${k}` }, h('span.quiet', LADDERS[k].name), h('b', step.n), h('span.rungs', { role: 'img', 'aria-label': `Step ${i + 1} of ${n}` }, Array.from({ length: n }, (_, j) => h(`i${j <= i ? '.on' : ''}`))), band && h('span.quiet', bandText(band)))); })))))),
    h('section.card', h('h2', 'Your week'), h('div.schedule', DAYS.map((day, i) => h('label', h('span', day), h('select', { name: day, onchange: async e => { const w = [...settings().week]; w[i] = e.target.value; await setSetting('week', w); warn.hidden = !clash(); toast('Week saved.'); } }, Object.entries(KINDS).map(([k, n]) => h('option', { value: k, selected: week[i] === k }, n)))))), warn,
      h('label.field', 'Usual training time', h('span.quiet', 'The same time each day makes it easier to turn into a habit.'), h('input', { type: 'time', name: 'time', value: settings().time, onchange: async e => { await setSetting('time', e.target.value); toast('Training time saved.'); } })),
      h('div.actions', h('button.plain', { type: 'button', onclick: () => {
        const { week: w, time } = settings(); if (!time) { toast('Set your usual training time first.'); return; }
        const a = h('a', { href: URL.createObjectURL(new Blob([calendar(w, time)], { type: 'text/calendar' })), download: 'yanagi.ics' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      } }, 'Download calendar reminders')), h('p.quiet', 'Open the file to add your training days to Outlook, Google or Apple Calendar, with an alert 15 minutes before. If you change your week, remove the old events and download it again.')),
    h('section.card.prose', h('h2', 'How it works'),
      h('ul.cues', h('li', 'Train strength three days a week with a day between, and stretch on two of the others.'), h('li', 'Do 3 sets of 5 to 8 reps. Lower for one second, then push or pull up fast. Core work is 8 to 12 reps, and holds are 10 to 30 seconds.'), h('li', 'Add a rep wherever you can. When all three sets reach the top of the range, the app offers the next step.'), h('li', 'Stop each set about one rep before your form breaks.'), h('li', 'If a step is out of reach for two sessions, go back one. Life happens, and so do bad weeks.')),
      h('h2', 'Setting up your kit'),
      h('ul.cues', h('li', 'Check the bar, straps and buckles are tight before you hang from them, and test the rings with your feet on the floor first.'), h('li', 'Look over each tube for nicks before you use it. Keep tubes off sharp edges and never stretch one past about two and a half times its length.'), h('li', 'Tubes with handles aren’t made to hold you up, so the pull-up ladder uses negatives instead of standing in a band.'), h('li', 'Sharp or joint pain means stop. See a physio or doctor if it stays.')),
      h('p.quiet', 'Based on the ', h('a', { href: 'https://redditbwf.github.io/wiki/recommended_routine.html', target: '_blank', rel: 'noopener' }, 'Recommended Routine'), ' from r/bodyweightfitness and r/flexibility’s Starting to Stretch.')));
}

export function ladderView(key) {
  const ladder = LADDERS[key]; if (!ladder) return planView();
  const at = current(state.log, key), past = live(state.log).filter(s => s.ex?.[key]), points = [...past].reverse().map(s => { const e = s.ex[key], step = ladder.steps.find(x => x.id === e.s) ?? ladder.steps[0]; return { d: s.d, y: climb(key, e), label: `${step.n}: ${e.r.map(n => n ?? '–').join(' · ')}` }; });
  const use = async step => { const to = { s: step.id, ...(step.band && { b: step.band }) }; await record('steps', key, to); toast(`${ladder.name} is now ${step.n.toLowerCase()}.`); };
  return h('main.page', h('a.back', { href: '#/plan' }, icon('back'), 'Plan'), h('header', h('h1', { tabindex: '-1' }, ladder.name), h('p.quiet', ladder.why)),
    h('ol.steps', ladder.steps.map((s, i) => h(`li${i === at.i ? '.here' : i < at.i ? '.past' : ''}`, h('div', h('h2', s.n), h('p.quiet', doseText(s, ...rangeOf(key, s)), i === at.i && at.band ? `, ${bandText(at.band)}` : ''),
      h('details', { open: i === at.i }, h('summary', 'How to do it'), figure(s.id, s.n), cues(s), video(s)),
      i === at.i ? h('div.actions', h('span.tag', 'You’re here'), s.band && h('button.plain', { type: 'button', onclick: async () => { const to = await chooseStep(key, { s: s.id, b: at.band }); if (to) await record('steps', key, to); } }, 'Change band')) : h('button.link', { type: 'button', onclick: () => use(s) }, 'Train this step'))))),
    past.length > 0 && h('section', h('h2', 'Your climb'), points.length > 1 && chart(points, { min: 0, max: ladder.steps.length, lines: ladder.steps.map((_, i) => [i, `${i + 1}`]), title: `${ladder.name} step over time` }), points.length > 1 && h('p.quiet', 'The numbers on the left are steps. The line rises with your reps and jumps when you move up.'),
      h('table', h('thead', h('tr', h('th', 'Date'), h('th', 'Exercise'), h('th', 'Sets'))), h('tbody', past.slice(0, 20).map(s => { const e = s.ex[key]; return h('tr', h('td', h('a', { href: `#/log/${s.id}` }, dayText(fromIso(s.d), { day: 'numeric', month: 'short' }))), h('td', ladder.steps.find(x => x.id === e.s)?.n ?? e.s, e.b && h('span.quiet', ` ${bandText(e.b)}`)), h('td.num', e.r.map(n => n ?? '–').join(' · '))); })))));
}
