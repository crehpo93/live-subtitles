// Lets listening and translating use every core of the phone, which makes them
// about three times quicker. Browsers allow that only when the app's files come
// with two headers. GitHub Pages cannot send them, so this adds them on the phone.
// It keeps nothing: every file still comes fresh from the site.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const request = e.request;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return; // other sites answer for themselves
  // The family link, left as a cookie for the Home Screen app: answered here on
  // the phone, so the cookie, with its keys, is never sent to the website.
  if (url.pathname.endsWith('/family-cookie/')) {
    e.respondWith(new Response('<!doctype html><script>parent.postMessage({ familyCookie: document.cookie }, location.origin)</script>', {
      headers: { 'Content-Type': 'text/html', 'Cache-Control': 'no-store', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin' },
    }));
    return;
  }
  e.respondWith(fetch(request).then((response) => {
    if (!response.status) return response; // a redirect: pass it on as it is
    const headers = new Headers(response.headers);
    headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
    headers.set('Cross-Origin-Opener-Policy', 'same-origin');
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }));
});
