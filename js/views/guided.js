// The instructor: runs a whole workout, or a mini session, by voice, so the phone can stay where you put it.
import { state, settings, saveDraft, record, remove, newId, setLocal } from '../store.js';
import { LADDERS, MINIS, stepIndex, sectionsOf } from '../plan.js';
import { bestSet, isAway, iso, live } from '../coach.js';
import { workoutScript, miniScript, miniOf, length, PHRASES } from '../script.js';
import { runner } from '../runner.js';
import { MOVES } from '../moves.js';
import { figure } from '../figure.js';
import { beep, wake } from '../timer.js';
import { say, hush, canSpeak, prepare, loadVoice } from '../voice.js';
import { h, icon, svg, clock, plural, toast } from '../ui.js';

const again = () => dispatchEvent(new Event('hashchange'));

/** The screen both share. `own` supplies what differs: title(part), done(part), over(), leave(), and extra buttons. */
function player(parts, at, own) {
  const root = h('main.page.stretch.guided'), moving = new Map(), R = 104, C = 2 * Math.PI * R;
  const big = h('output.big'), arc = svg('circle', { cx: 120, cy: 120, r: R, class: 'arc', 'stroke-dasharray': C }), togo = h('p.quiet');
  let begun = false;
  const run = runner(parts, {
    part: (p, i) => { own.at?.(p); soon(i); draw(); },
    say: (cue, p) => { say((cue.best && own.praise?.(p.after)) ? `${PHRASES.best} ${cue.say}` : cue.say, { now: cue.now }); if (!state.local.voice || !canSpeak()) { if (/^[123]$/.test(cue.say) && p.kind !== 'work') beep(1, 660); else if (cue.t === 0) beep(1, 880); } },
    done: p => { if (p.kind === 'work' && (!state.local.voice || !canSpeak())) beep(2, 880); own.done(p); },
    over: () => { hush(); own.over(root); },
  }, { at });
  /** Gets this part's lines and the next one's ready to play. */
  const soon = i => prepare([PHRASES.best, ...parts.slice(i, i + 2).flatMap(p => p.cues.map(c => c.say))]);
  const show = p => { const key = `${p.fig}${!!p.flip}`; if (!moving.has(key)) moving.set(key, figure(p.fig, p.name, { flip: !!p.flip }));
    const box = moving.get(key), all = MOVES[p.fig].go.reduce((n, g) => n + g[1], 0); box.follow = p.pace ? () => run.part === p ? run.gone % p.pace / p.pace * all : null : null; return box; };
  function face() {
    const p = run.part; if (!p) return;
    big.textContent = p.pace ? String(Math.min(p.reps, Math.floor((run.gone + 0.3) / p.pace))) : run.left > 99 ? clock(Math.ceil(run.left)) : String(Math.ceil(run.left));
    arc.setAttribute('stroke-dashoffset', C * (run.gone / (run.gone + run.left || 1))); togo.textContent = `${own.title(p)}, about ${Math.max(1, Math.round(run.toGo / 60))} min left`;
  }
  const play = () => { wake(); begun = true; run.play(); draw(); }, pause = () => { run.pause(); hush(); draw(); };
  const jump = n => { hush(); run.go(n); }, skip = () => jump(run.i + 1), isSet = p => p.kind === 'work';
  /** Back to the start of this exercise, or the one before if it has only just begun. */
  const back = () => { const base = p => p.id.replace(/\/(r|rest|s|a|b)$/, ''), first = b => parts.findIndex(p => base(p) === b), here = first(base(run.part)); jump(run.i > here || run.gone > 3 ? here : Math.max(0, first(base(parts[Math.max(0, here - 1)])))); };
  const loud = () => h('button.round', { type: 'button', 'aria-pressed': String(state.local.voice), 'aria-label': 'Spoken instructor', onclick: async () => { await setLocal('voice', !state.local.voice); if (!state.local.voice) hush(); draw(); } }, icon(state.local.voice ? 'voice' : 'mute'));
  function draw() {
    const p = run.part; if (!p) return; face();
    const phase = h('p.phase', p.pace ? `${plural(p.reps, 'rep')}` : p.kind === 'rest' ? 'Rest' : p.kind === 'work' ? (p.line || 'Hold') : p.line, h('span.quiet', p.pace ? p.line || 'Follow the count' : p.kind === 'rest' ? p.line : p.kind === 'work' ? '' : 'Get into place'));
    root.replaceChildren(h('header.runner', h('button.round', { type: 'button', 'aria-label': own.leaving, onclick: () => { hush(); own.leave(); } }, icon('close')), togo, loud()),
      h('div.player', show(p), h('div.stack', h('h1', { tabindex: '-1' }, p.name), h('div.now', h('div.dial', svg('svg', { viewBox: '0 0 240 240', 'aria-hidden': 'true' }, svg('circle', { cx: 120, cy: 120, r: R, class: 'track' }), arc), big), phase),
        !begun && h('p.notice.calm', canSpeak() ? 'Start your music, put the phone where you can hear it, then press Start. Leave the screen on, and I’ll talk you through the rest.' : 'This browser has no voice, so you’ll hear beeps instead. Follow along on the screen.'), own.extra?.(p, draw))),
      h('div.dock', p.after?.key && begun && own.fix(p.after, draw),
        h('div.logger', h('button.plain', { type: 'button', onclick: back, 'aria-label': 'Back' }, icon('back')), h('button', { type: 'button', 'data-k': 'play', onclick: () => (run.on ? pause() : play()) }, icon(run.on ? 'pause' : 'play'), run.on ? 'Pause' : begun || at ? 'Carry on' : 'Start'),
          p.kind !== 'work' ? h('button.plain', { type: 'button', 'data-k': 'more', onclick: () => { run.add(30); draw(); } }, '+30 s') : own.stop && begun && h('button.plain', { type: 'button', 'data-k': 'stop', onclick: () => { own.stop(p, run.gone); skip(); } }, 'Stop here'),
          h('button.plain', { type: 'button', onclick: skip, 'aria-label': 'Skip ahead' }, icon('next')))));
  }
  draw(); own.at?.(run.part); loadVoice().then(() => { if (run.part) { soon(run.i); if (!begun) draw(); } });
  const tick = setInterval(() => { run.tick(); if (run.part) face(); }, 100);
  root.cleanup = () => { clearInterval(tick); hush(); own.close?.(); };
  return root;
}

