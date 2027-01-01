import { state, settings, saveDraft, record } from '../store.js';
import { LADDERS, STRETCHES, COOLDOWN, BANDS, stepIndex, rangeOf, blocksOf, sectionsOf } from '../plan.js';
import { advice, bestSet, history, newBests, targets } from '../coach.js';
import { warmups } from '../script.js';
import { effort } from './more.js';
import { h, icon, dialog, toast, clock, cues, video, doseText, bandText, ring, plural } from '../ui.js';
import { figure } from '../figure.js';
import { beep, wake } from '../timer.js';

const stepOf = (key, e) => LADDERS[key].steps[stepIndex(key, e.s)];

/** Picks a step and band. Returns {s, b} or null. */
export async function chooseStep(key, now) {
  let bands = [...(now.b ?? [])];
  const ladder = LADDERS[key], bandBox = h('fieldset.bands');
  const select = h('select', { name: 'step', onchange: () => { bands = [...(ladder.steps[select.selectedIndex].band ?? [])]; draw(); } }, ladder.steps.map((s, i) => h('option', { value: s.id, selected: s.id === now.s }, `${i + 1}. ${s.n}`)));
  const draw = () => {
    bandBox.hidden = !ladder.steps[select.selectedIndex].band;
    bandBox.replaceChildren(h('legend', 'Tubes, one or more together'), ...BANDS.map(([lb, name]) => h('label.band', { style: { '--tube': `var(--tube-${name.toLowerCase()})` } }, h('input', { type: 'checkbox', checked: bands.includes(lb), onchange: e => { bands = e.target.checked ? [...bands, lb].sort((a, b) => a - b) : bands.filter(x => x !== lb); } }), h('span', `${name}, ${lb} lb`))));
  };
  draw();
  const ok = await dialog(ladder.name, h('div.stack', h('label.field', 'Step', select), bandBox), [['', 'Cancel', '.plain'], ['ok', 'Use this']]);
  if (ok !== 'ok') return null;
  const step = ladder.steps[select.selectedIndex];
  return { s: step.id, ...(step.band && { b: bands.length ? bands : step.band }) };
}

