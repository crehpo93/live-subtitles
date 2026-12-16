// Lets listening and translating use every core of the phone, which makes them
// about three times quicker. Browsers allow that only when the app's files come
// with two headers. GitHub Pages cannot send them, so this adds them on the phone.
// It keeps nothing: every file still comes fresh from the site.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const request = e.request;
  if (new URL(request.url).origin !== location.origin) return; // other sites answer for themselves
  e.respondWith(fetch(request).then((response) => {
    if (!response.status) return response; // a redirect: pass it on as it is
    const headers = new Headers(response.headers);
    headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
    headers.set('Cross-Origin-Opener-Policy', 'same-origin');
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }));
});
