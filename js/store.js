// Everything the app remembers. Lives in the browser's own database (IndexedDB) on this device.
import { emptyLog, merge, canon } from './merge.js';
import { DEFAULT_WEEK } from './plan.js';

const DB = 'yanagi';
/** Settings that follow you to every device. */
export const DEFAULTS = { week: DEFAULT_WEEK, rest: 90, restCore: 60, time: '', away: null };
/** Settings that belong to this device only. */
export const LOCAL_DEFAULTS = { theme: 'auto', sound: true, buzz: true, guide: true, voice: true, voiceId: '', voiceRate: 1, voiceLoud: 1, pace: 1 };
export const state = { log: emptyLog(), gh: null, local: { ...LOCAL_DEFAULTS }, draft: null, update: null };
export const settings = () => ({ ...DEFAULTS, ...state.log.settings.values });

let dbp;
const open = () => dbp ??= new Promise((resolve, reject) => {
  const req = indexedDB.open(DB, 1);
  req.onupgradeneeded = () => req.result.createObjectStore('kv');
  req.onsuccess = () => { req.result.onversionchange = () => { req.result.close(); dbp = null; }; resolve(req.result); };
  req.onerror = () => { dbp = null; reject(req.error); };
});
async function tx(mode, work) {
  const t = (await open()).transaction('kv', mode), out = {};
  work(t.objectStore('kv'), out);
  return new Promise((resolve, reject) => { t.oncomplete = () => resolve(out); t.onerror = t.onabort = () => reject(t.error); });
}

const listeners = new Set();
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = what => { for (const fn of [...listeners]) fn(what); };
const bus = 'BroadcastChannel' in globalThis ? new BroadcastChannel('yanagi') : null;
if (bus) bus.onmessage = async e => { if (e.data === 'erased') return location.reload(); await load(); emit('elsewhere'); };

export async function load() {
  const got = await tx('readonly', (s, o) => { for (const k of ['log', 'gh', 'local', 'draft']) s.get(k).onsuccess = e => { o[k] = e.target.result; }; });
  state.log = got.log ? merge(state.log, { ...emptyLog(), ...got.log }) : state.log;
  state.gh = got.gh ?? null; state.draft = got.draft ?? null;
  state.local = { ...LOCAL_DEFAULTS, ...got.local };
}
/** Folds the saved log into this one before writing, so a second open copy of the app never loses anything. */
async function saveLog(from) {
  await tx('readwrite', s => { s.get('log').onsuccess = e => { if (e.target.result) state.log = merge(state.log, { ...emptyLog(), ...e.target.result }); s.put(state.log, 'log'); }; });
  bus?.postMessage('log'); emit(from);
}
const put = async (key, value) => { state[key] = value; await tx('readwrite', s => { value == null ? s.delete(key) : s.put(value, key); }); };

/** Larger things that belong to this device, such as the instructor's recordings. */
export const kept = key => tx('readonly', (s, o) => { s.get(key).onsuccess = e => { o.v = e.target.result; }; }).then(o => o.v);
export const keep = (key, value) => tx('readwrite', s => s.put(value, key));

const stamp = old => Math.max(Date.now(), (old?.u ?? 0) + 1);
/** Save one record. `part` is sessions, steps, checks, habits, ticks or goals. */
export async function record(part, id, value) { state.log[part][id] = { ...value, u: stamp(state.log[part][id]) }; await saveLog('log'); }
export const remove = (part, id) => record(part, id, { x: 1 });
export async function setSetting(key, value) { state.log.settings = { values: { ...state.log.settings.values, [key]: value }, u: stamp(state.log.settings) }; await saveLog('log'); }
export async function setLocal(key, value) { await put('local', { ...state.local, [key]: value }); emit('local'); }
export const setGh = gh => put('gh', gh);
export const saveDraft = draft => put('draft', draft);
/** Merge a log from GitHub or a backup. Returns true if anything here changed. */
export async function absorb(incoming, from = 'remote') {
  const merged = merge(state.log, incoming);
  if (canon(merged) === canon(state.log)) return false;
  state.log = merged; await saveLog(from); return true;
}
export const newId = () => `${Date.now().toString(36)}${crypto.randomUUID().slice(0, 4)}`;
export async function erase() {
  (await open()).close(); dbp = null;
  await new Promise(r => { const q = indexedDB.deleteDatabase(DB); q.onsuccess = q.onerror = q.onblocked = r; });
  bus?.postMessage('erased');
}
