// Looks after the app's files on the phone. Two jobs:
// 1. Lets listening and translating use every core of the phone, which makes
//    them about three times quicker. Browsers allow that only when the app's
//    files come with two headers. GitHub Pages cannot send them, so this adds them.
// 2. Keeps a copy of the app, so it opens without internet. While there is
//    internet, every file still comes fresh from the site.
// The translator and the listener are big and are kept elsewhere, by the models.
const COPY = 'app-copy';
const LIBRARY = 'app-library';
const FILES = ['./', 'app.js', 'cloud.js', 'conversation.js', 'ears.js', 'film.js', 'french.js', 'french-english.js', 'language-check.js', 'learned.js', 'mic-worklet.js', 'mic.js', 'own-language.js', 'pairs.js',
  'parakeet-es-words.js', 'parakeet-fr-words.js', 'parakeet-words.js', 'parakeet.js', 'people.js', 'segmenter.js', 'slang.js', 'spain.js',
  'spanish.js', 'spanish-words.js', 'steady.js', 'translate.js', 'turns.js', 'usual-en.js', 'usual-es.js', 'usual-fr.js', 'ways.js', 'worker.js', 'manifest.webmanifest',
  'icon-180.png', 'icon-192.png', 'icon-512.png'];
const PATIENCE = 5000; // a connection this slow to open the app counts as none
let slowUntil = 0;     // then the app's other files come from the copy too, so they match

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// Replaced all together or not at all: files from two versions may not fit.
async function keepCopy() {
  const fresh = await Promise.all(FILES.map(async (file) => {
    const url = new URL(file, location.href).href;
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw Error(`${response.status} for ${url}`);
    return [url, response];
  }));
  const copy = await caches.open(COPY);
  await Promise.all(fresh.map(([url, response]) => copy.put(url, response)));
}

const withHeaders = (response) => {
  if (!response.status) return response; // a redirect: pass it on as it is
  const headers = new Headers(response.headers);
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};

async function appFile(request) {
  const opening = request.mode === 'navigate';
  const kept = async () => (await caches.open(COPY)).match(opening ? new URL('./', location.href).href : request.url, { ignoreSearch: true });
  if (!opening && Date.now() < slowUntil) {
    const copy = await kept();
    if (copy) return copy;
  }
  const site = fetch(request);
  if (!opening) return site.catch(async (e) => { const copy = await kept(); if (copy) return copy; throw e; });
  const copy = await kept();
  if (!copy) return site;
  let timer;
  const slow = new Promise((resolve) => { timer = setTimeout(resolve, PATIENCE, null); });
  const answer = await Promise.race([site.catch(() => null), slow]);
  clearTimeout(timer);
  if (answer) { slowUntil = 0; return answer; }
  slowUntil = Date.now() + 30000;
  return copy;
}

// The library that runs the models comes from another site. Its address holds
// its version, so a kept copy never goes out of date. (It keeps its own .wasm.)
const isLibrary = (url) => url.hostname === 'cdn.jsdelivr.net' && /@\d[^/]*(?:\/.*\.m?js)?$/.test(url.pathname);
async function libraryFile(request) {
  const store = await caches.open(LIBRARY);
  const kept = await store.match(request.url);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok) {
    const name = (address) => address.replace(/@\d[^/]*/, '');
    const copy = response.clone();
    for (const old of await store.keys()) if (name(old.url) === name(request.url)) await store.delete(old);
    await store.put(request.url, copy).catch(() => {}); // no room: it still works with internet
  }
  return response;
}

self.addEventListener('fetch', (e) => {
  const request = e.request;
  const url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (isLibrary(url)) return e.respondWith(libraryFile(request));
  if (url.origin !== location.origin) return; // other sites answer for themselves
  // The family link, left as a cookie for the Home Screen app: answered here on
  // the phone, so the cookie, with its keys, is never sent to the website.
  if (url.pathname.endsWith('/family-cookie/')) {
    e.respondWith(new Response('<!doctype html><script>parent.postMessage({ familyCookie: document.cookie }, location.origin)</script>', {
      headers: { 'Content-Type': 'text/html', 'Cache-Control': 'no-store', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin' },
    }));
    return;
  }
  const answer = appFile(request);
  e.respondWith(answer.then(withHeaders));
  if (request.mode === 'navigate') e.waitUntil(answer.then(() => (Date.now() < slowUntil ? null : keepCopy())).catch(() => {}));
});