export function workoutView() {
  const d = state.draft, BLOCKS = blocksOf(d), SECTIONS = sectionsOf(d), root = h('main.page.workout'), body = h('div.body'), dock = h('div.dock');
  let chosen = null, val = 0, hold = null, restEnd = d.rest ?? 0, restAll = d.restAll ?? 90, tick = 0;
  const moving = new Map(), opened = new Map(); // kept between redraws, so a demonstration doesn't restart after every set
  const show = (id, name, opts) => { if (!moving.has(id)) moving.set(id, figure(id, name, opts)); return moving.get(id); };
  const save = () => saveDraft(d), section = () => SECTIONS[d.sec], block = () => BLOCKS.find(b => b.id === section().id);
  const firstOpen = b => { for (let i = 0; i < d.ex[b.keys[0]].r.length; i++) for (const key of b.keys) if (d.ex[key].r[i] == null) return { key, i }; return null; };
  const cursor = () => chosen ?? firstOpen(block());
  const aim = c => { if (c) val = d.ex[c.key].r[c.i] ?? d.ex[c.key].t[c.i]; };
  const stopHold = () => { if (hold) clearInterval(hold.timer); hold = null; };

  function go(n) { stopHold(); d.sec = Math.max(0, Math.min(SECTIONS.length - 1, n)); chosen = null; if (block()) aim(cursor()); save(); draw(); scrollTo(0, 0); }

  const bar = () => h('header.runner', h('button.round', { type: 'button', 'aria-label': 'Leave, and keep this session for later', onclick: () => { location.hash = '#/today'; } }, icon('close')),
    h('ol.sections', SECTIONS.map((s, i) => { const b = BLOCKS.find(x => x.id === s.id), full = b ? !firstOpen(b) : i < d.sec; return h('li', h(`button${i === d.sec ? '.on' : full ? '.full' : ''}`, { type: 'button', 'aria-label': s.name, 'aria-current': i === d.sec ? 'step' : null, onclick: () => go(i) })); })), section().id !== 'end' && (!d.m || BLOCKS.some(firstOpen)) && h('button.round', { type: 'button', 'aria-label': 'Let the instructor take over', onclick: async () => { d.guided = true; d.part = null; await save(); dispatchEvent(new Event('hashchange')); } }, icon('voice')));

  const checklist = (items, field) => h('ul.checks', items.map(w => h('li', h('label', h('input', { type: 'checkbox', checked: d[field].includes(w.id), onchange: e => { d[field] = e.target.checked ? [...d[field], w.id] : d[field].filter(x => x !== w.id); save(); } }), h('span', h('b', w.n), h('span.quiet', w.dose), h('span', w.text))), show(w.id, w.n, { small: true }), video(w))));

  function card(key) {
    const e = d.ex[key], step = stepOf(key, e), [lo, hi] = rangeOf(key, step), at = cursor(), last = history(state.log, key, e.s, e.b)[0];
    return h(`section.card.exercise${at?.key === key ? '.active' : ''}`, h('div.row', h('div', h('p.quiet', LADDERS[key].name), h('h2', step.n)), h('button.link', { type: 'button', onclick: () => change(key) }, 'Change')),
      h('p', `${plural(e.r.length, 'set')} of ${doseText(step, lo, hi)}`, e.b && ` with ${bandText(e.b)}`),
      h('div.rings', e.r.map((r, i) => { const on = at?.key === key && at.i === i;
        return ring(r ?? e.t[i], r != null ? (on && chosen ? 'done picked' : 'done') : on ? 'now' : 'wait', { onclick: () => { stopHold(); chosen = { key, i }; aim(chosen); draw(); }, 'aria-label': `Set ${i + 1}: ${r != null ? `${r} done` : `aim for ${e.t[i]}`}`, 'aria-pressed': String(on) }); }),
      last && h('span.quiet', `Last time ${last.r.map(n => n ?? '–').join(' · ')}`)),
      e.r.every(r => r != null) && h('div.stack.how', h('p', 'How hard was that?'), effort(e, step.n.toLowerCase(), save)),
      h('details', { open: opened.get(step.id) ?? (!last && at?.key === key), ontoggle: e => { if (e.target.isConnected && e.target.open !== (!last && at?.key === key)) opened.set(step.id, e.target.open); } }, h('summary', 'How to do it'), show(step.id, step.n), cues(step), video(step)));
  }
  async function change(key) {
    const e = d.ex[key], to = await chooseStep(key, e);
    if (!to) return;
    await record('steps', key, to);
    Object.assign(e, { s: to.s, b: to.b }); if (!to.b) delete e.b;
    e.t = targets(state.log, key, e.r.length);
    if (chosen?.key === key || cursor()?.key === key) aim(cursor());
    save(); draw();
  }

  function logSet() {
    const at = cursor(), b = block(), e = d.ex[at.key], fresh = e.r[at.i] == null;
    stopHold(); wake(); e.r[at.i] = val; chosen = null;
    if (fresh && b.light && !firstOpen(b)) restEnd = d.rest = 0; // nothing left to rest for
    else if (fresh) { restAll = b.light ? settings().restCore : settings().rest; restEnd = d.rest = Date.now() + restAll * 1000; d.restAll = restAll; }
    if (fresh) { const was = bestSet(state.log, at.key, e.s, e.b); if (was && e.r[at.i] > was.n && !e.r.some((r, i) => i !== at.i && r >= e.r[at.i])) toast(`New best: ${e.r[at.i]} ${stepOf(at.key, e).hold ? 'seconds' : 'reps'}.`); }
    aim(cursor()); save(); draw(); follow();
  }
  /** Bring the next exercise into view if it's off the screen. */
  function follow() { const card = body.querySelector('.active'); if (!card) return; const r = card.querySelector('.rings').getBoundingClientRect(); if (r.top < 0 || r.bottom > dock.getBoundingClientRect().top) card.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  function startHold() {
    wake(); const from = Date.now() + 3000, goal = val; restEnd = d.rest = 0; let rung = false;
    hold = { from, timer: setInterval(() => { const s = Math.floor((Date.now() - from) / 1000); if (s >= goal && !rung) { rung = true; beep(2, 880); } drawDock(); }, 200) };
    drawDock();
  }
  function endHold() { const s = Math.max(0, Math.floor((Date.now() - hold.from) / 1000)); stopHold(); if (s > 0) { val = s; logSet(); } else drawDock(); }

  let lastLeft = 0;
  const restLeft = () => Math.max(0, Math.ceil((restEnd - Date.now()) / 1000));
  function restRow() {
    const left = restLeft();
    return h('div.rest', { style: { '--part': left / restAll } }, h('span', 'Rest ', h('b', clock(left))), h('button.link', { type: 'button', onclick: () => { restEnd += 30000; restAll = Math.max(restAll, restLeft()); d.rest = restEnd; save(); drawDock(); } }, 'Add 30 s'), h('button.link', { type: 'button', onclick: () => { restEnd = d.rest = 0; lastLeft = 0; save(); drawDock(); } }, 'Skip'));
  }
  function drawDock() {
    const b = block(), left = restLeft(), focus = dock.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    const next = d.sec < SECTIONS.length - 1 && SECTIONS[d.sec + 1], nextButton = cls => h(`button${cls}`, { type: 'button', 'data-k': 'next', onclick: () => go(d.sec + 1) }, next.id === 'end' ? 'Finish' : `Next: ${next.name.toLowerCase()}`);
    const at = b && cursor();
    if (!b) dock.replaceChildren(...[left > 0 && restRow(), next && nextButton('')].filter(Boolean));
    else if (!at) dock.replaceChildren(...[left > 0 && restRow(), nextButton('')].filter(Boolean));
    else {
      const e = d.ex[at.key], step = stepOf(at.key, e), by = step.hold ? 5 : 1, s = hold && Math.floor((Date.now() - hold.from) / 1000);
      const title = h('p.what', h('b', step.n), ` set ${at.i + 1} of ${e.r.length}`);
      const nudge = n => { val = Math.max(0, Math.min(600, val + n)); drawDock(); };
      dock.replaceChildren(...[!hold && left > 0 && restRow(), title, hold
        ? h('div.logger', h('output.count', s < 0 ? `Ready ${-s}` : `${s} s`), h('button', { type: 'button', 'data-k': 'log', onclick: endHold }, s < 0 ? 'Cancel' : 'Stop and log'))
        : h('div.logger', h('div.stepper', h('button.plain', { type: 'button', 'data-k': 'less', 'aria-label': `${by} less`, onclick: () => nudge(-by) }, '−'), h('output', { 'aria-live': 'polite' }, String(val), h('small', step.hold ? 's' : step.side ? 'reps a side' : 'reps')), h('button.plain', { type: 'button', 'data-k': 'more', 'aria-label': `${by} more`, onclick: () => nudge(by) }, '+')),
          step.hold && h('button.plain', { type: 'button', 'data-k': 'hold', onclick: startHold }, step.side ? 'Time it' : 'Time it'), h('button', { type: 'button', 'data-k': 'log', onclick: logSet }, chosen && e.r[at.i] != null ? 'Update' : 'Log set'))].filter(Boolean));
    }
    dock.hidden = !dock.childElementCount;
    if (focus) dock.querySelector(`[data-k=${focus}]`)?.focus({ preventScroll: true });
  }

  function finish() {
    const ex = Object.fromEntries(Object.entries(d.ex).filter(([, e]) => e.r.some(r => r != null)).map(([k, e]) => [k, { s: e.s, ...(e.b && { b: e.b }), r: e.r, ...(e.f && { f: e.f }) }]));
    const sets = Object.values(ex).reduce((n, e) => n + e.r.filter(r => r != null).length, 0), { up, down } = advice(state.log, ex), moves = new Map(up.filter(m => !m.wait).map(m => [m.key, m.to]));
    const line = ({ key, to }, checked) => { const from = stepOf(key, ex[key]), target = LADDERS[key].steps[stepIndex(key, to.s)];
      return h('label.tick', h('input', { type: 'checkbox', checked, onchange: e => { e.target.checked ? moves.set(key, to) : moves.delete(key); } }), h('span', h('b', to.s === from.id ? `${from.n}: ${bandText(to.b)}` : target.n), h('span.quiet', to.s === from.id ? `Heavier than ${bandText(ex[key].b)}` : `Instead of ${from.n.toLowerCase()}`))); };
    const best = newBests(state.log, ex);
    const note = h('textarea', { rows: 3, name: 'note', placeholder: 'How it felt, any aches, ring height', oninput: e => { d.note = e.target.value; save(); } }); note.value = d.note;
    return h('div.stack', h('h1', { tabindex: '-1' }, sets ? 'Good work' : 'Nothing logged yet'),
      h('p', sets ? `${plural(sets, 'set')} in ${plural(Math.max(1, Math.round((Date.now() - d.t0) / 60000)), 'minute')}.` : 'Go back and log a set, or leave and come back later.'),
      best.length > 0 && h('section.card', h('h2', best.length === 1 ? 'A new best' : 'New bests'), h('ul.cues', best.map(b => { const st = stepOf(b.key, b); return h('li', `${st.n}: ${b.n} ${st.hold ? 'seconds' : 'reps'}, up from ${b.was}`); }))),
      sets > 0 && h('section.card', h('h2', 'How hard was it?'), h('p.quiet', 'This sets your next targets. Easy moves every set up, and very hard keeps them the same. Skip any you like.'), Object.keys(ex).map(k => h('div.stack.how', h('b', stepOf(k, d.ex[k]).n), effort(d.ex[k], stepOf(k, d.ex[k]).n.toLowerCase(), () => { save(); draw(true); })))),
      up.length > 0 && h('section.card', h('h2', 'Ready for something harder'), h('p', 'You hit the top of the range on all three sets. Ticked exercises move up next time.', up.some(m => m.wait) && ' Anything that felt very hard is left unticked, so you can settle in first.'), up.map(m => line(m, !m.wait))),
      down.length > 0 && h('section.card', h('h2', 'Might be too hard for now'), h('p', 'Two sessions under the range. Tick to go back a step and build up again.'), down.map(m => line(m, false))),
      sets > 0 && h('label.field', 'Note', note),
      sets > 0 && h('div.actions', h('button', { type: 'button', onclick: async e => {
        e.target.disabled = true;
        for (const [key, to] of moves) await record('steps', key, to);
        await record('sessions', d.id, { k: d.k, ...(d.m && { m: d.m }), ...(d.away && { away: 1 }), d: d.d, t0: d.t0, t1: Date.now(), ex, ...(d.cool.length && { st: d.cool }), ...(d.note.trim() && { note: d.note.trim() }) });
        await saveDraft(null); location.hash = '#/today'; toast('Workout saved.');
      } }, 'Save workout')));
  }

  function draw(stay) {
    const s = section(), b = block(), y = scrollY, focus = stay && document.activeElement?.closest('.feel')?.getAttribute('aria-label'), n = focus && [...document.activeElement.parentNode.children].indexOf(document.activeElement);
    if (b && !chosen && cursor() && val === 0) aim(cursor());
    body.replaceChildren(s.id === 'warm' ? h('div.stack', h('h1', { tabindex: '-1' }, 'Warm-up'), h('p', d.m ? 'A minute or two to loosen up. Skip it if you’re already warm.' : 'Five to ten easy minutes. Tick things off as you go.'), checklist(warmups(d).map(w => ({ ...w, text: w.c })), 'warm'))
      : s.id === 'cool' ? h('div.stack', h('h1', { tabindex: '-1' }, 'Cool-down'), h('p', 'Optional, and a good time to gain flexibility because you’re warm.'), checklist(COOLDOWN.map(id => STRETCHES.find(x => x.id === id)).map(x => ({ ...x, dose: x.side ? '30–60 seconds each side' : '30–60 seconds', text: x.c[2] })), 'cool'))
      : s.id === 'end' ? finish() : h('div.stack', h('h1', { tabindex: '-1' }, s.name), h('p.quiet', `One set of each in turn, resting ${b.light ? settings().restCore : settings().rest} seconds after every set. Stop one rep before your form breaks.`), h('div.pair', b.keys.map(card)), cursor() && h('button.link.skip', { type: 'button', onclick: () => go(d.sec + 1) }, `Skip ahead to ${SECTIONS[d.sec + 1].name.toLowerCase()}`)));
    root.replaceChildren(bar(), body, dock); drawDock();
    if (stay) { scrollTo(0, y); if (focus) [...body.querySelectorAll('.feel')].find(f => f.getAttribute('aria-label') === focus)?.children[n]?.focus({ preventScroll: true }); }
  }
  if (block()) aim(cursor());
  draw();
  tick = setInterval(() => { const left = restLeft(); if (left === 0 && lastLeft > 0) beep(3); if ((left > 0 || lastLeft > 0) && !hold) drawDock(); lastLeft = left; }, 500);
  root.cleanup = () => { clearInterval(tick); stopHold(); };
  return root;
}
