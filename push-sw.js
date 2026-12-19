// Push-Mitteilungen (0031), vom Service Worker der App geladen (vite.config.ts → workbox.importScripts).
// Name, Mitteilungs-Kennung, Nachrichtentyp und Statusleisten-Symbol je Ausgabe stehen in push-badge.js (self.APP_AUSGABE, vite.config.ts).
// Zeigt jede Push-Nachricht als Mitteilung; Antippen öffnet bzw. holt die App nach vorn und zeigt den Chat.
const AUSGABE = self.APP_AUSGABE || {};
// Ohne push-badge.js bleibt alles neutral – nie der Name oder die Kennung der anderen Ausgabe
const APP_NAME = typeof AUSGABE.name === 'string' && AUSGABE.name ? AUSGABE.name : 'Neue Nachricht';
const CHAT_TAG = typeof AUSGABE.tag === 'string' && AUSGABE.tag ? AUSGABE.tag : 'chat';
const OPEN_TYPE = typeof AUSGABE.openType === 'string' && AUSGABE.openType ? AUSGABE.openType : null;

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = typeof data.title === 'string' && data.title ? data.title : APP_NAME;
  const body = typeof data.body === 'string' ? data.body : '';
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: 'icons/icon-192.png',
      // Statusleiste (Android): nur die Form zählt – eingebautes Kreuz oder Silhouette des hochgeladenen App-Symbols
      badge: typeof AUSGABE.badge === 'string' ? AUSGABE.badge : 'icons/badge-96.png',
      tag: CHAT_TAG,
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
        if (OPEN_TYPE) client.postMessage({ type: OPEN_TYPE, tab: 'chat' });
        if ('focus' in client) return client.focus();
      }
      return self.clients.openWindow('./#chat');
    })(),
  );
});
