// Push-Mitteilungen (0031), vom Service Worker der App geladen (vite.config.ts → workbox.importScripts).
// Name, Mitteilungs-Kennung, Nachrichtentyp und Statusleisten-Symbol je Ausgabe stehen in push-badge.js (self.APP_AUSGABE, vite.config.ts).
// Zeigt jede Push-Nachricht als Mitteilung; Antippen öffnet bzw. holt die App nach vorn und zeigt den Band-Chat bzw.
// den Chat des Projekts (auch für Gäste).
const AUSGABE = self.APP_AUSGABE || {};
// Ohne push-badge.js bleibt alles neutral – nie der Name oder die Kennung der anderen Ausgabe
const APP_NAME = typeof AUSGABE.name === 'string' && AUSGABE.name ? AUSGABE.name : 'Neue Nachricht';
const CHAT_TAG = typeof AUSGABE.tag === 'string' && AUSGABE.tag ? AUSGABE.tag : 'chat';
const OPEN_TYPE = typeof AUSGABE.openType === 'string' && AUSGABE.openType ? AUSGABE.openType : null;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Ziel aus den Daten der Mitteilung; die Projekt-ID nur, wenn sie wirklich eine ist
function targetOf(data) {
  if (!data || data.tab !== 'projekte') return { tab: 'chat' };
  return { tab: 'projekte', projectId: typeof data.projectId === 'string' && UUID.test(data.projectId) ? data.projectId : '' };
}

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = typeof data.title === 'string' && data.title ? data.title : APP_NAME;
  const body = typeof data.body === 'string' ? data.body : '';
  const target = targetOf(data);
  // je Projekt eine eigene Mitteilung: sie verdrängt weder den Band-Chat noch ein anderes Projekt
  const tag = target.tab === 'chat' ? CHAT_TAG : [CHAT_TAG, 'projekt', target.projectId].filter(Boolean).join('-');
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: 'icons/icon-192.png',
      // Statusleiste (Android): nur die Form zählt – eingebautes Kreuz oder Silhouette des hochgeladenen App-Symbols
      badge: typeof AUSGABE.badge === 'string' ? AUSGABE.badge : 'icons/badge-96.png',
      tag,
      renotify: true,
      data: target,
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = targetOf(event.notification.data);
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        if (OPEN_TYPE) client.postMessage({ type: OPEN_TYPE, ...target });
        if ('focus' in client) return client.focus();
      }
      if (target.tab === 'chat') return self.clients.openWindow('./#chat');
      return self.clients.openWindow(target.projectId ? `./#projekt=${target.projectId}` : './#projekte');
    })(),
  );
});
