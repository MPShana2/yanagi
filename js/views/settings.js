import * as store from '../store.js';
import { state, settings } from '../store.js';
import * as sync from '../sync.js';
import { encode, decode } from '../merge.js';
import { iso } from '../coach.js';
import { say, hush, voices, chosen, loadVoice, RECORDED } from '../voice.js';
import { PHRASES } from '../script.js';
import { wake } from '../timer.js';
import { h, toast, dialog, VERSION } from '../ui.js';

const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
const redraw = () => dispatchEvent(new Event('hashchange'));

function connectForm() {
  const repo = h('input', { type: 'text', name: 'repo', placeholder: 'your-name/yanagi-log', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', required: true });
  const token = h('input', { type: 'text', name: 'ghtoken', placeholder: 'github_pat_…', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', required: true });
  const err = h('p.error', { role: 'alert' }), button = h('button', { type: 'submit' }, 'Connect GitHub');
  return h('form.stack', { onsubmit: async e => {
    e.preventDefault(); err.textContent = '';
    const m = /^(?:https?:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(repo.value.trim());
    if (!m) { err.textContent = 'Write the repo as your-name/repo-name.'; return; }
    const gh = { owner: m[1], repo: m[2], token: token.value.trim() };
    button.disabled = true; button.textContent = 'Checking…';
    try { await sync.testConnection(gh); await store.setGh(gh); await sync.syncNow(); document.activeElement?.blur(); redraw(); toast(sync.status.kind === 'ok' ? 'Connected and synced.' : sync.status.message); }
    catch (x) { err.textContent = x.message; } finally { button.disabled = false; button.textContent = 'Connect GitHub'; }
  } },
  h('p', 'Your log stays on this device until you connect a private GitHub repo. Then it follows you to your phone and desktop, and nothing personal goes in the public app.'),
  h('ol.numbered', h('li', link('https://github.com/new?name=yanagi-log&visibility=private', 'Create a private repo'), ' if you haven’t yet. Keep it set to Private.'), h('li', link('https://github.com/settings/personal-access-tokens/new?name=Yanagi&description=Training+log+sync&expires_in=366&contents=write', 'Create a token'), '. Choose “Only select repositories”, pick that repo, and check that “Contents” says read and write.')),
  h('label.field', 'Repo', repo), h('label.field', 'Token', token), err, h('div.actions', button));
}
/** For a second device: the QR code from the first one, or its link pasted here. */
function joinBox() {
  const code = h('input', { type: 'text', name: 'code', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false' }), err = h('p.error', { role: 'alert' });
  return h('form.stack', { onsubmit: e => {
    e.preventDefault();
    if (!sync.readCode(code.value)) { err.textContent = 'That isn’t a complete setup link. Copy it again on your other device.'; return; }
    code.blur(); location.hash = `#/join/${code.value.trim().replace(/^.*#\/join\//, '')}`;
  } },
  h('p', 'On the device that’s already connected, open Settings and choose “Connect another device”. Scan the QR code with this phone’s camera, or copy the link and paste it here.'),
  h('label.field', 'Setup link', code), err, h('div.actions', h('button', { type: 'submit' }, 'Connect with link')));
}
async function addDevice() {
  const url = `${location.href.split('#')[0]}#/join/${sync.makeCode()}`, art = h('div.qr');
  try {
    if (!globalThis.qrcode) await new Promise((ok, no) => document.head.append(h('script', { src: 'vendor/qrcode.js', onload: ok, onerror: no })));
    const qr = globalThis.qrcode(0, 'L'); qr.addData(url); qr.make();
    const img = h('img', { alt: 'Setup code', src: qr.createDataURL(5, 20) }); art.append(img);
  } catch { /* the link still works */ }
  const done = await dialog('Connect another device', h('div.stack', h('p', 'Scan this with the phone’s camera and open the link in Chrome. It contains your GitHub token, so don’t share it or a picture of it.'), art), [['copy', 'Copy the link instead', '.plain'], ['', 'Done']]);
  if (done === 'copy') { try { await navigator.clipboard.writeText(url); toast('Link copied. Treat it like a password.'); } catch { toast('Copying was blocked by the browser.'); } }
}
function syncBox() {
  const line = h('p', { role: 'status' });
  const show = () => { const s = sync.status; line.textContent = s.kind === 'busy' ? 'Syncing…' : s.kind === 'ok' ? `Synced at ${new Date(s.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : s.message || 'Not synced yet.'; };
  show(); const off = sync.onStatus(() => (line.isConnected ? show() : off()));
  return h('div.stack', h('p', 'Connected to ', link(`https://github.com/${state.gh.owner}/${state.gh.repo}`, `${state.gh.owner}/${state.gh.repo}`), '.'), line, h('div.actions', h('button', { type: 'button', onclick: () => sync.syncNow() }, 'Sync now'), h('button.plain', { type: 'button', onclick: addDevice }, 'Connect another device'),
    h('button.link', { type: 'button', onclick: async () => { if (await dialog('Disconnect this device?', h('p', 'Your log stays here and in the repo, but they stop syncing.'), [['', 'Cancel', '.plain'], ['ok', 'Disconnect', '.danger']]) === 'ok') { await store.setGh(null); sync.syncNow(); redraw(); } } }, 'Disconnect')));
}
function voiceCard(local) {
  const note = h('p.quiet', { role: 'status' }), fields = h('div.fields');
  const hear = async () => { wake(); hush(); if (chosen() && !await ready()) return; say(PHRASES.sample, { always: true }); };
  /** Fetches the recordings if they aren't on this device yet. */
  const ready = async () => { const slow = setTimeout(() => { note.textContent = 'Downloading the voice, about 2.5 MB…'; }, 300), ok = await loadVoice(); clearTimeout(slow); note.textContent = ok ? 'Saved on this device, so it works offline.' : 'The recording couldn’t be downloaded, so this device’s own voice is used until it can.'; return ok || (say(PHRASES.sample, { always: true }), false); };
  const pick = (key, label, list, now, after) => h('label.field', label, h('select', { name: key, onchange: async e => { await store.setLocal(key, typeof now === 'number' ? Number(e.target.value) : e.target.value); await after?.(); } }, list));
  const option = now => ([v, t]) => h('option', { value: String(v), selected: v === now }, t);
  const draw = () => { const own = voices(), rec = chosen(), L = state.local; note.textContent = rec ? 'A natural AI voice, recorded for Yanagi. Each one is about 2.5 MB and downloads once.' : 'This voice comes with your device, so it works offline.';
    fields.replaceChildren(...[pick('voiceId', 'Voice', [h('optgroup', { label: 'Natural' }, RECORDED.map(([id, t]) => option(rec ? `rec:${rec}` : '')([`rec:${id}`, t]))), own.length > 0 && h('optgroup', { label: 'On this device' }, own.map(v => option(L.voiceId)([v.voiceURI, `${v.name.replace(/^Microsoft /, '')} (${v.lang})`])))].filter(Boolean), '', async () => { draw(); await hear(); }),
      rec ? pick('voiceLoud', 'Voice volume', [[1, 'Normal'], [1.6, 'Louder'], [2.4, 'Loudest, for over music']].map(option(L.voiceLoud)), 1, hear) : pick('voiceRate', 'Talking speed', [[0.85, 'Slower'], [1, 'Normal'], [1.15, 'Faster']].map(option(L.voiceRate)), 1, hear),
      pick('pace', 'Counting speed', [[1.25, 'Slower'], [1, 'Normal'], [0.85, 'Faster']].map(option(L.pace)), 1)]); };
  draw(); globalThis.speechSynthesis?.addEventListener?.('voiceschanged', () => { if (fields.isConnected && !fields.contains(document.activeElement)) draw(); }, { once: true });
  return h('section.card', h('h2', 'Instructor'), local('guide', 'Talk me through workouts'), local('voice', 'Speak out loud, in workouts, minis and stretching'), fields, note, h('div.actions', h('button.plain', { type: 'button', onclick: hear }, 'Hear it')), h('p.quiet', 'These choices stay on this device.'));
}
export function settingsView(install) {
  const local = (key, text) => h('label.tick', h('input', { type: 'checkbox', checked: state.local[key], onchange: e => store.setLocal(key, e.target.checked) }), h('span', text));
  const rest = (key, text) => h('label.field', text, h('select', { name: key, onchange: async e => { await store.setSetting(key, Number(e.target.value)); toast('Saved.'); } }, [45, 60, 90, 120, 150, 180].map(n => h('option', { value: String(n), selected: settings()[key] === n }, `${n} seconds`))));
  const restore = async e => { const f = e.target.files[0]; if (!f) return; try { await store.absorb(decode(await f.text()), 'restored'); e.target.blur(); toast('Backup merged into your log.'); } catch (x) { toast(x.message); } e.target.value = ''; };
  return h('main.page', h('h1', { tabindex: '-1' }, 'Settings'),
    install && h('section.card', h('h2', 'Install the app'), h('p', 'Opens in its own window and works without a connection.'), h('div.actions', h('button', { type: 'button', onclick: install }, 'Install'))),
    h('section.card', h('h2', 'Sync'), state.gh ? syncBox() : [h('details', h('summary', 'Yanagi is already set up on another device'), joinBox()), h('details', { open: !matchMedia('(pointer: coarse)').matches }, h('summary', 'This is my first device'), connectForm())]),
    h('section.card', h('h2', 'Workouts'), h('div.fields', rest('rest', 'Rest in pairs'), rest('restCore', 'Rest in core')), local('sound', 'Beep when a timer ends'), local('buzz', 'Vibrate when a timer ends')),
    voiceCard(local),
    h('section.card', h('h2', 'Look'), h('label.field', 'Theme', h('select', { name: 'theme', onchange: e => store.setLocal('theme', e.target.value) }, [['auto', 'Same as device'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => h('option', { value: v, selected: state.local.theme === v }, t))))),
    h('section.card', h('h2', 'Backup'), h('div.actions', h('button.plain', { type: 'button', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([encode(state.log)], { type: 'application/json' })), download: `yanagi-${iso(new Date())}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } }, 'Download a backup'), h('label.button.plain', 'Restore a backup', h('input.hidden', { type: 'file', accept: '.json,application/json', onchange: restore })),
      h('button.danger', { type: 'button', onclick: async () => { if (await dialog('Remove everything from this device?', h('p', state.gh ? 'Your log stays in your GitHub repo.' : 'You aren’t syncing, so download a backup first if you want to keep your log.'), [['', 'Cancel', '.plain'], ['ok', 'Remove', '.danger']]) === 'ok') { await store.erase(); location.replace('./'); } } }, 'Remove from this device'))),
    h('p.quiet', `Yanagi ${VERSION}. `, state.update && h('button.link', { type: 'button', onclick: state.update }, 'Update to the new version')));
}
