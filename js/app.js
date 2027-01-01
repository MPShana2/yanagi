import * as store from './store.js';
import { state } from './store.js';
import * as sync from './sync.js';
import { keepAwake } from './timer.js';
import { loadVoice } from './voice.js';
import { h, icon, toast, dialog } from './ui.js';
import { todayView } from './views/today.js';
import { workoutView } from './views/workout.js';
import { stretchView } from './views/stretch.js';
import { guidedWorkout, miniView, miniList } from './views/guided.js';
import { monthView, challengesView } from './views/more.js';
import { planView, ladderView } from './views/plan.js';
import { awayView, extrasView } from './views/bands.js';
import { habitsView } from './views/habits.js';
import { logView, sessionView } from './views/log.js';
import { settingsView } from './views/settings.js';

const screen = document.getElementById('screen'), nav = document.getElementById('nav');
const TABS = [['today', 'Today'], ['plan', 'Plan'], ['log', 'Log'], ['settings', 'Settings']];
nav.append(...TABS.map(([key, label]) => h('a', { href: `#/${key}`, 'data-tab': key }, icon(key), h('span', label))));

function applyLook() {
  const t = state.local.theme, dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#15181b' : '#e9ecee';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyLook);

let installEvent = null, cleanup = null, route = '';
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (route === 'settings') render(); });
addEventListener('appinstalled', () => { installEvent = null; if (route === 'settings') render(); });
const install = async () => { await installEvent?.prompt(); installEvent = null; render(); };

async function join(code) {
  history.replaceState(null, '', '#/settings'); // takes the code out of the address and the browser's history
  const gh = sync.readCode(code);
  if (!gh) { toast('That setup link is incomplete. Make a new one on your other device.'); return; }
  const ok = await dialog('Connect this device?', h('p', `Your training log will sync with the private repo ${gh.owner}/${gh.repo}.`), [['', 'Cancel', '.plain'], ['ok', 'Connect']]);
  if (ok !== 'ok') return;
  try { await sync.testConnection(gh); await store.setGh(gh); await sync.syncNow(); toast(sync.status.kind === 'ok' ? 'Connected. Your log is on this device now.' : sync.status.message, { ms: 6000 }); } catch (e) { toast(e.message, { ms: 8000 }); }
}

async function render() {
  const [name = '', arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (name === 'join') await join(arg ?? '');
  const inMini = name === 'mini' && !!arg, busy = (name === 'workout' && ['strength', 'extra'].includes(state.draft?.k)) || (name === 'stretch' && state.draft?.k === 'stretch');
  const view = busy ? (name === 'workout' ? (state.draft.guided ? guidedWorkout() : workoutView()) : stretchView())
    : name === 'mini' ? (arg ? miniView(arg) : miniList()) : name === 'month' ? monthView(arg) : name === 'challenges' ? challengesView() : name === 'away' ? awayView() : name === 'extras' ? extrasView()
    : name === 'habits' ? habitsView() : name === 'plan' ? (arg ? ladderView(arg) : planView()) : name === 'log' ? (arg ? sessionView(arg) : logView())
    : name === 'settings' || name === 'join' ? settingsView(installEvent && install) : todayView();
  cleanup?.(); cleanup = view.cleanup ?? null;
  const tab = TABS.some(t => t[0] === name) ? name : name === 'join' ? 'settings' : name === 'month' ? 'log' : 'today', key = busy ? name + !!state.draft.guided : ['habits', 'mini', 'month', 'challenges', 'away', 'extras'].includes(name) ? `${name}/${arg ?? ''}` : `${tab}/${arg ?? ''}`.replace(/\/$/, '');
  document.body.classList.toggle('training', busy || inMini); keepAwake(busy || inMini);
  for (const a of nav.children) a.toggleAttribute('aria-current', a.dataset.tab === tab);
  const same = key === route; route = key;
  screen.replaceChildren(view);
  if (!same) { scrollTo(0, 0); view.querySelector('h1')?.focus?.({ preventScroll: true }); }
  document.title = `${view.querySelector('h1')?.textContent ?? 'Yanagi'} · Yanagi`;
}

async function registerWorker() {
  if (!('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller;
  const reg = await navigator.serviceWorker.register('sw.js').catch(() => null);
  if (!reg) return;
  const offer = w => { if (!w || !had) return; state.update = () => w.postMessage('activate'); if (!state.draft) toast('A new version is ready.', { ms: 0, action: ['Update', state.update] }); };
  offer(reg.waiting);
  reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); });
}

try {
  await store.load(); applyLook();
  addEventListener('hashchange', render);
  store.onChange(what => {
    if (what === 'local') applyLook();
    // Don't redraw under someone mid-set or mid-sentence. They'll see it on the next screen.
    if (document.body.classList.contains('training') || document.querySelector('dialog') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
    if (what !== 'local') render();
  });
  await render(); sync.startSync(); registerWorker(); setTimeout(() => state.local.voice && loadVoice(), 3000); navigator.storage?.persist?.();
} catch (e) {
  screen.replaceChildren(h('main.page', h('h1', 'Yanagi couldn’t start'), h('p', `This browser didn’t let the app open its storage (${e.message}). Close other copies of the app, or leave private browsing, then reload.`)));
}