export function guidedWorkout() {
  const d = state.draft, sections = sectionsOf(d), parts = workoutScript(d, { rest: settings().rest, restCore: settings().restCore, pace: state.local.pace }), cap = {};
  const open = parts.findIndex(p => p.set && d.ex[p.set.key].r[p.set.i] == null), logged = Object.values(d.ex).some(e => e.r.some(r => r != null));
  const before = n => { while (n > 0 && !/\/(r|rest)$/.test(parts[n].id)) n--; return n; };
  let at = parts.findIndex(p => p.id === d.part);
  if (at < 0) at = !logged && !d.sec ? 0 : open < 0 ? parts.findIndex(p => p.sec === 'cool') : before(open);
  at = before(at);
  const save = () => saveDraft(d), setId = s => `${s.key}/${s.i}`;
  const log = (s, n) => { d.ex[s.key].r[s.i] = n; save(); };
  return player(parts, at, {
    title: p => sections.find(s => s.id === p.sec).name, leaving: 'Leave, and keep this session for later', leave: () => { location.hash = '#/today'; },
    at: p => { d.part = p.id; save(); }, close: () => { if (state.draft === d) save(); },
    done(p) {
      if (p.set) log(p.set, Math.min(p.set.n, cap[setId(p.set)] ?? p.set.n));
      if (p.warm && !d.warm.includes(p.warm)) d.warm.push(p.warm); if (p.stretch && !d.cool.includes(p.stretch)) d.cool.push(p.stretch);
    },
    /** Stopping early logs what was done. On the first side, the second side still runs. */
    stop(p, gone) { const s = p.set ?? parts.find(q => q.set && q.id === p.id.replace(/\/a$/, '/b'))?.set; if (!s) return; const n = Math.floor((gone + (p.pace ? 0.3 : 0)) / (p.pace ?? 1)); cap[setId(s)] = Math.min(cap[setId(s)] ?? n, n); if (p.set) log(s, cap[setId(s)]); },
    praise(s) { if (!s) return false; const e = d.ex[s.key], n = e.r[s.i], was = bestSet(state.log, s.key, e.s, e.b); return !!was && n > was.n && !e.r.some((r, i) => i < s.i && r >= n); },
    fix(s, draw) { const e = d.ex[s.key], step = LADDERS[s.key].steps[stepIndex(s.key, e.s)], by = step.hold ? 5 : 1, n = e.r[s.i]; if (n == null) return null;
      const nudge = x => { log(s, Math.max(0, n + x)); draw(); };
      return h('div.fix', h('span', `${step.n}: `, h('b', `${n} ${step.hold ? 's' : n === 1 ? 'rep' : 'reps'} logged`)), h('button.plain', { type: 'button', 'aria-label': `${by} less`, onclick: () => nudge(-by) }, '−'), h('button.plain', { type: 'button', 'aria-label': `${by} more`, onclick: () => nudge(by) }, '+')); },
    extra: p => h('button.link', { type: 'button', onclick: async () => { hush(); d.guided = false; d.part = null; d.sec = sections.findIndex(s => s.id === p.sec); await save(); again(); } }, 'Log it myself instead'),
    async over() { d.guided = false; d.part = null; d.sec = sections.length - 1; await save(); say(PHRASES.over); again(); },
  });
}

