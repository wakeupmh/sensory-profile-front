/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, precacheAndRoute, matchPrecache } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

// ===== Lifecycle =====
self.skipWaiting();
clientsClaim();

// Só o app shell (JS/CSS/fontes/ícones do build) — dados de saúde não devem
// servir de um cache potencialmente desatualizado; a fila offline de
// registros (useOfflineLogQueue) já cobre a escrita offline de forma
// explícita e auditável, então chamadas a /api/ ficam de fora do cache do
// service worker deliberadamente.
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// ===== App shell =====
// Navegações são network-first: um deploy novo aparece na próxima abertura
// em vez de ficar preso num index.html antigo; o index.html pré-cacheado só
// entra quando a rede falha (offline).
registerRoute(
  new NavigationRoute(
    async ({ request }) => {
      try {
        return await fetch(request);
      } catch (err) {
        const cached = await matchPrecache('/index.html');
        if (cached) return cached;
        throw err;
      }
    },
    { denylist: [/^\/api\//] },
  ),
);

// ===== Offline data / background sync =====
// Reservado: handlers de fetch/background sync para dados (fila offline de
// registros) entram aqui. Este worker não cacheia respostas de /api/.

// ===== Push notifications =====

interface PushPayload {
  title?: string;
  body?: string;
  url?: string;
}

self.addEventListener('push', (event: PushEvent) => {
  if (!event.data) return;
  let payload: PushPayload;
  try {
    payload = event.data.json();
  } catch {
    payload = { body: event.data.text() };
  }

  const title = payload.title ?? 'Vela';
  const url = payload.url ?? '/dashboard';

  event.waitUntil(
    self.registration.showNotification(title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', (event: NotificationEvent) => {
  const url = (event.notification.data?.url as string | undefined) ?? '/dashboard';
  event.notification.close();

  event.waitUntil(
    (async () => {
      let target: string;
      try {
        const parsed = new URL(url, self.location.origin);
        target = parsed.origin === self.location.origin
          ? parsed.href
          : new URL('/dashboard', self.location.origin).href;
      } catch {
        target = new URL('/dashboard', self.location.origin).href;
      }
      const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });

      const exactMatch = allClients.find((client) => client.url === target);
      if (exactMatch && 'focus' in exactMatch) {
        await exactMatch.focus();
        return;
      }

      const anyClient = allClients[0];
      if (anyClient && 'focus' in anyClient) {
        if ('navigate' in anyClient) await anyClient.navigate(target);
        await anyClient.focus();
        return;
      }

      await self.clients.openWindow(target);
    })(),
  );
});
