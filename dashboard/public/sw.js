const SHELL_CACHE = 'meesho-seller-shell-v1';
const SHARE_CACHE = 'meesho-seller-share-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(['/', '/index.html', '/manifest.webmanifest', '/icon.svg']))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Handle Web Share Target POST from Android/mobile Share sheet
  if (event.request.method === 'POST' && url.searchParams.get('share-target') === '1') {
    event.respondWith(
      (async () => {
        const formData = await event.request.formData();
        const sharedFile = formData.get('report');
        const sharedUrl = formData.get('url') || formData.get('text') || '';

        const cache = await caches.open(SHARE_CACHE);
        if (sharedFile && typeof sharedFile === 'object' && 'arrayBuffer' in sharedFile) {
          const buf = await sharedFile.arrayBuffer();
          await cache.put(
            '/shared-report',
            new Response(buf, {
              headers: {
                'Content-Type': sharedFile.type || 'text/csv',
                'X-Shared-Filename': sharedFile.name || 'shared-report.csv',
              },
            })
          );
          return Response.redirect('/?shared=file', 303);
        }

        if (sharedUrl) {
          await cache.put('/shared-url', new Response(String(sharedUrl)));
          return Response.redirect('/?shared=url', 303);
        }

        return Response.redirect('/', 303);
      })()
    );
    return;
  }

  // Network-first for API requests; cache-fallback for shell navigation
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => caches.match('/index.html'))
    );
  }
});