/* ---------- mini sessions ---------- */
const awayToday = () => isAway(settings().away, iso(new Date())), ours = () => MINIS.filter(m => !m.home || !awayToday());
const minutes = m => Math.max(1, Math.round(length(miniScript(m, state.log, { pace: state.local.pace, away: awayToday() })) / 60));
export const minisOn = day => live(state.log).filter(s => s.k === 'mini' && s.d === day);
/** One that suits the time of day and hasn't been done yet today. */
export function suggest(now = new Date()) { const did = new Set(minisOn(iso(now)).map(s => s.m)), t = now.getHours(), all = ours(), fits = all.filter(m => t >= m.when[0] && t < m.when[1]), fresh = fits.filter(m => !did.has(m.id)); return fresh.at(-1) ?? all.find(m => !did.has(m.id)) ?? all[0]; }
export function miniCard() {
  const m = suggest(), n = minisOn(iso(new Date())).length;
  return h('section.card.mini', h('div.row', h('h2', 'Got a few minutes?'), h('span.quiet', n ? `${plural(n, 'mini')} done today` : 'Any day, rest days too')), h('p', h('b', `${m.n}.`), ` ${m.why}`),
    h('div.actions', h('a.button', { href: `#/mini/${m.id}`, onclick: wake }, `Start, ${plural(minutes(m), 'minute')}`), h('a.button.plain', { href: '#/mini' }, 'See all minis')));
}
export function miniList() {
  const did = minisOn(iso(new Date())).map(s => s.m);
  return h('main.page', h('a.back', { href: '#/today' }, icon('back'), 'Today'), h('header', h('h1', { tabindex: '-1' }, 'Mini sessions'), h('p.quiet', 'Small add-ons for any time of day. They don’t replace a workout or change your targets. Ease in, since you won’t be warm.')),
    h('ul.entries', ours().map(m => h('li', h('a', { href: `#/mini/${m.id}`, onclick: wake }, h('b', `${m.n}, ${plural(minutes(m), 'minute')}`), h('span.quiet', m.why), did.includes(m.id) && h('span.quiet', 'Done today'))))));
}
export function miniView(id) {
  const m = miniOf(id); if (!m) return miniList();
  const t0 = Date.now(); let worked = 0;
  const own = {
    title: () => m.n, leaving: 'Leave without saving', leave: () => { location.hash = '#/today'; }, done: p => { if (p.kind === 'work') worked++; },
    async over(root) {
      const key = newId(), day = iso(new Date());
      if (worked) { await record('sessions', key, { k: 'mini', m: m.id, d: day, t0, t1: Date.now() }); say(PHRASES.mini); }
      const n = minisOn(day).length;
      root.replaceChildren(h('header.runner', h('button.round', { type: 'button', 'aria-label': 'Back to Today', onclick: own.leave }, icon('close'))), h('div.stack', h('h1', { tabindex: '-1' }, worked ? 'Nice, that’s done' : 'Nothing finished yet'), h('p', worked ? `${m.n} is saved. That’s ${plural(n, 'mini')} today.` : 'Go back and let a part run to the end.'),
        h('div.actions', h('a.button', { href: '#/today' }, 'Back to Today'), worked > 0 && h('button.link', { type: 'button', onclick: async () => { await remove('sessions', key); location.hash = '#/today'; toast('Mini session removed.'); } }, 'Don’t count it'))));
    },
  };
  return player(miniScript(m, state.log, { pace: state.local.pace, away: awayToday() }), 0, own);
}
