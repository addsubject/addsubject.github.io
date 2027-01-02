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
// Ursprung der eigenen Datenbank; ohne ihn werden keine Symbole aus der Nachricht angenommen
const ICON_ROOT = typeof AUSGABE.datenbank === 'string' && AUSGABE.datenbank ? `${AUSGABE.datenbank}/storage/v1/object/public/presse/` : null;

// Symbol der Band aus der Nachricht: nur die feste Datei im Ordner einer Band der eigenen Datenbank, sonst null.
// Bewusst Textvergleich statt Zerlegen der Adresse: so bleibt für Umwege („%2e%2e“, Zugangsdaten, „#…“) kein Platz.
function bandIcon(value, file) {
  if (!ICON_ROOT || typeof value !== 'string' || !value.startsWith(ICON_ROOT)) return null;
  const [path, query, ...rest] = value.slice(ICON_ROOT.length).split('?');
  const [folder, name, ...deeper] = path.split('/');
  const versionOk = query === undefined || /^v=\d+$/.test(query);
  return UUID.test(folder) && name === file && !deeper.length && versionOk && !rest.length ? value : null;
}

// Adresse der Band (…?band=, 0056) nur in der strengen Form der App; ältere Nachrichten haben keine
function bandOf(value) {
  return typeof value === 'string' && value.length >= 3 && value.length <= 30 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) ? value : null;
}

// Ziel aus den Daten der Mitteilung; die Projekt-ID nur, wenn sie wirklich eine ist
function targetOf(data) {
  const band = data && bandOf(data.band);
  const own = band ? { band } : {};
  if (!data || data.tab !== 'projekte') return { tab: 'chat', ...own };
  return { tab: 'projekte', projectId: typeof data.projectId === 'string' && UUID.test(data.projectId) ? data.projectId : '', ...own };
}

// Zu welcher Adresse gehört ein offenes Fenster? null = App ohne Adresse
function windowBand(client) {
  try {
    return new URL(client.url).searchParams.get('band');
  } catch {
    return null;
  }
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
  // je Projekt eine eigene Mitteilung: sie verdrängt weder den Band-Chat noch ein anderes Projekt (auch nicht das einer
  // anderen Band auf demselben Gerät)
  const chatTag = [CHAT_TAG, target.band].filter(Boolean).join('-');
  const tag = target.tab === 'chat' ? chatTag : [chatTag, 'projekt', target.projectId].filter(Boolean).join('-');
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      // Symbol der Band, falls sie eins gespeichert hat, sonst das eingebaute
      icon: bandIcon(data.icon, 'app-symbol-192.png') || 'icons/icon-192.png',
      // Statusleiste (Android): nur die Form zählt – Silhouette der Band, sonst die beim Bauen festgelegte bzw. eingebaute
      badge: bandIcon(data.badge, 'app-symbol-badge.png') || (typeof AUSGABE.badge === 'string' ? AUSGABE.badge : 'icons/badge-96.png'),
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
      // matchAll liefert alle Fenster der Webadresse, auch die anderer Apps in Nachbarordnern: nur die eigenen nehmen
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const windows = all.filter((client) => client.url.startsWith(self.registration.scope));
      // erst die Fenster der richtigen Band, dann die App ohne Adresse. Nie das Fenster einer anderen Band, wenn die
      // Nachricht ihre Band nennt
      const plain = windows.filter((client) => windowBand(client) === null);
      const fitting = target.band ? [...windows.filter((client) => windowBand(client) === target.band), ...plain] : [...plain, ...windows.filter((client) => windowBand(client) !== null)];
      for (const client of fitting) {
        if (OPEN_TYPE) client.postMessage({ type: OPEN_TYPE, ...target });
        if ('focus' in client) return client.focus();
      }
      const start = target.band ? `./?band=${target.band}` : './';
      if (target.tab === 'chat') return self.clients.openWindow(`${start}#chat`);
      return self.clients.openWindow(target.projectId ? `${start}#projekt=${target.projectId}` : `${start}#projekte`);
    })(),
  );
});
