import { state, saveDraft, record } from '../store.js';
import { STRETCHES, ROUNDS, PULSE } from '../plan.js';
import { h, icon, svg, cues, video, toast, plural, clock } from '../ui.js';
import { figure } from '../figure.js';
import { beep, wake } from '../timer.js';
import { say, hush, canSpeak, prepare, loadVoice } from '../voice.js';
import { talk, holdFor, PHRASES } from '../script.js';

const loud = () => state.local.voice && canSpeak(), intro = s => `${s.n}. ${s.c.join(' ')}`;
/** What the instructor says as each part starts. */
const spoken = p => p.head ? intro(p.s) + (p.side ? ` ${PHRASES.first}` : '') : p.r == null ? PHRASES.swap : p.hold ? `${holdFor(p.secs)}${p.r ? '' : ` ${PHRASES.breathe}`}` : p.r ? PHRASES.more : PHRASES.pulses;
/** The whole session as a flat list of timed parts. */
function timeline(list) {
  const out = [];
  list.forEach((s, n) => (s.side ? ['First side', 'Second side'] : ['']).forEach((side, k) => {
    out.push({ s, n, side, name: 'Get into position', secs: k ? 6 : loud() ? Math.max(12, Math.ceil(talk(intro(s)) + 1)) : 12, head: !k });
    ROUNDS.forEach((secs, r) => { out.push({ s, n, side, name: 'Ten small pulses', secs: PULSE, r }, { s, n, side, name: 'Hold and breathe', secs, r, hold: true }); });
  }));
  return out;
}

export function stretchView() {
  const d = state.draft, list = STRETCHES.filter(s => d.area === 'all' || s.area === d.area), line = timeline(list), root = h('main.page.stretch');
  let i = Math.min(d.at, line.length), left = (line[i]?.secs ?? 0) * 1000, end = 0;
  const save = () => saveDraft(d), moving = new Map();
  const show = p => { const flip = p.side === 'Second side', key = p.s.id + flip; if (!moving.has(key)) moving.set(key, figure(p.s.id, p.s.n, { flip })); return moving.get(key); };
  const seconds = () => Math.max(0, Math.ceil((end ? end - Date.now() : left) / 1000));
  const big = h('output.big'), R = 104, C = 2 * Math.PI * R, arc = svg('circle', { cx: 120, cy: 120, r: R, class: 'arc', 'stroke-dasharray': C });
  function play() { wake(); const p = line[i]; end = Date.now() + left; if (p && left >= p.secs * 1000 - 500) say(spoken(p)); draw(); }
  function pause() { hush(); left = Math.max(0, end - Date.now()); end = 0; draw(); }
  function move(n) { // a stretch counts once its last hold has run
    i = Math.max(0, Math.min(line.length, n)); d.at = i; left = (line[i]?.secs ?? 0) * 1000; if (end) { end = i < line.length ? Date.now() + left : 0; say(end ? spoken(line[i]) : PHRASES.last, { now: true }); } save(); draw();
  }
  function skip(by) { const n = line[i]?.n ?? list.length, to = by > 0 ? line.findIndex(p => p.n === n + 1) : line.findIndex(p => p.n === (i > line.findIndex(q => q.n === n) ? n : Math.max(0, n - 1))); move(to < 0 ? line.length : to); }
  function face() {
    const p = line[i]; if (!p) return;
    big.textContent = String(seconds()); const part = (end ? Math.max(0, end - Date.now()) : left) / (p.secs * 1000); arc.setAttribute('stroke-dashoffset', C * (1 - part));
  }
  const close = () => h('button.round', { type: 'button', 'aria-label': 'Leave, and keep this session for later', onclick: () => { location.hash = '#/today'; } }, icon('close'));
  function draw() {
    const p = line[i];
    if (!p) { root.replaceChildren(h('header.runner', close()), h('div.stack', h('h1', { tabindex: '-1' }, d.st.length ? 'Nicely done' : 'Nothing finished yet'), h('p', d.st.length ? `${plural(d.st.length, 'stretch', 'stretches')} done.` : 'Go back and let a stretch run to the end, or leave and come back later.'),
      h('div.actions', d.st.length > 0 && h('button', { type: 'button', onclick: async () => { await record('sessions', d.id, { k: 'stretch', d: d.d, t0: d.t0, t1: Date.now(), st: d.st }); await saveDraft(null); location.hash = '#/today'; toast('Stretching saved.'); } }, 'Save session'), h('button.plain', { type: 'button', onclick: () => skip(-1) }, 'Back')))); return; }
    face();
    const later = line.slice(i + 1).reduce((a, b) => a + b.secs, 0);
    root.replaceChildren(h('header.runner', close(), h('p.quiet', `Stretch ${p.n + 1} of ${list.length}, about ${Math.max(1, Math.round(later / 60))} min left`)),
      h('div.player', show(p), h('div.stack', h('h1', { tabindex: '-1' }, p.s.n),
        h('div.now', h('div.dial', svg('svg', { viewBox: '0 0 240 240', 'aria-hidden': 'true' }, svg('circle', { cx: 120, cy: 120, r: R, class: 'track' }), arc), big), h('p.phase', p.name, p.side && h('span.quiet', p.side), p.r != null && h('span.quiet', `Round ${p.r + 1} of 3`))),
        cues(p.s), video(p.s), h('p.quiet', 'Aim for a strong stretch, never pain. Ease off if anything pinches.'))),
      h('div.dock', h('div.logger', h('button.plain', { type: 'button', onclick: () => skip(-1), 'aria-label': 'Previous stretch' }, icon('back')), h('button', { type: 'button', onclick: () => (end ? pause() : play()) }, icon(end ? 'pause' : 'play'), end ? 'Pause' : i || left < p.secs * 1000 ? 'Carry on' : 'Start'), h('button.plain', { type: 'button', onclick: () => skip(1), 'aria-label': 'Skip to the next stretch' }, icon('next')))));
  }
  const soon = () => prepare(line.slice(i, i + 3).map(spoken));
  draw(); loadVoice().then(soon);
  const tick = setInterval(() => {
    if (!end) return;
    if (Date.now() < end) return face();
    const p = line[i], last = line[i + 1]?.n !== p.n;
    if (last && !d.st.includes(p.s.id)) d.st.push(p.s.id);
    if (!loud()) beep(last ? 3 : 1, line[i + 1]?.hold ? 880 : 660); move(i + 1); soon();
  }, 200);
  root.cleanup = () => { clearInterval(tick); hush(); if (state.draft === d) save(); };
  return root;
}
