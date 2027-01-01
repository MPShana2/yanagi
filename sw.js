// Keeps a full copy of the app on the device so it opens with no connection.
// Change VERSION here and in js/ui.js whenever any file in the app changes.
//
// The copy lives in a database of its own rather than the browser's Cache storage. Every app hosted under the same
// github.io address shares one Cache storage, and some of them empty all of it when they update.
const VERSION = '1.6.0';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'vendor/qrcode.js', 'fonts/archivo.woff2', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['app', 'body', 'calendar', 'chart', 'coach', 'figure', 'merge', 'moves', 'plan', 'runner', 'script', 'store', 'sync', 'timer', 'trainer', 'ui', 'voice'].map(f => `js/${f}.js`), ...['bands', 'guided', 'habits', 'log', 'more', 'plan', 'settings', 'stretch', 'today', 'workout'].map(f => `js/views/${f}.js`)];

let filesDb;
const files = () => filesDb ??= new Promise((resolve, reject) => {
  const open = indexedDB.open('yanagi-files', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('files');
  open.onsuccess = () => { open.result.onclose = open.result.onversionchange = () => { open.result.close(); filesDb = null; }; resolve(open.result); };
  open.onerror = () => { filesDb = null; reject(open.error); };
});
async function inFiles(mode, work) {
  const tx = (await files()).transaction('files', mode), out = work(tx.objectStore('files'));
  return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(out?.result); tx.onerror = tx.onabort = () => reject(tx.error); });
}
const address = path => new URL(path, self.registration.scope).pathname;
const saved = path => inFiles('readonly', s => s.get(`${VERSION} ${path}`)).catch(() => undefined);
const reply = f => new Response(f.body, { headers: { 'Content-Type': f.type } });

self.addEventListener('install', e => e.waitUntil((async () => {
  const got = await Promise.all(FILES.map(async f => {
    const res = await fetch(new Request(f, { cache: 'reload' }));
    if (!res.ok) throw new Error(`${f}: ${res.status}`);
    return [`${VERSION} ${address(f)}`, { body: await res.arrayBuffer(), type: res.headers.get('Content-Type') ?? 'application/octet-stream' }];
  }));
  await inFiles('readwrite', s => { for (const [key, f] of got) s.put(f, key); });
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await inFiles('readonly', s => s.getAllKeys())).filter(k => !k.startsWith(`${VERSION} `));
  await inFiles('readwrite', s => { for (const k of old) s.delete(k); });
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'activate') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const hit = await saved(url.pathname) ?? (e.request.mode === 'navigate' ? await saved(address('index.html')) : undefined);
    return hit ? reply(hit) : fetch(e.request);
  })());
});
