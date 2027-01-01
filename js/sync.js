// Keeps devices in step through one file in a private GitHub repository that you own.
import { state, absorb, onChange } from './store.js';
import { encode, decode } from './merge.js';

const FILE = 'log.json';
export const status = { kind: 'off', at: 0, message: '' };
const watchers = new Set();
export const onStatus = fn => { watchers.add(fn); return () => watchers.delete(fn); };
function set(kind, message = '') { Object.assign(status, { kind, message }); if (kind === 'ok') status.at = Date.now(); for (const w of [...watchers]) w(status); }
export class SyncError extends Error { constructor(m, kind) { super(m); this.kind = kind; } }

async function api(gh, path, { method = 'GET', body, raw } = {}) {
  let res;
  try {
    res = await fetch(`https://api.github.com/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}${path}`, {
      method, cache: 'no-store', body: body && JSON.stringify(body),
      headers: { Authorization: `Bearer ${gh.token}`, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    });
  } catch { throw new SyncError('Offline. Your log is safe here and will sync later.', 'offline'); }
  if (res.status === 401) throw new SyncError('GitHub didn’t accept the token. It may have expired. Make a new one and reconnect in Settings.', 'auth');
  if (res.status === 403 || res.status === 429) {
    if (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after')) throw new SyncError('GitHub asked for a short break. Sync will try again soon.', 'later');
    throw new SyncError('That token can’t write to the repo. Give it “Contents: Read and write”.', 'auth');
  }
  return res;
}
const fail = res => new SyncError(`GitHub answered with error ${res.status}.`, 'server');
const toBase64 = text => { const b = new TextEncoder().encode(text); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };

/** Checks the repo and token before they're saved. Refuses a public repo. */
export async function testConnection(gh) {
  const res = await api(gh, '');
  if (res.status === 404) throw new SyncError('No repo found with that name, or the token doesn’t cover it. Check the spelling and the token’s repository access.', 'missing');
  if (!res.ok) throw fail(res);
  const repo = await res.json();
  if (!repo.private) throw new SyncError('That repo is public, so anyone could read your log. Use a private one.', 'public');
  const found = await read(gh);
  if (found) decode(found.text);
}
async function read(gh) {
  const res = await api(gh, `/contents/${FILE}`);
  if (res.status === 404) return null;
  if (!res.ok) throw fail(res);
  const meta = await res.json();
  // Files over 1 MB come back without their contents, so read those separately.
  const blob = await api(gh, `/git/blobs/${meta.sha}`, { raw: true });
  if (!blob.ok) throw fail(blob);
  return { sha: meta.sha, text: await blob.text() };
}

async function once() {
  const gh = state.gh;
  for (let attempt = 0; attempt < 4; attempt++) {
    const remote = await read(gh);
    if (remote) { let log; try { log = decode(remote.text); } catch (e) { throw new SyncError(e.message, 'error'); } await absorb(log); }
    const text = encode(state.log);
    if (remote?.text === text) return;
    const res = await api(gh, `/contents/${FILE}`, { method: 'PUT', body: { message: 'Update training log', content: toBase64(text), ...(remote && { sha: remote.sha }) } });
    if (res.ok) return;
    // Another device saved in between. Read its version and merge again.
    if (res.status !== 409 && res.status !== 422) throw fail(res);
    await new Promise(r => setTimeout(r, 400 * (attempt + 1) + Math.random() * 400));
  }
  throw new SyncError('Another device is syncing right now. This one will try again soon.', 'later');
}

let running = null, again = false, timer = 0;
export function syncNow() {
  if (!state.gh) { set('off'); return Promise.resolve(); }
  if (running) { again = true; return running; }
  clearTimeout(timer); timer = 0; set('busy');
  running = once().then(() => set('ok'), e => { set(e.kind ?? 'error', e.message); if (e.kind === 'later' || e.kind === 'server') timer = setTimeout(syncNow, 60000); })
    .finally(() => { running = null; if (again) { again = false; schedule(2000); } });
  return running;
}
function schedule(ms = 4000) { if (!state.gh) return; clearTimeout(timer); timer = setTimeout(syncNow, ms); }
export function startSync() {
  onChange(what => { if (what === 'log' || what === 'restored') schedule(); });
  addEventListener('online', () => syncNow());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' ? timer && !running : Date.now() - status.at > 60000) syncNow(); });
  syncNow();
}

/* ---------- joining another device ---------- */
// The code carries the GitHub connection, so nothing long is typed on a phone. It sits after the # in a link, which browsers never send to a server.
export const makeCode = () => btoa(JSON.stringify([state.gh.owner, state.gh.repo, state.gh.token])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function readCode(text) {
  try {
    const g = JSON.parse(atob(text.trim().replace(/^.*#\/join\//, '').replace(/-/g, '+').replace(/_/g, '/')));
    return Array.isArray(g) && g.length === 3 && g.every(x => typeof x === 'string' && x) ? { owner: g[0], repo: g[1], token: g[2] } : null;
  } catch { return null; }
}
