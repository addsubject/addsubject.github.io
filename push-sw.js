// Push-Mitteilungen (0031), vom Service Worker der App geladen (vite.config.ts → workbox.importScripts).
// Zeigt jede Push-Nachricht als Mitteilung; Antippen öffnet bzw. holt die App nach vorn und zeigt den Chat.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = typeof data.title === 'string' && data.title ? data.title : 'AddSubject';
  const body = typeof data.body === 'string' ? data.body : '';
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: 'icons/icon-192.png',
      // Statusleiste (Android): nur die Form zählt – eingebautes Kreuz oder Silhouette des hochgeladenen App-Symbols
      badge: typeof self.ADDSUBJECT_BADGE === 'string' ? self.ADDSUBJECT_BADGE : 'icons/badge-96.png',
      tag: 'addsubject-chat',
      renotify: true,
      data: { tab: 'chat' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        client.postMessage({ type: 'addsubject-open', tab: 'chat' });
        if ('focus' in client) return client.focus();
      }
      return self.clients.openWindow('./#chat');
    })(),
  );
});
