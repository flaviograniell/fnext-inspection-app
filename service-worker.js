/* ================================================================
   SERVICE WORKER — FNext Solutions Inspeções de Campo
   Cacheia o "app shell" (HTML, manifest, ícones e o script do Tailwind)
   para que o aplicativo continue funcionando sem internet depois do
   primeiro carregamento. Estratégia "stale-while-revalidate": responde
   com o cache imediatamente (rápido, funciona offline) e atualiza o
   cache em segundo plano sempre que há rede disponível.
   ================================================================ */
const CACHE_NAME = 'fnext-inspecao-v2';
const TAILWIND_CDN_URL = 'https://cdn.tailwindcss.com';

const APP_SHELL = [
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL); // arquivos locais, mesma origem

    // O Tailwind CDN é de outra origem: usamos no-cors para não falhar a
    // instalação caso o CDN não envie cabeçalhos CORS. Se não houver
    // internet neste primeiro carregamento, apenas seguimos sem cachear
    // (o app ainda funciona offline depois de um load com internet).
    try {
      const req = new Request(TAILWIND_CDN_URL, { mode: 'no-cors' });
      const resp = await fetch(req);
      await cache.put(TAILWIND_CDN_URL, resp);
    } catch (e) {
      // sem internet agora — sem problema, tentamos de novo em runtime
    }

    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)));
    self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);

    const networkFetch = fetch(event.request).then(response => {
      if (response && (response.ok || response.type === 'opaque')) {
        cache.put(event.request, response.clone());
      }
      return response;
    }).catch(() => null);

    // Cache-first (rápido e funciona offline); atualiza em segundo plano.
    return cached || (await networkFetch) || new Response('Offline e sem cache para este recurso.', { status: 503 });
  })());
});
