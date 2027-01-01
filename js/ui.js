// Small helpers for building screens. All text goes in as text, never as HTML.
import { bandName, bandLoad, videoFor } from './plan.js';
export const VERSION = '1.4.0'; // the same as in sw.js

export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props != null && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter(k => k != null && k !== false && k !== ''));
  return el;
}
export function svg(tag, attrs = {}, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids.flat().filter(Boolean));
  return el;
}
const ICONS = {
  today: 'M7.5 4v7M16.5 4v7M3 4h18M7.5 20a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9M16.5 20a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9',
  plan: 'M4 20h4v-4h4v-4h4V8h4V4', log: 'M5 4h14v16H5zM8.5 9h7M8.5 13h7M8.5 17h4', settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  back: 'M14.5 5.5 8 12l6.5 6.5', next: 'M9.5 5.5 16 12l-6.5 6.5', check: 'M5 12.5 10 17.5 19.5 7', close: 'M6 6l12 12M18 6 6 18', play: 'M8 5.5v13l10.5-6.5z', pause: 'M8 5v14M16 5v14', voice: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11', mute: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
};
export const icon = name => svg('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' }, svg('path', { d: ICONS[name] }));

let toastTimer = 0;
export function toast(message, { ms = 3600, action } = {}) {
  const box = document.getElementById('toast');
  clearTimeout(toastTimer);
  box.replaceChildren(h('div.toast', h('span', message), action && h('button.link', { onclick: () => { box.replaceChildren(); action[1](); } }, action[0])));
  if (ms) toastTimer = setTimeout(() => box.replaceChildren(), ms);
}
export function dialog(title, body, actions) {
  return new Promise(resolve => {
    const d = h('dialog', { onclose: () => { d.remove(); resolve(d.returnValue || ''); } },
      h('form', { method: 'dialog' }, h('h2', title), body, h('div.actions', actions.map(([value, label, cls = '']) => h(`button${cls}`, { value }, label)))));
    document.body.append(d); d.showModal();
  });
}
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const dayText = (d, o = { weekday: 'short', day: 'numeric', month: 'short' }) => d.toLocaleDateString([], o);
export const bandText = b => `${bandName(b)}${b?.length ? `, ${bandLoad(b)} lb` : ''}`;
export const doseText = (step, lo, hi) => `${lo}–${hi} ${step.hold ? 'seconds' : 'reps'}${step.side ? ' each side' : ''}`;
export const video = s => h('a', { href: videoFor(s), target: '_blank', rel: 'noopener' }, s.v ? 'Watch the form' : 'Find a video');
export const cues = s => h('ul.cues', s.c.map(c => h('li', c)));
/** A set, drawn as a gymnastic ring: thin while it waits, red when it's next, wood once it's done. */
export const ring = (text, kind, props = {}) => h(`${props.onclick ? 'button' : 'span'}.ring.${kind}`, props.onclick ? { type: 'button', ...props } : props, text);
